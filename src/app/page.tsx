'use client';

import { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useGameState, calculateLevelBonus } from '@/hooks/useGameState';
import { useRouteColors } from '@/hooks/useRouteColors';
import StatusBar from '@/components/game/StatusBar';
import ShopPanel from '@/components/game/ShopPanel';
import AirportPanel from '@/components/game/AirportPanel';
import RoutePanel from '@/components/game/RoutePanel';
import NotificationManager from '@/components/game/NotificationManager';
import AlertModal from '@/components/game/AlertModal';
import AchievementPanel from '@/components/game/AchievementPanel';
import TaskPanel from '@/components/game/TaskPanel';
import BuildAnimation from '@/components/game/BuildAnimation';
import GameGuide, { HelpButton } from '@/components/game/GameGuide';
import UserAccountDialog, { UserData, getStoredUserData, saveUserData, USER_DATA_KEY } from '@/components/game/UserAccountDialog';
import OrientationPrompt from '@/components/game/OrientationPrompt';
import { playSound } from '@/utils/soundService';
import { TrendingUp, X } from 'lucide-react';
import { FACILITY_TYPES, REQUIRED_FACILITIES_FOR_OPERATION } from '@/constants/gameData';
import { Route } from '@/types/game';
import { CHINESE_CITIES, getCityUnlockCost } from '@/constants/chinaCities';
import { isServiceWorkerSupported, registerMapCacheServiceWorker } from '@/utils/mapCache';
import { submitStaticRanking, shouldUseStaticRanking } from '@/lib/staticRanking';

// 动态导入地图组件，禁用 SSR（Leaflet 需要 window 对象）
const SatelliteMapView = dynamic(() => import('@/components/game/SatelliteMapView'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-blue-900 rounded-2xl">
      <div className="text-white text-center">
        <div className="animate-spin w-8 h-8 border-4 border-white border-t-transparent rounded-full mx-auto mb-2"></div>
        <p>地图加载中...</p>
      </div>
    </div>
  ),
});

const GUIDE_SHOWN_KEY = 'airport_tycoon_guide_shown';

// 提前注册 Service Worker（在模块加载时）
if (typeof window !== 'undefined' && isServiceWorkerSupported()) {
  registerMapCacheServiceWorker().then(() => {
    console.log('[App] Service Worker 已提前注册');
  }).catch(err => {
    console.warn('[App] Service Worker 注册失败:', err);
  });
}

export default function Home() {
  const [showShop, setShowShop] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isFirstVisit, setIsFirstVisit] = useState(false);
  const [shopDefaultTab, setShopDefaultTab] = useState<'airports' | 'routes' | 'aircraft'>('airports');
  
  // 用户账户状态
  const [userData, setUserData] = useState<UserData | null>(null);
  const [showAccountDialog, setShowAccountDialog] = useState(false);
  
  // 应用加载状态
  const [appLoading, setAppLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState<string>('初始化游戏...');
  
  // 居中警告弹窗状态
  const [alertModalData, setAlertModalData] = useState<{
    isOpen: boolean;
    type: 'warning' | 'error' | 'info' | 'success';
    title: string;
    message: string;
    details?: string[];
    icon?: string;
  }>({ isOpen: false, type: 'warning', title: '', message: '' });
  
  // 检查用户账户和首次访问
  useEffect(() => {
    // 检查用户数据
    const storedUser = getStoredUserData();
    if (storedUser) {
      setUserData(storedUser);
    } else {
      // 没有用户数据，显示创建账户对话框
      setShowAccountDialog(true);
    }
    
    // 检查是否首次访问（需要引导）
    const guideShown = localStorage.getItem(GUIDE_SHOWN_KEY);
    if (!guideShown) {
      setIsFirstVisit(true);
    }
  }, []);
  
  // 账户创建完成后
  const handleAccountCreated = useCallback((newUserData: UserData) => {
    setUserData(newUserData);
    setShowAccountDialog(false);
    // 首次创建账户时显示引导
    setShowGuide(true);
    setIsFirstVisit(true);
  }, []);

  // 完成引导
  const handleGuideComplete = useCallback(() => {
    setShowGuide(false);
    localStorage.setItem(GUIDE_SHOWN_KEY, 'true');
    setIsFirstVisit(false);
  }, []);

  // 建设动画状态
  const [buildAnimation, setBuildAnimation] = useState<{
    isOpen: boolean;
    type: 'facility' | 'aircraft' | 'airport' | 'route';
    name: string;
    icon: string;
  }>({ isOpen: false, type: 'facility', name: '', icon: '' });
  
  // 超级枢纽命名对话框状态
  const [showHubNamingDialog, setShowHubNamingDialog] = useState(false);
  const [hubPosition, setHubPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [hubName, setHubName] = useState('');

  const {
    gameState,
    achievements,
    missions,
    missionStats,
    notifications,
    coinAnimations,
    incomeStats,
    isHydrated,
    buyAircraft,
    unlockAirport,
    buildCustomAirport,
    buildHubAirport,
    sellAirport,
    unlockRoute,
    assignAircraftToRoute,
    upgradeAirport,
    buildFacility: originalBuildFacility,
    upgradeFacility,
    buildTerminal,
    togglePause,
    setGameSpeed,
    selectAirport,
    selectRoute,
    toggleAirportNameDisplay,
    claimLevelReward,
    claimedRewards,
    claimAchievementReward,
    claimMissionReward,
    addNotification,
    removeNotification,
    removeCoinAnimation,
    forceSaveGame,
    resetGame,
    // ========== 广告位接口 ==========
    activateIncomeBoost,
    activateSpeedBoost,
    claimInvestmentReward,
    getIncomeBoostRemainingTime,
    getSpeedBoostRemainingTime,
    getInvestmentCooldownRemaining,
    // ========== 钻石 ==========
    exchangeDiamonds,
    addDiamonds,
  } = useGameState();

  // 更新用户数据（需要在 useGameState 之后定义，因为依赖 gameState）
  const updateUserData = useCallback((updates: Partial<UserData>) => {
    if (!userData) return;
    
    const newUserData = { ...userData, ...updates };
    setUserData(newUserData);
    saveUserData(newUserData);
    
    // 同步到排行榜系统
    shouldUseStaticRanking().then(isStatic => {
      if (isStatic) {
        submitStaticRanking({
          userId: newUserData.id,
          name: newUserData.name,
          avatar: newUserData.avatar,
          routes: gameState.routes.filter(r => r.unlocked).length,
          level: gameState.playerLevel,
          totalEarnings: gameState.totalEarnings,
          airports: gameState.airports.filter(a => a.unlocked).length,
          cityRoutes: {},
        });
      } else {
        fetch('/api/ranking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: newUserData.id,
            name: newUserData.name,
            avatar: newUserData.avatar,
            routes: gameState.routes.filter(r => r.unlocked).length,
            level: gameState.playerLevel,
            totalEarnings: gameState.totalEarnings,
            airports: gameState.airports.filter(a => a.unlocked).length,
            cityRoutes: {},
          }),
        }).catch(err => console.warn('Failed to update user data:', err));
      }
    });
  }, [userData, gameState]);

  // 退出账号
  const handleLogout = useCallback(() => {
    // 清除用户数据
    localStorage.removeItem(USER_DATA_KEY);
    // 重置状态
    setUserData(null);
    // 显示账户创建对话框
    setShowAccountDialog(true);
  }, []);

  // 加载完成后隐藏加载状态
  useEffect(() => {
    if (isHydrated) {
      setLoadingProgress('加载地图资源...');
      // 给地图一点时间初始化
      const timer = setTimeout(() => {
        setAppLoading(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isHydrated]);

  // 航线颜色管理
  const { 
    routeColors, 
    boundaryColors, 
    updateColor: updateRouteColor, 
    resetColors: resetRouteColors,
    getColors: getRouteColors 
  } = useRouteColors();

  // 包装建设设施函数，添加动画
  const handleBuildFacility = useCallback((airportId: string, facilityType: string) => {
    const facilityInfo = FACILITY_TYPES[facilityType];
    if (facilityInfo) {
      setBuildAnimation({
        isOpen: true,
        type: 'facility',
        name: facilityInfo.name,
        icon: facilityInfo.icon,
      });
      originalBuildFacility(airportId, facilityType);
    }
  }, [originalBuildFacility]);

  // 包装购买飞机函数，添加动画
  const handleBuyAircraft = useCallback((aircraftId: string, airportId: string) => {
    setBuildAnimation({
      isOpen: true,
      type: 'aircraft',
      name: '飞机',
      icon: '✈️',
    });
    buyAircraft(aircraftId, airportId);
  }, [buyAircraft]);

  // 包装解锁机场函数，添加动画
  const handleUnlockAirport = useCallback((airportId: string) => {
    const airport = gameState.airports.find(a => a.id === airportId);
    if (airport) {
      setBuildAnimation({
        isOpen: true,
        type: 'airport',
        name: airport.name,
        icon: '🛫',
      });
      unlockAirport(airportId);
    }
  }, [unlockAirport, gameState.airports]);

  // 包装开通航线函数，添加动画和设施检查
  const handleUnlockRoute = useCallback((routeId: string, routeData?: Partial<Route>) => {
    // 如果提供了航线数据（动态航线），直接处理
    if (routeData) {
      const fromAirport = gameState.airports.find(a => a.id === routeData.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === routeData.toAirportId);
      
      setBuildAnimation({
        isOpen: true,
        type: 'route',
        name: `${fromAirport?.city || '?'} - ${toAirport?.city || '?'}`,
        icon: '✈️',
      });
      unlockRoute(routeId, routeData);
      return;
    }
    
    // 已存在的航线
    const route = gameState.routes.find(r => r.id === routeId);
    if (route) {
      const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
      
      // 检查两端机场设施是否满足运营条件
      const checkAirportFacilities = (airportId: string) => {
        const airportFacilities = gameState.facilities.filter(f => f.airportId === airportId);
        const missing: string[] = [];
        
        REQUIRED_FACILITIES_FOR_OPERATION.forEach(requiredType => {
          if (!airportFacilities.some(f => f.type === requiredType)) {
            const facilityInfo = FACILITY_TYPES[requiredType];
            missing.push(facilityInfo?.name || requiredType);
          }
        });
        
        return { hasAll: missing.length === 0, missing };
      };
      
      const fromFacilities = checkAirportFacilities(route.fromAirportId);
      const toFacilities = checkAirportFacilities(route.toAirportId);
      
      if (!fromFacilities.hasAll) {
        addNotification({
          type: 'warning',
          title: '⚠️ 无法开通航线',
          message: `${fromAirport?.city}机场缺少基础设施：${fromFacilities.missing.join('、')}。请先建设机场飞行区和航站区基础设施。`,
          icon: '🚫',
          duration: 4000,
        });
        return;
      }
      
      if (!toFacilities.hasAll) {
        addNotification({
          type: 'warning',
          title: '⚠️ 无法开通航线',
          message: `${toAirport?.city}机场缺少基础设施：${toFacilities.missing.join('、')}。请先建设机场飞行区和航站区基础设施。`,
          icon: '🚫',
          duration: 4000,
        });
        return;
      }
      
      setBuildAnimation({
        isOpen: true,
        type: 'route',
        name: `${fromAirport?.city || '?'} - ${toAirport?.city || '?'}`,
        icon: '✈️',
      });
      unlockRoute(routeId);
    }
  }, [unlockRoute, gameState.routes, gameState.airports, gameState.facilities, addNotification]);

  // 处理在城市上建设机场
  const handleBuildAirport = useCallback((cityId: string, customName?: string) => {
    const city = CHINESE_CITIES.find((c) => c.id === cityId);
    if (!city) {
      console.error('城市未找到:', cityId);
      return;
    }

    const cost = getCityUnlockCost(city);
    if (gameState.money < cost) {
      return; // 资金不足，不执行
    }

    const airportName = customName || `${city.name}机场`;
    
    setBuildAnimation({
      isOpen: true,
      type: 'airport',
      name: airportName,
      icon: '🛫',
    });

    buildCustomAirport({
      id: city.id,
      name: city.name,
      province: city.province,
      latitude: city.latitude,
      longitude: city.longitude,
      population: city.population,
      gdp: city.gdp,
      isCapital: city.isCapital,
    }, customName);
  }, [buildCustomAirport, gameState.money]);

  // 处理建设超级枢纽机场（打开命名对话框）
  const handleBuildHubAirport = useCallback((latitude: number, longitude: number) => {
    // 检查玩家等级
    if (gameState.playerLevel < 200) {
      setAlertModalData({
        isOpen: true,
        type: 'warning',
        title: '⚠️ 等级不足',
        message: `超级枢纽机场需要玩家等级达到 200 级才能建设，当前等级: Lv.${gameState.playerLevel}`,
        icon: '🔒',
      });
      return;
    }

    // 检查是否已有超级枢纽机场
    if (gameState.airports.some(a => a.isSuperHub)) {
      setAlertModalData({
        isOpen: true,
        type: 'warning',
        title: '⚠️ 已有超级枢纽',
        message: '您已拥有超级枢纽机场，每个玩家只能建设一个超级枢纽机场',
        icon: '🛫',
      });
      return;
    }

    // 检查资金
    const hubCost = 100000000; // 1亿金币
    if (gameState.money < hubCost) {
      setAlertModalData({
        isOpen: true,
        type: 'warning',
        title: '⚠️ 资金不足',
        message: `建设超级枢纽机场需要 ${(hubCost / 10000).toLocaleString()} 万金币`,
        icon: '💰',
      });
      return;
    }

    // 保存位置并打开命名对话框
    setHubPosition({ latitude, longitude });
    setHubName('我的超级枢纽机场');
    setShowHubNamingDialog(true);
  }, [gameState.playerLevel, gameState.money, gameState.airports]);

  // 确认建设超级枢纽机场
  const handleConfirmHubBuild = useCallback(() => {
    if (!hubPosition) return;
    
    const finalName = hubName.trim() || '超级枢纽机场';
    
    setBuildAnimation({
      isOpen: true,
      type: 'airport',
      name: finalName,
      icon: '🌟',
    });

    buildHubAirport({
      name: finalName,
      latitude: hubPosition.latitude,
      longitude: hubPosition.longitude,
    });
    
    setShowHubNamingDialog(false);
    setHubPosition(null);
    setHubName('');
  }, [buildHubAirport, hubPosition, hubName]);

  // 解锁的航线数量
  const unlockedRoutes = gameState.routes.filter(r => r.unlocked).length;
  const activeRoutes = gameState.routes.filter(r => r.unlocked && r.aircraftId).length;


  return (
    <div className="flex flex-col h-screen bg-gray-100 overflow-hidden">
      {/* 用户账户创建对话框 */}
      <UserAccountDialog 
        isOpen={showAccountDialog} 
        onClose={handleAccountCreated} 
      />
      
      {/* 横屏提示 */}
      <OrientationPrompt show={!showAccountDialog} />
      
      {/* 全局加载状态 */}
      {appLoading && !showAccountDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900">
          <div className="text-center text-white">
            <div className="text-6xl mb-6 animate-bounce">✈️</div>
            <h1 className="text-2xl font-bold mb-4">机场大亨</h1>
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="animate-spin w-5 h-5 border-3 border-white border-t-transparent rounded-full"></div>
              <p className="text-lg">{loadingProgress}</p>
            </div>
            <div className="w-64 h-2 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-400 to-purple-400 rounded-full animate-pulse" style={{ width: '60%' }}></div>
            </div>
            <p className="text-xs text-white/60 mt-4">首次加载可能需要几秒钟...</p>
          </div>
        </div>
      )}
      
      {/* 新手引导 */}
      {showGuide && !showAccountDialog && <GameGuide onComplete={handleGuideComplete} />}

      {/* 通知管理器 */}
      <NotificationManager
        notifications={notifications}
        onRemove={removeNotification}
      />

      {/* 居中警告弹窗 */}
      <AlertModal
        isOpen={alertModalData.isOpen}
        data={alertModalData}
        onClose={() => setAlertModalData(prev => ({ ...prev, isOpen: false }))}
      />

      {/* 金币动画管理器 */}
      {/* <CoinAnimationManager
        animations={coinAnimations}
        onAnimationEnd={removeCoinAnimation}
      /> */}

      {/* 顶部状态栏 */}
      <StatusBar
        gameState={gameState}
        onTogglePause={togglePause}
        onSetSpeed={setGameSpeed}
        onClaimLevelReward={claimLevelReward}
        claimedRewards={claimedRewards}
        calculateLevelBonus={calculateLevelBonus}
        incomeStats={incomeStats}
        onResetGame={resetGame}
        onOpenShop={(tab) => {
          setShopDefaultTab(tab);
          setShowShop(true);
        }}
        onOpenAchievements={() => setShowAchievements(true)}
        onOpenMissions={() => setShowMissions(true)}
        hasUnlockedAirports={gameState.airports.filter((a) => !a.unlocked).length > 0}
        hasUnlockedRoutes={gameState.routes.filter((r) => !r.unlocked).length > 0}
        hasClaimableAchievements={Array.from(achievements.values()).filter((a) => a.unlocked && !a.claimed).length > 0}
        hasClaimableMissions={missions.filter((m) => m.completed && !m.claimed).length > 0}
        // ========== 广告位接口 ==========
        onActivateIncomeBoost={activateIncomeBoost}
        onActivateSpeedBoost={activateSpeedBoost}
        onClaimInvestment={claimInvestmentReward}
        incomeBoostRemainingTime={getIncomeBoostRemainingTime()}
        speedBoostRemainingTime={getSpeedBoostRemainingTime()}
        investmentCooldownRemaining={getInvestmentCooldownRemaining()}
        // ========== 紫色五角星 ==========
        onExchangeDiamonds={exchangeDiamonds}
        onWatchAdForDiamonds={addDiamonds}
        // ========== 航线颜色设置 ==========
        routeColors={routeColors}
        boundaryColors={boundaryColors}
        onUpdateRouteColor={updateRouteColor}
        onResetRouteColors={resetRouteColors}
        // ========== 用户账户 ==========
        userData={userData}
        onUpdateUserData={updateUserData}
        onLogout={handleLogout}
      />

      {/* 主游戏区域 */}
      <div className="flex-1 overflow-hidden p-2">
        <SatelliteMapView
          gameState={gameState}
          routeColors={routeColors}
          boundaryColors={boundaryColors}
          onAirportClick={(airportId) => {
            if (airportId) {
              playSound('airport');
            }
            selectAirport(airportId);
          }}
          onOpenRoutePanel={() => {
            playSound('route');
            setShowRoutes(true);
          }}
          onBuildAirport={handleBuildAirport}
          onBuildHubAirport={handleBuildHubAirport}
        />
      </div>

      {/* 底部信息栏 */}
      <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white py-2 px-2 md:px-4 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 min-w-max md:min-w-0">
          <div className="flex items-center gap-2 md:gap-4 text-xs md:text-sm">
            <span>🎮 机场大亨</span>
            <span 
              className="cursor-pointer hover:text-yellow-300 transition-colors" 
              onClick={() => {
                setShopDefaultTab('airports');
                setShowShop(true);
              }}
              suppressHydrationWarning
            >🌍 {gameState.airports.filter((a) => a.unlocked).length}个机场</span>
            <span 
              className="cursor-pointer hover:text-yellow-300 transition-colors"
              onClick={() => {
                setShopDefaultTab('aircraft');
                setShowShop(true);
              }}
              suppressHydrationWarning
            >✈️ {gameState.ownedAircraft.length}架飞机</span>
            <span className="hidden sm:inline" suppressHydrationWarning>🏗️ {gameState.facilities.length}个设施</span>
          </div>
          <div className="flex items-center gap-2 md:gap-4 text-xs md:text-sm">
            <span 
              className="flex items-center gap-1 cursor-pointer hover:text-yellow-300 transition-colors"
              onClick={() => {
                setShopDefaultTab('routes');
                setShowShop(true);
              }}
              suppressHydrationWarning
            >
              <TrendingUp className="w-3 h-3 md:w-4 md:h-4" />
              收入: +{Math.floor(incomeStats.totalIncome)}/秒
            </span>
            <span className="hidden md:inline" suppressHydrationWarning>🎯 等级加成: x{calculateLevelBonus(gameState.playerLevel).toFixed(1)}</span>
          </div>
        </div>
      </div>

      {/* 商店面板 */}
      <ShopPanel
        gameState={gameState}
        isOpen={showShop}
        onClose={() => setShowShop(false)}
        onBuyAircraft={handleBuyAircraft}
        onUnlockAirport={handleUnlockAirport}
        onUnlockRoute={handleUnlockRoute}
        onBuildCustomAirport={handleBuildAirport}
        onUpgradeAirport={upgradeAirport}
        onAirportClick={(airportId) => {
          selectAirport(airportId);
          setShowShop(false);
        }}
        onShowRouteWarning={(message) => {
          // 使用居中弹窗显示航线解锁失败提示
          setAlertModalData({
            isOpen: true,
            type: 'warning',
            title: '⚠️ 无法解锁航线',
            message: message,
            icon: '🚫',
          });
        }}
        defaultTab={shopDefaultTab}
        onToggleAirportNameDisplay={toggleAirportNameDisplay}
      />

      {/* 机场详情面板 */}
      <AirportPanel
        gameState={gameState}
        selectedAirportId={gameState.selectedAirport}
        onClose={() => selectAirport(null)}
        onBuildFacility={handleBuildFacility}
        onUpgradeFacility={upgradeFacility}
        onBuildTerminal={buildTerminal}
        onUpgradeAirport={upgradeAirport}
        onSellAirport={sellAirport}
      />

      {/* 航线总览面板 */}
      <RoutePanel
        gameState={gameState}
        isOpen={showRoutes}
        onClose={() => setShowRoutes(false)}
        onUnlockRoute={unlockRoute}
        onAssignAircraft={assignAircraftToRoute}
        onShowRouteWarning={(title, message, details) => {
          setAlertModalData({
            isOpen: true,
            type: 'warning',
            title,
            message,
            details,
            icon: '⚠️',
          });
        }}
      />

      {/* 成就面板 */}
      <AchievementPanel
        open={showAchievements}
        onClose={() => setShowAchievements(false)}
        achievements={achievements}
        onClaimReward={claimAchievementReward}
        playerLevel={gameState.playerLevel}
        claimedLevelRewards={claimedRewards}
        onClaimLevelReward={claimLevelReward}
      />

      {/* 任务面板 */}
      <TaskPanel
        open={showMissions}
        onClose={() => setShowMissions(false)}
        missions={missions}
        missionStats={missionStats}
        onClaimReward={claimMissionReward}
      />

      {/* 建设动画 */}
      <BuildAnimation
        isOpen={buildAnimation.isOpen}
        type={buildAnimation.type}
        name={buildAnimation.name}
        icon={buildAnimation.icon}
        onComplete={() => setBuildAnimation(prev => ({ ...prev, isOpen: false }))}
      />

      {/* 帮助按钮 */}
      <HelpButton onClick={() => setShowGuide(true)} />

      {/* 超级枢纽命名对话框 */}
      {showHubNamingDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
            <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span className="text-2xl">🌟</span>
              命名您的超级枢纽机场
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              建设费用：1亿金币 | 最大航线：500条
            </p>
            <input
              type="text"
              value={hubName}
              onChange={(e) => setHubName(e.target.value)}
              placeholder="请输入机场名称"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg"
              maxLength={20}
              autoFocus
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowHubNamingDialog(false);
                  setHubPosition(null);
                  setHubName('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmHubBuild}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg hover:from-yellow-600 hover:to-orange-600 transition-colors font-medium"
              >
                确认建设
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
