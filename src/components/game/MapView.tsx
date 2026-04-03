'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GameState, Route, Airport } from '@/types/game';
import { FACILITY_TYPES, GAME_CONFIG } from '@/constants/gameData';
import { CHINESE_CITIES, geoToMapCoord, getCityTier, getCityUnlockCost, getCityBaseIncome, ChineseCity } from '@/constants/chinaCities';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, Maximize2, Route as RouteIcon, Building2, Star } from 'lucide-react';

interface MapViewProps {
  gameState: GameState;
  onAirportClick: (airportId: string) => void;
  onOpenRoutePanel: () => void;
  onBuildAirport?: (cityId: string) => void;
  onBuildHubAirport?: (latitude: number, longitude: number) => void;
}

// 航线颜色配置
const ROUTE_COLORS = {
  passenger_trunk: '#3b82f6',
  passenger_regional: '#60a5fa',
  passenger_international: '#8b5cf6',
  cargo_trunk: '#f97316',
  cargo_regional: '#fb923c',
  cargo_international: '#ef4444',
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

const getRouteColor = (category: 'passenger' | 'cargo', tier: 'trunk' | 'regional' | 'international'): string => {
  return ROUTE_COLORS[`${category}_${tier}`] || ROUTE_COLORS.passenger_regional;
};

// 生成弧线路径
const generateArcPath = (x1: number, y1: number, x2: number, y2: number, curvature: number = 0.15): string => {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const arcHeight = dist * curvature;
  const perpX = -dy / dist;
  const perpY = dx / dist;
  const controlX = midX + perpX * arcHeight;
  const controlY = midY + perpY * arcHeight;
  return `M ${x1} ${y1} Q ${controlX} ${controlY} ${x2} ${y2}`;
};

// 飞行动画
interface FlyingAircraft {
  id: string;
  routeId: string;
  progress: number;
  direction: 'forward' | 'backward';
}

export default function MapView({
  gameState,
  onAirportClick,
  onOpenRoutePanel,
  onBuildAirport,
  onBuildHubAirport,
}: MapViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  
  // 超级枢纽机场建设模式
  const [isHubMode, setIsHubMode] = useState(false);
  const [hubPosition, setHubPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  
  // 缩放和平移状态
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredAirport, setHoveredAirport] = useState<string | null>(null);
  const [hoveredCity, setHoveredCity] = useState<string | null>(null);
  const [flyingAircraft, setFlyingAircraft] = useState<FlyingAircraft[]>([]);
  const [showCities, setShowCities] = useState(true);

  // 预计算城市地图坐标
  const citiesWithMapCoords = useMemo(() => {
    return CHINESE_CITIES.map(city => ({
      ...city,
      mapPosition: geoToMapCoord(city.longitude, city.latitude),
    }));
  }, []);

  // 已解锁的机场城市ID
  const unlockedCityIds = useMemo(() => {
    const cityIds = new Set<string>();
    gameState.airports.filter(a => a.unlocked).forEach(airport => {
      const city = CHINESE_CITIES.find(c => c.airportId === airport.id);
      if (city) cityIds.add(city.id);
    });
    return cityIds;
  }, [gameState.airports]);

  // 检查城市是否有机场（已解锁）
  const isCityUnlocked = useCallback((cityId: string) => {
    return unlockedCityIds.has(cityId);
  }, [unlockedCityIds]);

  const unlockedRoutes = gameState.routes.filter(r => r.unlocked).length;
  const activeRoutes = gameState.routes.filter(r => r.unlocked && r.aircraftId).length;

  // 缩放控制
  const handleZoomIn = useCallback(() => {
    setScale(prev => Math.min(prev * 1.3, 6));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale(prev => Math.max(prev / 1.3, 0.5));
  }, []);

  const handleReset = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setScale(prev => Math.min(Math.max(prev * delta, 0.5), 6));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
    }
  }, [translate]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging) {
      setTranslate({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // 飞机动画
  useEffect(() => {
    const interval = setInterval(() => {
      setFlyingAircraft(prev => {
        const activeRouteList = gameState.routes.filter(r => r.unlocked && r.aircraftId);
        const speedIncrement = 0.004;
        return activeRouteList.map(route => {
          const existing = prev.find(f => f.routeId === route.id);
          if (existing) {
            const newProgress = existing.progress + speedIncrement;
            if (newProgress >= 1) {
              return {
                ...existing,
                progress: 0,
                direction: existing.direction === 'forward' ? 'backward' : 'forward',
              };
            }
            return { ...existing, progress: newProgress };
          }
          return {
            id: `aircraft-${route.id}`,
            routeId: route.id,
            progress: Math.random(),
            direction: 'forward' as const,
          };
        });
      });
    }, 50);
    return () => clearInterval(interval);
  }, [gameState.routes]);

  // 获取飞机位置
  const getAircraftPosition = (aircraft: FlyingAircraft) => {
    const route = gameState.routes.find(r => r.id === aircraft.routeId);
    if (!route) return { x: 0, y: 0, angle: 0 };

    const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
    const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
    if (!fromAirport || !toAirport) return { x: 0, y: 0, angle: 0 };

    const x1 = fromAirport.position.x;
    const y1 = fromAirport.position.y;
    const x2 = toAirport.position.x;
    const y2 = toAirport.position.y;

    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const arcHeight = dist * 0.15;
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const controlX = midX + perpX * arcHeight;
    const controlY = midY + perpY * arcHeight;

    const t = aircraft.direction === 'forward' ? aircraft.progress : 1 - aircraft.progress;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * controlX + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * controlY + t * t * y2;
    const dx_t = 2 * (1 - t) * (controlX - x1) + 2 * t * (x2 - controlX);
    const dy_t = 2 * (1 - t) * (controlY - y1) + 2 * t * (y2 - controlY);
    const angle = Math.atan2(dy_t, dx_t) * 180 / Math.PI;

    return { x, y, angle };
  };

  const iconScale = scale < 1.5 ? 1 : (scale > 3 ? 0.6 : 0.8);
  const textScale = scale < 1.5 ? 1 : (scale > 3 ? 0.6 : 0.8);
  const unlockedAirports = gameState.airports.filter(a => a.unlocked).length;
  const totalAirports = gameState.airports.length;

  // 处理城市点击（建设机场）
  const handleCityClick = useCallback((city: ChineseCity & { mapPosition: { x: number; y: number } }) => {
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
  }, [isCityUnlocked, onAirportClick, onBuildAirport]);

  // SVG坐标转换为经纬度
  const svgToGeo = useCallback((x: number, y: number) => {
    // SVG viewBox: 0-100 x, 0-60 y
    // 经度: -180 to 180
    // 纬度: 90 to -90
    const longitude = (x / 100) * 360 - 180;
    const latitude = 90 - (y / 60) * 180;
    return { latitude, longitude };
  }, []);

  // 处理地图点击（建设枢纽机场模式）
  const handleMapClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!isHubMode || !onBuildHubAirport) return;
    
    const svg = svgRef.current;
    if (!svg) return;
    
    const rect = svg.getBoundingClientRect();
    const viewBox = svg.viewBox.baseVal;
    
    // 计算点击位置相对于SVG viewBox的坐标
    const x = ((e.clientX - rect.left) / rect.width) * viewBox.width + viewBox.x;
    const y = ((e.clientY - rect.top) / rect.height) * viewBox.height + viewBox.y;
    
    // 考虑缩放和平移
    const adjustedX = (x - translate.x / scale) / scale;
    const adjustedY = (y - translate.y / scale) / scale;
    
    // 转换为经纬度
    const { latitude, longitude } = svgToGeo(adjustedX, adjustedY);
    
    // 设置枢纽机场位置
    setHubPosition({ latitude, longitude });
    onBuildHubAirport(latitude, longitude);
    setIsHubMode(false);
  }, [isHubMode, onBuildHubAirport, translate, scale, svgToGeo]);

  // 检查是否可以建设超级枢纽机场
  const canBuildHub = gameState.playerLevel >= 200 && !gameState.airports.some(a => a.isSuperHub);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-b from-blue-400 via-blue-300 to-blue-200">
      {/* 控制按钮 */}
      <div className="absolute top-2 left-2 md:top-4 md:left-4 z-20 flex flex-col gap-1 md:gap-2">
        <Button variant="outline" size="sm" className="bg-white/90 hover:bg-white shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2" onClick={handleZoomIn}>
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="sm" className="bg-white/90 hover:bg-white shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2" onClick={handleZoomOut}>
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="sm" className="bg-white/90 hover:bg-white shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2" onClick={handleReset}>
          <Maximize2 className="w-4 h-4" />
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className={`shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2 ${showCities ? 'bg-blue-500 text-white' : 'bg-white/90'}`}
          onClick={() => setShowCities(!showCities)}
        >
          <Building2 className="w-4 h-4" />
        </Button>
        {/* 超级枢纽机场建设按钮 */}
        {gameState.playerLevel >= 200 && onBuildHubAirport && (
          <>
            {canBuildHub ? (
              <Button 
                variant="outline" 
                size="sm" 
                className={`shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2 ${isHubMode ? 'bg-yellow-500 text-white animate-pulse' : 'bg-white/90'}`}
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
                className="shadow-lg w-8 h-8 md:w-auto md:h-auto p-0 md:p-2 bg-gray-300 cursor-not-allowed"
                title="您已拥有超级枢纽机场（每个玩家只能建设一个）"
              >
                <Star className="w-4 h-4 text-gray-500" />
              </Button>
            )}
          </>
        )}
      </div>

      {/* 航线总览按钮 */}
      <div className="absolute top-2 right-2 md:top-4 md:right-4 z-20">
        <Button variant="outline" size="sm" className="bg-white/90 hover:bg-white shadow-lg h-8 px-2 md:px-4" onClick={onOpenRoutePanel}>
          <RouteIcon className="w-4 h-4 md:mr-2" />
          <span className="hidden md:inline">航线总览</span>
          <span className="ml-1 md:ml-2 bg-blue-500 text-white text-xs px-1 md:px-1.5 rounded-full">{unlockedRoutes}</span>
        </Button>
      </div>

      {/* 缩放指示器 */}
      <div className="absolute bottom-2 left-2 md:bottom-4 md:left-4 z-20 bg-white/90 rounded-lg px-2 py-1 md:px-3 shadow-lg text-xs md:text-sm">
        <span className="font-medium text-gray-700">{(scale * 100).toFixed(0)}%</span>
      </div>

      {/* 图例 - 仅在大屏幕显示 */}
      <div className="hidden md:block absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-white/95 backdrop-blur-sm rounded-xl px-4 py-2 shadow-xl border border-gray-200">
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500"></div><span>已运营</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-400"></div><span>待建设</span></div>
          <div className="flex items-center gap-1"><div className="w-6 h-0.5 bg-blue-500 rounded"></div><span>客运</span></div>
          <div className="flex items-center gap-1"><div className="w-6 h-0.5 bg-orange-500 rounded"></div><span>货运</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-yellow-500"></div><span>超级枢纽</span></div>
        </div>
      </div>

      {/* 枢纽机场建设模式提示 */}
      {isHubMode && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 bg-yellow-500/95 text-white rounded-xl px-6 py-4 shadow-2xl animate-pulse">
          <div className="text-center">
            <Star className="w-8 h-8 mx-auto mb-2" />
            <p className="font-bold text-lg">点击地图选择枢纽机场位置</p>
            <p className="text-sm opacity-90">可在任意位置建设，最多500条航线</p>
          </div>
        </div>
      )}

      {/* SVG地图 */}
      <svg
        ref={svgRef}
        className={`w-full h-full ${isHubMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        viewBox="0 0 100 60"
        preserveAspectRatio="xMidYMid meet"
        onWheel={handleWheel}
        onMouseDown={isHubMode ? undefined : handleMouseDown}
        onMouseMove={isHubMode ? undefined : handleMouseMove}
        onMouseUp={isHubMode ? undefined : handleMouseUp}
        onMouseLeave={isHubMode ? undefined : handleMouseUp}
        onClick={isHubMode ? handleMapClick : undefined}
      >
        <g transform={`translate(${translate.x / scale}, ${translate.y / scale}) scale(${scale})`}>
          <defs>
            <linearGradient id="landGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#86efac" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#22c55e" stopOpacity="0.25" />
            </linearGradient>
            <filter id="shadow">
              <feDropShadow dx="0" dy="0.1" stdDeviation="0.1" floodOpacity="0.2" />
            </filter>
            <filter id="glow">
              <feGaussianBlur stdDeviation="0.3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          {/* ========== 大陆轮廓 ========== */}
          
          {/* 北美洲 */}
          <path d="M 5 15 L 12 8 L 25 6 L 32 12 L 35 22 L 30 30 L 28 38 L 22 42 L 15 38 L 8 35 L 3 28 L 2 20 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 格陵兰 */}
          <path d="M 30 5 L 38 4 L 42 10 L 40 18 L 34 16 L 30 10 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 南美洲 */}
          <path d="M 22 45 L 30 42 L 35 50 L 38 58 L 30 60 L 25 55 L 20 50 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 欧洲 */}
          <path d="M 42 12 L 55 8 L 60 15 L 58 25 L 52 32 L 48 30 L 45 35 L 40 30 L 38 22 L 40 15 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 非洲 */}
          <path d="M 45 35 L 55 33 L 60 40 L 58 52 L 50 60 L 42 55 L 40 45 L 42 38 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 亚洲 */}
          <path d="M 55 8 L 75 6 L 88 12 L 92 22 L 90 35 L 85 42 L 78 45 L 70 42 L 65 45 L 60 40 L 58 32 L 55 25 L 52 18 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 中东 */}
          <path d="M 56 38 L 62 36 L 65 42 L 60 46 L 55 44 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 印度 */}
          <path d="M 65 38 L 72 35 L 75 42 L 70 48 L 65 45 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 东南亚 */}
          <path d="M 75 42 L 82 40 L 85 48 L 80 52 L 75 48 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 日本 */}
          <path d="M 87 28 L 90 26 L 92 32 L 90 36 L 86 34 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 大洋洲 */}
          <path d="M 85 52 L 95 50 L 98 58 L 92 62 L 85 58 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />
          {/* 新西兰 */}
          <path d="M 96 62 L 99 60 L 100 65 L 97 66 Z" fill="url(#landGradient)" stroke="#16a34a" strokeWidth="0.1" />

          {/* ========== 航线弧线 ========== */}
          {gameState.routes.map(route => {
            const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
            const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
            if (!fromAirport || !toAirport) return null;

            const { category, tier } = getRouteType(route, gameState.airports);
            const routeColor = getRouteColor(category, tier);
            const arcPath = generateArcPath(fromAirport.position.x, fromAirport.position.y, toAirport.position.x, toAirport.position.y);

            return (
              <g key={route.id}>
                {route.unlocked ? (
                  <path d={arcPath} fill="none" stroke={routeColor} strokeWidth="0.2" strokeOpacity="0.7" />
                ) : (
                  <path d={arcPath} fill="none" stroke="#cbd5e1" strokeWidth="0.1" strokeDasharray="0.2,0.15" strokeOpacity="0.3" />
                )}
              </g>
            );
          })}

          {/* ========== 飞行中的飞机 ========== */}
          {flyingAircraft.map(aircraft => {
            const pos = getAircraftPosition(aircraft);
            return (
              <g key={aircraft.id} transform={`translate(${pos.x}, ${pos.y}) rotate(${pos.angle})`}>
                <text textAnchor="middle" dominantBaseline="middle" fontSize={1.2 * iconScale} className="select-none pointer-events-none">✈️</text>
              </g>
            );
          })}

          {/* ========== 中国城市标记 ========== */}
          {showCities && citiesWithMapCoords.map(city => {
            const isHovered = hoveredCity === city.id;
            const hasAirport = isCityUnlocked(city.id);
            const cityTier = getCityTier(city);
            const dotRadius = Math.max(0.25, (cityTier === 'hub' ? 0.5 : cityTier === 'trunk' ? 0.35 : 0.25) / Math.sqrt(scale));
            const fontSize = Math.max(0.35, 0.45 / Math.sqrt(scale));
            
            return (
              <g
                key={city.id}
                className="cursor-pointer"
                onClick={() => handleCityClick(city)}
                onMouseEnter={() => setHoveredCity(city.id)}
                onMouseLeave={() => setHoveredCity(null)}
              >
                {/* 城市圆点：已解锁绿色，未解锁红色 */}
                <circle
                  cx={city.mapPosition.x}
                  cy={city.mapPosition.y}
                  r={dotRadius}
                  fill={hasAirport ? '#22c55e' : '#f87171'}
                  stroke={hasAirport ? '#16a34a' : '#dc2626'}
                  strokeWidth={0.08 / Math.sqrt(scale)}
                  filter={isHovered ? 'url(#glow)' : 'url(#shadow)'}
                  opacity={isHovered ? 1 : 0.8}
                />

                {/* 枢纽城市外圈 */}
                {cityTier === 'hub' && hasAirport && (
                  <circle
                    cx={city.mapPosition.x}
                    cy={city.mapPosition.y}
                    r={dotRadius * 1.5}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={0.06 / Math.sqrt(scale)}
                    strokeDasharray={`${0.08 / Math.sqrt(scale)},${0.04 / Math.sqrt(scale)}`}
                  />
                )}

                {/* 城市名称 - 只显示已解锁的，或者悬停时 */}
                {(hasAirport || isHovered) && (
                  <text
                    x={city.mapPosition.x}
                    y={city.mapPosition.y + dotRadius + 0.6}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fill={hasAirport ? '#1e40af' : '#ef4444'}
                    fontWeight={hasAirport ? '600' : '500'}
                    className="select-none"
                    style={{
                      textShadow: '0 0 3px white, 0 0 3px white, 0 0 3px white',
                      paintOrder: 'stroke fill'
                    }}
                  >
                    {city.name}
                  </text>
                )}

                {/* 悬停详情 */}
                {isHovered && scale >= 0.8 && (
                  <g>
                    <rect 
                      x={city.mapPosition.x - 4.5} 
                      y={city.mapPosition.y - 5.5} 
                      width="9" 
                      height={hasAirport ? "4" : "3.5"} 
                      rx="0.4" 
                      fill="white" 
                      opacity="0.95" 
                      filter="url(#shadow)" 
                    />
                    <text x={city.mapPosition.x} y={city.mapPosition.y - 4} textAnchor="middle" fontSize="0.45" fill="#1e40af" fontWeight="bold">
                      {city.province} · {city.name}
                    </text>
                    <text x={city.mapPosition.x} y={city.mapPosition.y - 3} textAnchor="middle" fontSize="0.4" fill="#059669">
                      {hasAirport ? (
                        <>已运营 · 人口{city.population}万</>
                      ) : (
                        <>人口{city.population}万 · GDP{city.gdp}亿</>
                      )}
                    </text>
                    {!hasAirport && (
                      <text x={city.mapPosition.x} y={city.mapPosition.y - 2.2} textAnchor="middle" fontSize="0.4" fill="#dc2626" fontWeight="500">
                        建设费用: {getCityUnlockCost(city)}💰
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          {/* ========== 国际机场标记 ========== */}
          {gameState.airports.filter(a => a.country !== 'CN' && a.country !== 'HK' && a.country !== 'TW' && a.country !== 'MO').map(airport => {
            const isHovered = hoveredAirport === airport.id;
            const dotRadius = Math.max(0.3, (airport.tier === 'hub' ? 0.7 : airport.tier === 'trunk' ? 0.5 : 0.4) / Math.sqrt(scale));
            const fontSize = Math.max(0.4, 0.55 / Math.sqrt(scale));

            return (
              <g
                key={airport.id}
                className="cursor-pointer"
                onClick={() => onAirportClick(airport.id)}
                onMouseEnter={() => setHoveredAirport(airport.id)}
                onMouseLeave={() => setHoveredAirport(null)}
              >
                {/* 机场圆点：已解锁绿色，未解锁红色 */}
                <circle
                  cx={airport.position.x}
                  cy={airport.position.y}
                  r={dotRadius}
                  fill={airport.unlocked ? '#22c55e' : '#f87171'}
                  stroke={airport.unlocked ? '#16a34a' : '#dc2626'}
                  strokeWidth={0.1 / Math.sqrt(scale)}
                  filter="url(#shadow)"
                />

                {/* 超级枢纽机场外圈 */}
                {airport.isSuperHub && airport.unlocked && (
                  <>
                    <circle
                      cx={airport.position.x}
                      cy={airport.position.y}
                      r={dotRadius * 1.8}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth={0.12 / Math.sqrt(scale)}
                    />
                    <circle
                      cx={airport.position.x}
                      cy={airport.position.y}
                      r={dotRadius * 1.5}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={0.08 / Math.sqrt(scale)}
                      strokeDasharray={`${0.1 / Math.sqrt(scale)},${0.05 / Math.sqrt(scale)}`}
                    />
                  </>
                )}

                {/* 普通枢纽机场外圈 */}
                {airport.tier === 'hub' && !airport.isSuperHub && airport.unlocked && (
                  <circle
                    cx={airport.position.x}
                    cy={airport.position.y}
                    r={dotRadius * 1.4}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={0.08 / Math.sqrt(scale)}
                    strokeDasharray={`${0.1 / Math.sqrt(scale)},${0.05 / Math.sqrt(scale)}`}
                  />
                )}

                {/* 城市名称 - 未解锁黑色，已解锁蓝色 */}
                <text
                  x={airport.position.x}
                  y={airport.position.y + dotRadius + 0.8}
                  textAnchor="middle"
                  fontSize={fontSize}
                  fill={airport.unlocked ? '#1e40af' : '#1f2937'}
                  fontWeight="600"
                  className="select-none"
                  style={{
                    textShadow: '0 0 3px white, 0 0 3px white, 0 0 3px white',
                    paintOrder: 'stroke fill'
                  }}
                >
                  {airport.city}
                </text>

                {/* 悬停详情 */}
                {isHovered && scale >= 1 && (
                  <g>
                    <rect x={airport.position.x - 5} y={airport.position.y - 5.5} width="10" height="4" rx="0.5" fill="white" opacity="0.95" filter="url(#shadow)" />
                    <text x={airport.position.x} y={airport.position.y - 4} textAnchor="middle" fontSize="0.55" fill="#1e40af" fontWeight="bold">
                      {airport.nameEn?.substring(0, 14) || airport.name}
                    </text>
                    <text x={airport.position.x} y={airport.position.y - 2.8} textAnchor="middle" fontSize="0.5" fill={airport.isSuperHub ? "#f59e0b" : "#059669"} fontWeight={airport.isSuperHub ? "bold" : "normal"}>
                      {airport.unlocked 
                        ? `Lv.${airport.level} · ${airport.isSuperHub ? '⭐超级枢纽' : airport.tier === 'hub' ? '🌟枢纽' : airport.tier === 'trunk' ? '干线' : '支线'}` 
                        : `解锁: ${airport.unlockCost}💰`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* 云朵装饰 */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-15">
        <div className="absolute top-8 left-8 text-4xl animate-bounce" style={{ animationDuration: '4s' }}>☁️</div>
        <div className="absolute top-12 right-24 text-3xl animate-bounce" style={{ animationDuration: '5s' }}>☁️</div>
        <div className="absolute top-20 left-1/3 text-2xl animate-bounce" style={{ animationDuration: '4.5s' }}>☁️</div>
      </div>

      {/* 统计面板 */}
      <div className="absolute top-12 md:top-4 left-1/2 -translate-x-1/2 z-20 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full px-3 py-1 md:px-4 md:py-1.5 shadow-xl">
        <div className="flex items-center gap-2 md:gap-3 text-white text-xs md:text-sm">
          <span className="font-bold">Lv.{gameState.playerLevel}</span>
          <span className="text-xs hidden md:inline">|</span>
          <span>✈️ {unlockedAirports}/{totalAirports}</span>
          <span className="text-xs hidden md:inline">|</span>
          <span className="hidden md:inline">🔗 {activeRoutes}</span>
        </div>
      </div>
    </div>
  );
}
