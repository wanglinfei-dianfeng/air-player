/**
 * 地图瓦片缓存管理工具
 * 使用 Service Worker + Cache API 实现地图瓦片的深度缓存
 */

// 缓存配置
const SW_URL = '/sw-map-cache.js';
const SW_SCOPE = '/';

// 天地图 API Key
const TIANDITU_KEY = '982612cd77e8a943e11353625ac48e9e';

// 瓦片图层类型
export type TileLayerType = 'img' | 'vec' | 'ter' | 'cia' | 'cva' | 'cta';

// 瓦片图层配置
export const TILE_LAYERS: Record<string, { name: string; layer: string; description: string }> = {
  img: { name: '卫星影像', layer: 'img_w', description: '天地图卫星影像底图' },
  cia: { name: '影像注记', layer: 'cia_w', description: '天地图卫星影像注记（中文地名）' },
  vec: { name: '矢量地图', layer: 'vec_w', description: '天地图矢量底图（显示边界）' },
  cva: { name: '矢量注记', layer: 'cva_w', description: '天地图矢量注记（中文地名）' },
};

// 缓存状态
export interface CacheStatus {
  isSupported: boolean;
  isRegistered: boolean;
  cacheCount: number;
  lastUpdate: number | null;
}

// 预加载进度
export interface PreloadProgress {
  total: number;
  loaded: number;
  failed: number;
  currentZoom: number;
  status: 'idle' | 'loading' | 'completed' | 'cancelled';
}

// 预加载进度回调
type PreloadProgressCallback = (progress: PreloadProgress) => void;

// 单例模式
let registration: ServiceWorkerRegistration | null = null;
let cacheCount = 0;
let preloadAbortController: AbortController | null = null;

/**
 * 检查 Service Worker 是否受支持
 */
export function isServiceWorkerSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

/**
 * 注册地图缓存 Service Worker
 */
export async function registerMapCacheServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) {
    console.warn('[MapCache] Service Worker 不受支持');
    return null;
  }

  try {
    // 注册 Service Worker
    registration = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
    
    console.log('[MapCache] Service Worker 注册成功:', registration.scope);
    
    // 监听更新
    registration.addEventListener('updatefound', () => {
      const newWorker = registration?.installing;
      if (newWorker) {
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('[MapCache] Service Worker 已更新');
          }
        });
      }
    });

    // 监听消息
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'cacheStats') {
        cacheCount = event.data.count;
      }
    });

    return registration;
  } catch (error) {
    console.error('[MapCache] Service Worker 注册失败:', error);
    return null;
  }
}

/**
 * 注销地图缓存 Service Worker
 */
export async function unregisterMapCacheServiceWorker(): Promise<boolean> {
  if (!registration) {
    return false;
  }

  try {
    const result = await registration.unregister();
    registration = null;
    console.log('[MapCache] Service Worker 已注销');
    return result;
  } catch (error) {
    console.error('[MapCache] Service Worker 注销失败:', error);
    return false;
  }
}

/**
 * 清理地图瓦片缓存
 */
export async function clearMapCache(): Promise<boolean> {
  if (!isServiceWorkerSupported() || !navigator.serviceWorker.controller) {
    // 如果 Service Worker 未运行，直接清理 Cache API
    try {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(name => name.startsWith('map-tiles-'))
          .map(name => caches.delete(name))
      );
      console.log('[MapCache] 缓存已清理（直接模式）');
      return true;
    } catch (error) {
      console.error('[MapCache] 缓存清理失败:', error);
      return false;
    }
  }

  // 通过 Service Worker 清理缓存
  navigator.serviceWorker.controller.postMessage('clearMapCache');
  console.log('[MapCache] 已发送缓存清理请求');
  return true;
}

/**
 * 获取缓存统计信息
 */
export async function getCacheStats(): Promise<{ count: number; size: number }> {
  if (!isServiceWorkerSupported()) {
    return { count: 0, size: 0 };
  }

  try {
    const cacheNames = await caches.keys();
    const mapCacheNames = cacheNames.filter(name => name.startsWith('map-tiles-'));
    
    let totalCount = 0;
    let totalSize = 0;

    for (const name of mapCacheNames) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      totalCount += keys.length;
      
      // 尝试估算缓存大小
      for (const request of keys) {
        const response = await cache.match(request);
        if (response) {
          const blob = await response.blob();
          totalSize += blob.size;
        }
      }
    }

    return { count: totalCount, size: totalSize };
  } catch (error) {
    console.error('[MapCache] 获取缓存统计失败:', error);
    return { count: 0, size: 0 };
  }
}

/**
 * 获取缓存状态
 */
export async function getCacheStatus(): Promise<CacheStatus> {
  const isSupported = isServiceWorkerSupported();
  
  if (!isSupported) {
    return {
      isSupported: false,
      isRegistered: false,
      cacheCount: 0,
      lastUpdate: null,
    };
  }

  const stats = await getCacheStats();
  
  return {
    isSupported: true,
    isRegistered: !!registration || !!navigator.serviceWorker.controller,
    cacheCount: stats.count,
    lastUpdate: null,
  };
}

/**
 * 获取中国区域在指定缩放级别下的瓦片范围
 */
export function getChinaTileRange(zoom: number): { minX: number; maxX: number; minY: number; maxY: number } {
  // Web Mercator 坐标系下中国大致范围
  // 经度: 73° - 135°
  // 纬度: 4° - 53°
  
  // 计算 Web Mercator 瓦片坐标
  const n = Math.pow(2, zoom);
  
  // 经度转瓦片 X 坐标
  const lonToTileX = (lon: number) => Math.floor((lon + 180) / 360 * n);
  
  // 纬度转瓦片 Y 坐标
  const latToTileY = (lat: number) => {
    const latRad = lat * Math.PI / 180;
    return Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  };
  
  // 中国范围（稍微扩展边界）
  const minX = Math.max(0, lonToTileX(70) - 1);
  const maxX = Math.min(n - 1, lonToTileX(138) + 1);
  const minY = Math.max(0, latToTileY(56) - 1);
  const maxY = Math.min(n - 1, latToTileY(2) + 1);
  
  return { minX, maxX, minY, maxY };
}

/**
 * 计算指定缩放级别的瓦片总数
 */
export function calculateTileCount(zoom: number, layerCount: number = 4): number {
  const range = getChinaTileRange(zoom);
  const tilesPerLayer = (range.maxX - range.minX + 1) * (range.maxY - range.minY + 1);
  return tilesPerLayer * layerCount;
}

/**
 * 获取瓦片 URL
 */
function getTileUrl(layer: string, x: number, y: number, z: number, subdomain: number): string {
  return `https://t${subdomain}.tianditu.gov.cn/${layer}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer.replace('_w', '')}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL=${x}&TILEROW=${y}&TILEMATRIX=${z}&tk=${TIANDITU_KEY}`;
}

/**
 * 预加载县区级别地图瓦片
 * @param maxZoom 最大缩放级别（默认10，可到12显示县区名）
 * @param layers 需要预加载的图层
 * @param onProgress 进度回调
 */
export async function preloadCountyLevelTiles(
  maxZoom: number = 10,
  layers: TileLayerType[] = ['vec', 'cva'], // 默认只加载矢量和注记
  onProgress?: PreloadProgressCallback
): Promise<PreloadProgress> {
  const minZoom = 3; // 从3级开始预加载
  
  // 初始化进度
  const progress: PreloadProgress = {
    total: 0,
    loaded: 0,
    failed: 0,
    currentZoom: minZoom,
    status: 'loading',
  };

  // 计算总瓦片数
  for (let z = minZoom; z <= maxZoom; z++) {
    progress.total += calculateTileCount(z, layers.length);
  }

  // 创建 AbortController 用于取消
  preloadAbortController = new AbortController();
  const { signal } = preloadAbortController;

  // 打开缓存
  const cache = await caches.open('map-tiles-v1-tianditu');

  try {
    // 逐级加载
    for (let z = minZoom; z <= maxZoom && !signal.aborted; z++) {
      progress.currentZoom = z;
      const range = getChinaTileRange(z);
      
      // 遍历该级别的所有瓦片
      for (let x = range.minX; x <= range.maxX && !signal.aborted; x++) {
        for (let y = range.minY; y <= range.maxY && !signal.aborted; y++) {
          // 遍历所有图层
          for (const layerType of layers) {
            if (signal.aborted) break;
            
            const layer = TILE_LAYERS[layerType]?.layer || 'vec_w';
            const subdomain = (x + y) % 8;
            const url = getTileUrl(layer, x, y, z, subdomain);
            
            // 检查是否已缓存
            const cached = await cache.match(url);
            if (cached) {
              progress.loaded++;
              continue;
            }

            try {
              // 发起请求
              const response = await fetch(url, { signal });
              
              if (response.ok) {
                // 缓存瓦片
                const responseToCache = response.clone();
                await cache.put(url, responseToCache);
                progress.loaded++;
              } else {
                progress.failed++;
              }
            } catch (error) {
              if ((error as Error).name === 'AbortError') {
                progress.status = 'cancelled';
                break;
              }
              progress.failed++;
            }

            // 每10个瓦片回调一次进度
            if ((progress.loaded + progress.failed) % 10 === 0 && onProgress) {
              onProgress({ ...progress });
            }
          }
        }
      }
      
      // 每级完成后回调进度
      if (onProgress) {
        onProgress({ ...progress });
      }
    }

    progress.status = signal.aborted ? 'cancelled' : 'completed';
  } catch (error) {
    console.error('[MapCache] 预加载失败:', error);
    progress.status = 'cancelled';
  }

  if (onProgress) {
    onProgress({ ...progress });
  }

  return progress;
}

/**
 * 取消预加载
 */
export function cancelPreload(): void {
  if (preloadAbortController) {
    preloadAbortController.abort();
    preloadAbortController = null;
  }
}

/**
 * 预加载常用地图瓦片（简化版，兼容旧接口）
 */
export async function preloadMapTiles(zoomLevels: number[] = [3, 4, 5]): Promise<void> {
  const maxZoom = Math.max(...zoomLevels);
  await preloadCountyLevelTiles(maxZoom, ['vec', 'cva']);
}

/**
 * 格式化缓存大小
 */
export function formatCacheSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  } else if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  } else {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}

/**
 * 格式化瓦片数量
 */
export function formatTileCount(count: number): string {
  if (count < 1000) {
    return count.toString();
  } else if (count < 10000) {
    return `${(count / 1000).toFixed(1)}K`;
  } else if (count < 1000000) {
    return `${(count / 10000).toFixed(1)}万`;
  } else {
    return `${(count / 1000000).toFixed(2)}M`;
  }
}

/**
 * 获取预加载预估信息
 */
export function getPreloadEstimate(maxZoom: number = 10): {
  totalTiles: number;
  estimatedSize: string;
  zoomLevels: { zoom: number; tiles: number }[];
} {
  const layers = ['vec', 'cva']; // 矢量底图 + 注记
  const zoomLevels: { zoom: number; tiles: number }[] = [];
  let totalTiles = 0;
  
  for (let z = 3; z <= maxZoom; z++) {
    const tiles = calculateTileCount(z, layers.length);
    zoomLevels.push({ zoom: z, tiles });
    totalTiles += tiles;
  }
  
  // 估算大小（矢量瓦片约 5-15KB 每个）
  const estimatedBytes = totalTiles * 10 * 1024; // 平均 10KB
  
  return {
    totalTiles,
    estimatedSize: formatCacheSize(estimatedBytes),
    zoomLevels,
  };
}

// 导出默认对象（先赋值给变量以符合 ESLint 规则）
const mapCacheUtils = {
  isServiceWorkerSupported,
  registerMapCacheServiceWorker,
  unregisterMapCacheServiceWorker,
  clearMapCache,
  getCacheStats,
  getCacheStatus,
  preloadMapTiles,
  preloadCountyLevelTiles,
  cancelPreload,
  getChinaTileRange,
  calculateTileCount,
  formatCacheSize,
  formatTileCount,
  getPreloadEstimate,
  TILE_LAYERS,
};

export default mapCacheUtils;
