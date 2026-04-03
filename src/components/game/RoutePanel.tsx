'use client';

import { useState, useMemo } from 'react';
import { GameState, Route, Airport, OwnedAircraft, RouteCategory, RouteTier } from '@/types/game';
import { AVAILABLE_AIRCRAFTS, calculateTicketPrice, calculateCargoPrice } from '@/constants/gameData';
import { formatMoney } from '@/utils/formatMoney';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

interface RoutePanelProps {
  gameState: GameState;
  isOpen: boolean;
  onClose: () => void;
  onUnlockRoute: (routeId: string) => void;
  onAssignAircraft: (aircraftId: string, routeId: string) => void;
  onShowRouteWarning?: (title: string, message: string, details?: string[]) => void;
}

// 获取航线类型颜色
const getRouteColor = (category: RouteCategory | undefined, tier: RouteTier | undefined): string => {
  const colors: Record<string, string> = {
    'passenger_trunk': 'bg-blue-500',
    'passenger_regional': 'bg-blue-400',
    'passenger_international': 'bg-purple-500',
    'cargo_trunk': 'bg-orange-500',
    'cargo_regional': 'bg-orange-400',
    'cargo_international': 'bg-red-500',
  };
  return colors[`${category || 'passenger'}_${tier || 'regional'}`] || 'bg-gray-500';
};

// 获取航线类型标签
const getRouteLabel = (category: RouteCategory | undefined, tier: RouteTier | undefined): string => {
  const categoryLabel = category === 'cargo' ? '货运' : '客运';
  const tierLabel = tier === 'international' ? '国际' : tier === 'trunk' ? '干线' : '支线';
  return `${tierLabel}${categoryLabel}`;
};

// 获取国家国旗
const getCountryFlag = (countryCode: string): string => {
  const flags: Record<string, string> = {
    'CN': '🇨🇳', 'JP': '🇯🇵', 'KR': '🇰🇷', 'SG': '🇸🇬', 'HK': '🇭🇰',
    'TW': '🇹🇼', 'TH': '🇹🇭', 'MY': '🇲🇾', 'IN': '🇮🇳', 'AE': '🇦🇪',
    'SA': '🇸🇦', 'GB': '🇬🇧', 'FR': '🇫🇷', 'DE': '🇩🇪', 'NL': '🇳🇱',
    'ES': '🇪🇸', 'IT': '🇮🇹', 'RU': '🇷🇺', 'US': '🇺🇸', 'CA': '🇨🇦',
    'AU': '🇦🇺', 'NZ': '🇳🇿', 'BR': '🇧🇷', 'AR': '🇦🇷', 'ZA': '🇿🇦',
    'EG': '🇪🇬',
  };
  return flags[countryCode] || '🌍';
};

// 计算航线类型
const calculateRouteType = (route: Route, airports: Airport[]): { category: RouteCategory; tier: RouteTier } => {
  const fromAirport = airports.find(a => a.id === route.fromAirportId);
  const toAirport = airports.find(a => a.id === route.toAirportId);
  
  const isInternational = fromAirport?.country !== toAirport?.country;
  
  let tier: RouteTier = 'regional';
  if (isInternational) {
    tier = 'international';
  } else if (route.distance > 1500 || fromAirport?.tier === 'hub' || toAirport?.tier === 'hub') {
    tier = 'trunk';
  }
  
  const category: RouteCategory = route.passengerPrice > route.cargoPrice * 50 ? 'passenger' : 'cargo';
  
  return { category, tier };
};

export default function RoutePanel({
  gameState,
  isOpen,
  onClose,
  onUnlockRoute,
  onAssignAircraft,
  onShowRouteWarning,
}: RoutePanelProps) {
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedAircraftId, setSelectedAircraftId] = useState<string | null>(null);

  // 分类航线
  const { unlockedRoutes, lockedRoutes, activeRoutes } = useMemo(() => {
    const unlocked = gameState.routes.filter(r => r.unlocked);
    const locked = gameState.routes.filter(r => !r.unlocked).filter(r => {
      const fromAirport = gameState.airports.find(a => a.id === r.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === r.toAirportId);
      return fromAirport?.unlocked && toAirport?.unlocked;
    });
    const active = unlocked.filter(r => r.aircraftId);
    
    return { unlockedRoutes: unlocked, lockedRoutes: locked, activeRoutes: active };
  }, [gameState.routes, gameState.airports]);

  // 检测航线不能运营的原因
  const getRouteOperationIssues = (route: Route): { canOperate: boolean; reasons: string[] } => {
    const reasons: string[] = [];
    
    const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
    const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
    
    // 检查两端机场是否有基础设施
    const fromFacilities = gameState.facilities.filter(f => f.airportId === route.fromAirportId);
    const toFacilities = gameState.facilities.filter(f => f.airportId === route.toAirportId);
    
    const hasFromRunway = fromFacilities.some(f => f.type === 'flight-runway');
    const hasFromTower = fromFacilities.some(f => f.type === 'flight-tower');
    const hasFromGate = fromFacilities.some(f => f.type === 'terminal-gate');
    
    const hasToRunway = toFacilities.some(f => f.type === 'flight-runway');
    const hasToTower = toFacilities.some(f => f.type === 'flight-tower');
    const hasToGate = toFacilities.some(f => f.type === 'terminal-gate');
    
    if (!hasFromRunway) reasons.push(`${fromAirport?.city}机场缺少跑道`);
    if (!hasFromTower) reasons.push(`${fromAirport?.city}机场缺少塔台`);
    if (!hasFromGate) reasons.push(`${fromAirport?.city}机场缺少登机口`);
    
    if (!hasToRunway) reasons.push(`${toAirport?.city}机场缺少跑道`);
    if (!hasToTower) reasons.push(`${toAirport?.city}机场缺少塔台`);
    if (!hasToGate) reasons.push(`${toAirport?.city}机场缺少登机口`);
    
    // 检查是否有空闲飞机
    const idleAircraftForRoute = gameState.ownedAircraft.filter(a => a.status === 'idle');
    if (idleAircraftForRoute.length === 0) {
      reasons.push('没有空闲飞机可分配');
    }
    
    return { canOperate: reasons.length === 0, reasons };
  };

  // 空闲飞机
  const idleAircraft = gameState.ownedAircraft.filter(a => a.status === 'idle');

  // 统计数据
  const stats = useMemo(() => {
    let passengerTrunk = 0;
    let passengerRegional = 0;
    let passengerInternational = 0;
    let cargoTrunk = 0;
    let cargoRegional = 0;
    let cargoInternational = 0;

    unlockedRoutes.forEach(route => {
      const { category, tier } = calculateRouteType(route, gameState.airports);
      if (category === 'passenger') {
        if (tier === 'international') passengerInternational++;
        else if (tier === 'trunk') passengerTrunk++;
        else passengerRegional++;
      } else {
        if (tier === 'international') cargoInternational++;
        else if (tier === 'trunk') cargoTrunk++;
        else cargoRegional++;
      }
    });

    return {
      passengerTrunk,
      passengerRegional,
      passengerInternational,
      cargoTrunk,
      cargoRegional,
      cargoInternational,
      total: unlockedRoutes.length,
      active: activeRoutes.length,
    };
  }, [unlockedRoutes, activeRoutes, gameState.airports]);

  // 分配飞机
  const handleAssignAircraft = () => {
    if (selectedRouteId && selectedAircraftId) {
      onAssignAircraft(selectedAircraftId, selectedRouteId);
      setSelectedRouteId(null);
      setSelectedAircraftId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[85vh] p-0 gap-0">
        {/* 头部 */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-3 md:p-4">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <DialogTitle className="text-lg md:text-xl font-bold flex items-center gap-2">
                  <span className="text-xl md:text-2xl">🗺️</span>
                  <span>航线总览</span>
                </DialogTitle>
                <DialogDescription className="sr-only">
                  航线总览，查看和管理所有航线
                </DialogDescription>
                <p className="text-indigo-200 mt-1 text-xs md:text-sm">
                  已开通 {stats.total} 条航线，{stats.active} 条正在运营
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-base md:text-lg font-bold">💰 {gameState.money >= 1000 ? `${(gameState.money / 1000).toFixed(1)}K` : Math.floor(gameState.money)}</div>
                <div className="text-indigo-200 text-xs">可用余额</div>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* 航线分类统计 */}
        <div className="bg-gray-50 px-2 md:px-4 py-2 border-b flex items-center gap-1 md:gap-3 overflow-x-auto">
          <Badge className="bg-blue-500 text-white text-xs whitespace-nowrap">干线客运: {stats.passengerTrunk}</Badge>
          <Badge className="bg-blue-400 text-white text-xs whitespace-nowrap">支线客运: {stats.passengerRegional}</Badge>
          <Badge className="bg-purple-500 text-white text-xs whitespace-nowrap hidden sm:flex">国际客运: {stats.passengerInternational}</Badge>
          <Badge className="bg-orange-500 text-white text-xs whitespace-nowrap hidden sm:flex">干线货运: {stats.cargoTrunk}</Badge>
          <Badge className="bg-red-500 text-white text-xs whitespace-nowrap hidden md:flex">国际货运: {stats.cargoInternational}</Badge>
        </div>

        <Tabs defaultValue="active" className="flex-1">
          <TabsList className="grid grid-cols-3 p-1 m-1 md:m-2 h-auto">
            <TabsTrigger value="active" className="text-xs md:text-sm px-2 py-1.5">
              ✈️ 运营中 ({activeRoutes.length})
            </TabsTrigger>
            <TabsTrigger value="unlocked" className="text-xs md:text-sm px-2 py-1.5">
              🔓 已开通 ({unlockedRoutes.length})
            </TabsTrigger>
            <TabsTrigger value="locked" className="text-xs md:text-sm px-2 py-1.5">
              🔒 可解锁 ({lockedRoutes.length})
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[45vh] md:h-[450px]">
            {/* 运营中的航线 */}
            <TabsContent value="active" className="p-2 md:p-4">
              {activeRoutes.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-2">✈️</div>
                  <div>暂无运营中的航线</div>
                  <div className="text-sm mt-2">请先分配飞机到已开通的航线</div>
                </div>
              ) : (
                <div className="space-y-2 md:space-y-3">
                  {activeRoutes.map(route => {
                    const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
                    const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
                    const aircraft = gameState.ownedAircraft.find(a => a.id === route.aircraftId);
                    const aircraftInfo = AVAILABLE_AIRCRAFTS.find(a => a.id === aircraft?.aircraftId);
                    const { category, tier } = calculateRouteType(route, gameState.airports);

                    return (
                      <div
                        key={route.id}
                        className="bg-white rounded-lg p-2 md:p-3 border shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                            <Badge className={`${getRouteColor(category, tier)} text-xs`}>
                              {getRouteLabel(category, tier)}
                            </Badge>
                            <div className="flex items-center gap-1 md:gap-2 text-sm">
                              <span>{getCountryFlag(fromAirport?.country || 'CN')}</span>
                              <span className="font-medium">{fromAirport?.city}</span>
                              <span className="text-gray-400">✈️</span>
                              <span className="font-medium">{toAirport?.city}</span>
                              <span>{getCountryFlag(toAirport?.country || 'CN')}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 md:gap-2">
                            <span className="text-xs md:text-sm text-gray-500 hidden sm:inline">{aircraftInfo?.name}</span>
                            <span className="text-base md:text-lg">{aircraftInfo?.icon}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 md:gap-4 mt-2 text-xs md:text-sm text-gray-500 flex-wrap">
                          <span>距离: {route.distance}km</span>
                          <span>票价: {calculateTicketPrice(route.distance)}💰</span>
                          <span className="text-green-600">+{Math.floor(route.distance * 0.01)}/秒</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* 已开通航线 */}
            <TabsContent value="unlocked" className="p-2 md:p-4">
              {unlockedRoutes.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-2">🔓</div>
                  <div>暂无已开通的航线</div>
                </div>
              ) : (
                <div className="space-y-2 md:space-y-3">
                  {unlockedRoutes.map(route => {
                    const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
                    const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
                    const { category, tier } = calculateRouteType(route, gameState.airports);
                    const isActive = !!route.aircraftId;
                    const isSelected = selectedRouteId === route.id;
                    const { canOperate, reasons } = getRouteOperationIssues(route);
                    const showWarning = !isActive && !canOperate;

                    return (
                      <div
                        key={route.id}
                        className={`rounded-lg p-2 md:p-3 border shadow-sm cursor-pointer transition-all ${
                          isSelected ? 'bg-blue-50 border-blue-400' : 
                          showWarning ? 'bg-red-50 border-red-300' : 'bg-white'
                        }`}
                        onClick={() => {
                          if (showWarning && onShowRouteWarning) {
                            onShowRouteWarning(
                              '⚠️ 航线无法运营',
                              `${fromAirport?.city} ↔ ${toAirport?.city} 航线已开通但无法运营`,
                              reasons
                            );
                          }
                          setSelectedRouteId(isSelected ? null : route.id);
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                            <Badge className={`${getRouteColor(category, tier)} text-xs`}>
                              {getRouteLabel(category, tier)}
                            </Badge>
                            <div className="flex items-center gap-1 md:gap-2 text-sm">
                              <span>{getCountryFlag(fromAirport?.country || 'CN')}</span>
                              <span className="font-medium">{fromAirport?.city}</span>
                              <span className="text-gray-400">✈️</span>
                              <span className="font-medium">{toAirport?.city}</span>
                              <span>{getCountryFlag(toAirport?.country || 'CN')}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {showWarning && (
                              <Badge className="bg-red-500 text-white text-xs animate-pulse">⚠️ 无法运营</Badge>
                            )}
                            {isActive && (
                              <Badge className="bg-green-500 text-white text-xs">运营中</Badge>
                            )}
                          </div>
                        </div>
                        
                        {/* 无法运营提示 */}
                        {showWarning && (
                          <div className="mt-2 p-2 bg-red-100 rounded text-xs text-red-700">
                            <span className="font-medium">原因：</span>
                            {reasons.slice(0, 2).join('、')}
                            {reasons.length > 2 && <span> 等{reasons.length}项</span>}
                          </div>
                        )}
                        
                        {/* 分配飞机 */}
                        {isSelected && !isActive && idleAircraft.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <div className="text-sm font-medium mb-2">分配飞机:</div>
                            <div className="flex flex-wrap gap-2">
                              {idleAircraft.map(ac => {
                                const acInfo = AVAILABLE_AIRCRAFTS.find(a => a.id === ac.aircraftId);
                                const isSelectedAircraft = selectedAircraftId === ac.id;
                                return (
                                  <Button
                                    key={ac.id}
                                    variant={isSelectedAircraft ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAircraftId(isSelectedAircraft ? null : ac.id);
                                    }}
                                  >
                                    {acInfo?.icon} {acInfo?.name}
                                  </Button>
                                );
                              })}
                            </div>
                            {selectedAircraftId && (
                              <Button
                                className="mt-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAssignAircraft();
                                }}
                              >
                                确认分配
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* 可解锁航线 */}
            <TabsContent value="locked" className="p-2 md:p-4">
              {lockedRoutes.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-2">🎉</div>
                  <div>所有可用航线都已开通！</div>
                </div>
              ) : (
                <div className="space-y-2 md:space-y-3">
                  {lockedRoutes.map(route => {
                    const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
                    const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
                    const { category, tier } = calculateRouteType(route, gameState.airports);
                    const canUnlock = gameState.money >= route.unlockCost;

                    return (
                      <div
                        key={route.id}
                        className="bg-white rounded-lg p-2 md:p-3 border shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                            <Badge className={`${getRouteColor(category, tier)} text-xs`}>
                              {getRouteLabel(category, tier)}
                            </Badge>
                            <div className="flex items-center gap-1 md:gap-2 text-sm">
                              <span>{getCountryFlag(fromAirport?.country || 'CN')}</span>
                              <span className="font-medium">{fromAirport?.city}</span>
                              <span className="text-gray-400">✈️</span>
                              <span className="font-medium">{toAirport?.city}</span>
                              <span>{getCountryFlag(toAirport?.country || 'CN')}</span>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs h-7"
                            disabled={!canUnlock}
                            onClick={() => onUnlockRoute(route.id)}
                          >
                            {canUnlock ? `${formatMoney(route.unlockCost)} 开通` : '金币不足'}
                          </Button>
                        </div>
                        <div className="flex items-center gap-2 md:gap-4 mt-2 text-xs md:text-sm text-gray-500 flex-wrap">
                          <span>距离: {route.distance}km</span>
                          <span>票价: {calculateTicketPrice(route.distance)}💰</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
