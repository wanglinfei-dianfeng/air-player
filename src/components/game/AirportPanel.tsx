'use client';

import { useState, useMemo } from 'react';
import { GameState, Airport, Facility } from '@/types/game';
import { FACILITY_TYPES, FACILITY_CATEGORIES, PLAYER_LEVEL_REWARDS, getPriceByTier, getAirportPriceTier } from '@/constants/gameData';
import { formatMoney } from '@/utils/formatMoney';
import { Button } from '@/components/ui/button';
import { calculateLevelBonus } from '@/hooks/useGameState';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import AirportScene from './AirportScene';
import FacilityInteraction from './FacilityInteraction';

interface AirportPanelProps {
  gameState: GameState;
  selectedAirportId: string | null;
  onClose: () => void;
  onBuildFacility: (airportId: string, facilityType: string) => void;
  onUpgradeFacility: (facilityId: string) => void;
  onBuildTerminal: (airportId: string, terminalType: string) => void;
  onUpgradeAirport: (airportId: string) => void;
  onSellAirport: (airportId: string) => void;
}

export default function AirportPanel({
  gameState,
  selectedAirportId,
  onClose,
  onBuildFacility,
  onUpgradeFacility,
  onBuildTerminal,
  onUpgradeAirport,
  onSellAirport,
}: AirportPanelProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedCategory, setSelectedCategory] = useState('terminal');
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null);
  const [showSellConfirm, setShowSellConfirm] = useState(false);

  const airport = gameState.airports.find((a) => a.id === selectedAirportId);
  const airportFacilities = gameState.facilities.filter((f) => f.airportId === selectedAirportId);
  const levelBonus = calculateLevelBonus(gameState.playerLevel);

  // 计算机场总收入（包含机场等级加成和200级后的额外加成）
  const airportIncome = useMemo(() => {
    if (!airport) return 0;
    // 机场等级收益加成：每级增加10%
    const airportLevelBonus = 1 + (airport.level - 1) * 0.1;
    // 200级后新建机场的额外等级加成
    const extraBonus = airport.levelBonusExtra || 0;
    
    const facilityIncome = airportFacilities.reduce((sum, f) => {
      const type = FACILITY_TYPES[f.type];
      if (!type) return sum;
      // 设施收益 = 基础收益 × 设施等级加成 × 机场等级加成 × 玩家等级加成 × 额外加成
      return sum + (type.baseIncome + (f.level - 1) * type.incomePerLevel) * airportLevelBonus * levelBonus * (1 + extraBonus);
    }, 0);

    const baseIncome = (airport.baseIncome || 0) * levelBonus * (1 + extraBonus);
    return facilityIncome + baseIncome;
  }, [airport, airportFacilities, levelBonus]);

  // 检查是否有可升级的设施 - 必须在条件返回之前
  const hasUpgradableFacilities = useMemo(() => {
    return airportFacilities.some((facility) => {
      const type = FACILITY_TYPES[facility.type];
      if (!type) return false;
      return facility.level < type.maxLevel && gameState.money >= facility.upgradeCost;
    });
  }, [airportFacilities, gameState.money]);

  // 检查是否有可建设的设施 - 必须在条件返回之前
  const hasBuildableFacilities = useMemo(() => {
    if (!airport) return false;
    const priceTier = getAirportPriceTier(airport);
    const totalFacilitiesBuilt = gameState.facilities.length;
    // 改为每次增长20%
    const facilityMultiplier = Math.pow(1.2, Math.floor(totalFacilitiesBuilt / 3));
    
    return Object.entries(FACILITY_TYPES)
      .filter(([_, info]) => info.category === 'terminal' || info.category === 'flight')
      .some(([type, info]) => {
        const isBuilt = airportFacilities.some(f => f.type === type);
        if (isBuilt) return false;
        if (info.unlockLevel && gameState.playerLevel < info.unlockLevel) return false;
        const basePrice = getPriceByTier(info.baseCost, priceTier);
        const actualCost = Math.floor(basePrice * facilityMultiplier);
        return gameState.money >= actualCost;
      });
  }, [airport, airportFacilities, gameState.facilities.length, gameState.money, gameState.playerLevel]);

  // 计算该机场的航线数量（起点或终点都算）
  const airportRouteCount = useMemo(() => {
    if (!airport) return { total: 0, active: 0 };
    
    // 统计以该机场为起点或终点的所有航线
    const relatedRoutes = gameState.routes.filter(route => 
      route.fromAirportId === airport.id || route.toAirportId === airport.id
    );
    
    // 已开通且有飞机运营的航线
    const activeRoutes = relatedRoutes.filter(route => route.unlocked && route.aircraftId);
    
    return {
      total: relatedRoutes.length,
      active: activeRoutes.length,
    };
  }, [airport, gameState.routes]);

  // 计算机场售卖价格 - 必须在条件返回之前
  const sellPrice = useMemo(() => {
    if (!airport) return 0;
    
    // 未解锁的机场不能售卖
    if (!airport.unlocked) return 0;
    // 系统预置机场（unlockCost === 0）不能售卖
    if (airport.unlockCost === 0) return 0;
    
    // 1. 机场解锁成本
    let totalValue = airport.unlockCost || 0;
    
    // 2. 设施累计投入
    const airportFacilitiesForCalc = gameState.facilities.filter((f) => f.airportId === airport.id);
    airportFacilitiesForCalc.forEach((facility) => {
      const facilityType = FACILITY_TYPES[facility.type];
      if (facilityType) {
        let facilityInvestment = facilityType.baseCost;
        let currentCost = facilityType.baseCost;
        for (let i = 1; i < facility.level; i++) {
          currentCost = Math.floor(currentCost * 1.5);
          facilityInvestment += currentCost;
        }
        totalValue += facilityInvestment;
      }
    });
    
    // 3. 航站楼成本
    const airportTerminals = airport.terminals || [];
    const terminalCosts: Record<string, number> = {
      'T1': 5000, 'T2': 10000, 'T3': 20000, 'T4': 40000, 'satellite': 30000,
    };
    airportTerminals.forEach((terminal) => {
      const baseCost = terminalCosts[terminal.type] || 5000;
      let terminalInvestment = baseCost;
      let currentCost = baseCost;
      for (let i = 1; i < terminal.level; i++) {
        currentCost = Math.floor(currentCost * 1.3);
        terminalInvestment += currentCost;
      }
      totalValue += terminalInvestment;
    });
    
    // 4. 机场等级升级成本
    const levelConfig = { 1: 1000, 2: 3000, 3: 8000, 4: 20000, 5: 50000 };
    for (let i = 1; i < airport.level; i++) {
      totalValue += levelConfig[i as keyof typeof levelConfig] || 0;
    }
    
    return totalValue;
  }, [airport, gameState.facilities]);

  // 是否可以售卖（已解锁且非系统预置机场）
  // 系统预置机场：unlockCost === 0 表示系统免费赠送的初始机场
  // 用户解锁的机场：unlockCost > 0，可以售卖
  // 未解锁的机场：不可售卖
  const canSell = useMemo(() => {
    if (!airport) return false;
    // 未解锁的机场不能售卖
    if (!airport.unlocked) return false;
    // 系统预置机场（unlockCost === 0）不能售卖
    if (airport.unlockCost === 0) return false;
    return true;
  }, [airport]);

  // 条件返回必须在所有 hooks 之后
  if (!airport) {
    return null;
  }

  const getTierBadge = (tier?: string) => {
    switch (tier) {
      case 'hub':
        return <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-2 py-0.5 rounded-full">🌟 枢纽</span>;
      case 'trunk':
        return <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-0.5 rounded-full">✈️ 干线</span>;
      case 'regional':
        return <span className="bg-gray-100 text-gray-800 text-xs font-bold px-2 py-0.5 rounded-full">🛩️ 支线</span>;
      default:
        return null;
    }
  };

  // 按分类筛选设施
  const getFacilitiesByCategory = () => {
    const result: Record<string, { type: string; info: typeof FACILITY_TYPES[string] }[]> = {};

    Object.entries(FACILITY_TYPES).forEach(([type, info]) => {
      if (info.unlockLevel && gameState.playerLevel < info.unlockLevel) return;
      if (info.category !== selectedCategory) return;

      if (!result[info.category]) {
        result[info.category] = [];
      }
      result[info.category].push({ type, info });
    });

    return result;
  };

  // 检查设施是否已建造
  const isFacilityBuilt = (type: string) => {
    return airportFacilities.some((f) => f.type === type);
  };

  // 获取已建造的设施
  const getBuiltFacility = (type: string) => {
    return airportFacilities.find((f) => f.type === type);
  };

  const upgradeCost = airport.level * 500;

  // 处理售卖确认
  const handleSellConfirm = () => {
    if (airport) {
      onSellAirport(airport.id);
      onClose();
    }
  };

  return (
    <>
    <Dialog open={!!selectedAirportId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] max-h-[90vh] p-0 gap-0 flex flex-col">
        {/* 头部 */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-3 md:p-4 shrink-0">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-lg md:text-xl font-bold flex items-center gap-2">
                  <span className="text-2xl md:text-3xl shrink-0">
                    {airport.isSuperHub ? '⭐' : airport.tier === 'hub' ? '🌟' : airport.tier === 'trunk' ? '✈️' : '🛩️'}
                  </span>
                  <span className="truncate">{airport.name}</span>
                </DialogTitle>
                <DialogDescription className="sr-only">
                  {airport.name} 机场详情，位于 {airport.city}, {airport.country}
                </DialogDescription>
                <p className="text-blue-100 mt-1 flex items-center gap-2 flex-wrap text-xs md:text-sm">
                  <span>{airport.city}, {airport.country}</span>
                  {getTierBadge(airport.tier)}
                  <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full">
                    Lv.{airport.level}
                  </span>
                  {(airport.levelBonusExtra || 0) > 0 && (
                    <span className="bg-gradient-to-r from-amber-400 to-orange-400 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                      ✨ +{((airport.levelBonusExtra || 0) * 100).toFixed(1)}% 加成
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xl md:text-2xl font-bold">💰 {Math.floor(airportIncome)}/秒</div>
                <div className="text-blue-200 text-xs">当前收入率</div>
                {/* 售卖按钮 */}
                {canSell && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 bg-red-500/80 hover:bg-red-600 text-white border-red-400 text-xs"
                    onClick={() => setShowSellConfirm(true)}
                  >
                    💸 售卖机场
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* 内容区 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid grid-cols-3 p-1 m-1 md:m-2 h-auto shrink-0">
            <TabsTrigger value="overview" className="text-xs md:text-sm px-2 py-1.5">📊 概览</TabsTrigger>
            <TabsTrigger value="facilities" className="text-xs md:text-sm px-2 py-1.5 relative">
              🏗️ 设施
              {(hasUpgradableFacilities || hasBuildableFacilities) && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </TabsTrigger>
            <TabsTrigger value="terminals" className="text-xs md:text-sm px-2 py-1.5">🏛️ 航站楼</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 min-h-0" style={{ height: 'calc(90vh - 180px)' }}>
            {/* 概览标签 */}
            <TabsContent value="overview" className="p-2 md:p-4 space-y-3 md:space-y-4">
              {/* 机场场景视图 */}
              <AirportScene
                airport={airport}
                facilities={airportFacilities}
                onBuildFacility={() => setActiveTab('facilities')}
              />

              {/* 统计卡片 */}
              <div className="grid grid-cols-5 gap-1.5">
                <div className="bg-blue-50 rounded-lg p-1.5 md:p-2 text-center">
                  <div className="text-lg md:text-xl font-bold text-blue-600">{airportFacilities.length}</div>
                  <div className="text-xs text-gray-600">设施</div>
                </div>
                <div className="bg-sky-50 rounded-lg p-1.5 md:p-2 text-center">
                  <div className="text-lg md:text-xl font-bold text-sky-600">{airportRouteCount.active}/{airportRouteCount.total}</div>
                  <div className="text-xs text-gray-600">航线</div>
                </div>
                <div className="bg-green-50 rounded-lg p-1.5 md:p-2 text-center">
                  <div className="text-lg md:text-xl font-bold text-green-600">{airport.passengerCapacity}</div>
                  <div className="text-xs text-gray-600">旅客</div>
                </div>
                <div className="bg-orange-50 rounded-lg p-1.5 md:p-2 text-center">
                  <div className="text-lg md:text-xl font-bold text-orange-600">{airport.cargoCapacity}</div>
                  <div className="text-xs text-gray-600">货运</div>
                </div>
                <div className="bg-purple-50 rounded-lg p-1.5 md:p-2 text-center">
                  <div className="text-lg md:text-xl font-bold text-purple-600">{getAirportPriceTier(airport)}</div>
                  <div className="text-xs text-gray-600">层级</div>
                </div>
              </div>

              {/* 可升级设施提示 */}
              {hasUpgradableFacilities && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-2 border border-blue-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl relative">
                      ⬆️
                      <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    </span>
                    <div>
                      <div className="font-bold text-blue-800 text-sm">有设施可升级！</div>
                      <div className="text-xs text-blue-600">点击设施卡片升级，提升收益</div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setActiveTab('facilities')}
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs h-7"
                  >
                    去升级
                  </Button>
                </div>
              )}

              {/* 收入详情 */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-2">
                <div className="text-xs font-bold text-gray-700 mb-1">💰 收入构成</div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="text-center">
                    <div className="text-gray-500">基础</div>
                    <div className="font-bold text-green-600">+{(airport.baseIncome || 0) * levelBonus}/秒</div>
                  </div>
                  <div className="text-center">
                    <div className="text-gray-500">设施</div>
                    <div className="font-bold text-green-600">+{Math.floor(airportIncome - (airport.baseIncome || 0) * levelBonus)}/秒</div>
                  </div>
                  <div className="text-center">
                    <div className="text-gray-500">加成</div>
                    <div className="font-bold text-blue-600">x{levelBonus.toFixed(1)}</div>
                  </div>
                </div>
              </div>

              {/* 机场升级 */}
              {airport.level < 5 && (
                <div className="bg-gray-50 rounded-lg p-2 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-gray-800 text-sm">⬆️ 机场升级 Lv.{airport.level} → Lv.{airport.level + 1}</div>
                    <div className="text-xs text-gray-500">+50 旅客 · +25 货运</div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onUpgradeAirport(airport.id)}
                    disabled={gameState.money < upgradeCost}
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs h-7"
                  >
                    {formatMoney(upgradeCost)}
                  </Button>
                </div>
              )}

              {/* 已建设施列表 */}
              {airportFacilities.length > 0 && (
                <div>
                  <div className="text-sm font-bold text-gray-700 mb-2">🏗️ 已建设施 ({airportFacilities.length})</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {airportFacilities.map((facility) => {
                      const type = FACILITY_TYPES[facility.type];
                      if (!type) return null;

                      const facilityIncome = (type.baseIncome + (facility.level - 1) * type.incomePerLevel) * (1 + (airport.level - 1) * 0.1) * levelBonus;
                      const canUpgrade = facility.level < type.maxLevel && gameState.money >= facility.upgradeCost;
                      const showUpgradeButton = facility.level < type.maxLevel;

                      return (
                        <div
                          key={facility.id}
                          className={`rounded-lg p-2 border cursor-pointer hover:shadow-md transition-all relative ${
                            canUpgrade 
                              ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-400 ring-2 ring-blue-300' 
                              : 'bg-white'
                          }`}
                          onClick={() => setSelectedFacility(facility)}
                        >
                          {/* 可升级红点标识 */}
                          {canUpgrade && (
                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                          )}
                          <div className="flex flex-col items-center text-center gap-1">
                            <span className={`text-2xl transition-transform ${canUpgrade ? 'animate-bounce' : 'hover:scale-125'}`}>{type.icon}</span>
                            <div className="w-full">
                              <div className="font-medium text-xs truncate">{type.name}</div>
                              <div className="text-xs text-gray-500">Lv.{facility.level}/{type.maxLevel}</div>
                              <div className={`text-xs font-bold mt-0.5 ${type.baseIncome > 0 ? 'text-green-600' : 'text-gray-400'}`}>
                                {type.baseIncome > 0 ? `+${Math.floor(facilityIncome)}/秒` : '基础'}
                              </div>
                              {showUpgradeButton && (
                                <div className="mt-1">
                                  <Button
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpgradeFacility(facility.id);
                                    }}
                                    disabled={!canUpgrade}
                                    className={`text-white text-xs h-6 px-2 w-full ${
                                      canUpgrade 
                                        ? 'bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600' 
                                        : 'bg-gray-400 cursor-not-allowed'
                                    }`}
                                  >
                                    ⬆️ {formatMoney(facility.upgradeCost)}
                                  </Button>
                                  {!canUpgrade && (
                                    <div className="text-xs text-red-500 mt-0.5">金币不足</div>
                                  )}
                                </div>
                              )}
                              {facility.level >= type.maxLevel && (
                                <div className="text-xs text-gray-500 mt-1">已满级</div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* 设施标签 */}
            <TabsContent value="facilities" className="p-2 md:p-4">
              {/* 分类选择 */}
              <div className="flex flex-wrap gap-1 mb-3">
                {Object.entries(FACILITY_CATEGORIES).map(([key, category]) => (
                  <Button
                    key={key}
                    variant={selectedCategory === key ? 'default' : 'outline'}
                    onClick={() => setSelectedCategory(key)}
                    className="text-xs h-7 px-2"
                  >
                    {category.icon} {category.name}
                  </Button>
                ))}
              </div>

              {/* 设施列表 */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(FACILITY_TYPES)
                  .filter(([_, info]) => info.category === selectedCategory)
                  .filter(([_, info]) => !info.unlockLevel || gameState.playerLevel >= info.unlockLevel)
                  .map(([type, info]) => {
                    const builtFacility = getBuiltFacility(type);
                    const priceTier = getAirportPriceTier(airport);
                    // 计算基础价格
                    const basePrice = getPriceByTier(info.baseCost, priceTier);
                    // 计算增长倍数（每3个设施增长20%）
                    const totalFacilitiesBuilt = gameState.facilities.length;
                    const facilityMultiplier = Math.pow(1.2, Math.floor(totalFacilitiesBuilt / 3));
                    // 计算该机场所在城市的机场数量
                    const cityAirports = gameState.airports.filter(a => a.city === airport.city);
                    const cityMultiplier = Math.pow(1.2, Math.max(0, cityAirports.length - 1));
                    
                    // 最终价格
                    let actualCost = Math.floor(basePrice * facilityMultiplier * cityMultiplier);
                    
                    // 六个基础设施之外的其他设施，如果价格超过11,000,000则乘以10%
                    const basicFacilities = ['flight-runway', 'flight-tower', 'flight-apron', 'terminal-gate', 'terminal-lounge', 'terminal-security'];
                    if (!basicFacilities.includes(type) && actualCost > 11000000) {
                      actualCost = Math.floor(actualCost * 0.1);
                    }
                    
                    const canBuild = gameState.money >= actualCost;
                    
                    // 已建造设施的升级相关计算
                    const canUpgrade = builtFacility && builtFacility.level < info.maxLevel && gameState.money >= builtFacility.upgradeCost;
                    const showUpgradeButton = builtFacility && builtFacility.level < info.maxLevel;

                    return (
                      <div
                        key={type}
                        className={`rounded-lg p-2 border relative ${
                          builtFacility 
                            ? canUpgrade 
                              ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-400 ring-2 ring-blue-300' 
                              : 'bg-green-50 border-green-200'
                            : 'bg-white'
                        }`}
                      >
                        {/* 可升级红点标识 */}
                        {canUpgrade && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                        )}
                        <div className="flex flex-col items-center text-center gap-1">
                          <span className={`text-2xl ${canUpgrade ? 'animate-bounce' : ''}`}>{info.icon}</span>
                          <div className="w-full">
                            <div className="font-medium text-xs truncate">{info.name}</div>
                            <div className="flex items-center justify-center gap-1 mt-0.5">
                              {builtFacility && (
                                <span className="bg-green-500 text-white text-xs px-1 rounded">
                                  Lv.{builtFacility.level}/{info.maxLevel}
                                </span>
                              )}
                              {info.baseIncome === 0 && (
                                <span className="bg-gray-200 text-gray-600 text-xs px-1 rounded">
                                  基础
                                </span>
                              )}
                            </div>
                            {/* 已建造设施显示收入和升级信息 */}
                            {builtFacility ? (
                              <>
                                <div className="text-xs mt-1">
                                  <span className={info.baseIncome > 0 ? 'text-green-600 font-medium' : 'text-gray-400'}>
                                    {info.baseIncome > 0 
                                      ? `+${Math.floor((info.baseIncome + (builtFacility.level - 1) * info.incomePerLevel) * (1 + (airport.level - 1) * 0.1) * calculateLevelBonus(gameState.playerLevel))}/秒` 
                                      : '无收入'
                                    }
                                  </span>
                                </div>
                                {showUpgradeButton && (
                                  <div className="mt-1">
                                    <Button
                                      size="sm"
                                      onClick={() => onUpgradeFacility(builtFacility.id)}
                                      disabled={!canUpgrade}
                                      className={`text-white text-xs h-6 px-2 w-full ${
                                        canUpgrade 
                                          ? 'bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600' 
                                          : 'bg-gray-400 cursor-not-allowed'
                                      }`}
                                    >
                                      ⬆️ {formatMoney(builtFacility.upgradeCost)}
                                    </Button>
                                    {!canUpgrade && (
                                      <div className="text-xs text-red-500 mt-0.5">金币不足</div>
                                    )}
                                  </div>
                                )}
                                {builtFacility.level >= info.maxLevel && (
                                  <div className="text-xs text-gray-500 mt-1">已满级</div>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="text-xs mt-1">
                                  <span className={info.baseIncome > 0 ? 'text-green-600 font-medium' : 'text-gray-400'}>
                                    {info.baseIncome > 0 ? `+${info.baseIncome}/秒` : '无收入'}
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500">{formatMoney(actualCost)}</div>
                              </>
                            )}
                          </div>
                          {!builtFacility && (
                            <Button
                              size="sm"
                              className="w-full mt-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs h-6"
                              onClick={() => onBuildFacility(airport.id, type)}
                              disabled={!canBuild}
                            >
                              {canBuild ? '建造' : '不足'}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </TabsContent>

            {/* 航站楼标签 */}
            <TabsContent value="terminals" className="p-2 md:p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { type: 'T1', name: 'T1航站楼', capacity: 50, cost: 500, icon: '🏛️' },
                  { type: 'T2', name: 'T2航站楼', capacity: 100, cost: 1200, icon: '🏛️' },
                  { type: 'T3', name: 'T3航站楼', capacity: 200, cost: 3000, icon: '🏛️' },
                  { type: 'T4', name: 'T4航站楼', capacity: 400, cost: 6000, icon: '🏛️' },
                  { type: 'satellite', name: '卫星厅', capacity: 300, cost: 4000, icon: '🛰️' },
                ].map((terminal) => {
                  const existingTerminal = (airport.terminals || []).find((t) => t.type === terminal.type);
                  const canBuild = gameState.money >= terminal.cost;

                  return (
                    <div
                      key={terminal.type}
                      className={`rounded-lg p-2 border ${
                        existingTerminal ? 'bg-green-50 border-green-200' : 'bg-white'
                      }`}
                    >
                      <div className="flex flex-col items-center text-center gap-1">
                        <span className="text-2xl">{terminal.icon}</span>
                        <div className="w-full">
                          <div className="font-medium text-xs">{terminal.name}</div>
                          {existingTerminal && (
                            <span className="bg-green-500 text-white text-xs px-1 rounded">
                              Lv.{existingTerminal.level}
                            </span>
                          )}
                          <div className="text-xs text-gray-500 mt-0.5">
                            容量 +{terminal.capacity}
                          </div>
                          <div className="text-xs text-gray-600">
                            {formatMoney(terminal.cost)}
                          </div>
                        </div>
                        {!existingTerminal && (
                          <Button
                            size="sm"
                            className="w-full mt-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs h-6"
                            onClick={() => onBuildTerminal(airport.id, terminal.type)}
                            disabled={!canBuild}
                          >
                            {canBuild ? '建造' : '不足'}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>

      {/* 设施互动动画 */}
      {selectedFacility && (
        <FacilityInteraction
          facility={selectedFacility}
          isOpen={!!selectedFacility}
          onClose={() => setSelectedFacility(null)}
        />
      )}
    </Dialog>

    {/* 售卖确认对话框 - 独立于机场详情对话框 */}
    <Dialog open={showSellConfirm} onOpenChange={setShowSellConfirm}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-red-600 flex items-center gap-2">
            💸 售卖机场确认
          </DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-800 font-medium mb-2">
              您确定要售卖「{airport?.name}」吗？
            </p>
            <p className="text-red-600 text-sm mb-3">
              售卖后将失去该机场及所有相关设施、航站楼、航线和飞机！
            </p>
            <div className="bg-white rounded p-3 border border-red-100">
              <div className="text-sm text-gray-600 mb-1">售卖价格：</div>
              <div className="text-2xl font-bold text-green-600">
                💰 {sellPrice.toLocaleString()} 金币
              </div>
              <div className="text-xs text-gray-500 mt-1">
                （机场成本 + 设施投入 + 航站楼投入 + 升级投入）
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowSellConfirm(false)}
            >
              取消
            </Button>
            <Button
              className="flex-1 bg-red-500 hover:bg-red-600 text-white"
              onClick={handleSellConfirm}
            >
              确认售卖
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </>
  );
}
