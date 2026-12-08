package column

import (
	"context"
	"errors"
	"fmt"
	"r3/log"
	"r3/schema/caption"
	"r3/schema/compatible"
	"r3/schema/openDoc"
	"r3/schema/openForm"
	"r3/schema/query"
	"r3/types"
	"r3/types/constants"
	"slices"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

func Del_tx(ctx context.Context, tx pgx.Tx, id uuid.UUID) error {
	_, err := tx.Exec(ctx, `DELETE FROM app.column WHERE id = $1`, id)
	return err
}

func Get_tx(ctx context.Context, tx pgx.Tx, entity types.DbSchemaApp, entityId uuid.UUID) ([]types.Column, error) {

	if !slices.Contains(constants.DbAssignedColumn, entity) {
		return nil, errors.New("bad entity")
	}

	rows, err := tx.Query(ctx, fmt.Sprintf(`
		SELECT id, content, icon_id, js_function_id_call, pg_function_id_call, attribute_id,
			index, batch, basis, length, display, group_by, aggregator, scalar_function,
			distincted, hidden, on_mobile, styles
		FROM app.column
		WHERE %s_id = $1
		ORDER BY position ASC
	`, entity), entityId)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	columns := make([]types.Column, 0)
	for rows.Next() {
		var c types.Column
		if err := rows.Scan(&c.Id, &c.Content, &c.Action.IconId, &c.Action.JsFunctionId, &c.PgFunctionId,
			&c.AttributeId, &c.Index, &c.Batch, &c.Basis, &c.Length, &c.Display, &c.GroupBy, &c.Aggregator,
			&c.Scalar, &c.Distincted, &c.Hidden, &c.OnMobile, &c.Styles); err != nil {

			return nil, err
		}
		columns = append(columns, c)
	}
	rows.Close()

	for i, c := range columns {
		isAction := c.Display == "action"

		if c.Content == constants.DbColumnContentQuery {
			c.Query, err = query.Get_tx(ctx, tx, constants.DbColumn, c.Id, 0, 0, 0)
			if err != nil {
				return nil, err
			}
		} else {
			c.Query.RelationId = pgtype.UUID{}
		}

		c.Captions, err = caption.Get_tx(ctx, tx, constants.DbColumn, c.Id, []string{"columnTitle"})
		if err != nil {
			return nil, err
		}

		if isAction {
			c.Action.OpenDoc, err = openDoc.Get_tx(ctx, tx, constants.DbColumn, c.Id)
			if err != nil {
				return nil, err
			}
			c.Action.OpenForm, err = openForm.Get_tx(ctx, tx, constants.DbColumn, c.Id, pgtype.Text{})
			if err != nil {
				return nil, err
			}
		}

		if c.PgFunctionId.Valid || c.Scalar.Valid || (isAction && c.Action.JsFunctionId.Valid) {
			c.Arguments, c.Action.Arguments, err = getArguments_tx(ctx, tx, c.Id)
			if err != nil {
				return nil, err
			}
		} else {
			c.Arguments = make([]types.DataGetArg, 0)
			c.Action.Arguments = make([]types.ArgumentAction, 0)
		}
		columns[i] = c
	}
	return columns, nil
}

func Set_bt(bt *pgx.Batch, entity types.DbSchemaApp, entityId uuid.UUID, onlyCreate bool, columns []types.Column) {

	if !slices.Contains(constants.DbAssignedColumn, entity) {
		log.Error(log.ContextTransfer, "cannot store column", errors.New(fmt.Sprintf("invalid parent entity '%s'", entity)))
		return
	}

	if !onlyCreate {
		idsKeep := make([]uuid.UUID, 0)
		for _, c := range columns {
			idsKeep = append(idsKeep, c.Id)
		}

		bt.Queue(fmt.Sprintf(`
			DELETE FROM app.column
			WHERE %s_id = $1
			AND id <> ALL($2)
		`, entity), entityId, idsKeep)
	}

	// insert new/update existing columns
	for position, c := range columns {
		isAction := c.Display == "action"

		// fix imports < 3.3: Migrate display option to attribute content use
		if c.AttributeId.Valid {
			c.Display = compatible.MigrateDisplayToContentUse_bt(bt, c.AttributeId.Bytes, c.Display)
		}

		// fix imports < 3.8: Convert to new styles
		c = compatible.FixColumnStyles(c)

		// fix imports < 3.13: Set empty content
		c = compatible.FixMissingColumnContent(c)

		bt.Queue(fmt.Sprintf(`
			INSERT INTO app.column (
				id, %s_id, content, icon_id, js_function_id_call, pg_function_id_call, attribute_id,
				index, position, batch, basis, length, display, group_by, aggregator, scalar_function,
				distincted, hidden, on_mobile, styles
			)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
			ON CONFLICT (id)
			DO UPDATE SET content = $3, icon_id = $4, js_function_id_call = $5, pg_function_id_call = $6,
				attribute_id = $7, index = $8, position = $9, batch = $10, basis = $11, length = $12,
				display = $13, group_by = $14, aggregator = $15, scalar_function = $16, distincted = $17,
				hidden = $18, on_mobile = $19, styles = $20
		`, entity), c.Id, entityId, c.Content, c.Action.IconId, c.Action.JsFunctionId, c.PgFunctionId,
			c.AttributeId, c.Index, position, c.Batch, c.Basis, c.Length, c.Display, c.GroupBy, c.Aggregator,
			c.Scalar, c.Distincted, c.Hidden, c.OnMobile, c.Styles)

		switch c.Content {
		case constants.DbColumnContentQuery:
			query.Set_bt(bt, constants.DbColumn, c.Id, onlyCreate, 0, 0, 0, c.Query)
		case constants.DbColumnContentFncPg, constants.DbColumnContentFncScalar:
			setArgumentsExpression_bt(bt, c.Id, onlyCreate, c.Arguments)
		}

		if isAction && c.Action.JsFunctionId.Valid {
			setArgumentsAction_bt(bt, c.Id, onlyCreate, c.Action.Arguments)
		}

		if isAction {
			openDoc.Set_bt(bt, constants.DbColumn, c.Id, onlyCreate, c.Action.OpenDoc)
			openForm.Set_bt(bt, constants.DbColumn, c.Id, onlyCreate, c.Action.OpenForm, pgtype.Text{})
		} else {
			openDoc.Set_bt(bt, constants.DbColumn, c.Id, onlyCreate, types.OpenDoc{})
			openForm.Set_bt(bt, constants.DbColumn, c.Id, onlyCreate, types.OpenForm{}, pgtype.Text{})
		}
		caption.Set_bt(bt, c.Id, onlyCreate, c.Captions)
	}
}
