/**
 * 地图瓦片缓存 Service Worker
 * 用于缓存天地图瓦片，减少 API 调用
 */

// 缓存版本号，更新时需要修改
const CACHE_VERSION = 'map-tiles-v1';

// 缓存名称
const CACHE_NAME = `${CACHE_VERSION}-tianditu`;

// 需要缓存的地图瓦片域名
const TILE_DOMAINS = [
  't0.tianditu.gov.cn',
  't1.tianditu.gov.cn',
  't2.tianditu.gov.cn',
  't3.tianditu.gov.cn',
  't4.tianditu.gov.cn',
  't5.tianditu.gov.cn',
  't6.tianditu.gov.cn',
  't7.tianditu.gov.cn',
];

// 缓存策略配置
const CACHE_CONFIG = {
  // 缓存过期时间（毫秒）- 7天
  maxAge: 7 * 24 * 60 * 60 * 1000,
  // 最大缓存数量
  maxEntries: 2000,
  // 网络请求超时时间
  networkTimeout: 5000,
};

// 判断是否是地图瓦片请求
function isMapTileRequest(url) {
  try {
    const urlObj = new URL(url);
    return TILE_DOMAINS.some(domain => urlObj.hostname === domain);
  } catch {
    return false;
  }
}

// 清理过期缓存
async function cleanExpiredCache() {
  const cache = await caches.open(CACHE_NAME);
  const keys = await cache.keys();
  
  const now = Date.now();
  let deletedCount = 0;

  // 如果缓存数量超过限制，删除最旧的
  if (keys.length > CACHE_CONFIG.maxEntries) {
    const toDelete = keys.length - CACHE_CONFIG.maxEntries;
    for (let i = 0; i < toDelete; i++) {
      await cache.delete(keys[i]);
      deletedCount++;
    }
  }

  if (deletedCount > 0) {
    console.log(`[MapCache] 清理了 ${deletedCount} 个过期缓存`);
  }
}

// 安装事件
self.addEventListener('install', (event) => {
  console.log('[MapCache] Service Worker 安装中...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(() => {
      console.log('[MapCache] 缓存已打开:', CACHE_NAME);
      return self.skipWaiting();
    })
  );
});

// 激活事件
self.addEventListener('activate', (event) => {
  console.log('[MapCache] Service Worker 激活中...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      // 删除旧版本的缓存
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('map-tiles-') && name !== CACHE_NAME)
          .map((name) => {
            console.log('[MapCache] 删除旧缓存:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      return cleanExpiredCache();
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// 请求拦截
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = request.url;

  // 只处理地图瓦片请求
  if (!isMapTileRequest(url)) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // 1. 先尝试从缓存获取
      const cachedResponse = await cache.match(request);
      if (cachedResponse) {
        // 缓存命中，在后台更新缓存
        event.waitUntil(
          fetchAndCache(request, cache, true)
        );
        return cachedResponse;
      }

      // 2. 缓存未命中，从网络获取
      return fetchAndCache(request, cache, false);
    })()
  );
});

// 从网络获取并缓存
async function fetchAndCache(request, cache, isBackgroundUpdate) {
  try {
    // 创建带有超时的请求
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CACHE_CONFIG.networkTimeout);

    const networkResponse = await fetch(request.url, {
      method: 'GET',
      signal: controller.signal,
      headers: request.headers,
    });

    clearTimeout(timeoutId);

    // 检查响应是否有效
    if (networkResponse.ok) {
      // 克隆响应（因为响应只能被读取一次）
      const responseToCache = networkResponse.clone();
      
      // 添加缓存时间戳
      const headers = new Headers(responseToCache.headers);
      headers.set('sw-cache-time', Date.now().toString());
      
      // 缓存响应
      await cache.put(request, new Response(await responseToCache.arrayBuffer(), {
        status: responseToCache.status,
        statusText: responseToCache.statusText,
        headers: headers,
      }));

      if (!isBackgroundUpdate) {
        console.log('[MapCache] 已缓存:', request.url.substring(0, 80) + '...');
      }
    }

    return networkResponse;
  } catch (error) {
    // 网络请求失败
    if (isBackgroundUpdate) {
      // 后台更新失败，忽略
      return new Response('', { status: 408, statusText: 'Request Timeout' });
    }

    // 尝试返回缓存（即使过期）
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      console.log('[MapCache] 网络失败，使用缓存:', request.url.substring(0, 60) + '...');
      return cachedResponse;
    }

    // 完全失败，返回错误
    console.error('[MapCache] 请求失败:', request.url.substring(0, 60) + '...');
    return new Response('Map tile unavailable', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// 消息处理 - 用于手动清理缓存
self.addEventListener('message', (event) => {
  if (event.data === 'clearMapCache') {
    event.waitUntil(
      caches.delete(CACHE_NAME).then(() => {
        console.log('[MapCache] 缓存已清理');
        return caches.open(CACHE_NAME);
      })
    );
  }
  
  if (event.data === 'getCacheStats') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const keys = await cache.keys();
        // 发送缓存统计信息
        const clients = await self.clients.matchAll();
        clients.forEach((client) => {
          client.postMessage({
            type: 'cacheStats',
            count: keys.length,
          });
        });
      })()
    );
  }
});
