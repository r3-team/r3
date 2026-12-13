package cache_http

import (
	"sync"
)

var (
	access_mx   sync.RWMutex
	pathMapBody = make(map[string][]byte)
)

// get cached HTTP file as well as whether cache hit was successful
func GetBody(path string) ([]byte, bool) {
	access_mx.RLock()
	defer access_mx.RUnlock()

	body, exists := pathMapBody[path]
	if exists {
		return body, true
	}
	return nil, false
}

func SetBody(path string, body []byte) {
	access_mx.Lock()
	defer access_mx.Unlock()

	pathMapBody[path] = body
}
