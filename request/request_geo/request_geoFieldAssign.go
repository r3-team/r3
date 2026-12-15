package request_geo

import (
	"context"
	"encoding/json"
	"r3/cache/cache_geo"
	"r3/cluster"
	"r3/types"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
)

func FieldAssignGet_tx(ctx context.Context, tx pgx.Tx, reqJson json.RawMessage) (any, error) {
	var fieldId uuid.UUID
	if err := json.Unmarshal(reqJson, &fieldId); err != nil {
		return nil, err
	}
	return cache_geo.GetFieldAssign(fieldId), nil
}

func FieldAssignSet_tx(ctx context.Context, tx pgx.Tx, reqJson json.RawMessage) (any, error) {

	var req struct {
		FieldId     uuid.UUID            `json:"fieldId"`
		FieldAssign types.GeoFieldAssign `json:"fieldAssign"`
	}
	if err := json.Unmarshal(reqJson, &req); err != nil {
		return nil, err
	}
	fa := req.FieldAssign

	if _, err := tx.Exec(ctx, `
		INSERT INTO instance_geo.field_assign (field_id, coord_lat, coord_lon, srid, zoom, zoom_max, zoom_min)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (field_id) DO UPDATE
		SET coord_lat = $2, coord_lon = $3, srid = $4, zoom = $5, zoom_max = $6, zoom_min = $7
	`, req.FieldId, fa.CoordLat, fa.CoordLon, fa.Srid, fa.Zoom, fa.ZoomMax, fa.ZoomMin); err != nil {
		return nil, err
	}

	// base layer options
	layerBaseIds := make([]uuid.UUID, len(fa.LayerBaseIdMapOption))
	for layerBaseId, opt := range fa.LayerBaseIdMapOption {
		layerBaseIds = append(layerBaseIds, layerBaseId)

		if _, err := tx.Exec(ctx, `
			INSERT INTO instance_geo.field_assign_layer_base (field_id, layer_base_id, position, hidden)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (field_id, layer_base_id) DO UPDATE
			SET position = $3, hidden = $4
		`, req.FieldId, layerBaseId, opt.Position, opt.Hidden); err != nil {
			return nil, err
		}
	}

	if _, err := tx.Exec(ctx, `
		DELETE FROM instance_geo.field_assign_layer_base
		WHERE field_id      =  $1
		AND   layer_base_id <> ALL($2)
	`, req.FieldId, layerBaseIds); err != nil {
		return nil, err
	}

	// data layer options
	layerDataIds := make([]uuid.UUID, len(fa.LayerDataIdMapOption))
	for layerDataId, opt := range fa.LayerDataIdMapOption {
		layerDataIds = append(layerDataIds, layerDataId)

		if _, err := tx.Exec(ctx, `
			INSERT INTO instance_geo.field_assign_layer_data (layer_data_id, zoom_max, zoom_min)
			VALUES ($1, $2, $3)
			ON CONFLICT (layer_data_id) DO UPDATE
			SET zoom_max = $2, zoom_min = $3
		`, layerDataId, opt.ZoomMax, opt.ZoomMin); err != nil {
			return nil, err
		}
	}

	if _, err := tx.Exec(ctx, `
		DELETE FROM instance_geo.field_assign_layer_data
		WHERE layer_data_id <> ALL($1)
	`, layerDataIds); err != nil {
		return nil, err
	}

	return fa, cluster.GeoLayersChanged_tx(ctx, tx, true)
}
