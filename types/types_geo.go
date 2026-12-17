package types

import (
	"encoding/json"

	"github.com/gofrs/uuid/v5"
)

type GeoSrid int64

// assigned settings for map field within an instance
// includes which base layers are shown, default zoom, start coordinates, and so on
type GeoFieldAssign struct {
	CoordLat             float64                                     `json:"coordLat"` // start coordinates
	CoordLon             float64                                     `json:"coordLon"` // start coordinates
	LayerBaseIdsOrdered  []uuid.UUID                                 `json:"layerBaseIdsOrdered"`
	LayerBaseIdMapOption map[uuid.UUID]GeoFieldAssignLayerBaseOption `json:"layerBaseIdMapOption"` // options for available base layers (includes only base layers that are to be shown)
	LayerDataIdMapOption map[uuid.UUID]GeoFieldAssignLayerDataOption `json:"layerDataIdMapOption"` // options for available data layers (includes all data layers for map field)
	Srid                 int64                                       `json:"srid"`                 // map view SRID
	Zoom                 float64                                     `json:"zoom"`                 // default zoom level
	ZoomMax              float64                                     `json:"zoomMax"`              // max. zoom level, highest value is dependent on map resolution, 20 is a good default for street level maps
	ZoomMin              float64                                     `json:"zoomMin"`              // min. zoom level, 0 is lowest value
}
type GeoFieldAssignLayerBaseOption struct {
	Hidden bool `json:"hidden"` // hidden by default
}
type GeoFieldAssignLayerDataOption struct { // used for both defaults (assigned to data layer in instance, as well as user options)
	Hidden  bool    `json:"hidden"`
	ZoomMax float64 `json:"zoomMax"` // max. zoom level at which to show data layer (ex. hiding country borders when zooming in)
	ZoomMin float64 `json:"zoomMin"` // min. zoom level at which to show data layer (ex. showing trees only when zooming into a street)
}

// GeoJSON exchange format for sending/retrieving geo data to/from PostGIS
type GeoJson struct {
	Type     string `json:"type"` // "feature"
	Geometry struct {
		Type        string `json:"type"`        // 'Point', 'Polygon', ...
		Coordinates []any  `json:"coordinates"` // depending on type, can be float array, but also deep, multi-level float arrays
	} `json:"geometry"`
	Properties struct {
		Srid GeoSrid `json:"srid"` // while GeoJSON is standardized to use SRID 4326, we include this information to transform coordinates to desired SRID in DB
	} `json:"properties"`
}

// definition of a base layer within an instance
type GeoLayerBase struct {
	Id         uuid.UUID       `json:"id"`
	Name       string          `json:"name"`       // internal name
	Parameters json.RawMessage `json:"parameters"` // getter parameters to attach to URL (such as 'transparent=true' or 'format=image/png')
	Srid       int64           `json:"srid"`       // SRID (identifier, like 4326) for the chosen CRS (coordinate reference system, like 'WGS 84') for the layer
	Url        string          `json:"url"`        // main URL for WMS provider
}
