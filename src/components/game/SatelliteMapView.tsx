'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap, Popup, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { GameState, Route, Airport } from '@/types/game';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, Maximize2, Route as RouteIcon, Plane, Database, Trash2, Download, X, Star } from 'lucide-react';
import { CHINESE_CITIES, getCityTier, getCityUnlockCost, getCityBaseIncome, ChineseCity } from '@/constants/chinaCities';
import { 
  registerMapCacheServiceWorker, 
  getCacheStats, 
  clearMapCache, 
  formatCacheSize,
  formatTileCount,
  isServiceWorkerSupported,
  preloadCountyLevelTiles,
  cancelPreload,
  getPreloadEstimate,
  PreloadProgress,
} from '@/utils/mapCache';
import 'leaflet/dist/leaflet.css';

// 删除默认的Leaflet图标，使用自定义图标
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// 天地图 API Key
const TIANDITU_KEY = '982612cd77e8a943e11353625ac48e9e';

// 地图点击事件处理组件
function MapClickHandler({ isHubMode, onMapClick }: { isHubMode: boolean; onMapClick: (e: L.LeafletMouseEvent) => void }) {
  const map = useMap();
  
  useEffect(() => {
    if (isHubMode) {
      map.on('click', onMapClick);
      return () => {
        map.off('click', onMapClick);
      };
    }
  }, [map, isHubMode, onMapClick]);
  
  return null;
}

interface MapViewProps {
  gameState: GameState;
  onAirportClick: (airportId: string) => void;
  onOpenRoutePanel: () => void;
  onAircraftClick?: (routeId: string, fromCity: string, toCity: string) => void;
  onBuildAirport?: (cityId: string) => void;
  onBuildHubAirport?: (latitude: number, longitude: number) => void;
  sceneryImages?: Record<string, string>;
  // 自定义航线颜色
  routeColors?: {
    passenger_trunk: string;
    passenger_regional: string;
    passenger_international: string;
    cargo_trunk: string;
    cargo_regional: string;
    cargo_international: string;
  };
  boundaryColors?: {
    passenger_trunk: string;
    passenger_regional: string;
    passenger_international: string;
    cargo_trunk: string;
    cargo_regional: string;
    cargo_international: string;
  };
}

// 机场经纬度数据（真实坐标）
const AIRPORT_COORDINATES: Record<string, { lng: number; lat: number }> = {
  // 中国机场
  'airport-bjs': { lng: 116.4, lat: 39.9 },   // 北京
  'airport-pvg': { lng: 121.5, lat: 31.2 },   // 上海
  'airport-can': { lng: 113.3, lat: 23.1 },   // 广州
  'airport-szx': { lng: 113.9, lat: 22.5 },   // 深圳
  'airport-ctu': { lng: 103.9, lat: 30.6 },   // 成都
  'airport-ckg': { lng: 106.5, lat: 29.6 },   // 重庆
  'airport-wuh': { lng: 114.3, lat: 30.5 },   // 武汉
  'airport-kmg': { lng: 102.7, lat: 25.0 },   // 昆明
  'airport-xiy': { lng: 108.9, lat: 34.3 },   // 西安
  'airport-hgh': { lng: 120.2, lat: 30.3 },   // 杭州
  'airport-nkg': { lng: 118.8, lat: 32.1 },   // 南京
  'airport-tao': { lng: 120.4, lat: 36.1 },   // 青岛
  'airport-dlc': { lng: 121.6, lat: 38.9 },   // 大连
  'airport-she': { lng: 123.4, lat: 41.8 },   // 沈阳
  'airport-syw': { lng: 109.5, lat: 18.3 },   // 三亚
  'airport-xmn': { lng: 118.1, lat: 24.5 },   // 厦门
  'airport-csx': { lng: 112.9, lat: 28.2 },   // 长沙
  
  // 更多中国机场
  'airport-hak': { lng: 110.5, lat: 20.0 },   // 海口
  'airport-tsn': { lng: 117.3, lat: 39.1 },   // 天津
  'airport-hrb': { lng: 125.7, lat: 45.6 },   // 哈尔滨
  'airport-cgq': { lng: 125.7, lat: 43.9 },   // 长春
  'airport-urc': { lng: 87.5, lat: 43.9 },    // 乌鲁木齐
  'airport-lhw': { lng: 103.6, lat: 36.5 },   // 兰州
  'airport-xnn': { lng: 101.8, lat: 36.5 },   // 西宁
  'airport-inc': { lng: 106.4, lat: 38.3 },   // 银川
  'airport-het': { lng: 111.8, lat: 40.8 },   // 呼和浩特
  'airport-lxa': { lng: 91.0, lat: 29.3 },    // 拉萨
  'airport-kwe': { lng: 106.8, lat: 26.5 },   // 贵阳
  'airport-nng': { lng: 108.0, lat: 22.6 },   // 南宁
  'airport-foc': { lng: 119.7, lat: 25.9 },   // 福州
  'airport-khn': { lng: 115.9, lat: 28.8 },   // 南昌
  'airport-hfe': { lng: 117.0, lat: 31.8 },   // 合肥
  'airport-cgo': { lng: 113.8, lat: 34.5 },   // 郑州
  'airport-tyn': { lng: 112.6, lat: 37.8 },   // 太原
  'airport-sjw': { lng: 114.7, lat: 38.3 },   // 石家庄
  'airport-tna': { lng: 117.2, lat: 36.7 },   // 济南
  'airport-ynt': { lng: 120.9, lat: 37.4 },   // 烟台
  'airport-wnz': { lng: 120.6, lat: 27.9 },   // 温州
  'airport-ngb': { lng: 121.5, lat: 29.8 },   // 宁波
  'airport-zuh': { lng: 113.4, lat: 22.0 },   // 珠海
  'airport-kwl': { lng: 110.3, lat: 25.2 },   // 桂林
  
  // 亚洲其他机场
  'airport-hnd': { lng: 139.8, lat: 35.8 },   // 东京
  'airport-icn': { lng: 126.5, lat: 37.5 },   // 首尔
  'airport-sin': { lng: 103.8, lat: 1.4 },    // 新加坡
  'airport-hkg': { lng: 113.9, lat: 22.3 },   // 香港
  'airport-tpe': { lng: 121.6, lat: 25.0 },   // 台北
  'airport-bkk': { lng: 100.5, lat: 13.7 },   // 曼谷
  'airport-kul': { lng: 101.7, lat: 3.1 },    // 吉隆坡
  'airport-del': { lng: 77.1, lat: 28.6 },    // 德里
  'airport-kix': { lng: 135.4, lat: 34.4 },   // 大阪
  'airport-ngo': { lng: 136.8, lat: 34.9 },   // 名古屋
  'airport-mnl': { lng: 121.0, lat: 14.5 },   // 马尼拉
  'airport-cgk': { lng: 106.7, lat: -6.1 },   // 雅加达
  'airport-han': { lng: 105.8, lat: 21.2 },   // 河内
  'airport-sgn': { lng: 106.7, lat: 10.8 },   // 胡志明市
  'airport-rgn': { lng: 96.1, lat: 16.9 },    // 仰光
  'airport-ccu': { lng: 88.4, lat: 22.7 },    // 加尔各答
  'airport-bom': { lng: 72.9, lat: 19.1 },    // 孟买
  
  // 中东机场
  'airport-dxb': { lng: 55.4, lat: 25.3 },    // 迪拜
  'airport-jed': { lng: 39.2, lat: 21.7 },    // 吉达
  
  // 欧洲机场
  'airport-lhr': { lng: -0.5, lat: 51.5 },    // 伦敦
  'airport-cdg': { lng: 2.4, lat: 48.9 },     // 巴黎
  'airport-fra': { lng: 8.6, lat: 50.0 },     // 法兰克福
  'airport-ams': { lng: 4.8, lat: 52.4 },     // 阿姆斯特丹
  'airport-mad': { lng: -3.7, lat: 40.4 },    // 马德里
  'airport-fco': { lng: 12.5, lat: 41.9 },    // 罗马
  'airport-ist': { lng: 28.8, lat: 41.3 },    // 伊斯坦布尔
  'airport-svo': { lng: 37.4, lat: 55.9 },    // 莫斯科
  'airport-led': { lng: 30.3, lat: 59.8 },    // 圣彼得堡
  'airport-zrh': { lng: 8.5, lat: 47.5 },     // 苏黎世
  'airport-vie': { lng: 16.6, lat: 48.1 },    // 维也纳
  'airport-ath': { lng: 23.9, lat: 37.9 },    // 雅典
  'airport-bcn': { lng: 2.1, lat: 41.3 },     // 巴塞罗那
  'airport-lis': { lng: -9.1, lat: 38.8 },    // 里斯本
  'airport-muc': { lng: 11.8, lat: 48.4 },    // 慕尼黑
  'airport-cph': { lng: 12.6, lat: 55.6 },    // 哥本哈根
  'airport-arn': { lng: 17.9, lat: 59.6 },    // 斯德哥尔摩
  'airport-hel': { lng: 24.9, lat: 60.3 },    // 赫尔辛基
  
  // 北美机场
  'airport-jfk': { lng: -74.0, lat: 40.6 },   // 纽约
  'airport-lax': { lng: -118.4, lat: 33.9 },  // 洛杉矶
  'airport-ord': { lng: -87.9, lat: 41.9 },   // 芝加哥
  'airport-sfo': { lng: -122.4, lat: 37.6 },  // 旧金山
  'airport-yvr': { lng: -123.1, lat: 49.3 },  // 温哥华
  'airport-yyz': { lng: -79.6, lat: 43.7 },   // 多伦多
  'airport-mia': { lng: -80.3, lat: 25.8 },   // 迈阿密
  'airport-sea': { lng: -122.3, lat: 47.4 },  // 西雅图
  'airport-dfw': { lng: -97.0, lat: 32.9 },   // 达拉斯
  'airport-atl': { lng: -84.4, lat: 33.6 },   // 亚特兰大
  'airport-bos': { lng: -71.0, lat: 42.4 },   // 波士顿
  'airport-iad': { lng: -77.5, lat: 38.9 },   // 华盛顿
  'airport-mex': { lng: -99.1, lat: 19.4 },   // 墨西哥城
  'airport-lim': { lng: -77.0, lat: -12.0 },  // 利马
  'airport-scl': { lng: -70.8, lat: -33.4 },  // 圣地亚哥
  
  // 大洋洲机场
  'airport-syd': { lng: 151.2, lat: -33.9 },  // 悉尼
  'airport-mel': { lng: 144.9, lat: -37.8 },  // 墨尔本
  'airport-akl': { lng: 174.8, lat: -36.9 },  // 奥克兰
  
  // 南美机场
  'airport-gru': { lng: -46.6, lat: -23.6 },  // 圣保罗
  'airport-eze': { lng: -58.4, lat: -34.6 },  // 布宜诺斯艾利斯
  
  // 非洲机场
  'airport-jnb': { lng: 28.2, lat: -26.2 },   // 约翰内斯堡
  'airport-cai': { lng: 31.4, lat: 30.0 },    // 开罗
};

// 获取机场的经纬度坐标
const getAirportLatLng = (airport: Airport): [number, number] => {
  // 优先从预设坐标表查找
  const coords = AIRPORT_COORDINATES[airport.id];
  if (coords) {
    return [coords.lat, coords.lng]; // Leaflet使用 [lat, lng] 格式
  }
  // 如果预设坐标表没有，从机场数据本身的 latitude/longitude 字段获取
  if (airport.latitude !== undefined && airport.longitude !== undefined) {
    return [airport.latitude, airport.longitude];
  }
  // 最后使用 position 字段反推坐标（兼容旧数据）
  if (airport.position) {
    const lat = 90 - (airport.position.y * 180 / 60);
    const lng = airport.position.x * 360 / 100 - 180;
    return [lat, lng];
  }
  return [35, 105]; // 默认返回中国中部
};

// 航线颜色配置
const ROUTE_COLORS = {
  passenger_trunk: '#3b82f6',
  passenger_regional: '#60a5fa',
  passenger_international: '#8b5cf6',
  cargo_trunk: '#f97316',
  cargo_regional: '#fb923c',
  cargo_international: '#ef4444',
};

// 边界线模式下的航线颜色（深蓝底色配明亮航线）
const ROUTE_COLORS_BOUNDARY = {
  passenger_trunk: '#00e5ff',        // 明亮青色 - 客运干线
  passenger_regional: '#4fc3f7',     // 浅蓝色 - 客运支线
  passenger_international: '#e040fb', // 亮紫色 - 国际客运
  cargo_trunk: '#ffc107',            // 明亮黄色 - 货运干线
  cargo_regional: '#ffab00',         // 橙黄色 - 货运支线
  cargo_international: '#ff6b6b',    // 珊瑚红 - 国际货运
};

// 获取航线类型
const getRouteType = (route: Route, airports: Airport[]): { category: 'passenger' | 'cargo'; tier: 'trunk' | 'regional' | 'international' } => {
  const fromAirport = airports.find(a => a.id === route.fromAirportId);
  const toAirport = airports.find(a => a.id === route.toAirportId);
  
  const isInternational = fromAirport?.country !== toAirport?.country;
  
  let tier: 'trunk' | 'regional' | 'international' = 'regional';
  if (isInternational) {
    tier = 'international';
  } else if (route.distance > 1500 || fromAirport?.tier === 'hub' || toAirport?.tier === 'hub') {
    tier = 'trunk';
  }
  
  const category: 'passenger' | 'cargo' = route.passengerPrice > route.cargoPrice * 50 ? 'passenger' : 'cargo';
  
  return { category, tier };
};

type RouteColorKey = 'passenger_trunk' | 'passenger_regional' | 'passenger_international' | 'cargo_trunk' | 'cargo_regional' | 'cargo_international';

type RouteColorsType = {
  passenger_trunk: string;
  passenger_regional: string;
  passenger_international: string;
  cargo_trunk: string;
  cargo_regional: string;
  cargo_international: string;
};

const getRouteColor = (
  category: 'passenger' | 'cargo', 
  tier: 'trunk' | 'regional' | 'international', 
  isBoundaryMode: boolean = false,
  customColors?: RouteColorsType,
  customBoundaryColors?: RouteColorsType
): string => {
  const colorKey = `${category}_${tier}` as RouteColorKey;
  if (isBoundaryMode) {
    if (customBoundaryColors) {
      return customBoundaryColors[colorKey] || ROUTE_COLORS_BOUNDARY.passenger_regional;
    }
    return ROUTE_COLORS_BOUNDARY[colorKey] || ROUTE_COLORS_BOUNDARY.passenger_regional;
  }
  if (customColors) {
    return customColors[colorKey] || ROUTE_COLORS.passenger_regional;
  }
  return ROUTE_COLORS[colorKey] || ROUTE_COLORS.passenger_regional;
};

// 判断机场是否应该显示名称（默认全部不显示，只有用户明确开启才显示）
const shouldShowAirportName = (airport: Airport): boolean => {
  // 只有用户明确设置为 true 时才显示
  return airport.showNameOnMap === true;
};

// 创建机场图标 - 固定大小不随缩放变化，默认不显示名称
const createAirportIcon = (unlocked: boolean, isHub: boolean) => {
  const color = unlocked ? '#22c55e' : '#f87171';
  const borderColor = unlocked ? '#16a34a' : '#ef4444';
  
  const html = `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
      ${isHub && unlocked ? `
        <div style="
          position: absolute;
          width: 24px;
          height: 24px;
          border: 2px solid #facc15;
          border-radius: 50%;
          animation-name: pulse;
          animation-duration: 2s;
          animation-iteration-count: infinite;
          top: -4px;
          left: -4px;
        "></div>
      ` : ''}
      <div style="
        width: 12px;
        height: 12px;
        background-color: ${color};
        border: 2px solid ${borderColor};
        border-radius: 50%;
        box-shadow: 0 2px 8px ${color}80;
        transition: transform 0.2s;
      "></div>
    </div>
  `;
  
  return L.divIcon({
    html: html,
    className: 'airport-marker',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
};

// 创建城市图标 - 用于中国城市显示
const createCityIcon = (hasAirport: boolean, isCapital: boolean, cityName: string, showName: boolean = false) => {
  // 已解锁机场的城市用绿色，未解锁的城市用红色
  const color = hasAirport ? '#22c55e' : '#ef4444';
  const borderColor = hasAirport ? '#16a34a' : '#dc2626';
  const size = isCapital ? 8 : 6;
  
  const html = `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="
        width: ${size}px;
        height: ${size}px;
        background-color: ${color};
        border: 1.5px solid ${borderColor};
        border-radius: 50%;
        box-shadow: 0 1px 4px ${color}60;
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.2s;
      " onmouseenter="this.style.transform='scale(1.5)'; this.style.boxShadow='0 2px 8px ${color}'" onmouseleave="this.style.transform='scale(1)'; this.style.boxShadow='0 1px 4px ${color}60'"></div>
      ${showName ? `
        <div style="
          position: absolute;
          top: ${size + 2}px;
          white-space: nowrap;
          font-size: 9px;
          font-weight: ${hasAirport ? 'bold' : '500'};
          color: ${hasAirport ? '#1e3a8a' : '#dc2626'};
          background-color: rgba(255,255,255,0.95);
          padding: 1px 3px;
          border-radius: 2px;
          text-shadow: 0 0 2px white;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        ">${cityName}</div>
      ` : ''}
    </div>
  `;
  
  return L.divIcon({
    html: html,
    className: 'city-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

// 创建飞机图标
const createAircraftIcon = (angle: number) => {
  return L.divIcon({
    html: `<div style="font-size: 16px; transform: rotate(${angle}deg); filter: drop-shadow(2px 2px 2px rgba(0,0,0,0.3));">✈️</div>`,
    className: 'aircraft-marker',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
};

// 地图控制器组件
function MapController({ zoom, center }: { zoom: number; center?: [number, number] }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.setView(center, zoom);
    } else {
      map.setZoom(zoom);
    }
  }, [map, zoom, center]);
  
  return null;
}

// 航线路径数据类型
interface RoutePathData {
  id: string;
  positions: [number, number][];
  color: string;
  unlocked: boolean;
  fromAirport: Airport;
  toAirport: Airport;
}

// 飞行动画组件
function FlyingAircraftLayer({ 
  routes, 
  airports, 
  routePaths,
  onAircraftClick 
}: { 
  routes: Route[]; 
  airports: Airport[];
  routePaths: Array<{
    id: string;
    positions: [number, number][];
    color: string;
    unlocked: boolean;
    fromAirport: Airport;
    toAirport: Airport;
  }>;
  onAircraftClick?: (routeId: string, fromCity: string, toCity: string) => void;
}) {
  // 使用 ref 存储每个飞机的状态，避免跳跃
  const aircraftStatesRef = useRef<Record<string, { 
    progress: number; 
    direction: 'forward' | 'backward';
  }>>({});
  
  const [aircraftData, setAircraftData] = useState<Array<{
    routeId: string;
    position: [number, number];
    angle: number;
  }>>([]);

  // 计算飞机位置 - 沿弧线路径插值
  const calculateAircraftPosition = useCallback((
    routeId: string, 
    progress: number, 
    direction: 'forward' | 'backward'
  ): { position: [number, number]; angle: number } => {
    // 找到对应的航线路径
    const routePath = routePaths.find(rp => rp.id === routeId);
    if (!routePath || routePath.positions.length < 2) {
      return { position: [0, 0], angle: 0 };
    }

    const positions = routePath.positions;
    const numPoints = positions.length;
    
    // 根据方向计算索引
    // forward: 0 -> numPoints-1
    // backward: numPoints-1 -> 0
    let currentIndex: number;
    let nextIndex: number;
    let localProgress: number;
    
    if (direction === 'forward') {
      // 从起点到终点
      const totalProgress = progress * (numPoints - 1);
      currentIndex = Math.floor(totalProgress);
      nextIndex = Math.min(currentIndex + 1, numPoints - 1);
      localProgress = totalProgress - currentIndex;
    } else {
      // 从终点到起点
      const totalProgress = progress * (numPoints - 1);
      currentIndex = numPoints - 1 - Math.floor(totalProgress);
      nextIndex = Math.max(currentIndex - 1, 0);
      localProgress = totalProgress - Math.floor(totalProgress);
    }
    
    // 插值计算位置
    const currentPos = positions[currentIndex];
    const nextPos = positions[nextIndex];
    
    const lat = currentPos[0] + (nextPos[0] - currentPos[0]) * localProgress;
    const lng = currentPos[1] + (nextPos[1] - currentPos[1]) * localProgress;
    
    // 计算角度（沿路径切线方向）
    const dLat = nextPos[0] - currentPos[0];
    const dLng = nextPos[1] - currentPos[1];
    const baseAngle = Math.atan2(dLng, dLat) * 180 / Math.PI;
    
    return { position: [lat, lng], angle: baseAngle };
  }, [routePaths]);

  // 根据距离计算动画速度增量
  // 基准：600公里 = 1小时 = 60秒游戏时间
  // 飞机往返一次需要 2 * 飞行时间
  // 每帧更新间隔50ms，所以每秒更新20次
  // speedIncrement = 1 / (飞行秒数 * 20)
  const calculateSpeedIncrement = useCallback((distanceKm: number): number => {
    const flightHours = distanceKm / 600; // 600km/h基准速度
    const flightSeconds = flightHours * 60; // 游戏中1小时=60秒
    const totalFrames = flightSeconds * 20; // 每秒20帧
    return 1 / Math.max(totalFrames, 20); // 最少20帧完成一次飞行
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const activeRoutes = routes.filter(r => r.unlocked && r.aircraftId);

      const newAircraftData = activeRoutes.map(route => {
        // 获取或初始化状态
        if (!aircraftStatesRef.current[route.id]) {
          aircraftStatesRef.current[route.id] = {
            progress: Math.random() * 0.3, // 随机初始位置
            direction: 'forward',
          };
        }
        
        const state = aircraftStatesRef.current[route.id];
        
        // 根据距离计算速度增量
        const speedIncrement = calculateSpeedIncrement(route.distance);
        
        // 更新进度
        let newProgress = state.progress + speedIncrement;
        let newDirection = state.direction;
        
        // 当到达终点时，切换方向并保持连续性
        if (newProgress >= 1) {
          newProgress = 0; // 重置进度
          newDirection = state.direction === 'forward' ? 'backward' : 'forward';
        }
        
        // 更新状态
        aircraftStatesRef.current[route.id] = {
          progress: newProgress,
          direction: newDirection,
        };
        
        const { position, angle } = calculateAircraftPosition(route.id, newProgress, newDirection);
        
        return {
          routeId: route.id,
          position,
          angle,
        };
      });
      
      setAircraftData(newAircraftData);
    }, 50);

    return () => clearInterval(interval);
  }, [routes, calculateAircraftPosition, calculateSpeedIncrement]);

  const handleAircraftClick = useCallback((routeId: string) => {
    const route = routes.find(r => r.id === routeId);
    if (!route) return;
    
    const fromAirport = airports.find(a => a.id === route.fromAirportId);
    const toAirport = airports.find(a => a.id === route.toAirportId);
    
    if (fromAirport && toAirport && onAircraftClick) {
      onAircraftClick(routeId, fromAirport.city, toAirport.city);
    }
  }, [routes, airports, onAircraftClick]);

  return (
    <>
      {aircraftData.map(aircraft => (
        <Marker
          key={aircraft.routeId}
          position={aircraft.position}
          icon={createAircraftIcon(aircraft.angle)}
          eventHandlers={{
            click: () => handleAircraftClick(aircraft.routeId),
          }}
        />
      ))}
    </>
  );
}

// 主地图组件
export default function SatelliteMapView({
  gameState,
  onAirportClick,
  onOpenRoutePanel,
  onAircraftClick,
  onBuildAirport,
  onBuildHubAirport,
  sceneryImages = {},
  routeColors: customRouteColors,
  boundaryColors: customBoundaryColors,
}: MapViewProps) {
  const [zoom, setZoom] = useState(3);
  const [center, setCenter] = useState<[number, number]>([35, 100]);
  const [mapMode, setMapMode] = useState<'satellite' | 'boundary'>('satellite'); // 地图模式：卫星/边界线
  const mapRef = useRef<L.Map | null>(null);
  
  // 超级枢纽机场建设模式
  const [isHubMode, setIsHubMode] = useState(false);
  const [hubPosition, setHubPosition] = useState<{ latitude: number; longitude: number } | null>(null);

  // 地图缓存状态
  const [cacheStats, setCacheStats] = useState<{ count: number; size: number }>({ count: 0, size: 0 });
  const [showCacheInfo, setShowCacheInfo] = useState(false);
  
  // 预加载状态
  const [preloadProgress, setPreloadProgress] = useState<PreloadProgress | null>(null);
  const [showPreloadPanel, setShowPreloadPanel] = useState(false);
  const [preloadEstimate, setPreloadEstimate] = useState<ReturnType<typeof getPreloadEstimate> | null>(null);

  // 注册 Service Worker 并获取缓存统计
  useEffect(() => {
    if (isServiceWorkerSupported()) {
      registerMapCacheServiceWorker().then(() => {
        // 注册成功后获取缓存统计
        getCacheStats().then(stats => {
          setCacheStats(stats);
        });
      });
    }
    // 获取预加载预估
    setPreloadEstimate(getPreloadEstimate(10));
  }, []);

  // 清理缓存
  const handleClearCache = useCallback(async () => {
    await clearMapCache();
    setCacheStats({ count: 0, size: 0 });
    setShowCacheInfo(false);
  }, []);

  // 刷新缓存统计
  const refreshCacheStats = useCallback(async () => {
    const stats = await getCacheStats();
    setCacheStats(stats);
  }, []);

  // 开始预加载
  const handleStartPreload = useCallback(async (maxZoom: number = 10) => {
    setPreloadProgress({
      total: 0,
      loaded: 0,
      failed: 0,
      currentZoom: 3,
      status: 'loading',
    });
    setShowPreloadPanel(true);
    
    try {
      const result = await preloadCountyLevelTiles(maxZoom, ['vec', 'cva'], (progress) => {
        setPreloadProgress({ ...progress });
      });
      
      if (result.status === 'completed') {
        // 刷新缓存统计
        const stats = await getCacheStats();
        setCacheStats(stats);
      }
    } catch (error) {
      console.error('预加载失败:', error);
    }
  }, []);

  // 取消预加载
  const handleCancelPreload = useCallback(() => {
    cancelPreload();
    setPreloadProgress(prev => prev ? { ...prev, status: 'cancelled' } : null);
  }, []);

  const unlockedRoutes = gameState.routes.filter(r => r.unlocked).length;
  const activeRoutes = gameState.routes.filter(r => r.unlocked && r.aircraftId).length;
  const unlockedAirports = gameState.airports.filter(a => a.unlocked).length;
  const totalAirports = gameState.airports.length;

  // 已解锁的机场城市ID（包括预设城市和用户新建城市）
  const unlockedCityIds = useMemo(() => {
    const cityIds = new Set<string>();
    gameState.airports.filter(a => a.unlocked).forEach(airport => {
      // 方式1：通过预设的airportId匹配
      const cityById = CHINESE_CITIES.find(c => c.airportId === airport.id);
      if (cityById) {
        cityIds.add(cityById.id);
      } else {
        // 方式2：通过城市名称匹配（用于用户新建的机场）
        const cityByName = CHINESE_CITIES.find(c => c.name === airport.city);
        if (cityByName) {
          cityIds.add(cityByName.id);
        }
      }
    });
    return cityIds;
  }, [gameState.airports]);

  // 用户新建的非预设机场（不在CHINESE_CITIES中预设的）
  const customAirports = useMemo(() => {
    return gameState.airports.filter(airport => {
      if (!airport.unlocked) return false;
      // 检查是否是预设机场
      const isPreset = CHINESE_CITIES.some(c => 
        c.airportId === airport.id || c.name === airport.city
      );
      return !isPreset;
    });
  }, [gameState.airports]);

  // 检查城市是否有机场（已解锁）
  const isCityUnlocked = useCallback((cityId: string) => {
    return unlockedCityIds.has(cityId);
  }, [unlockedCityIds]);

  // 缩放控制
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev + 1, 18));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev - 1, 2));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(3);
    setCenter([35, 100]);
  }, []);

  // 处理城市点击（建设机场）
  const handleCityClick = useCallback((city: ChineseCity) => {
    // 如果处于枢纽机场建设模式，不处理城市点击
    if (isHubMode) return;
    
    if (isCityUnlocked(city.id)) {
      // 如果已有机场，打开机场面板
      if (city.airportId) {
        onAirportClick(city.airportId);
      }
    } else {
      // 如果没有机场，触发建设机场
      if (onBuildAirport) {
        onBuildAirport(city.id);
      }
    }
  }, [isCityUnlocked, onAirportClick, onBuildAirport, isHubMode]);

  // 检查是否可以建设超级枢纽机场
  const canBuildHub = gameState.playerLevel >= 200 && !gameState.airports.some(a => a.isSuperHub);

  // 处理地图点击（建设枢纽机场模式）
  const handleMapClick = useCallback((e: L.LeafletMouseEvent) => {
    if (!isHubMode || !onBuildHubAirport) return;
    
    const { lat, lng } = e.latlng;
    setHubPosition({ latitude: lat, longitude: lng });
    onBuildHubAirport(lat, lng);
    setIsHubMode(false);
  }, [isHubMode, onBuildHubAirport]);

  // 航线路径数据
  const routePaths = useMemo(() => {
    const isBoundaryMode = mapMode === 'boundary';
    
    // 统计每对机场之间的航线数量和索引
    const routeCountMap = new Map<string, number>();
    const routeIndexMap = new Map<string, number>();
    
    // 先统计每对机场之间的航线总数
    gameState.routes.forEach(route => {
      const key = [route.fromAirportId, route.toAirportId].sort().join('-');
      routeCountMap.set(key, (routeCountMap.get(key) || 0) + 1);
    });
    
    // 为每条航线分配索引（按route在数组中的顺序）
    gameState.routes.forEach(route => {
      const key = [route.fromAirportId, route.toAirportId].sort().join('-');
      const currentCount = routeIndexMap.get(key) || 0;
      routeIndexMap.set(route.id, currentCount);
      routeIndexMap.set(key, currentCount + 1);
    });
    
    return gameState.routes.map(route => {
      const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
      if (!fromAirport || !toAirport) return null;

      const { category, tier } = getRouteType(route, gameState.airports);
      const routeColor = getRouteColor(category, tier, isBoundaryMode, customRouteColors, customBoundaryColors);

      const fromLatLng = getAirportLatLng(fromAirport);
      const toLatLng = getAirportLatLng(toAirport);
      
      // 获取该航线的索引（同一对机场之间的第几条）
      const key = [route.fromAirportId, route.toAirportId].sort().join('-');
      const totalRoutes = routeCountMap.get(key) || 1;
      const routeIndex = routeIndexMap.get(route.id) || 0;
      
      // 第一条航线用直线，后续航线用弧线
      let positions: [number, number][];
      if (totalRoutes <= 1 || routeIndex === 0) {
        // 直线
        positions = [fromLatLng, toLatLng];
      } else {
        // 弧线：在中点添加偏移的控制点
        const midLat = (fromLatLng[0] + toLatLng[0]) / 2;
        const midLng = (fromLatLng[1] + toLatLng[1]) / 2;
        
        // 计算航线方向的垂直方向（用于偏移）
        const dLng = toLatLng[1] - fromLatLng[1];
        const dLat = toLatLng[0] - fromLatLng[0];
        const distance = Math.sqrt(dLng * dLng + dLat * dLat);
        
        // 偏移量：根据航线索引交替向上/向下偏移，偏移量递增
        const offsetDirection = routeIndex % 2 === 1 ? 1 : -1; // 奇数向上，偶数向下
        const offsetMagnitude = Math.ceil(routeIndex / 2) * (distance * 0.12); // 每条增加12%的距离偏移
        
        // 垂直方向单位向量（顺时针旋转90度）
        const perpLng = -dLat / distance;
        const perpLat = dLng / distance;
        
        // 控制点位置
        const controlLat = midLat + perpLat * offsetMagnitude * offsetDirection;
        const controlLng = midLng + perpLng * offsetMagnitude * offsetDirection;
        
        // 生成弧线上的多个点（贝塞尔曲线采样）
        const numPoints = 24;
        positions = [];
        for (let i = 0; i <= numPoints; i++) {
          const t = i / numPoints;
          // 二次贝塞尔曲线公式
          const lat = (1 - t) * (1 - t) * fromLatLng[0] + 2 * (1 - t) * t * controlLat + t * t * toLatLng[0];
          const lng = (1 - t) * (1 - t) * fromLatLng[1] + 2 * (1 - t) * t * controlLng + t * t * toLatLng[1];
          positions.push([lat, lng]);
        }
      }

      return {
        id: route.id,
        positions,
        color: route.unlocked ? routeColor : (isBoundaryMode ? '#666666' : '#cbd5e1'),
        unlocked: route.unlocked,
        fromAirport,
        toAirport,
      };
    }).filter(Boolean);
  }, [gameState.routes, gameState.airports, mapMode]);

  // 中国城市数据（过滤到中国范围）
  const chineseCitiesInBounds = useMemo(() => {
    return CHINESE_CITIES.filter(city => {
      // 只显示中国范围的城市
      return city.longitude >= 73 && city.longitude <= 135 &&
             city.latitude >= 4 && city.latitude <= 53;
    });
  }, []);

  return (
    <div className={`relative w-full h-full rounded-2xl overflow-hidden shadow-2xl ${mapMode === 'boundary' ? 'bg-[#001f3f]' : ''}`}>
      {/* Leaflet 地图 */}
      <MapContainer
        ref={(map) => { mapRef.current = map; }}
        center={center}
        zoom={zoom}
        minZoom={2}
        maxZoom={18}
        className="w-full h-full"
        style={{ background: mapMode === 'boundary' ? '#001f3f' : '#0f172a' }}
        zoomControl={false}
        attributionControl={false}
      >
        {/* 根据地图模式切换底图 */}
        {mapMode === 'satellite' ? (
          <>
            {/* 天地图卫星影像底图 */}
            <TileLayer
              url={`https://t{s}.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL={x}&TILEROW={y}&TILEMATRIX={z}&tk=${TIANDITU_KEY}`}
              maxZoom={18}
              minZoom={1}
              tileSize={256}
              subdomains={['0', '1', '2', '3', '4', '5', '6', '7']}
            />
            {/* 天地图卫星影像注记层（中文地名标注） */}
            <TileLayer
              url={`https://t{s}.tianditu.gov.cn/cia_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cia&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL={x}&TILEROW={y}&TILEMATRIX={z}&tk=${TIANDITU_KEY}`}
              maxZoom={18}
              minZoom={1}
              tileSize={256}
              subdomains={['0', '1', '2', '3', '4', '5', '6', '7']}
            />
          </>
        ) : (
          <>
            {/* 天地图矢量底图（显示省市边界）- 深蓝色主题 */}
            <TileLayer
              url={`https://t{s}.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL={x}&TILEROW={y}&TILEMATRIX={z}&tk=${TIANDITU_KEY}`}
              maxZoom={18}
              minZoom={1}
              tileSize={256}
              subdomains={['0', '1', '2', '3', '4', '5', '6', '7']}
              className="boundary-tile-layer"
            />
            {/* 天地图矢量注记层（中文地名标注） */}
            <TileLayer
              url={`https://t{s}.tianditu.gov.cn/cva_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cva&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL={x}&TILEROW={y}&TILEMATRIX={z}&tk=${TIANDITU_KEY}`}
              maxZoom={18}
              minZoom={1}
              tileSize={256}
              subdomains={['0', '1', '2', '3', '4', '5', '6', '7']}
              className="boundary-tile-layer"
            />
          </>
        )}
        
        {/* 地图控制器 */}
        <MapController zoom={zoom} center={center} />
        
        {/* 地图点击事件处理（超级枢纽机场建设模式） */}
        <MapClickHandler isHubMode={isHubMode} onMapClick={handleMapClick} />
        
        {/* 航线 */}
        {routePaths.map(route => route && (
          <React.Fragment key={route.id}>
            <Polyline
              positions={route.positions as [number, number][]}
              pathOptions={{
                color: route.color,
                weight: route.unlocked 
                  ? (mapMode === 'boundary' ? 3.5 : 2) 
                  : (mapMode === 'boundary' ? 2 : 1),
                opacity: route.unlocked 
                  ? (mapMode === 'boundary' ? 1 : 0.8) 
                  : 0.4,
                dashArray: route.unlocked ? undefined : '5, 5',
              }}
            />
            {/* 航线标签已移除 - 机场名称显示由用户在商店面板中控制 */}
          </React.Fragment>
        ))}
        
        {/* 机场标记 */}
        {gameState.airports.map(airport => {
          const position = getAirportLatLng(airport);
          return (
            <Marker
              key={airport.id}
              position={position}
              icon={createAirportIcon(airport.unlocked, airport.tier === 'hub')}
              eventHandlers={{
                click: () => onAirportClick(airport.id),
              }}
            >
              <Tooltip 
                key={`tooltip-${airport.id}-${airport.showNameOnMap}`}
                direction="top" 
                offset={[0, -10]} 
                opacity={0.95}
                permanent={shouldShowAirportName(airport)}
              >
                <div className="text-xs">
                  <div className="font-bold text-sm">{airport.name}</div>
                  <div className="text-gray-500 text-xs">{airport.city}</div>
                  {airport.isSuperHub && <div className="text-yellow-500 text-xs font-bold">⭐ 超级枢纽机场</div>}
                  {airport.tier === 'hub' && !airport.isSuperHub && <div className="text-yellow-600 text-xs">🌟 枢纽机场</div>}
                </div>
              </Tooltip>
            </Marker>
          );
        })}
        
        {/* 非预设机场城市标记（用户新建的机场） */}
        {zoom >= 4 && customAirports.map(airport => {
          const position = getAirportLatLng(airport);
          // 使用绿色标记表示已解锁的用户新建机场
          return (
            <Marker
              key={`custom-${airport.id}`}
              position={position}
              icon={createCityIcon(true, false, airport.city, true)}
              eventHandlers={{
                click: () => onAirportClick(airport.id),
              }}
            >
              <Tooltip 
                direction="top" 
                offset={[0, -10]} 
                opacity={0.95}
                permanent={false}
              >
                <div className="text-xs">
                  <div className="font-bold text-sm">{airport.city}</div>
                  <div className="text-gray-600">{airport.name}</div>
                  <div className="text-green-600 mt-1">基础收入: +{airport.baseIncome}/秒</div>
                </div>
              </Tooltip>
            </Marker>
          );
        })}
        
        {/* 中国城市标记 */}
        {zoom >= 4 && chineseCitiesInBounds.map(city => {
          const hasAirport = isCityUnlocked(city.id) || city.hasAirport;
          const showName = hasAirport || zoom >= 6;
          const position: [number, number] = [city.latitude, city.longitude];
          const unlockCost = getCityUnlockCost(city);
          const baseIncome = getCityBaseIncome(city);
          const tier = getCityTier(city);
          
          return (
            <Marker
              key={city.id}
              position={position}
              icon={createCityIcon(hasAirport, city.isCapital, city.name, showName)}
              eventHandlers={{
                click: () => handleCityClick(city),
              }}
            >
              <Tooltip 
                direction="top" 
                offset={[0, -10]} 
                opacity={0.95}
                permanent={false}
              >
                <div className="text-xs">
                  <div className="font-bold text-sm">{city.name}</div>
                  <div className="text-gray-600">{city.province} · {tier === 'hub' ? '枢纽' : tier === 'trunk' ? '干线' : '支线'}</div>
                  {!hasAirport && (
                    <div className="text-orange-600 mt-1">建设费用: {unlockCost} 💰</div>
                  )}
                  {hasAirport && (
                    <div className="text-green-600 mt-1">基础收入: +{baseIncome}/秒</div>
                  )}
                </div>
              </Tooltip>
            </Marker>
          );
        })}
        
        {/* 飞行动画 */}
        <FlyingAircraftLayer 
          routes={gameState.routes} 
          routePaths={routePaths.filter(Boolean) as RoutePathData[]}
          airports={gameState.airports}
          onAircraftClick={onAircraftClick}
        />
      </MapContainer>

      {/* 控制按钮 */}
      <div className="absolute top-2 left-2 md:top-4 md:left-4 z-[1000] flex flex-col gap-1 md:gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-white/90 hover:bg-white shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2"
          onClick={handleZoomIn}
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-white/90 hover:bg-white shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2"
          onClick={handleZoomOut}
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-white/90 hover:bg-white shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2"
          onClick={handleReset}
        >
          <Maximize2 className="w-4 h-4" />
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className={`shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2 ${mapMode === 'boundary' ? 'bg-green-500 text-white hover:bg-green-600' : 'bg-white/90 hover:bg-white'}`}
          onClick={() => setMapMode(mapMode === 'satellite' ? 'boundary' : 'satellite')}
          title={mapMode === 'satellite' ? '切换到边界线模式' : '切换到卫星影像模式'}
        >
          <RouteIcon className="w-4 h-4" />
        </Button>
        {/* 缓存状态按钮 */}
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-white/90 hover:bg-white shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2 relative"
          onClick={() => {
            setShowCacheInfo(!showCacheInfo);
            refreshCacheStats();
          }}
          title="地图缓存状态"
        >
          <Database className="w-4 h-4" />
          {cacheStats.count > 0 && (
            <span className="absolute -top-1 -right-1 bg-green-500 text-white text-[10px] px-1 rounded-full min-w-[16px] text-center">
              {cacheStats.count > 99 ? '99+' : cacheStats.count}
            </span>
          )}
        </Button>
        {/* 超级枢纽机场建设按钮 */}
        {gameState.playerLevel >= 200 && onBuildHubAirport && (
          <>
            {canBuildHub ? (
              <Button 
                variant="outline" 
                size="sm" 
                className={`shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2 ${isHubMode ? 'bg-yellow-500 text-white hover:bg-yellow-600 animate-pulse' : 'bg-white/90 hover:bg-white'}`}
                onClick={() => setIsHubMode(!isHubMode)}
                title="建设超级枢纽机场（可在任意位置建设，最多500条航线）"
              >
                <Star className="w-4 h-4" />
              </Button>
            ) : (
              <Button 
                variant="outline" 
                size="sm" 
                disabled
                className="shadow-lg w-9 h-9 md:w-auto md:h-auto p-0 md:p-2 bg-gray-300 cursor-not-allowed"
                title="您已拥有超级枢纽机场（每个玩家只能建设一个）"
              >
                <Star className="w-4 h-4 text-gray-500" />
              </Button>
            )}
          </>
        )}
      </div>

      {/* 缓存信息面板 */}
      {showCacheInfo && (
        <div className="absolute top-2 left-16 md:top-4 md:left-20 z-[1000] bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-xl border border-gray-200 min-w-[200px]">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-bold text-gray-700">地图缓存</h4>
            <button
              className="text-gray-400 hover:text-gray-600"
              onClick={() => setShowCacheInfo(false)}
            >
              ✕
            </button>
          </div>
          <div className="space-y-1 text-xs text-gray-600">
            <div className="flex justify-between">
              <span>缓存瓦片数:</span>
              <span className="font-medium">{formatTileCount(cacheStats.count)}</span>
            </div>
            <div className="flex justify-between">
              <span>缓存大小:</span>
              <span className="font-medium">{formatCacheSize(cacheStats.size)}</span>
            </div>
            <div className="flex justify-between">
              <span>Service Worker:</span>
              <span className={`font-medium ${isServiceWorkerSupported() ? 'text-green-600' : 'text-red-500'}`}>
                {isServiceWorkerSupported() ? '已启用' : '不支持'}
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 h-7 text-xs"
              onClick={refreshCacheStats}
            >
              刷新
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="flex-1 h-7 text-xs"
              onClick={handleClearCache}
            >
              <Trash2 className="w-3 h-3 mr-1" />
              清理
            </Button>
          </div>
          {/* 预加载按钮 */}
          <div className="mt-2 pt-2 border-t">
            <Button
              size="sm"
              className="w-full h-7 text-xs bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600"
              onClick={() => setShowPreloadPanel(true)}
              disabled={preloadProgress?.status === 'loading'}
            >
              <Download className="w-3 h-3 mr-1" />
              预加载县区地图
            </Button>
          </div>
        </div>
      )}

      {/* 预加载面板 */}
      {showPreloadPanel && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[1000] bg-white rounded-xl p-4 shadow-2xl border border-gray-200 w-[320px] max-w-[90vw]">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <Download className="w-4 h-4" />
              预加载县区地图
            </h4>
            <button
              className="text-gray-400 hover:text-gray-600"
              onClick={() => {
                if (preloadProgress?.status === 'loading') {
                  handleCancelPreload();
                }
                setShowPreloadPanel(false);
              }}
            >
              ✕
            </button>
          </div>
          
          {/* 说明 */}
          <div className="text-xs text-gray-500 mb-3 p-2 bg-gray-50 rounded-lg">
            <p className="mb-1">📦 预加载地图瓦片到本地缓存，离线也能查看县区轮廓和地名。</p>
            <p>⏱️ 预计需要几分钟，建议在WiFi下操作。</p>
          </div>

          {/* 预加载进度 */}
          {preloadProgress?.status === 'loading' ? (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-gray-600">
                <span>正在加载 Zoom {preloadProgress.currentZoom}...</span>
                <span>{preloadProgress.loaded}/{preloadProgress.total}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full transition-all duration-300"
                  style={{ 
                    width: `${preloadProgress.total > 0 ? (preloadProgress.loaded / preloadProgress.total * 100) : 0}%` 
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>失败: {preloadProgress.failed}</span>
                <span>{preloadProgress.total > 0 ? Math.round(preloadProgress.loaded / preloadProgress.total * 100) : 0}%</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="w-full h-7 text-xs mt-2"
                onClick={handleCancelPreload}
              >
                取消预加载
              </Button>
            </div>
          ) : preloadProgress?.status === 'completed' ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-green-600 p-2 bg-green-50 rounded-lg">
                <span className="text-lg">✅</span>
                <span className="text-sm font-medium">预加载完成！</span>
              </div>
              <div className="text-xs text-gray-600">
                已缓存 {formatTileCount(preloadProgress.loaded)} 个瓦片，现在可以离线查看地图了。
              </div>
              <Button
                size="sm"
                className="w-full h-7 text-xs"
                onClick={() => {
                  setShowPreloadPanel(false);
                  refreshCacheStats();
                }}
              >
                完成
              </Button>
            </div>
          ) : preloadProgress?.status === 'cancelled' ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-yellow-600 p-2 bg-yellow-50 rounded-lg">
                <span className="text-lg">⚠️</span>
                <span className="text-sm font-medium">已取消</span>
              </div>
              <Button
                size="sm"
                className="w-full h-7 text-xs"
                onClick={() => handleStartPreload(10)}
              >
                重新预加载
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* 预加载选项 */}
              {preloadEstimate && (
                <div className="text-xs space-y-1 p-2 bg-blue-50 rounded-lg">
                  <div className="flex justify-between text-blue-700">
                    <span>预估瓦片数量:</span>
                    <span className="font-medium">{formatTileCount(preloadEstimate.totalTiles)}</span>
                  </div>
                  <div className="flex justify-between text-blue-700">
                    <span>预估存储空间:</span>
                    <span className="font-medium">{preloadEstimate.estimatedSize}</span>
                  </div>
                </div>
              )}
              
              {/* 预加载级别选择 */}
              <div className="grid grid-cols-3 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-auto py-2 flex-col"
                  onClick={() => handleStartPreload(8)}
                >
                  <span className="text-lg">🏙️</span>
                  <span className="text-xs">省级</span>
                  <span className="text-[10px] text-gray-400">Zoom 8</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-auto py-2 flex-col border-blue-500 bg-blue-50"
                  onClick={() => handleStartPreload(10)}
                >
                  <span className="text-lg">🏘️</span>
                  <span className="text-xs text-blue-700">市级</span>
                  <span className="text-[10px] text-blue-500">Zoom 10</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-auto py-2 flex-col"
                  onClick={() => handleStartPreload(12)}
                >
                  <span className="text-lg">🏘️</span>
                  <span className="text-xs">县区级</span>
                  <span className="text-[10px] text-gray-400">Zoom 12</span>
                </Button>
              </div>
              <p className="text-[10px] text-gray-400 text-center">
                推荐：市级（Zoom 10）平衡效果与加载速度
              </p>
            </div>
          )}
        </div>
      )}

      {/* 枢纽机场建设模式提示 */}
      {isHubMode && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[1000] bg-yellow-500/95 text-white rounded-xl px-6 py-4 shadow-2xl animate-pulse pointer-events-none">
          <div className="text-center">
            <Star className="w-8 h-8 mx-auto mb-2" />
            <p className="font-bold text-lg">点击地图选择枢纽机场位置</p>
            <p className="text-sm opacity-90">可在任意位置建设，最多500条航线</p>
            <p className="text-xs opacity-75 mt-1">建设费用：1亿金币</p>
          </div>
        </div>
      )}

      {/* 航线总览按钮 */}
      <div className="absolute top-2 right-2 md:top-4 md:right-4 z-[1000]">
        <Button variant="outline" size="sm" className="bg-white/90 hover:bg-white shadow-lg h-8 px-2 md:px-4" onClick={onOpenRoutePanel}>
          <RouteIcon className="w-4 h-4 md:mr-2" />
          <span className="hidden md:inline">航线总览</span>
          <span className="ml-1 md:ml-2 bg-blue-500 text-white text-xs px-1 md:px-1.5 rounded-full">{unlockedRoutes}</span>
        </Button>
      </div>

      {/* 统计面板 */}
      <div className="absolute top-12 md:top-4 left-1/2 -translate-x-1/2 z-[1000] bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full px-3 py-1 md:px-4 md:py-1.5 shadow-xl">
        <div className="flex items-center gap-2 md:gap-3 text-white text-xs md:text-sm">
          <span className="font-bold">Lv.{gameState.playerLevel}</span>
          <span className="text-xs hidden md:inline">|</span>
          <span>✈️ {unlockedAirports}/{totalAirports}</span>
          <span className="text-xs hidden md:inline">|</span>
          <span className="hidden md:inline">🔗 {activeRoutes}</span>
        </div>
      </div>

      {/* 图例 */}
      <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-sm rounded-xl px-4 py-2 shadow-xl border border-gray-200">
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500"></div><span>已解锁</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-400"></div><span>未解锁</span></div>
          <div className="flex items-center gap-1">
            <div className={`w-6 h-1 rounded ${mapMode === 'boundary' ? 'bg-cyan-400' : 'bg-blue-500'}`}></div>
            <span>客运</span>
          </div>
          <div className="flex items-center gap-1">
            <div className={`w-6 h-1 rounded ${mapMode === 'boundary' ? 'bg-yellow-400' : 'bg-orange-500'}`}></div>
            <span>货运</span>
          </div>
          <div className="flex items-center gap-1">
            <div className={`w-6 h-1 rounded ${mapMode === 'boundary' ? 'bg-fuchsia-400' : 'bg-purple-500'}`}></div>
            <span>国际</span>
          </div>
        </div>
      </div>
      
      {/* 地图来源标识 */}
      <div className="absolute bottom-1 right-2 z-[1000] text-[10px] text-gray-400">
        {mapMode === 'satellite' ? '卫星影像: 天地图' : '边界线地图: 天地图'}
      </div>
      
      {/* 全局样式 */}
      <style jsx global>{`
        .airport-marker {
          background: transparent !important;
          border: none !important;
        }
        .aircraft-marker {
          background: transparent !important;
          border: none !important;
        }
        .city-marker {
          background: transparent !important;
          border: none !important;
        }
        .leaflet-container {
          font-family: inherit;
        }
        /* 边界线模式深蓝色主题 */
        .boundary-tile-layer {
          filter: invert(1) hue-rotate(180deg) brightness(0.6) saturate(1.5) !important;
        }
        .boundary-tile-layer img {
          filter: invert(1) hue-rotate(180deg) brightness(0.6) saturate(1.5) !important;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.1); }
        }
      `}</style>
    </div>
  );
}
