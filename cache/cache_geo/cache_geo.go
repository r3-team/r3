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
		CoordLat:           0,
		CoordLon:           0,
		LayerBaseIds:       make([]uuid.UUID, 0),
		LayerBaseIdsHidden: make([]uuid.UUID, 0),
		Srid:               3857,
		Zoom:               2,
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

	rows, err := tx.Query(ctx, `
		SELECT field_id, coord_lat, coord_lon, srid, zoom, ARRAY(
			SELECT layer_base_id
			FROM instance_geo.field_assign_layer_base
			WHERE field_id = fa.field_id
			ORDER BY position ASC
		),ARRAY(
			SELECT layer_base_id
			FROM instance_geo.field_assign_layer_base
			WHERE field_id = fa.field_id
			AND   hidden   = true
			ORDER BY position ASC
		)
		FROM instance_geo.field_assign AS fa
		LIMIT 1
	`)
	if err != nil {
		return err
	}
	defer rows.Close()

	fieldIdMapAssign = make(map[uuid.UUID]types.GeoFieldAssign)
	for rows.Next() {
		var id uuid.UUID
		var fa types.GeoFieldAssign
		if err := rows.Scan(&id, &fa.CoordLat, &fa.CoordLon, &fa.Srid, &fa.Zoom, &fa.LayerBaseIds, &fa.LayerBaseIdsHidden); err != nil {
			return err
		}
		fieldIdMapAssign[id] = fa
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
