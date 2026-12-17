package cache_geo

import (
	"context"
	"r3/cache/cache_csp"
	"r3/types"
	"slices"
	"sync"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
)

var (
	access_mx        sync.RWMutex
	fieldIdMapAssign = make(map[uuid.UUID]types.GeoFieldAssign) // assignment of base layers to map fields, defined in admin panel
	layerBaseIdMap   = make(map[uuid.UUID]types.GeoLayerBase)   // base layers, defined in admin panel
)

func GetFieldAssign(fieldId uuid.UUID) types.GeoFieldAssign {
	access_mx.RLock()
	fa, exists := fieldIdMapAssign[fieldId]
	access_mx.RUnlock()

	if exists {
		return fa
	}
	return types.GeoFieldAssign{
		CoordLat:             0,
		CoordLon:             0,
		LayerBaseIdMapOption: make(map[uuid.UUID]types.GeoFieldAssignLayerBaseOption),
		LayerDataIdMapOption: make(map[uuid.UUID]types.GeoFieldAssignLayerDataOption),
		Srid:                 3857,
		Zoom:                 2,
		ZoomMax:              20,
		ZoomMin:              0,
	}
}
func GetLayersBaseMap() map[uuid.UUID]types.GeoLayerBase {
	access_mx.RLock()
	defer access_mx.RUnlock()
	return layerBaseIdMap
}

func Load_tx(ctx context.Context, tx pgx.Tx) error {
	access_mx.Lock()
	defer access_mx.Unlock()

	if err := loadLayersBase_tx(ctx, tx); err != nil {
		return err
	}
	if err := loadFieldAssign_tx(ctx, tx); err != nil {
		return err
	}
	return nil
}

func loadFieldAssign_tx(ctx context.Context, tx pgx.Tx) error {

	var loadBaseOptions = func(fieldId uuid.UUID) error {
		rows, err := tx.Query(ctx, `
			SELECT layer_base_id, hidden
			FROM instance_geo.field_assign_layer_base
			WHERE field_id = $1
			ORDER BY position ASC
		`, fieldId)
		if err != nil {
			return err
		}
		defer rows.Close()

		fa := fieldIdMapAssign[fieldId]
		for rows.Next() {
			var layerBaseId uuid.UUID
			var opt types.GeoFieldAssignLayerBaseOption
			if err := rows.Scan(&layerBaseId, &opt.Hidden); err != nil {
				return err
			}
			fa.LayerBaseIdsOrdered = append(fa.LayerBaseIdsOrdered, layerBaseId)
			fa.LayerBaseIdMapOption[layerBaseId] = opt
		}
		fieldIdMapAssign[fieldId] = fa
		return nil
	}
	var loadDataOptions = func(fieldId uuid.UUID) error {
		rows, err := tx.Query(ctx, `
			SELECT layer_data_id, zoom_max, zoom_min
			FROM instance_geo.field_assign_layer_data
			WHERE layer_data_id IN (
				SELECT id
				FROM app.field_map_layer_data
				WHERE field_id = $1
			)
		`, fieldId)
		if err != nil {
			return err
		}
		defer rows.Close()

		fa := fieldIdMapAssign[fieldId]
		for rows.Next() {
			var layerDataId uuid.UUID
			var opt types.GeoFieldAssignLayerDataOption
			if err := rows.Scan(&layerDataId, &opt.ZoomMax, &opt.ZoomMin); err != nil {
				return err
			}
			fa.LayerDataIdMapOption[layerDataId] = opt
		}
		fieldIdMapAssign[fieldId] = fa
		return nil
	}

	rows, err := tx.Query(ctx, `
		SELECT field_id, coord_lat, coord_lon, srid, zoom, zoom_max, zoom_min
		FROM instance_geo.field_assign
	`)
	if err != nil {
		return err
	}
	defer rows.Close()

	fieldIdMapAssign = make(map[uuid.UUID]types.GeoFieldAssign)
	for rows.Next() {
		var fieldId uuid.UUID
		var fa types.GeoFieldAssign
		if err := rows.Scan(&fieldId, &fa.CoordLat, &fa.CoordLon, &fa.Srid, &fa.Zoom, &fa.ZoomMax, &fa.ZoomMin); err != nil {
			return err
		}
		fa.LayerBaseIdsOrdered = make([]uuid.UUID, 0)
		fa.LayerBaseIdMapOption = make(map[uuid.UUID]types.GeoFieldAssignLayerBaseOption)
		fa.LayerDataIdMapOption = make(map[uuid.UUID]types.GeoFieldAssignLayerDataOption)
		fieldIdMapAssign[fieldId] = fa
	}
	rows.Close()

	for fieldId := range fieldIdMapAssign {
		if err := loadBaseOptions(fieldId); err != nil {
			return err
		}
		if err := loadDataOptions(fieldId); err != nil {
			return err
		}
	}
	return nil
}

func loadLayersBase_tx(ctx context.Context, tx pgx.Tx) error {

	rows, err := tx.Query(ctx, `
		SELECT id, name, parameters, srid, url
		FROM instance_geo.layer_base
		ORDER BY name ASC
	`)
	if err != nil {
		return err
	}
	defer rows.Close()

	layerBaseIdMap = make(map[uuid.UUID]types.GeoLayerBase)
	urlsImageSrc := make([]string, 0)
	for rows.Next() {
		var l types.GeoLayerBase
		if err := rows.Scan(&l.Id, &l.Name, &l.Parameters, &l.Srid, &l.Url); err != nil {
			return err
		}
		layerBaseIdMap[l.Id] = l

		if !slices.Contains(urlsImageSrc, l.Url) {
			urlsImageSrc = append(urlsImageSrc, l.Url)
		}
	}
	cache_csp.SetImgSrcGeoLayersBase(urlsImageSrc)
	return nil
}
