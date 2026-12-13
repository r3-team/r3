package www

import (
	"bytes"
	"fmt"
	"net/http"
	"r3/cache/cache_csp"
	"r3/cache/cache_http"
	"r3/config"
	"r3/log"
	"strconv"
	"strings"
)

type modifyWriter struct {
	header     http.Header
	buf        bytes.Buffer
	statusCode int
}

func (w *modifyWriter) Header() http.Header         { return w.header }
func (w *modifyWriter) WriteHeader(code int)        { w.statusCode = code }
func (w *modifyWriter) Write(b []byte) (int, error) { return w.buf.Write(b) }

func Handler(fs http.FileSystem) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		modifyFile := false
		modifyFileContent := ""
		switch r.URL.Path {
		case "/", "/index.html":
			// main document receives CSP and no-cache directives
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Content-Security-Policy", cache_csp.Get())
			modifyFile = true
			modifyFileContent = "text/html; charset=utf-8"
		case "/scripts.js", "/worker.js":
			modifyFile = true
			modifyFileContent = "application/javascript"
		}

		// headers for all static files
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("X-Content-Type-Options", "nosniff")

		if !modifyFile {
			// regular file, return from file system
			http.FileServer(fs).ServeHTTP(w, r)
			return
		}

		// file is to be modified
		body, cacheHit := cache_http.GetBody(r.URL.Path)
		if !cacheHit {
			// serve file into separate writer for modification
			mw := &modifyWriter{
				header:     make(http.Header),
				statusCode: http.StatusOK,
			}
			http.FileServer(fs).ServeHTTP(mw, r)

			body = mw.buf.Bytes()
			if mw.statusCode == http.StatusOK {
				// apply placeholders
				body = bytes.ReplaceAll(body, []byte("REPLACE_BY_BUILD"), []byte(fmt.Sprintf("%d", config.GetAppVersion().Build)))
				cache_http.SetBody(r.URL.Path, body)
			}
		}

		// copy headers, but recalculate Content-Length after modification
		dst := w.Header()
		for k, _ := range dst {
			// equal fold also finds "content-length" or "CONTENT-LENGTH"
			if strings.EqualFold(k, "Content-Length") {
				delete(dst, k)
			}
		}
		dst.Set("Content-Length", strconv.Itoa(len(body)))
		if modifyFileContent != "" {
			dst.Set("Content-Type", modifyFileContent)
		}
		w.WriteHeader(http.StatusOK)

		// if HEAD, only return headers, not body itself
		if r.Method != http.MethodHead && len(body) > 0 {
			if _, err := w.Write(body); err != nil {
				log.Error(log.ContextServer, fmt.Sprintf("failed to handle static file request for '%s'", r.URL.Path), err)
			}
		}
	})
}
