package column

import (
	"context"
	"fmt"
	"r3/types"
	"r3/types/constants"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
)

func getArguments_tx(ctx context.Context, tx pgx.Tx, columnId uuid.UUID) ([]types.DataGetArg, []types.ArgumentAction, error) {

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

	argsAction := make([]types.ArgumentAction, 0)
	argsExpression := make([]types.DataGetArg, 0)
	for rows.Next() {
		var a types.DataGetArg
		var b types.ArgumentAction
		var content types.DbColumnArgumentContent
		if err := rows.Scan(&content, &a.AttributeId, &a.AttributeIndex, &b.JoinIndexRecordId, &a.Value); err != nil {
			return nil, nil, err
		}
		switch content {
		case constants.DbColumnArgumentContentAction:
			argsAction = append(argsAction, b)
		case constants.DbColumnArgumentContentExpression:
			argsExpression = append(argsExpression, a)
		default:
			return nil, nil, fmt.Errorf("unknown column argument content '%s'", content)
		}
	}
	return argsExpression, argsAction, nil
}

func setArgumentsAction_bt(bt *pgx.Batch, columnId uuid.UUID, onlyCreate bool, args []types.ArgumentAction) {
	if !onlyCreate {
		bt.Queue(`
			DELETE FROM app.column_argument
			WHERE column_id = $1
			AND   content   = $2
		`, columnId, constants.DbColumnArgumentContentAction)
	}
	for i, b := range args {
		bt.Queue(`
			INSERT INTO app.column_argument (column_id, content, position, join_index_record_id)
			VALUES ($1,$2,$3,$4)
		`, columnId, constants.DbColumnArgumentContentAction, i, b.JoinIndexRecordId)
	}
}

func setArgumentsExpression_bt(bt *pgx.Batch, columnId uuid.UUID, onlyCreate bool, args []types.DataGetArg) {
	if !onlyCreate {
		bt.Queue(`
			DELETE FROM app.column_argument
			WHERE column_id = $1
			AND   content   = $2
		`, columnId, constants.DbColumnArgumentContentExpression)
	}
	for i, a := range args {
		bt.Queue(`
			INSERT INTO app.column_argument (column_id, content, position, attribute_id, attribute_index, value)
			VALUES ($1,$2,$3,$4,$5,$6)
		`, columnId, constants.DbColumnArgumentContentExpression, i, a.AttributeId, a.AttributeIndex, a.Value)
	}
}
