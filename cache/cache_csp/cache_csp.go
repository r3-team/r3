package cache_csp

import (
	"fmt"
	"strings"
	"sync"
)

/*
	# scripts-src
	* unsafe-inline
	  * required for vue templates, executed at runtime
	* unsafe-eval
	  * required for frontend functions, loaded from application authors - might be addressable by JS functions being served by webserver via custom handler
	  * required for ECharts at least in one context
	# img-src
	* data:
	  * required for icons loaded as base64 encoded text values
	* blob:
	  * required for images pasted from clipboard into richtext inputs
	* URLS:
	  * required for image sources for base layers in map fields
	# style-src
	* unsafe-inline
	  * required for HTML PDF generation, with styles loaded from application data
	  * required for vue-color library - probably possible to replace
	# frame-ancestors
	* we generally allow r3 to be loaded as iframe, for accessing forms in other apps or in itself - if relevant, could be defined by instance config
	# frame-src
	* required for iframe fields to load arbitrary resources, not something we could easily make configurable
	# connect-src
	* we allow r3 to load external sources for OpenID authentication - might be possible to adjust this automatically, based on known provider URLs
*/

var (
	access_mx sync.RWMutex
	cspLine   = "" // full line of current Content Security Policy

	// connect sources
	srcsConnectDefault = []string{"'self'", "*"}

	// image sources
	srcsImgDefault       = []string{"'self'", "data:", "blob:"}
	srcsImgGeoLayersBase = make([]string, 0)

	// script sources
	srcsScriptDefault = []string{"'self'", "'unsafe-eval'", "'unsafe-inline'"}

	// style sources
	srcsStyleDefault = []string{"'self'", "'unsafe-inline'"}
)

func Get() string {
	access_mx.RLock()
	defer access_mx.RUnlock()
	return cspLine
}

func SetImgSrcGeoLayersBase(urls []string) {
	access_mx.Lock()
	defer access_mx.Unlock()

	srcsImgGeoLayersBase = urls
	reload()
}

func init() {
	access_mx.Lock()
	defer access_mx.Unlock()
	reload()
}

func reload() {
	cspLine = fmt.Sprintf("default-src 'self'; connect-src %s; script-src %s; style-src %s; img-src %s; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors *; frame-src *",
		strings.Join(srcsConnectDefault, " "),
		strings.Join(srcsScriptDefault, " "),
		strings.Join(srcsStyleDefault, " "),
		strings.Join(append(srcsImgDefault, srcsImgGeoLayersBase...), " "))
}
