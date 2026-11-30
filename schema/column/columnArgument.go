package column

import (
	"context"
	"fmt"
	"r3/types"
	"r3/types/constants"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
)

func getArguments_tx(ctx context.Context, tx pgx.Tx, columnId uuid.UUID) ([]types.DataGetArg, []types.ArgumentJs, error) {

	rows, err := tx.Query(ctx, `
		SELECT content, attribute_id, attribute_index, join_index_record_id, value
		FROM app.column_argument
		WHERE column_id = $1
		ORDER BY position ASC
	`, columnId)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	argsJs := make([]types.ArgumentJs, 0)
	argsPg := make([]types.DataGetArg, 0)
	for rows.Next() {
		var a types.DataGetArg
		var b types.ArgumentJs
		var content types.DbColumnArgumentContent
		if err := rows.Scan(&content, &a.AttributeId, &a.AttributeIndex, &b.JoinIndexRecordId, &a.Value); err != nil {
			return nil, nil, err
		}
		switch content {
		case constants.DbColumnArgumentContentAction:
			argsJs = append(argsJs, b)
		case constants.DbColumnArgumentContentExpression:
			argsPg = append(argsPg, a)
		default:
			return nil, nil, fmt.Errorf("unknown column argument content '%s'", content)
		}
	}
	return argsPg, argsJs, nil
}

func setArguments_bt(bt *pgx.Batch, columnId uuid.UUID, onlyCreate bool, argsPg []types.DataGetArg, argsJs []types.ArgumentJs) {
	if !onlyCreate {
		bt.Queue(`DELETE FROM app.column_argument WHERE column_id = $1`, columnId)
	}
	for i, a := range argsPg {
		bt.Queue(`
			INSERT INTO app.column_argument (column_id, content, position, attribute_id, attribute_index, value)
			VALUES ($1,$2,$3,$4,$5,$6)
		`, columnId, constants.DbColumnArgumentContentExpression, i, a.AttributeId, a.AttributeIndex, a.Value)
	}
	for i, b := range argsJs {
		bt.Queue(`
			INSERT INTO app.column_argument (column_id, content, position, join_index_record_id)
			VALUES ($1,$2,$3,$4)
		`, columnId, constants.DbColumnArgumentContentAction, i, b.JoinIndexRecordId)
	}
}
