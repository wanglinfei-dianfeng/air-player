'use client';

import { useState, useEffect, useCallback } from 'react';

// 默认航线颜色
export const DEFAULT_ROUTE_COLORS = {
  passenger_trunk: '#3b82f6',        // 蓝色 - 客运干线
  passenger_regional: '#60a5fa',     // 浅蓝色 - 客运支线
  passenger_international: '#8b5cf6', // 紫色 - 国际客运
  cargo_trunk: '#f97316',            // 橙色 - 货运干线
  cargo_regional: '#fb923c',         // 浅橙色 - 货运支线
  cargo_international: '#ef4444',    // 红色 - 国际货运
};

// 边界线模式默认颜色
export const DEFAULT_ROUTE_COLORS_BOUNDARY = {
  passenger_trunk: '#00e5ff',        // 明亮青色 - 客运干线
  passenger_regional: '#4fc3f7',     // 浅蓝色 - 客运支线
  passenger_international: '#e040fb', // 亮紫色 - 国际客运
  cargo_trunk: '#ffc107',            // 明亮黄色 - 货运干线
  cargo_regional: '#ffab00',         // 橙黄色 - 货运支线
  cargo_international: '#ff6b6b',    // 珊瑚红 - 国际货运
};

// 航线类型标签
export const ROUTE_COLOR_LABELS: Record<keyof typeof DEFAULT_ROUTE_COLORS, { name: string; icon: string; description: string }> = {
  passenger_trunk: { name: '客运干线', icon: '✈️', description: '国内长途客运航线' },
  passenger_regional: { name: '客运支线', icon: '🛩️', description: '国内短途客运航线' },
  passenger_international: { name: '国际客运', icon: '🌍', description: '国际客运航线' },
  cargo_trunk: { name: '货运干线', icon: '📦', description: '国内长途货运航线' },
  cargo_regional: { name: '货运支线', icon: '📮', description: '国内短途货运航线' },
  cargo_international: { name: '国际货运', icon: '🌐', description: '国际货运航线' },
};

// 简化版航线类型（用户可调整的三种）
export const SIMPLE_ROUTE_TYPES = {
  passenger: { name: '客运航线', icon: '✈️', colorKey: 'passenger_trunk' },
  cargo: { name: '货运航线', icon: '📦', colorKey: 'cargo_trunk' },
  international: { name: '国际航线', icon: '🌍', colorKey: 'passenger_international' },
} as const;

const STORAGE_KEY = 'airport_tycoon_route_colors';
const STORAGE_KEY_BOUNDARY = 'airport_tycoon_route_colors_boundary';

export type RouteColors = typeof DEFAULT_ROUTE_COLORS;

export function useRouteColors() {
  const [routeColors, setRouteColors] = useState<RouteColors>(DEFAULT_ROUTE_COLORS);
  const [boundaryColors, setBoundaryColors] = useState<RouteColors>(DEFAULT_ROUTE_COLORS_BOUNDARY);
  const [isLoaded, setIsLoaded] = useState(false);

  // 从本地存储加载颜色设置
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setRouteColors({ ...DEFAULT_ROUTE_COLORS, ...parsed });
      }
      
      const storedBoundary = localStorage.getItem(STORAGE_KEY_BOUNDARY);
      if (storedBoundary) {
        const parsedBoundary = JSON.parse(storedBoundary);
        setBoundaryColors({ ...DEFAULT_ROUTE_COLORS_BOUNDARY, ...parsedBoundary });
      }
    } catch (e) {
      console.error('Failed to load route colors:', e);
    }
    
    setIsLoaded(true);
  }, []);

  // 保存颜色设置到本地存储
  const saveColors = useCallback((colors: RouteColors, isBoundaryMode: boolean = false) => {
    if (typeof window === 'undefined') return;
    
    const key = isBoundaryMode ? STORAGE_KEY_BOUNDARY : STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(colors));
    
    if (isBoundaryMode) {
      setBoundaryColors(colors);
    } else {
      setRouteColors(colors);
    }
  }, []);

  // 更新单个颜色
  const updateColor = useCallback((
    key: keyof RouteColors, 
    color: string, 
    isBoundaryMode: boolean = false
  ) => {
    const currentColors = isBoundaryMode ? boundaryColors : routeColors;
    const newColors = { ...currentColors, [key]: color };
    saveColors(newColors, isBoundaryMode);
  }, [routeColors, boundaryColors, saveColors]);

  // 批量更新颜色（简化版：只更新三种基础颜色，自动派生其他颜色）
  const updateSimpleColors = useCallback((
    passengerColor: string,
    cargoColor: string,
    internationalColor: string,
    isBoundaryMode: boolean = false
  ) => {
    const newColors: RouteColors = {
      passenger_trunk: passengerColor,
      passenger_regional: adjustBrightness(passengerColor, 20), // 稍亮
      passenger_international: internationalColor,
      cargo_trunk: cargoColor,
      cargo_regional: adjustBrightness(cargoColor, 20), // 稍亮
      cargo_international: adjustBrightness(cargoColor, -20), // 稍暗
    };
    saveColors(newColors, isBoundaryMode);
  }, [saveColors]);

  // 重置为默认颜色
  const resetColors = useCallback((isBoundaryMode: boolean = false) => {
    const defaultColors = isBoundaryMode ? DEFAULT_ROUTE_COLORS_BOUNDARY : DEFAULT_ROUTE_COLORS;
    saveColors(defaultColors, isBoundaryMode);
  }, [saveColors]);

  // 获取当前颜色（根据地图模式）
  const getColors = useCallback((isBoundaryMode: boolean = false) => {
    return isBoundaryMode ? boundaryColors : routeColors;
  }, [routeColors, boundaryColors]);

  // 获取单个颜色
  const getColor = useCallback((
    category: 'passenger' | 'cargo',
    tier: 'trunk' | 'regional' | 'international',
    isBoundaryMode: boolean = false
  ): string => {
    const colors = getColors(isBoundaryMode);
    const key = `${category}_${tier}` as keyof RouteColors;
    return colors[key] || DEFAULT_ROUTE_COLORS[key];
  }, [getColors]);

  return {
    routeColors,
    boundaryColors,
    isLoaded,
    updateColor,
    updateSimpleColors,
    resetColors,
    getColors,
    getColor,
  };
}

// 辅助函数：调整颜色亮度
function adjustBrightness(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, Math.max(0, (num >> 16) + amt));
  const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amt));
  const B = Math.min(255, Math.max(0, (num & 0x0000FF) + amt));
  return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
}
