// service worker
// updated when build number changes
// attempts to fulfill from cache first, if not possible, gets resource from network
const versionBuild = new URL(self.location).searchParams.get('build');
const appCacheName = versionBuild; // new worker has new cache
const appCacheBase = [
	'/',
	'/index.html',
	`/scripts.js?build=${versionBuild}`,
	`/styles.css?build=${versionBuild}`,
	`/websocket.js?build=${versionBuild}`
];
const appCacheModuleFileRegex = /schema\.json\?module_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const responseFailedFetch = new Response('No network access, no cache available', {
	status: 503,
	headers: { 'Content-Type': 'text/plain' }
});

self.addEventListener('install', event => {
	// fetch and cache base resources, then immediately activate new worker
	event.waitUntil(
		caches.open(appCacheName)
			.then(cache => cache.addAll(appCacheBase))
			.then(() => self.skipWaiting())
	);
});
self.addEventListener('activate', event => {
	// remove old caches
	event.waitUntil(
		caches.keys().then(cacheNames => {
			return Promise.all(
				cacheNames
					.filter(name => name !== appCacheName)
					.map(name => caches.delete(name))
			);
		})
	);
});

self.addEventListener('fetch', event => {

	// service worker cannot handle POST
	// it also breaks POST progress (on things like uploads) if worker attempts to handle POST
	if (event.request.method === 'POST')
		return;

	const request = event.request;
	const url = new URL(request.url);

	// only deal with supported schemes (http/https), skip schemes such as 'chrome-extension://'
	if (url.protocol !== 'http:' && url.protocol !== 'https:')
		return;

	// skip service worker cache for non-static resources
	// InstallEvent/addRoutes would be a better solution as it can skip the worker entirely for certain routes
	//  at the moment (2026-02-04) only Chromium v123+ supports it so we cannot use it
	if (url.pathname.includes('/doc/download/') || url.pathname.includes('/csv/download/'))
		return;

	// for main document, fetch from network first - if network fails, deliver from cache as base resource
	if (request.method === 'GET' && request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
		return event.respondWith(fetch(request)
			.then(res => { return res; })
			.catch(() => {
				return caches.open(appCacheName).then(cache => {
					return cache.match(request).then(res => { return res || responseFailedFetch; });
				})
			})
		);
	}

	// respond with cached resource or fetch it first
	event.respondWith(
		caches.open(appCacheName).then(cache => {
			return cache.match(request).then(res => {
				return res || fetch(request).then(res => {
					if (res.status === 200) {
						// special case: module schema cache (as in 'schema.json?module_id=36954b7c-807f-4a29-988c-f3945172da71&date=1702894325')
						// if new one comes in, existing versions are deleted
						const rgxMatches = appCacheModuleFileRegex.exec(request.url);
						if (rgxMatches !== null && rgxMatches.length === 2) {
							cache.matchAll().then(response => {
								response.forEach((element, index, array) => {
									if (element.url.includes(`schema.json?module_id=${rgxMatches[1]}`))
										cache.delete(element.url);
								});
							});
						}

						// add fetched resource to cache
						cache.put(request, res.clone());
					}
					return res;
				});
			});
		})
	);
});
