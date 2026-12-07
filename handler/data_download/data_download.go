package data_download

import (
	"context"
	"mime"
	"net/http"
	"path"
	"path/filepath"
	"r3/bruteforce"
	"r3/config"
	"r3/data"
	"r3/handler"
	"r3/login/login_auth"
	"strings"
	"time"
)

func Handler(w http.ResponseWriter, r *http.Request) {

	if blocked := bruteforce.Check(r); blocked {
		handler.AbortRequestNoLog(w, handler.ErrBruteforceBlock)
		return
	}

	// get authentication token
	token, err := handler.ReadGetterFromUrl(r, "token")
	if err != nil {
		handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrGeneral)
		return
	}

	ctx, ctxCanc := context.WithTimeout(context.Background(),
		time.Duration(int64(config.GetUint64("dbTimeoutDataWs")))*time.Second)

	defer ctxCanc()

	// authenticate via token
	login, err := login_auth.Token(ctx, token)
	if err != nil {
		handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrAuthFailed)
		bruteforce.BadAttempt(r)
		return
	}

	// parse other getters
	attributeId, err := handler.ReadUuidGetterFromUrl(r, "attribute_id")
	if err != nil {
		handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrGeneral)
		return
	}
	fileId, err := handler.ReadUuidGetterFromUrl(r, "file_id")
	if err != nil {
		handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrGeneral)
		return
	}

	// check file access privilege
	if err := data.MayAccessFile(login.Id, attributeId); err != nil {
		handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrUnauthorized)
		return
	}

	// version is only required, if a specific file version is requested
	// if not set, open the latest one
	version, err := handler.ReadInt64GetterFromUrl(r, "version")
	if err != nil {
		version = -1
	}
	if version == -1 {
		version, err = data.FileGetLatestVersion(fileId)
		if err != nil {
			handler.AbortRequest(w, handler.ContextDataDownload, err, handler.ErrGeneral)
			return
		}
	}

	// get content type by extension if possible
	// only types that cannot execute script in the app origin are served inline
	// everything else (HTML, SVG, XML, unknown) is forced to download
	ctype := mime.TypeByExtension(filepath.Ext(path.Base(r.URL.Path)))
	if !isInlineSafe(ctype) {
		ctype = "application/octet-stream"
		w.Header().Set("Content-Disposition", "attachment")
	}
	w.Header().Set("Content-Type", ctype)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeFile(w, r, data.GetFilePathVersion(fileId, version))
}

func isInlineSafe(ctype string) bool {
	mediaType, _, err := mime.ParseMediaType(ctype)
	if err != nil {
		return false
	}
	switch {
	case mediaType == "image/svg+xml":
		return false
	case strings.HasPrefix(mediaType, "image/"),
		strings.HasPrefix(mediaType, "audio/"),
		strings.HasPrefix(mediaType, "video/"),
		mediaType == "application/pdf",
		mediaType == "text/plain":
		return true
	}
	return false
}
