'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { SIMPLE_ROUTE_TYPES, DEFAULT_ROUTE_COLORS, DEFAULT_ROUTE_COLORS_BOUNDARY, RouteColors } from '@/hooks/useRouteColors';

interface RouteColorSettingsProps {
  open: boolean;
  onClose: () => void;
  routeColors: RouteColors;
  boundaryColors: RouteColors;
  onUpdateRouteColor: (key: keyof RouteColors, color: string, isBoundaryMode: boolean) => void;
  onResetRouteColors: (isBoundaryMode: boolean) => void;
  currentMapMode: 'satellite' | 'boundary';
}

export default function RouteColorSettings({
  open,
  onClose,
  routeColors,
  boundaryColors,
  onUpdateRouteColor,
  onResetRouteColors,
  currentMapMode,
}: RouteColorSettingsProps) {
  const [activeTab, setActiveTab] = useState<'simple' | 'advanced'>('simple');
  
  // 简化模式下的临时颜色
  const [tempPassengerColor, setTempPassengerColor] = useState('');
  const [tempCargoColor, setTempCargoColor] = useState('');
  const [tempInternationalColor, setTempInternationalColor] = useState('');

  // 当前使用的颜色配置
  const currentColors = currentMapMode === 'satellite' ? routeColors : boundaryColors;

  // 初始化临时颜色
  useEffect(() => {
    if (open) {
      setTempPassengerColor(currentColors.passenger_trunk);
      setTempCargoColor(currentColors.cargo_trunk);
      setTempInternationalColor(currentColors.passenger_international);
    }
  }, [open, currentColors]);

  // 预设颜色
  const presetColors = [
    { name: '蓝色', value: '#3b82f6' },
    { name: '绿色', value: '#22c55e' },
    { name: '红色', value: '#ef4444' },
    { name: '橙色', value: '#f97316' },
    { name: '紫色', value: '#8b5cf6' },
    { name: '青色', value: '#06b6d4' },
    { name: '粉色', value: '#ec4899' },
    { name: '黄色', value: '#eab308' },
  ];

  // 预览颜色
  const previewColors = {
    passenger_trunk: tempPassengerColor,
    passenger_regional: adjustBrightness(tempPassengerColor, 20),
    passenger_international: tempInternationalColor,
    cargo_trunk: tempCargoColor,
    cargo_regional: adjustBrightness(tempCargoColor, 20),
    cargo_international: adjustBrightness(tempCargoColor, -20),
  };

  const isBoundaryMode = currentMapMode === 'boundary';

  const handleSave = () => {
    if (activeTab === 'simple') {
      // 简单模式：更新三种基础颜色，自动派生其他颜色
      onUpdateRouteColor('passenger_trunk', tempPassengerColor, isBoundaryMode);
      onUpdateRouteColor('passenger_regional', adjustBrightness(tempPassengerColor, 20), isBoundaryMode);
      onUpdateRouteColor('passenger_international', tempInternationalColor, isBoundaryMode);
      onUpdateRouteColor('cargo_trunk', tempCargoColor, isBoundaryMode);
      onUpdateRouteColor('cargo_regional', adjustBrightness(tempCargoColor, 20), isBoundaryMode);
      onUpdateRouteColor('cargo_international', adjustBrightness(tempCargoColor, -20), isBoundaryMode);
    }
    onClose();
  };

  const handleReset = () => {
    onResetRouteColors(isBoundaryMode);
    const defaults = isBoundaryMode ? DEFAULT_ROUTE_COLORS_BOUNDARY : DEFAULT_ROUTE_COLORS;
    setTempPassengerColor(defaults.passenger_trunk);
    setTempCargoColor(defaults.cargo_trunk);
    setTempInternationalColor(defaults.passenger_international);
  };

  const mapModeLabel = isBoundaryMode ? '边界线模式' : '卫星模式';

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            🎨 航线颜色设置
          </DialogTitle>
          <DialogDescription>
            自定义{mapModeLabel}下航线显示的颜色
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* 模式切换 */}
          <div className="flex gap-2 p-1 bg-gray-100 rounded-lg">
            <Button
              variant={activeTab === 'simple' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('simple')}
              className="flex-1 text-xs"
            >
              简单模式
            </Button>
            <Button
              variant={activeTab === 'advanced' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('advanced')}
              className="flex-1 text-xs"
            >
              高级模式
            </Button>
          </div>

          {activeTab === 'simple' ? (
            /* 简单模式：只调整三种基础颜色 */
            <div className="space-y-4">
              {Object.entries(SIMPLE_ROUTE_TYPES).map(([key, config]) => {
                const tempColor = key === 'passenger' 
                  ? tempPassengerColor 
                  : key === 'cargo' 
                    ? tempCargoColor 
                    : tempInternationalColor;
                const setTempColor = key === 'passenger'
                  ? setTempPassengerColor
                  : key === 'cargo'
                    ? setTempCargoColor
                    : setTempInternationalColor;

                return (
                  <div key={key} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{config.icon}</span>
                        <span className="text-sm font-medium">{config.name}</span>
                      </div>
                      <div 
                        className="w-8 h-8 rounded-full border-2 border-gray-300"
                        style={{ backgroundColor: tempColor }}
                      />
                    </div>
                    
                    {/* 颜色选择器 */}
                    <div className="flex gap-2 flex-wrap">
                      {presetColors.map((color) => (
                        <button
                          key={color.value}
                          onClick={() => setTempColor(color.value)}
                          className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                            tempColor === color.value ? 'border-gray-800 scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: color.value }}
                          title={color.name}
                        />
                      ))}
                      {/* 自定义颜色选择器 */}
                      <label className="relative cursor-pointer">
                        <input
                          type="color"
                          value={tempColor}
                          onChange={(e) => setTempColor(e.target.value)}
                          className="absolute inset-0 w-6 h-6 opacity-0 cursor-pointer"
                        />
                        <div className="w-6 h-6 rounded-full border-2 border-dashed border-gray-400 flex items-center justify-center text-xs text-gray-500">
                          +
                        </div>
                      </label>
                    </div>
                  </div>
                );
              })}

              {/* 预览 */}
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <div className="text-xs text-gray-500 mb-2">预览效果</div>
                <div className="flex gap-2">
                  <div className="flex items-center gap-1">
                    <div 
                      className="w-8 h-1 rounded"
                      style={{ backgroundColor: previewColors.passenger_trunk }}
                    />
                    <span className="text-xs text-gray-600">客运</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div 
                      className="w-8 h-1 rounded"
                      style={{ backgroundColor: previewColors.cargo_trunk }}
                    />
                    <span className="text-xs text-gray-600">货运</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div 
                      className="w-8 h-1 rounded"
                      style={{ backgroundColor: previewColors.passenger_international }}
                    />
                    <span className="text-xs text-gray-600">国际</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* 高级模式：调整所有六种航线颜色 */
            <div className="space-y-3">
              {Object.entries(currentColors).map(([key]) => {
                const colorKey = key as keyof RouteColors;
                const currentColor = currentColors[colorKey];
                
                // 获取航线类型的显示名称
                const labels: Record<keyof RouteColors, { name: string; icon: string }> = {
                  passenger_trunk: { name: '客运干线', icon: '✈️' },
                  passenger_regional: { name: '客运支线', icon: '🛩️' },
                  passenger_international: { name: '国际客运', icon: '🌍' },
                  cargo_trunk: { name: '货运干线', icon: '📦' },
                  cargo_regional: { name: '货运支线', icon: '📮' },
                  cargo_international: { name: '国际货运', icon: '🌐' },
                };
                const label = labels[colorKey];

                return (
                  <div key={key} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{label.icon}</span>
                      <span className="text-sm">{label.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-6 h-6 rounded-full border-2 border-gray-300"
                        style={{ backgroundColor: currentColor }}
                      />
                      <label className="relative cursor-pointer">
                        <input
                          type="color"
                          value={currentColor}
                          onChange={(e) => onUpdateRouteColor(colorKey, e.target.value, isBoundaryMode)}
                          className="absolute inset-0 w-6 h-6 opacity-0 cursor-pointer"
                        />
                        <div 
                          className="w-6 h-6 rounded border border-gray-300"
                          style={{ backgroundColor: currentColor }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex justify-between pt-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs"
            >
              恢复默认
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-xs"
              >
                取消
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                className="text-xs"
              >
                保存
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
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
