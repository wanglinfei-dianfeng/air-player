'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, Facility, Achievement, Mission, Notification, CoinAnimation, AIRPORT_LEVEL_CONFIG, getAirportMaxRoutes, Route, Airport } from '@/types/game';
import {
  INITIAL_AIRPORTS,
  INITIAL_ROUTES,
  AVAILABLE_AIRCRAFTS,
  GAME_CONFIG,
  FACILITY_TYPES,
  PLAYER_LEVEL_EXP,
  PLAYER_LEVEL_REWARDS,
  MAX_PLAYER_LEVEL,
  getPriceByTier,
  getAirportPriceTier,
  calculateTicketPrice,
} from '@/constants/gameData';
import { ACHIEVEMENTS, DAILY_MISSION_TEMPLATES, SPECIAL_MISSIONS } from '@/constants/achievements';
import { getCityDistrictCount, getAvailableDistricts, District } from '@/constants/chinaCities';
import { formatMoney } from '@/utils/formatMoney';

// 生成唯一ID
const generateId = () => Math.random().toString(36).substr(2, 9);

// 计算玩家等级（最大200级）
const calculatePlayerLevel = (exp: number): number => {
  for (let i = PLAYER_LEVEL_EXP.length - 1; i >= 0; i--) {
    if (exp >= PLAYER_LEVEL_EXP[i]) {
      return Math.min(i + 1, MAX_PLAYER_LEVEL);
    }
  }
  return 1;
};

// 计算等级加成
export const calculateLevelBonus = (level: number): number => {
  return 1 + (level - 1) * 0.2;
};

// 创建初始设施（北京和上海的完整基础设施）
const createInitialFacilities = (): Facility[] => {
  const facilities: Facility[] = [];
  
  // 北京机场初始设施（飞行区+航站区，六个基础设施齐全，可以直接运营）
  const bjsFacilities = [
    // 飞行区（必需基础设施）
    { type: 'flight-runway', name: '跑道', income: 0 },
    { type: 'flight-tower', name: '塔台', income: 0 },
    { type: 'flight-apron', name: '停机坪', income: 0 },
    // 航站区（收入设施）
    { type: 'terminal-gate', name: '登机口', income: 5 },
    { type: 'terminal-lounge', name: '候机厅', income: 8 },
    { type: 'terminal-security', name: '安检通道', income: 2 },
  ];
  
  bjsFacilities.forEach((f, idx) => {
    facilities.push({
      id: `init-bjs-${idx}`,
      name: f.name,
      type: f.type,
      level: 1,
      airportId: 'airport-bjs',
      position: { x: 0, y: 0 },
      upgradeCost: 300,
      incomePerSecond: f.income,
      lastIncomeTime: Date.now(),
    });
  });
  
  // 上海机场初始设施（飞行区+航站区，六个基础设施齐全，可以直接运营）
  const pvgFacilities = [
    // 飞行区（必需基础设施）
    { type: 'flight-runway', name: '跑道', income: 0 },
    { type: 'flight-tower', name: '塔台', income: 0 },
    { type: 'flight-apron', name: '停机坪', income: 0 },
    // 航站区（收入设施）
    { type: 'terminal-gate', name: '登机口', income: 5 },
    { type: 'terminal-lounge', name: '候机厅', income: 8 },
    { type: 'terminal-security', name: '安检通道', income: 2 },
  ];
  
  pvgFacilities.forEach((f, idx) => {
    facilities.push({
      id: `init-pvg-${idx}`,
      name: f.name,
      type: f.type,
      level: 1,
      airportId: 'airport-pvg',
      position: { x: 0, y: 0 },
      upgradeCost: 300,
      incomePerSecond: f.income,
      lastIncomeTime: Date.now(),
    });
  });
  
  return facilities;
};

// 初始化游戏状态（北京和上海预设已解锁，有完整基础设施）
const initialGameState: GameState = {
  money: GAME_CONFIG.initialMoney,
  passengers: GAME_CONFIG.initialPassengers,
  cargo: GAME_CONFIG.initialCargo,
  reputation: 0,
  day: 1,
  playerLevel: 1,
  playerExp: 0,
  totalEarnings: 0,
  diamonds: 0, // 钻石初始为0
  airports: INITIAL_AIRPORTS,
  ownedAircraft: [
    // 初始飞机：两架小型客机分别停放在北京和上海
    {
      id: 'init-aircraft-1',
      aircraftId: 'aircraft-arj21',
      airportId: 'airport-bjs',
      status: 'idle',
      lastMaintenance: Date.now(),
    },
    {
      id: 'init-aircraft-2',
      aircraftId: 'aircraft-arj21',
      airportId: 'airport-pvg',
      status: 'idle',
      lastMaintenance: Date.now(),
    },
  ],
  routes: INITIAL_ROUTES.map(r => {
    // 北京-上海航线初始解锁
    if (r.id === 'route-bjs-pvg') {
      return { ...r, unlocked: true };
    }
    return r;
  }),
  facilities: createInitialFacilities(),
  passengerList: [],
  selectedAirport: null,
  selectedRoute: null,
  gameSpeed: 1,
  isPaused: false,
  focusedAirport: null,
  
  // ========== 广告位相关初始状态 ==========
  incomeBoostEndTime: 0, // 收益翻倍结束时间戳
  incomeBoostMultiplier: 2, // 收益翻倍倍率（默认2倍）
  speedBoostEndTime: 0, // 游戏加速结束时间戳
  speedBoostMultiplier: 2, // 游戏加速倍率（默认2倍）
  lastInvestmentTime: 0, // 上次高级投资时间戳（0表示从未使用）
};

// 任务统计数据类型
interface MissionStats {
  moneyEarned: number;
  facilitiesUpgraded: number;
  passengersTransported: number;
  flightsCompleted: number;
  facilitiesBuilt: number;
  routesUnlocked: number;
  airportsUnlocked: number;
  aircraftOwned: number; // 拥有的飞机数量
  c919Owned: boolean;
  internationalRoutes: number;
  terminalBuilt: boolean;
}

// 收入统计类型
interface IncomeStats {
  baseIncome: number;      // 机场基础收入
  facilityIncome: number;  // 设施收入
  routeIncome: number;     // 航线收入
  totalIncome: number;     // 总收入
}

export function useGameState() {
  // ==================== 数据持久化 ====================
  const STORAGE_KEY = 'airport_tycoon_save_data';
  const ACHIEVEMENTS_KEY = 'airport_tycoon_achievements';
  const MISSIONS_KEY = 'airport_tycoon_missions';
  const CLAIMED_KEY = 'airport_tycoon_claimed';
  
  // 从 localStorage 加载游戏数据
  const loadGameFromStorage = (): GameState | null => {
    if (typeof window === 'undefined') return null;
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);
        // 验证数据版本，防止兼容性问题
        if (parsed.version === 1) {
          return parsed.gameState as GameState;
        }
      }
    } catch (error) {
      console.error('Failed to load game data:', error);
    }
    return null;
  };
  
  // 加载成就数据
  const loadAchievementsFromStorage = (): Map<string, Achievement> | null => {
    if (typeof window === 'undefined') return null;
    try {
      const savedData = localStorage.getItem(ACHIEVEMENTS_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);
        const map = new Map<string, Achievement>();
        Object.entries(parsed).forEach(([key, value]) => {
          map.set(key, value as Achievement);
        });
        return map;
      }
    } catch (error) {
      console.error('Failed to load achievements data:', error);
    }
    return null;
  };
  
  // 加载任务数据
  const loadMissionsFromStorage = (): Mission[] | null => {
    if (typeof window === 'undefined') return null;
    try {
      const savedData = localStorage.getItem(MISSIONS_KEY);
      if (savedData) {
        return JSON.parse(savedData) as Mission[];
      }
    } catch (error) {
      console.error('Failed to load missions data:', error);
    }
    return null;
  };
  
  // 加载已领取奖励数据
  const loadClaimedFromStorage = (): Set<number> | null => {
    if (typeof window === 'undefined') return null;
    try {
      const savedData = localStorage.getItem(CLAIMED_KEY);
      if (savedData) {
        const arr = JSON.parse(savedData) as number[];
        return new Set(arr);
      }
    } catch (error) {
      console.error('Failed to load claimed data:', error);
    }
    return null;
  };
  
  // 保存游戏数据到 localStorage
  const saveGameToStorage = useCallback((state: GameState) => {
    if (typeof window === 'undefined') return;
    try {
      const saveData = {
        version: 1,
        gameState: state,
        savedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch (error) {
      console.error('Failed to save game data:', error);
    }
  }, []);
  
  // 保存成就数据
  const saveAchievementsToStorage = useCallback((achievementsMap: Map<string, Achievement>) => {
    if (typeof window === 'undefined') return;
    try {
      const obj: Record<string, Achievement> = {};
      achievementsMap.forEach((value, key) => {
        obj[key] = value;
      });
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(obj));
    } catch (error) {
      console.error('Failed to save achievements data:', error);
    }
  }, []);
  
  // 保存任务数据
  const saveMissionsToStorage = useCallback((missionsList: Mission[]) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(MISSIONS_KEY, JSON.stringify(missionsList));
    } catch (error) {
      console.error('Failed to save missions data:', error);
    }
  }, []);
  
  // 保存已领取奖励数据
  const saveClaimedToStorage = useCallback((claimedSet: Set<number>) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(CLAIMED_KEY, JSON.stringify(Array.from(claimedSet)));
    } catch (error) {
      console.error('Failed to save claimed data:', error);
    }
  }, []);
  
  // 初始化时使用初始状态（SSR 兼容），在客户端 hydration 完成后再从 localStorage 加载
  const [gameState, setGameState] = useState<GameState>(initialGameState);
  
  // 客户端 hydration 完成后从 localStorage 加载存档
  useEffect(() => {
    const savedGame = loadGameFromStorage();
    if (savedGame) {
      // 确保存档数据完整性，并强制重置 showNameOnMap 为 false
      const processedAirports = savedGame.airports?.map(airport => ({
        ...airport,
        showNameOnMap: false, // 强制默认不显示名称，用户需要在商店面板中手动开启
      })) || initialGameState.airports;
      
      setGameState({
        ...initialGameState,
        ...savedGame,
        airports: processedAirports,
        // 重置暂停状态
        isPaused: false,
        // 重置选择状态
        selectedAirport: null,
        selectedRoute: null,
      });
    }
    setIsHydrated(true);
  }, []);
  
  // 自动保存：每当 gameState 变化时保存（防抖处理）
  useEffect(() => {
    const timer = setTimeout(() => {
      saveGameToStorage(gameState);
    }, 1000); // 1秒防抖
    
    return () => clearTimeout(timer);
  }, [gameState, saveGameToStorage]);
  
  // 重置游戏
  const resetGame = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ACHIEVEMENTS_KEY);
      localStorage.removeItem(MISSIONS_KEY);
      localStorage.removeItem(CLAIMED_KEY);
    }
    setGameState(initialGameState);
  }, []);

  const [claimedRewards, setClaimedRewards] = useState<Set<number>>(() => {
    // 尝试从 localStorage 加载已领取的奖励
    if (typeof window !== 'undefined') {
      const saved = loadClaimedFromStorage();
      if (saved) return saved;
    }
    return new Set();
  });
  
  // 成就系统
  const [achievements, setAchievements] = useState<Map<string, Achievement>>(() => {
    // 尝试从 localStorage 加载成就数据
    if (typeof window !== 'undefined') {
      const saved = loadAchievementsFromStorage();
      if (saved) return saved;
    }
    // 否则使用初始数据
    const map = new Map<string, Achievement>();
    ACHIEVEMENTS.forEach((a) => {
      map.set(a.id, { ...a });
    });
    return map;
  });

  // 任务系统
  const [missions, setMissions] = useState<Mission[]>(() => {
    // 尝试从 localStorage 加载任务数据
    if (typeof window !== 'undefined') {
      const saved = loadMissionsFromStorage();
      if (saved) {
        // 检查每日任务是否过期，如果过期则重新生成
        const now = Date.now();
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);
        
        const validMissions = saved.map(mission => {
          // 如果是每日任务且已过期，重置它
          if (mission.type === 'daily' && mission.expiresAt && mission.expiresAt < now) {
            return {
              ...mission,
              progress: 0,
              completed: false,
              claimed: false,
              expiresAt: endOfDay.getTime(),
            };
          }
          return mission;
        });
        
        return validMissions;
      }
    }
    
    // 否则生成新的任务
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const dailyMissions: Mission[] = DAILY_MISSION_TEMPLATES.slice(0, 3).map((template) => ({
      ...template,
      id: generateId(),
      progress: 0,
      completed: false,
      claimed: false,
      expiresAt: endOfDay.getTime(),
    }));

    const specialMissions: Mission[] = SPECIAL_MISSIONS.map((template) => ({
      ...template,
      id: generateId(),
      progress: 0,
      completed: false,
      claimed: false,
    }));

    return [...dailyMissions, ...specialMissions];
  });

  // 任务统计
  const [missionStats, setMissionStats] = useState<MissionStats>({
    moneyEarned: 0,
    facilitiesUpgraded: 0,
    passengersTransported: 0,
    flightsCompleted: 0,
    facilitiesBuilt: 0,
    routesUnlocked: 0,
    airportsUnlocked: 0, // 玩家从零开始，没有任何机场
    aircraftOwned: 0, // 拥有的飞机数量
    c919Owned: false,
    internationalRoutes: 0,
    terminalBuilt: false,
  });

  // 通知系统
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // 金币动画
  const [coinAnimations, setCoinAnimations] = useState<CoinAnimation[]>([]);

  // 收入统计
  const [incomeStats, setIncomeStats] = useState<IncomeStats>({
    baseIncome: 0,
    facilityIncome: 0,
    routeIncome: 0,
    totalIncome: 0,
  });

  // Hydration 状态 - 用于解决 SSR + localStorage 的 hydration 不匹配问题
  const [isHydrated, setIsHydrated] = useState(false);

  // 上次收入时间
  const lastIncomeTimeRef = useRef<number>(Date.now());

  // 自动保存成就数据
  useEffect(() => {
    if (!isHydrated) return; // 等 hydration 完成后再保存
    const timer = setTimeout(() => {
      saveAchievementsToStorage(achievements);
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [achievements, saveAchievementsToStorage, isHydrated]);
  
  // 自动保存任务数据
  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      saveMissionsToStorage(missions);
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [missions, saveMissionsToStorage, isHydrated]);
  
  // 自动保存已领取奖励数据
  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      saveClaimedToStorage(claimedRewards);
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [claimedRewards, saveClaimedToStorage, isHydrated]);
  
  // 手动保存方法
  const forceSaveGame = useCallback(() => {
    saveGameToStorage(gameState);
    saveAchievementsToStorage(achievements);
    saveMissionsToStorage(missions);
    saveClaimedToStorage(claimedRewards);
  }, [gameState, achievements, missions, claimedRewards, saveGameToStorage, saveAchievementsToStorage, saveMissionsToStorage, saveClaimedToStorage]);

  // ========== 离线保存和暂停功能 ==========
  // 保存前一次的暂停状态，用于恢复
  const prevPausedRef = useRef<boolean>(gameState.isPaused);
  
  // 使用 ref 保存最新的状态，避免 useEffect 依赖频繁变化
  const gameStateRef = useRef(gameState);
  const achievementsRef = useRef(achievements);
  const missionsRef = useRef(missions);
  const claimedRewardsRef = useRef(claimedRewards);
  
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  
  useEffect(() => {
    achievementsRef.current = achievements;
  }, [achievements]);
  
  useEffect(() => {
    missionsRef.current = missions;
  }, [missions]);
  
  useEffect(() => {
    claimedRewardsRef.current = claimedRewards;
  }, [claimedRewards]);
  
  // 监听页面可见性变化
  useEffect(() => {
    if (!isHydrated) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // 页面不可见时：保存游戏并暂停
        prevPausedRef.current = gameStateRef.current.isPaused;
        
        // 保存游戏状态
        saveGameToStorage(gameStateRef.current);
        saveAchievementsToStorage(achievementsRef.current);
        saveMissionsToStorage(missionsRef.current);
        saveClaimedToStorage(claimedRewardsRef.current);
        
        // 暂停游戏
        setGameState(prev => ({
          ...prev,
          isPaused: true,
        }));
        
        console.log('[游戏] 页面不可见，游戏已暂停并保存');
      } else {
        // 页面可见时：恢复游戏
        if (!prevPausedRef.current) {
          setGameState(prev => ({
            ...prev,
            isPaused: false,
          }));
        }
        
        // 重置收入计时器，避免离线时间产生巨额收入
        lastIncomeTimeRef.current = Date.now();
        
        console.log('[游戏] 页面可见，游戏已恢复');
      }
    };

    // 监听页面关闭/刷新
    const handleBeforeUnload = () => {
      // 保存游戏状态
      saveGameToStorage(gameStateRef.current);
      saveAchievementsToStorage(achievementsRef.current);
      saveMissionsToStorage(missionsRef.current);
      saveClaimedToStorage(claimedRewardsRef.current);
      
      console.log('[游戏] 页面关闭，游戏已保存');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isHydrated, saveGameToStorage, saveAchievementsToStorage, saveMissionsToStorage, saveClaimedToStorage]);

  // 添加通知
  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
    };
    setNotifications((prev) => [...prev.slice(-4), newNotification]);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // 添加金币动画
  const addCoinAnimation = useCallback((amount: number, x: number, y: number) => {
    const newAnimation: CoinAnimation = {
      id: `coin-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      amount,
      startX: x,
      startY: y,
      endX: 100,
      endY: 20,
      timestamp: Date.now(),
    };
    setCoinAnimations((prev) => [...prev.slice(-9), newAnimation]);
  }, []);

  const removeCoinAnimation = useCallback((id: string) => {
    setCoinAnimations((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // 计算总收入率
  const calculateTotalIncome = useCallback(() => {
    const levelBonus = calculateLevelBonus(gameState.playerLevel);
    const { incomeMultiplier, facilityIncomeMultiplier, routeIncomeMultiplier } = GAME_CONFIG;
    
    // ========== 广告位接口：收益翻倍判断 ==========
    // 检查收益翻倍是否生效
    const now = Date.now();
    const isIncomeBoostActive = gameState.incomeBoostEndTime > now;
    const incomeBoostMultiplier = isIncomeBoostActive ? gameState.incomeBoostMultiplier : 1;
    
    // 机场基础收入（很低，主要靠设施）
    let baseIncome = 0;
    gameState.airports.filter(a => a.unlocked).forEach(airport => {
      // 200级后新建机场的额外等级加成
      const extraBonus = airport.levelBonusExtra || 0;
      const income = (airport.baseIncome || 0) * levelBonus * incomeMultiplier * (1 + extraBonus);
      if (!isNaN(income) && isFinite(income)) {
        baseIncome += income;
      }
    });

    // 设施收入（受设施等级、机场等级、玩家等级影响）
    let facilityIncome = 0;
    gameState.facilities.forEach(f => {
      const type = FACILITY_TYPES[f.type];
      if (type) {
        // 设施等级收益加成：每级增加基础收益
        const facilityLevelBonus = type.baseIncome + (f.level - 1) * type.incomePerLevel;
        
        // 机场等级收益加成：机场等级每级增加10%收益
        const airport = gameState.airports.find(a => a.id === f.airportId);
        const airportLevelBonus = airport ? (1 + (airport.level - 1) * 0.1) : 1;
        
        // 200级后新建机场的额外等级加成
        const extraBonus = airport?.levelBonusExtra || 0;
        
        const income = facilityLevelBonus * airportLevelBonus * levelBonus * facilityIncomeMultiplier * (1 + extraBonus);
        if (!isNaN(income) && isFinite(income)) {
          facilityIncome += income;
        }
      }
    });

    // 航线收入（需要有飞机执飞才有收入）
    // 航线收入受起点和终点机场的额外加成影响
    let routeIncome = 0;
    gameState.routes.filter(r => r.unlocked && r.aircraftId).forEach(route => {
      const distance = route.distance || 0;
      
      // 获取航线两端机场的额外加成
      const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
      const fromExtraBonus = fromAirport?.levelBonusExtra || 0;
      const toExtraBonus = toAirport?.levelBonusExtra || 0;
      
      // 航线额外加成 = 起点机场加成 + 终点机场加成
      const routeExtraBonus = 1 + fromExtraBonus + toExtraBonus;
      
      const income = distance * routeIncomeMultiplier * levelBonus * routeExtraBonus;
      if (!isNaN(income) && isFinite(income)) {
        routeIncome += income;
      }
    });
    
    // 应用收益翻倍加成
    const totalIncomeBeforeBoost = baseIncome + facilityIncome + routeIncome;
    const totalIncome = totalIncomeBeforeBoost * incomeBoostMultiplier;

    return {
      baseIncome,
      facilityIncome,
      routeIncome,
      totalIncome: isNaN(totalIncome) || !isFinite(totalIncome) ? 0 : totalIncome,
      // 返回收益翻倍状态供UI显示
      isIncomeBoostActive,
      incomeBoostRemainingTime: isIncomeBoostActive ? Math.ceil((gameState.incomeBoostEndTime - now) / 1000) : 0,
    };
  }, [gameState.airports, gameState.facilities, gameState.routes, gameState.playerLevel, gameState.incomeBoostEndTime, gameState.incomeBoostMultiplier]);

  // 自动收入系统 - 每秒自动结算
  useEffect(() => {
    if (gameState.isPaused) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastIncomeTimeRef.current;
      
      // ========== 广告位接口：游戏加速判断 ==========
      // 检查游戏加速是否生效
      const isSpeedBoostActive = gameState.speedBoostEndTime > now;
      const effectiveSpeed = gameState.gameSpeed * (isSpeedBoostActive ? gameState.speedBoostMultiplier : 1);
      
      // 按秒计算收入
      const totalIncome = calculateTotalIncome().totalIncome || 0;
      const incomePerMs = totalIncome / 1000;
      const income = incomePerMs * elapsed * effectiveSpeed;

      // 确保 income 是有效数字
      if (income > 0 && !isNaN(income) && isFinite(income)) {
        setGameState(prev => {
          const newMoney = prev.money + income;
          const newTotalEarnings = prev.totalEarnings + income;
          const newExp = prev.playerExp + income * 0.05;
          return {
            ...prev,
            money: isNaN(newMoney) || !isFinite(newMoney) ? prev.money : newMoney,
            totalEarnings: isNaN(newTotalEarnings) || !isFinite(newTotalEarnings) ? prev.totalEarnings : newTotalEarnings,
            playerExp: isNaN(newExp) || !isFinite(newExp) ? prev.playerExp : newExp,
            playerLevel: calculatePlayerLevel(isNaN(newExp) || !isFinite(newExp) ? prev.playerExp : newExp),
          };
        });

        // 计算完成的航班数量（每条运营中的航线每秒算作1次航班）
        const activeRoutes = gameState.routes.filter(r => r.unlocked && r.aircraftId);
        const flightsCompletedThisTick = activeRoutes.length * (elapsed / 1000) * effectiveSpeed;

        // 更新任务统计
        setMissionStats(s => ({
          ...s,
          moneyEarned: s.moneyEarned + income,
          flightsCompleted: s.flightsCompleted + flightsCompletedThisTick,
          passengersTransported: s.passengersTransported + flightsCompletedThisTick * 10, // 每次航班运输10名乘客
        }));
      }

      lastIncomeTimeRef.current = now;

      // 更新收入统计
      setIncomeStats(calculateTotalIncome());
    }, GAME_CONFIG.incomeInterval);

    return () => clearInterval(interval);
  }, [gameState.isPaused, gameState.gameSpeed, gameState.speedBoostEndTime, gameState.speedBoostMultiplier, calculateTotalIncome]);

  // 检查成就
  const checkAchievements = useCallback((state: GameState) => {
    setAchievements((prev) => {
      const newAchievements = new Map(prev);
      let hasChanges = false;

      ACHIEVEMENTS.forEach((achievement) => {
        const current = newAchievements.get(achievement.id);
        if (current?.unlocked) return;

        let currentValue = 0;
        switch (achievement.type) {
          case 'money':
            currentValue = state.totalEarnings;
            break;
          case 'airport':
            currentValue = state.airports.filter((a) => a.unlocked).length;
            break;
          case 'aircraft':
            currentValue = state.ownedAircraft.length;
            break;
          case 'facility':
            currentValue = state.facilities.length;
            break;
          case 'passenger':
            currentValue = Math.floor(state.totalEarnings / 10);
            break;
          case 'level':
            currentValue = state.playerLevel;
            break;
        }

        if (currentValue >= achievement.requirement && !current?.unlocked) {
          newAchievements.set(achievement.id, {
            ...achievement,
            unlocked: true,
            unlockedAt: Date.now(),
          });
          hasChanges = true;
          
          addNotification({
            type: 'achievement',
            title: '🎉 成就解锁！',
            message: `${achievement.icon} ${achievement.name}`,
            icon: achievement.icon,
            duration: 5000,
          });
        }
      });

      return hasChanges ? newAchievements : prev;
    });
  }, [addNotification]);

  // 检查任务完成状态
  useEffect(() => {
    setMissions(prev => {
      let hasChanges = false;
      
      const updatedMissions = prev.map(mission => {
        // 如果已完成，跳过
        if (mission.completed) return mission;
        
        // 获取当前进度
        let currentProgress = 0;
        switch (mission.targetType) {
          case 'money':
            currentProgress = missionStats.moneyEarned;
            break;
          case 'facility':
            currentProgress = missionStats.facilitiesBuilt;
            break;
          case 'route':
            currentProgress = missionStats.routesUnlocked;
            break;
          case 'airport':
            currentProgress = missionStats.airportsUnlocked;
            break;
          case 'aircraft':
            currentProgress = missionStats.aircraftOwned;
            break;
          case 'flight':
            currentProgress = missionStats.flightsCompleted;
            break;
          case 'c919':
            currentProgress = missionStats.c919Owned ? 1 : 0;
            break;
          case 'international':
            currentProgress = missionStats.internationalRoutes;
            break;
          case 'terminal':
            currentProgress = missionStats.terminalBuilt ? 1 : 0;
            break;
          default:
            currentProgress = mission.progress;
        }

        // 检查是否完成
        if (currentProgress >= mission.target && !mission.completed) {
          hasChanges = true;
          addNotification({
            type: 'success',
            title: '🎯 任务完成！',
            message: `${mission.icon} ${mission.name}`,
            icon: '🎉',
            duration: 5000,
          });
          return { ...mission, progress: currentProgress, completed: true };
        }

        // 更新进度
        if (currentProgress !== mission.progress) {
          return { ...mission, progress: currentProgress };
        }

        return mission;
      });

      return hasChanges ? updatedMissions : prev;
    });
  }, [missionStats, addNotification]);

  // 购买飞机
  const buyAircraft = useCallback((aircraftId: string, airportId: string) => {
    setGameState((prev) => {
      const aircraft = AVAILABLE_AIRCRAFTS.find((a) => a.id === aircraftId);
      if (!aircraft) return prev;
      
      if (prev.money < aircraft.purchaseCost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 金币不足',
          message: `购买 ${aircraft.name} 需要 ${aircraft.purchaseCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport || !airport.unlocked) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场未解锁',
          message: '请先选择一个已解锁的机场',
          icon: '🔒',
          duration: 3000,
        });
        return prev;
      }

      const newAircraft = {
        id: generateId(),
        aircraftId,
        airportId,
        status: 'idle' as const,
        lastMaintenance: Date.now(),
      };

      const totalAircraft = prev.ownedAircraft.length + 1;

      // 更新任务统计 - 飞机数量
      setMissionStats((s) => ({ 
        ...s, 
        aircraftOwned: totalAircraft,
        c919Owned: aircraftId === 'aircraft-c919' ? true : s.c919Owned,
      }));

      addNotification({
        type: 'success',
        title: '✈️ 购买成功！',
        message: `${aircraft.name} 已加入机队（共 ${totalAircraft} 架飞机）`,
        icon: aircraft.icon,
        duration: 3000,
      });

      return {
        ...prev,
        money: prev.money - aircraft.purchaseCost,
        ownedAircraft: [...prev.ownedAircraft, newAircraft],
      };
    });
  }, [addNotification]);

  // 解锁机场
  const unlockAirport = useCallback((airportId: string) => {
    setGameState((prev) => {
      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场不存在',
          message: '未找到该机场',
          icon: '❌',
          duration: 3000,
        });
        return prev;
      }
      
      if (airport.unlocked) {
        addNotification({
          type: 'info',
          title: 'ℹ️ 机场已解锁',
          message: `${airport.name} 已在您的航空网络中`,
          icon: '✈️',
          duration: 3000,
        });
        return prev;
      }

      // 根据价格层级计算解锁价格
      const priceTier = getAirportPriceTier(airport);
      const unlockCost = getPriceByTier(500, priceTier); // 基准解锁价格500

      if (prev.money < unlockCost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 金币不足',
          message: `解锁 ${airport.name} 需要 ${unlockCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      const unlockedCount = prev.airports.filter(a => a.unlocked).length + 1;
      
      // 更新任务统计 - 解锁机场数量
      setMissionStats((s) => ({
        ...s,
        airportsUnlocked: s.airportsUnlocked + 1,
      }));

      addNotification({
        type: 'success',
        title: '✈️ 新机场解锁！',
        message: `${airport.name} 已加入您的航空网络（共 ${unlockedCount} 个机场）`,
        icon: '🎉',
        duration: 4000,
      });

      // 检查是否为国际机场
      if (airport.country && airport.country !== 'CN') {
        setMissionStats((s) => ({
          ...s,
          internationalRoutes: s.internationalRoutes + 1,
        }));
      }

      return {
        ...prev,
        money: prev.money - unlockCost,
        airports: prev.airports.map((a) =>
          a.id === airportId ? { ...a, unlocked: true, unlockCost } : a
        ),
      };
    });
  }, [addNotification]);

  // 自建机场（在城市上建设新机场）
  const buildCustomAirport = useCallback((cityData: {
    id: string;
    name: string;
    province: string;
    latitude: number;
    longitude: number;
    population: number;
    gdp: number;
    isCapital: boolean;
  }, customName?: string) => {
    setGameState((prev) => {
      // 预设机场ID列表（这些是初始预设的机场，不包括用户自建）
      const presetAirportIds = [
        'airport-bjs', 'airport-pvg', 'airport-can', 'airport-szx', 'airport-ctu',
        'airport-ckg', 'airport-wuh', 'airport-kmg', 'airport-xiy', 'airport-hgh',
        'airport-nkg', 'airport-tao', 'airport-dlc', 'airport-she', 'airport-syw',
        'airport-xmn', 'airport-csx', 'airport-hak', 'airport-tsn', 'airport-hrb',
        'airport-cgq', 'airport-urc', 'airport-lhw', 'airport-xnn', 'airport-inc',
        'airport-het', 'airport-lxa'
      ];
      
      // 检查该城市是否有预设机场且未解锁
      const cityPresetAirport = prev.airports.find(a => 
        a.city === cityData.name && presetAirportIds.includes(a.id)
      );
      
      if (cityPresetAirport && !cityPresetAirport.unlocked) {
        addNotification({
          type: 'warning',
          title: '⚠️ 请先解锁预设机场',
          message: `${cityData.name}已有预设机场「${cityPresetAirport.name}」，请先解锁后再建设新机场`,
          icon: '🔒',
          duration: 4000,
        });
        return prev;
      }
      
      // 检查玩家等级限制建设机场数量
      // 玩家等级为N时，最多可以建设N个自定义机场
      const customAirportsCount = prev.airports.filter(a => 
        a.unlocked && !presetAirportIds.includes(a.id)
      ).length;
      
      const maxCustomAirports = prev.playerLevel; // 等级N可以建设N个机场
      
      if (customAirportsCount >= maxCustomAirports) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场建设数量已达上限',
          message: `您的等级为 Lv.${prev.playerLevel}，最多可以建设 ${maxCustomAirports} 个自定义机场。升级可以解锁更多建设名额！`,
          icon: '🛫',
          duration: 4000,
        });
        return prev;
      }

      // 检查该城市已有多少个机场
      const cityAirports = prev.airports.filter(a => a.city === cityData.name);
      const cityAirportCount = cityAirports.length;
      
      // 获取该城市的县区数量限制
      const maxDistricts = getCityDistrictCount(cityData.name);
      
      // 限制每个城市最多建设县区数量的机场
      if (cityAirportCount >= maxDistricts) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场数量已达上限',
          message: `${cityData.name} 共有 ${maxDistricts} 个县区，已全部建设机场`,
          icon: '🛫',
          duration: 3000,
        });
        return prev;
      }

      // 计算建设费用（基于人口和GDP，以及同城市机场数量）
      // 第2个机场价格翻倍，第3个再翻倍，以此类推
      const baseCost = cityData.isCapital ? 3000 : 1000;
      const cityMultiplier = Math.pow(2, cityAirportCount); // 第1个1x，第2个2x，第3个4x...
      const cost = Math.floor((baseCost + cityData.gdp * 0.5 + cityData.population * 2) * cityMultiplier);

      if (prev.money < cost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 资金不足',
          message: `建设 ${customName || cityData.name + '机场'} 需要 ${cost.toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      // 确定机场等级
      let tier: 'hub' | 'trunk' | 'regional' = 'regional';
      if (cityData.isCapital && cityData.population >= 500) {
        tier = 'hub';
      } else if (cityData.population >= 300 || cityData.gdp >= 3000) {
        tier = 'trunk';
      }

      // 计算基础收入
      const baseIncome = tier === 'hub' ? 5 : tier === 'trunk' ? 3 : 1;

      // 初始机场等级为1，最大航线数为2
      const initialLevel = 1;
      const maxRoutes = getAirportMaxRoutes(initialLevel);

      // 获取可用的县区位置（排除已有机场的县区）
      const availableDistricts = getAvailableDistricts(cityData.name, prev.airports);
      
      if (availableDistricts.length === 0) {
        addNotification({
          type: 'warning',
          title: '⚠️ 无可用县区',
          message: `${cityData.name} 所有县区都已有机场`,
          icon: '🛫',
          duration: 3000,
        });
        return prev;
      }
      
      // 选择下一个可用的县区
      const selectedDistrict = availableDistricts[0];
      
      // 使用县区中心坐标
      let airportLatitude: number;
      let airportLongitude: number;
      let districtName: string;
      
      if (selectedDistrict.latitude === 0 && selectedDistrict.longitude === 0) {
        // 如果没有县区数据，使用城市中心坐标并添加小偏移
        const offsetAngle = cityAirportCount * (137.5 * Math.PI / 180);
        const offsetRadius = 0.02;
        airportLatitude = cityData.latitude + offsetRadius * Math.cos(offsetAngle);
        airportLongitude = cityData.longitude + offsetRadius * Math.sin(offsetAngle);
        districtName = cityData.name;
      } else {
        airportLatitude = selectedDistrict.latitude;
        airportLongitude = selectedDistrict.longitude;
        districtName = selectedDistrict.name;
      }

      // 创建新机场 - 使用唯一ID
      const timestamp = Date.now();
      const airportId = `airport-${cityData.id}-${timestamp}`;
      // 默认名称格式：城市名+县区名（如"宝鸡渭滨区机场"）
      const defaultName = `${cityData.name}${districtName}机场`;
      const airportName = customName || defaultName;
      
      // 200级后新建机场获得额外等级加成
      // 每超过200级1级，增加0.5%的额外收益加成
      const levelBonusExtra = prev.playerLevel >= 200 
        ? (prev.playerLevel - 200) * 0.005 
        : 0;
      
      const newAirport = {
        id: airportId,
        name: airportName,
        city: cityData.name,
        country: 'CN',
        tier,
        level: initialLevel,
        maxRoutes,
        latitude: airportLatitude,
        longitude: airportLongitude,
        position: {
          x: (airportLongitude + 180) * 100 / 360,
          y: (90 - airportLatitude) * 60 / 180,
        },
        passengerCapacity: cityData.population * 0.2 + 50,
        cargoCapacity: cityData.population * 0.1 + 25,
        unlocked: true,
        unlockCost: cost,
        dailyIncome: baseIncome * 10,
        baseIncome,
        showNameOnMap: false, // 默认不显示名称
        districtName, // 记录县区名称
        cityAirportIndex: cityAirportCount + 1, // 记录这是该城市的第几个机场
        levelBonusExtra, // 200级后新建机场的额外等级加成
      };

      // 创建到北京、上海的默认航线（如果已解锁）
      const newRoutes: typeof prev.routes = [];
      const beijingAirport = prev.airports.find(a => a.id === 'airport-bjs');
      const shanghaiAirport = prev.airports.find(a => a.id === 'airport-pvg');
      
      // 计算距离
      const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return Math.round(R * c);
      };

      // 只创建到不同城市的机场航线（同一城市的机场之间不通航线）
      if (beijingAirport?.unlocked && cityData.name !== '北京') {
        const distance = calculateDistance(
          cityData.latitude, cityData.longitude,
          39.9, 116.4
        );
        const ticketPrice = calculateTicketPrice(distance);
        newRoutes.push({
          id: `route-${airportId}-bjs`,
          fromAirportId: airportId,
          toAirportId: 'airport-bjs',
          distance,
          status: 'available',
          passengerPrice: ticketPrice,
          cargoPrice: Math.floor(distance * 0.01),
          ticketPrice: ticketPrice,
          capacity: 150,
          unlocked: false,
          unlockCost: Math.max(100, Math.floor(ticketPrice * 0.5)),
        });
      }

      if (shanghaiAirport?.unlocked && cityData.name !== '上海') {
        const distance = calculateDistance(
          cityData.latitude, cityData.longitude,
          31.2, 121.5
        );
        const ticketPrice = calculateTicketPrice(distance);
        newRoutes.push({
          id: `route-${airportId}-pvg`,
          fromAirportId: airportId,
          toAirportId: 'airport-pvg',
          distance,
          status: 'available',
          passengerPrice: ticketPrice,
          cargoPrice: Math.floor(distance * 0.01),
          ticketPrice: ticketPrice,
          capacity: 150,
          unlocked: false,
          unlockCost: Math.max(100, Math.floor(ticketPrice * 0.5)),
        });
      }

      // 更新任务统计 - 解锁机场数量
      setMissionStats((s) => ({
        ...s,
        airportsUnlocked: s.airportsUnlocked + 1,
      }));

      // 构建通知消息
      let message = `${airportName} 已加入您的航空网络`;
      if (levelBonusExtra > 0) {
        message += `，获得 ${(levelBonusExtra * 100).toFixed(1)}% 额外收益加成！`;
      }

      addNotification({
        type: 'success',
        title: '✈️ 新机场建成！',
        message,
        icon: '🎉',
        duration: 4000,
      });

      return {
        ...prev,
        money: prev.money - cost,
        airports: [...prev.airports, newAirport],
        routes: [...prev.routes, ...newRoutes],
      };
    });
  }, [addNotification]);

  // 建设超级枢纽机场（200级解锁，可在任意位置建设）
  const buildHubAirport = useCallback((hubData: {
    name: string;
    latitude: number;
    longitude: number;
  }) => {
    setGameState((prev) => {
      // 检查玩家等级是否达到200级
      if (prev.playerLevel < 200) {
        addNotification({
          type: 'warning',
          title: '⚠️ 等级不足',
          message: `超级枢纽机场需要玩家等级达到 200 级才能建设，当前等级: Lv.${prev.playerLevel}`,
          icon: '🔒',
          duration: 4000,
        });
        return prev;
      }

      // 检查是否已有超级枢纽机场（每个玩家只能有一个）
      const existingHub = prev.airports.find(a => a.isSuperHub);
      if (existingHub) {
        addNotification({
          type: 'warning',
          title: '⚠️ 已有超级枢纽',
          message: `您已拥有超级枢纽机场「${existingHub.name}」，每个玩家只能建设一个超级枢纽机场`,
          icon: '🛫',
          duration: 4000,
        });
        return prev;
      }

      // 建设费用：1亿金币
      const hubCost = 100000000;

      if (prev.money < hubCost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 资金不足',
          message: `建设超级枢纽机场「${hubData.name}」需要 ${(hubCost / 10000).toLocaleString()} 万金币`,
          icon: '💰',
          duration: 4000,
        });
        return prev;
      }

      // 创建超级枢纽机场
      const timestamp = Date.now();
      const airportId = `airport-superhub-${timestamp}`;
      
      // 转换坐标
      const position = {
        x: (hubData.longitude + 180) * 100 / 360,
        y: (90 - hubData.latitude) * 60 / 180,
      };

      const newHubAirport: Airport = {
        id: airportId,
        name: hubData.name,
        city: hubData.name.replace('枢纽机场', '').replace('机场', ''),
        country: 'CN',
        tier: 'super-hub',
        level: 6, // 超级枢纽等级
        maxRoutes: 500, // 最大500条航线
        latitude: hubData.latitude,
        longitude: hubData.longitude,
        position,
        passengerCapacity: 10000, // 超大容量
        cargoCapacity: 5000,
        unlocked: true,
        unlockCost: hubCost,
        dailyIncome: 1000, // 高基础收入
        baseIncome: 100,
        showNameOnMap: true,
        isSuperHub: true,
      };

      // 更新任务统计
      setMissionStats((s) => ({
        ...s,
        airportsUnlocked: s.airportsUnlocked + 1,
      }));

      addNotification({
        type: 'success',
        title: '🌟 超级枢纽机场建成！',
        message: `${hubData.name} 已加入您的航空网络，可开通最多500条航线！`,
        icon: '🎉',
        duration: 5000,
      });

      return {
        ...prev,
        money: prev.money - hubCost,
        airports: [...prev.airports, newHubAirport],
      };
    });
  }, [addNotification]);

  // 售卖机场
  const sellAirport = useCallback((airportId: string) => {
    setGameState((prev) => {
      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场不存在',
          message: '未找到该机场',
          icon: '❌',
          duration: 3000,
        });
        return prev;
      }

      // 检查机场是否已解锁
      if (!airport.unlocked) {
        addNotification({
          type: 'warning',
          title: '⚠️ 无法售卖',
          message: '未解锁的机场不可售卖',
          icon: '🔒',
          duration: 3000,
        });
        return prev;
      }

      // 检查是否为系统预置机场（unlockCost === 0 表示系统免费赠送）
      if (airport.unlockCost === 0) {
        addNotification({
          type: 'warning',
          title: '⚠️ 无法售卖',
          message: '系统预置机场不可售卖',
          icon: '🚫',
          duration: 3000,
        });
        return prev;
      }

      // 计算机场总价值
      // 1. 机场解锁成本
      let totalValue = airport.unlockCost || 0;

      // 2. 设施累计投入（建设成本 + 所有升级成本）
      const airportFacilities = prev.facilities.filter((f) => f.airportId === airportId);
      airportFacilities.forEach((facility) => {
        const facilityType = FACILITY_TYPES[facility.type];
        if (facilityType) {
          // 计算设施的建设成本和所有升级成本
          // 假设 upgradeCost 是当前级别的升级成本，需要计算累计投入
          // 累计投入 = 建设成本 + 升级到当前级别的所有费用
          let facilityInvestment = facilityType.baseCost; // 建设成本
          let currentCost = facilityType.baseCost;
          for (let i = 1; i < facility.level; i++) {
            currentCost = Math.floor(currentCost * 1.5); // 每次升级增加50%
            facilityInvestment += currentCost;
          }
          totalValue += facilityInvestment;
        }
      });

      // 3. 航站楼成本（如果有）
      const airportTerminals = airport.terminals || [];
      const terminalCosts: Record<string, number> = {
        'T1': 5000,
        'T2': 10000,
        'T3': 20000,
        'T4': 40000,
        'satellite': 30000,
      };
      airportTerminals.forEach((terminal) => {
        const baseCost = terminalCosts[terminal.type] || 5000;
        // 航站楼升级成本
        let terminalInvestment = baseCost;
        let currentCost = baseCost;
        for (let i = 1; i < terminal.level; i++) {
          currentCost = Math.floor(currentCost * 1.3);
          terminalInvestment += currentCost;
        }
        totalValue += terminalInvestment;
      });

      // 4. 机场等级升级成本
      const levelConfig = AIRPORT_LEVEL_CONFIG;
      for (let i = 1; i < airport.level; i++) {
        const upgradeCost = levelConfig[i as keyof typeof levelConfig]?.upgradeCost || 0;
        totalValue += upgradeCost;
      }

      // 删除机场相关的航线
      const remainingRoutes = prev.routes.filter(
        (r) => r.fromAirportId !== airportId && r.toAirportId !== airportId
      );

      // 删除机场相关的飞机（停在该机场的飞机）
      const remainingAircraft = prev.ownedAircraft.filter((a) => a.airportId !== airportId);

      // 删除机场相关的设施
      const remainingFacilities = prev.facilities.filter((f) => f.airportId !== airportId);

      // 删除机场（航站楼会随机场一起删除）
      const remainingAirports = prev.airports.filter((a) => a.id !== airportId);

      // 更新任务统计 - 减少机场数量
      setMissionStats((s) => ({
        ...s,
        airportsUnlocked: Math.max(0, s.airportsUnlocked - 1),
      }));

      addNotification({
        type: 'success',
        title: '💰 机场已售卖！',
        message: `${airport.name} 已以 ${totalValue.toLocaleString()} 金币的价格售出`,
        icon: '🎉',
        duration: 4000,
      });

      return {
        ...prev,
        money: prev.money + totalValue,
        airports: remainingAirports,
        routes: remainingRoutes,
        ownedAircraft: remainingAircraft,
        facilities: remainingFacilities,
        totalEarnings: prev.totalEarnings + totalValue,
      };
    });
  }, [addNotification]);

  // 解锁航线（支持动态创建新航线）
  const unlockRoute = useCallback((routeId: string, routeData?: Partial<Route>) => {
    setGameState((prev) => {
      let route = prev.routes.find((r) => r.id === routeId);
      
      // 如果航线不存在且提供了航线数据，创建新航线
      if (!route && routeData) {
        const newRoute: Route = {
          id: routeId,
          fromAirportId: routeData.fromAirportId || '',
          toAirportId: routeData.toAirportId || '',
          distance: routeData.distance || 0,
          status: 'available',
          passengerPrice: routeData.passengerPrice || 0,
          ticketPrice: routeData.ticketPrice || 0,
          cargoPrice: routeData.cargoPrice || 0,
          capacity: routeData.capacity || 150,
          unlockCost: routeData.unlockCost || 0,
          unlocked: false,
          bidirectional: true,
        };
        
        // 检查资金
        if (prev.money < newRoute.unlockCost) {
          addNotification({
            type: 'warning',
            title: '⚠️ 金币不足',
            message: `开通航线需要 ${newRoute.unlockCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
            icon: '💰',
            duration: 3000,
          });
          return prev;
        }
        
        const fromAirport = prev.airports.find((a) => a.id === newRoute.fromAirportId);
        const toAirport = prev.airports.find((a) => a.id === newRoute.toAirportId);
        
        const totalRoutes = prev.routes.filter(r => r.unlocked).length + 1;

        // 更新任务统计 - 解锁航线数量
        setMissionStats((s) => ({
          ...s,
          routesUnlocked: s.routesUnlocked + 1,
        }));

        addNotification({
          type: 'success',
          title: '🗺️ 新航线开通！',
          message: `${fromAirport?.city} ↔ ${toAirport?.city}（共 ${totalRoutes} 条航线），获得 ${GAME_CONFIG.diamondPerRoute} 💎`,
          icon: '✈️',
          duration: 4000,
        });

        return {
          ...prev,
          money: prev.money - newRoute.unlockCost,
          diamonds: prev.diamonds + GAME_CONFIG.diamondPerRoute,
          routes: [...prev.routes, { ...newRoute, unlocked: true }],
        };
      }
      
      // 已存在的航线
      if (!route) {
        addNotification({
          type: 'warning',
          title: '⚠️ 航线不存在',
          message: '未找到该航线信息',
          icon: '❌',
          duration: 3000,
        });
        return prev;
      }
      
      if (route.unlocked) {
        const fromAirport = prev.airports.find((a) => a.id === route.fromAirportId);
        const toAirport = prev.airports.find((a) => a.id === route.toAirportId);
        addNotification({
          type: 'info',
          title: 'ℹ️ 航线已开通',
          message: `${fromAirport?.city} ↔ ${toAirport?.city} 航线已在运营中`,
          icon: '✈️',
          duration: 3000,
        });
        return prev;
      }
      
      if (prev.money < route.unlockCost) {
        const fromAirport = prev.airports.find((a) => a.id === route.fromAirportId);
        const toAirport = prev.airports.find((a) => a.id === route.toAirportId);
        addNotification({
          type: 'warning',
          title: '⚠️ 金币不足',
          message: `开通 ${fromAirport?.city} ↔ ${toAirport?.city} 航线需要 ${route.unlockCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      const fromAirport = prev.airports.find((a) => a.id === route.fromAirportId);
      const toAirport = prev.airports.find((a) => a.id === route.toAirportId);
      
      const totalRoutes = prev.routes.filter(r => r.unlocked).length + 1;

      // 更新任务统计 - 解锁航线数量
      setMissionStats((s) => ({
        ...s,
        routesUnlocked: s.routesUnlocked + 1,
      }));

      addNotification({
        type: 'success',
        title: '🗺️ 新航线开通！',
        message: `${fromAirport?.city} ↔ ${toAirport?.city}（共 ${totalRoutes} 条航线），获得 ${GAME_CONFIG.diamondPerRoute} 💎`,
        icon: '✈️',
        duration: 4000,
      });

      return {
        ...prev,
        money: prev.money - route.unlockCost,
        diamonds: prev.diamonds + GAME_CONFIG.diamondPerRoute,
        routes: prev.routes.map((r) =>
          r.id === routeId ? { ...r, unlocked: true } : r
        ),
      };
    });
  }, [addNotification]);

  // 分配飞机到航线（支持多飞机运营）
  const assignAircraftToRoute = useCallback((aircraftId: string, routeId: string) => {
    setGameState((prev) => {
      const aircraft = prev.ownedAircraft.find((a) => a.id === aircraftId);
      if (!aircraft) {
        addNotification({
          type: 'warning',
          title: '⚠️ 飞机不存在',
          message: '未找到该飞机',
          icon: '❌',
          duration: 3000,
        });
        return prev;
      }
      
      if (aircraft.status !== 'idle') {
        const statusText = aircraft.status === 'flying' ? '正在飞行中' : '维护中';
        addNotification({
          type: 'warning',
          title: '⚠️ 飞机不可用',
          message: `该飞机${statusText}，无法分配到航线`,
          icon: '✈️',
          duration: 3000,
        });
        return prev;
      }

      const route = prev.routes.find((r) => r.id === routeId);
      if (!route) {
        addNotification({
          type: 'warning',
          title: '⚠️ 航线不存在',
          message: '未找到该航线',
          icon: '❌',
          duration: 3000,
        });
        return prev;
      }
      
      if (!route.unlocked) {
        addNotification({
          type: 'warning',
          title: '⚠️ 航线未开通',
          message: '请先开通该航线',
          icon: '🔒',
          duration: 3000,
        });
        return prev;
      }

      // 检查机场航线数量限制
      const fromAirport = prev.airports.find((a) => a.id === route.fromAirportId);
      const toAirport = prev.airports.find((a) => a.id === route.toAirportId);
      
      // 计算机场当前航线数量
      const countAirportRoutes = (airportId: string) => {
        return prev.routes.filter(r => 
          r.unlocked && r.aircraftId && (r.fromAirportId === airportId || r.toAirportId === airportId)
        ).length;
      };

      // 检查起飞机场是否还有航线名额
      if (fromAirport) {
        const currentRoutes = countAirportRoutes(fromAirport.id);
        const terminalCount = fromAirport.terminals?.length || 0;
        const maxRoutes = getAirportMaxRoutes(fromAirport.level, terminalCount);
        // 如果这条航线还没有飞机，则需要检查名额
        if (!route.aircraftId && currentRoutes >= maxRoutes) {
          addNotification({
            type: 'warning',
            title: '⚠️ 航线数量已达上限',
            message: `${fromAirport.city}机场最多只能运营 ${maxRoutes} 条航线，请升级机场或建设航站楼`,
            icon: '🛫',
            duration: 3000,
          });
          return prev;
        }
      }

      // 检查降落机场是否还有航线名额
      if (toAirport) {
        const currentRoutes = countAirportRoutes(toAirport.id);
        const terminalCount = toAirport.terminals?.length || 0;
        const maxRoutes = getAirportMaxRoutes(toAirport.level, terminalCount);
        if (!route.aircraftId && currentRoutes >= maxRoutes) {
          addNotification({
            type: 'warning',
            title: '⚠️ 航线数量已达上限',
            message: `${toAirport.city}机场最多只能运营 ${maxRoutes} 条航线，请升级机场或建设航站楼`,
            icon: '🛫',
            duration: 3000,
          });
          return prev;
        }
      }

      // 检查航线是否已经有飞机，支持添加多架飞机
      const existingAircraftIds = route.aircraftIds || [];
      const newAircraftIds = route.aircraftId 
        ? [...existingAircraftIds, aircraftId]
        : [aircraftId];

      // 计算航线最大飞机数量（根据航线等级）
      const maxAircraftPerRoute = route.tier === 'international' ? 4 : route.tier === 'trunk' ? 3 : 2;
      
      if (newAircraftIds.length > maxAircraftPerRoute) {
        addNotification({
          type: 'warning',
          title: '⚠️ 航线飞机数量已达上限',
          message: `该航线最多只能安排 ${maxAircraftPerRoute} 架飞机`,
          icon: '✈️',
          duration: 3000,
        });
        return prev;
      }

      addNotification({
        type: 'success',
        title: '✈️ 飞机已分配',
        message: `航线 ${fromAirport?.city} ↔ ${toAirport?.city} 现在有 ${newAircraftIds.length} 架飞机运营`,
        icon: '🛫',
        duration: 2000,
      });

      return {
        ...prev,
        routes: prev.routes.map((r) =>
          r.id === routeId 
            ? { 
                ...r, 
                aircraftId: newAircraftIds[0], // 主飞机
                aircraftIds: newAircraftIds, // 所有飞机列表
                capacity: r.capacity + 50, // 每增加一架飞机增加容量
              } 
            : r
        ),
        ownedAircraft: prev.ownedAircraft.map((a) =>
          a.id === aircraftId ? { ...a, routeId, status: 'flying' } : a
        ),
      };
    });
  }, [addNotification]);

  // 升级机场
  const upgradeAirport = useCallback((airportId: string) => {
    setGameState((prev) => {
      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport || !airport.unlocked) return prev;
      if (airport.level >= 5) return prev;

      // 根据机场等级配置获取升级费用
      const levelConfig = AIRPORT_LEVEL_CONFIG[airport.level as keyof typeof AIRPORT_LEVEL_CONFIG];
      const upgradeCost = levelConfig?.upgradeCost || airport.level * 1000;
      
      if (prev.money < upgradeCost) return prev;

      const newLevel = airport.level + 1;
      const terminalCount = airport.terminals?.length || 0;
      const newMaxRoutes = getAirportMaxRoutes(newLevel, terminalCount);

      addNotification({
        type: 'success',
        title: '⬆️ 机场升级！',
        message: `${airport.name} 升级到 Lv.${newLevel}（最大航线: ${newMaxRoutes}）`,
        icon: '🏗️',
        duration: 3000,
      });

      return {
        ...prev,
        money: prev.money - upgradeCost,
        airports: prev.airports.map((a) =>
          a.id === airportId
            ? {
                ...a,
                level: newLevel,
                maxRoutes: newMaxRoutes,
                passengerCapacity: a.passengerCapacity + 50 * newLevel,
                cargoCapacity: a.cargoCapacity + 25 * newLevel,
                baseIncome: (a.baseIncome || 1) + newLevel * 0.5,
              }
            : a
        ),
      };
    });
  }, [addNotification]);

  // 建设设施
  const buildFacility = useCallback((airportId: string, type: string) => {
    setGameState((prev) => {
      const facilityType = FACILITY_TYPES[type];
      if (!facilityType) return prev;

      if (facilityType.unlockLevel && prev.playerLevel < facilityType.unlockLevel) {
        addNotification({
          type: 'warning',
          title: '⚠️ 等级不足',
          message: `需要 Lv.${facilityType.unlockLevel} 才能建造 ${facilityType.name}，当前等级 Lv.${prev.playerLevel}`,
          icon: '🔒',
          duration: 3000,
        });
        return prev;
      }

      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport || !airport.unlocked) {
        addNotification({
          type: 'warning',
          title: '⚠️ 机场未解锁',
          message: '请先解锁该机场',
          icon: '🔒',
          duration: 3000,
        });
        return prev;
      }

      // 检查设施是否已存在
      const existingFacility = prev.facilities.find(f => f.airportId === airportId && f.type === type);
      if (existingFacility) {
        addNotification({
          type: 'warning',
          title: '⚠️ 设施已存在',
          message: `${airport.city} 已有 ${facilityType.name}，请升级现有设施`,
          icon: '🏗️',
          duration: 3000,
        });
        return prev;
      }

      // 根据机场价格层级计算设施价格（使用设施的实际基准价格）
      const priceTier = getAirportPriceTier(airport);
      const basePrice = getPriceByTier(facilityType.baseCost, priceTier);
      
      // 计算该机场所在城市的机场数量，用于价格增长（每次增长20%）
      const cityAirports = prev.airports.filter(a => a.city === airport.city);
      const cityAirportCount = cityAirports.length;
      // 第1个机场设施价格正常，第2个机场设施价格增长20%，第3个再增长20%...
      const cityMultiplier = Math.pow(1.2, Math.max(0, cityAirportCount - 1));
      
      // 保留原有的全局设施数量增长机制（每建设3个设施增长20%）
      const totalFacilitiesBuilt = prev.facilities.length;
      const facilityMultiplier = Math.pow(1.2, Math.floor(totalFacilitiesBuilt / 3));
      
      // 最终价格 = 基础价格 × 全局倍数 × 城市倍数
      let actualCost = Math.floor(basePrice * facilityMultiplier * cityMultiplier);
      
      // 六个基础设施：跑道、塔台、停机坪、登机口、候机厅、安检通道
      const basicFacilities = ['flight-runway', 'flight-tower', 'flight-apron', 'terminal-gate', 'terminal-lounge', 'terminal-security'];
      
      // 超级枢纽机场的基础设施价格降低10倍
      if (airport.isSuperHub && basicFacilities.includes(type)) {
        actualCost = Math.floor(actualCost / 10);
      }
      
      // 六个基础设施之外的其他设施，如果价格超过11,000,000则乘以10%
      if (!basicFacilities.includes(type) && actualCost > 11000000) {
        actualCost = Math.floor(actualCost * 0.1);
      }

      if (prev.money < actualCost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 金币不足',
          message: `建设 ${facilityType.name} 需要 ${actualCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      const newFacility: Facility = {
        id: generateId(),
        name: facilityType.name,
        type,
        level: 1,
        airportId,
        position: { x: 0, y: 0 },
        upgradeCost: Math.floor(actualCost * 1.5),
        incomePerSecond: facilityType.baseIncome,
        lastIncomeTime: Date.now(),
      };

      setMissionStats((s) => ({
        ...s,
        facilitiesBuilt: s.facilitiesBuilt + 1,
      }));

      // 提示是否为基础设施
      const isBasic = basicFacilities.includes(type);
      const incomeText = facilityType.baseIncome > 0 ? `，收益 +${facilityType.baseIncome}/秒` : '';
      
      addNotification({
        type: 'success',
        title: '🏗️ 设施建成！',
        message: `${airport.city} - ${facilityType.name}${incomeText}${isBasic ? '（必需设施）' : ''}`,
        icon: facilityType.icon,
        duration: 3000,
      });

      return {
        ...prev,
        money: prev.money - actualCost,
        facilities: [...prev.facilities, newFacility],
      };
    });
  }, [addNotification]);

  // 升级设施
  const upgradeFacility = useCallback((facilityId: string) => {
    setGameState((prev) => {
      const facility = prev.facilities.find((f) => f.id === facilityId);
      if (!facility) {
        addNotification({
          type: 'warning',
          title: '⚠️ 设施未找到',
          message: '请重新选择设施',
          icon: '⚠️',
          duration: 2000,
        });
        return prev;
      }

      const facilityType = FACILITY_TYPES[facility.type];
      if (!facilityType) return prev;
      
      if (facility.level >= facilityType.maxLevel) {
        addNotification({
          type: 'warning',
          title: '⚠️ 已达最高等级',
          message: `${facility.name} 已达到最高等级 Lv.${facility.level}`,
          icon: '⬆️',
          duration: 2000,
        });
        return prev;
      }
      
      // 升级价格（upgradeCost 已经是经过价格系数处理的价格，不需要再乘 priceMultiplier）
      const actualUpgradeCost = facility.upgradeCost;
      
      if (prev.money < actualUpgradeCost) {
        addNotification({
          type: 'warning',
          title: '⚠️ 金币不足',
          message: `升级 ${facility.name} 需要 ${actualUpgradeCost.toLocaleString()} 金币，当前 ${Math.floor(prev.money).toLocaleString()} 金币`,
          icon: '💰',
          duration: 3000,
        });
        return prev;
      }

      const newLevel = facility.level + 1;
      // 升级费用递增（每次升级增加50%）
      const newUpgradeCost = Math.floor(facility.upgradeCost * 1.5);
      // 收益提升：基础收益 + (等级-1) * 每级收益增量
      const newIncomePerSecond = facilityType.baseIncome + (newLevel - 1) * facilityType.incomePerLevel;

      setMissionStats((s) => ({
        ...s,
        facilitiesUpgraded: s.facilitiesUpgraded + 1,
      }));

      addNotification({
        type: 'success',
        title: '⬆️ 设施升级成功！',
        message: `${facility.name} 升级到 Lv.${newLevel}，收益 +${(newIncomePerSecond - facility.incomePerSecond).toFixed(1)}/秒`,
        icon: '🎉',
        duration: 2000,
      });

      return {
        ...prev,
        money: prev.money - actualUpgradeCost,
        facilities: prev.facilities.map((f) =>
          f.id === facilityId
            ? {
                ...f,
                level: newLevel,
                upgradeCost: newUpgradeCost,
                incomePerSecond: newIncomePerSecond,
              }
            : f
        ),
      };
    });
  }, [addNotification]);

  // 建设航站楼
  const buildTerminal = useCallback((airportId: string, terminalType: string) => {
    setGameState((prev) => {
      const airport = prev.airports.find((a) => a.id === airportId);
      if (!airport || !airport.unlocked) return prev;

      const terminalConfig: Record<string, { name: string; capacity: number; cost: number }> = {
        T1: { name: 'T1航站楼', capacity: 50, cost: 500 },
        T2: { name: 'T2航站楼', capacity: 100, cost: 1200 },
        T3: { name: 'T3航站楼', capacity: 200, cost: 3000 },
        T4: { name: 'T4航站楼', capacity: 400, cost: 6000 },
        satellite: { name: '卫星厅', capacity: 300, cost: 4000 },
      };

      const terminal = terminalConfig[terminalType];
      if (!terminal) return prev;
      if (prev.money < terminal.cost) return prev;

      const existingTerminals = airport.terminals || [];
      if (existingTerminals.some(t => t.type === terminalType)) return prev;

      // 检查是否建设了高级航站楼
      if (terminalType === 'T3' || terminalType === 'T4' || terminalType === 'satellite') {
        setMissionStats((s) => ({ ...s, terminalBuilt: true }));
      }

      const newTerminal = {
        id: generateId(),
        type: terminalType as 'T1' | 'T2' | 'T3' | 'T4' | 'satellite',
        level: 1,
        capacity: terminal.capacity,
        airportId,
      };

      addNotification({
        type: 'success',
        title: '🏛️ 航站楼建成！',
        message: `${airport.name} ${terminal.name} 已投入使用`,
        icon: '🏛️',
        duration: 4000,
      });

      return {
        ...prev,
        money: prev.money - terminal.cost,
        airports: prev.airports.map((a) =>
          a.id === airportId
            ? {
                ...a,
                terminals: [...(a.terminals || []), newTerminal],
                passengerCapacity: a.passengerCapacity + terminal.capacity,
              }
            : a
        ),
      };
    });
  }, [addNotification]);

  // 领取成就奖励
  const claimAchievementReward = useCallback((achievementId: string) => {
    const achievement = achievements.get(achievementId);
    if (!achievement || !achievement.unlocked || achievement.claimed) return;

    // 标记为已领取
    setAchievements((prev) => {
      const newMap = new Map(prev);
      newMap.set(achievementId, { ...achievement, claimed: true });
      return newMap;
    });

    setGameState((prev) => ({
      ...prev,
      money: prev.money + (achievement.reward?.money || 0),
      playerExp: prev.playerExp + (achievement.reward?.exp || 0),
      diamonds: prev.diamonds + (achievement.reward?.diamonds || 0),
    }));

    // 构建奖励消息
    const rewards = [];
    if (achievement.reward?.money) rewards.push(`${formatMoney(achievement.reward.money)} 💰`);
    if (achievement.reward?.exp) rewards.push(`${achievement.reward.exp} 经验`);
    if (achievement.reward?.diamonds) rewards.push(`${achievement.reward.diamonds} 💎`);

    addNotification({
      type: 'reward',
      title: '🎁 奖励已领取！',
      message: `${achievement.icon} ${achievement.name}: ${rewards.join(' | ')}`,
      icon: '💎',
      duration: 3000,
    });
  }, [achievements, addNotification]);

  // 领取任务奖励
  const claimMissionReward = useCallback((missionId: string) => {
    const mission = missions.find((m) => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return;

    setMissions((prev) =>
      prev.map((m) =>
        m.id === missionId ? { ...m, claimed: true } : m
      )
    );

    setGameState((prev) => ({
      ...prev,
      money: prev.money + mission.reward.money,
      playerExp: prev.playerExp + mission.reward.exp,
      playerLevel: calculatePlayerLevel(prev.playerExp + mission.reward.exp),
      diamonds: prev.diamonds + (mission.reward.diamonds || 0),
    }));

    // 构建奖励消息
    const rewards = [];
    if (mission.reward.money) rewards.push(`${formatMoney(mission.reward.money)} 💰`);
    if (mission.reward.exp) rewards.push(`${mission.reward.exp} 经验`);
    if (mission.reward.diamonds) rewards.push(`${mission.reward.diamonds} 💎`);

    addNotification({
      type: 'reward',
      title: '🎁 任务奖励！',
      message: `${mission.icon} ${mission.name}: ${rewards.join(' | ')}`,
      icon: '💎',
      duration: 3000,
    });
  }, [missions, addNotification]);

  // 切换暂停
  const togglePause = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      isPaused: !prev.isPaused,
    }));
  }, []);

  // 设置游戏速度
  const setGameSpeed = useCallback((speed: number) => {
    setGameState((prev) => ({
      ...prev,
      gameSpeed: speed,
    }));
  }, []);

  // 选择机场
  const selectAirport = useCallback((airportId: string | null) => {
    setGameState((prev) => ({
      ...prev,
      selectedAirport: airportId,
    }));
  }, []);

  // 选择航线
  const selectRoute = useCallback((routeId: string | null) => {
    setGameState((prev) => ({
      ...prev,
      selectedRoute: routeId,
    }));
  }, []);

  // 切换机场名称显示
  const toggleAirportNameDisplay = useCallback((airportId: string) => {
    setGameState((prev) => ({
      ...prev,
      airports: prev.airports.map((airport) =>
        airport.id === airportId
          ? { ...airport, showNameOnMap: !airport.showNameOnMap }
          : airport
      ),
    }));
  }, []);

  // 领取等级奖励
  const claimLevelReward = useCallback((level: number) => {
    if (claimedRewards.has(level)) return;
    if (gameState.playerLevel < level) return;

    const reward = PLAYER_LEVEL_REWARDS[level];
    if (!reward) return;

    setClaimedRewards((prev) => new Set([...prev, level]));
    setGameState((prev) => ({
      ...prev,
      money: prev.money + reward.money,
    }));

    addNotification({
      type: 'reward',
      title: `🏆 Lv.${level} 奖励领取！`,
      message: `获得 ${reward.money} 金币 - ${reward.description}`,
      icon: '💎',
      duration: 4000,
    });
  }, [claimedRewards, gameState.playerLevel, addNotification]);

  // ==================== 广告位接口函数 ====================
  
  /**
   * 【广告位接口】激活收益翻倍
   * 观看广告后调用此函数，激活收益翻倍效果
   * @param durationMinutes 持续时间（分钟），默认2分钟
   * @param multiplier 翻倍倍率，默认2倍
   */
  const activateIncomeBoost = useCallback((durationMinutes: number = 2, multiplier: number = 2) => {
    const endTime = Date.now() + durationMinutes * 60 * 1000;
    
    setGameState(prev => ({
      ...prev,
      incomeBoostEndTime: endTime,
      incomeBoostMultiplier: multiplier,
    }));
    
    addNotification({
      type: 'reward',
      title: '💰 收益翻倍激活！',
      message: `收益翻 ${multiplier} 倍，持续 ${durationMinutes} 分钟`,
      icon: '🚀',
      duration: 5000,
    });
  }, [addNotification]);

  /**
   * 【广告位接口】激活游戏加速
   * 观看广告后调用此函数，激活游戏加速效果
   * @param durationMinutes 持续时间（分钟），默认2分钟
   * @param multiplier 加速倍率，默认2倍
   */
  const activateSpeedBoost = useCallback((durationMinutes: number = 2, multiplier: number = 2) => {
    const endTime = Date.now() + durationMinutes * 60 * 1000;
    
    setGameState(prev => ({
      ...prev,
      speedBoostEndTime: endTime,
      speedBoostMultiplier: multiplier,
    }));
    
    addNotification({
      type: 'reward',
      title: '⚡ 游戏加速激活！',
      message: `游戏速度翻 ${multiplier} 倍，持续 ${durationMinutes} 分钟`,
      icon: '⚡',
      duration: 5000,
    });
  }, [addNotification]);

  /**
   * 【广告位接口】高级投资奖励
   * 观看广告后调用此函数，根据玩家等级获得金币奖励
   * 每10分钟只能使用一次
   * @param baseAmount 基础金币数量（可选，默认根据等级计算）
   * @returns 获得的金币数量，如果冷却中返回0
   */
  const claimInvestmentReward = useCallback((baseAmount?: number) => {
    const now = Date.now();
    const COOLDOWN_TIME = 10 * 60 * 1000; // 10分钟冷却时间（毫秒）
    
    // 检查冷却时间
    if (gameState.lastInvestmentTime > 0 && now - gameState.lastInvestmentTime < COOLDOWN_TIME) {
      const remainingTime = Math.ceil((COOLDOWN_TIME - (now - gameState.lastInvestmentTime)) / 1000);
      addNotification({
        type: 'warning',
        title: '⏰ 冷却中',
        message: `请等待 ${Math.floor(remainingTime / 60)}分${remainingTime % 60}秒 后再试`,
        icon: '⏳',
        duration: 3000,
      });
      return 0;
    }
    
    // 根据玩家等级计算奖励金额
    // 1级给1M金币，每级增加3%，取整
    const level = gameState.playerLevel;
    const calculatedAmount = baseAmount ?? Math.floor(1000000 * Math.pow(1.03, level - 1));
    
    setGameState(prev => ({
      ...prev,
      money: prev.money + calculatedAmount,
      totalEarnings: prev.totalEarnings + calculatedAmount,
      lastInvestmentTime: now,
    }));
    
    addNotification({
      type: 'reward',
      title: '💎 高级投资奖励！',
      message: `获得 ${calculatedAmount.toLocaleString()} 金币（Lv.${level}）`,
      icon: '💰',
      duration: 4000,
    });
    
    return calculatedAmount;
  }, [gameState.playerLevel, gameState.lastInvestmentTime, addNotification]);

  /**
   * 【广告位接口】获取高级投资冷却剩余时间（秒）
   */
  const getInvestmentCooldownRemaining = useCallback(() => {
    const now = Date.now();
    const COOLDOWN_TIME = 10 * 60 * 1000; // 10分钟冷却时间（毫秒）
    
    if (gameState.lastInvestmentTime === 0) return 0; // 从未使用过
    const elapsed = now - gameState.lastInvestmentTime;
    if (elapsed >= COOLDOWN_TIME) return 0; // 冷却已结束
    
    return Math.ceil((COOLDOWN_TIME - elapsed) / 1000);
  }, [gameState.lastInvestmentTime]);

  /**
   * 【广告位接口】获取收益翻倍剩余时间
   */
  const getIncomeBoostRemainingTime = useCallback(() => {
    const now = Date.now();
    if (gameState.incomeBoostEndTime <= now) return 0;
    return Math.ceil((gameState.incomeBoostEndTime - now) / 1000);
  }, [gameState.incomeBoostEndTime]);

  /**
   * 【广告位接口】获取游戏加速剩余时间
   */
  const getSpeedBoostRemainingTime = useCallback(() => {
    const now = Date.now();
    if (gameState.speedBoostEndTime <= now) return 0;
    return Math.ceil((gameState.speedBoostEndTime - now) / 1000);
  }, [gameState.speedBoostEndTime]);

  // ========== 钻石兑换 ==========
  /**
   * 使用钻石兑换金币
   */
  const exchangeDiamonds = useCallback((diamonds: number) => {
    setGameState((prev) => {
      if (prev.diamonds < diamonds) {
        addNotification({
          type: 'warning',
          title: '💎 钻石不足',
          message: `需要 ${diamonds} 个钻石，当前只有 ${prev.diamonds} 个`,
          icon: '⚠️',
          duration: 3000,
        });
        return prev;
      }
      
      const goldGained = diamonds * GAME_CONFIG.diamondToGoldRate;
      
      addNotification({
        type: 'success',
        title: '💎 兑换成功！',
        message: `${diamonds} 个钻石兑换 ${goldGained.toLocaleString()} 金币`,
        icon: '💰',
        duration: 3000,
      });
      
      return {
        ...prev,
        diamonds: prev.diamonds - diamonds,
        money: prev.money + goldGained,
        totalEarnings: prev.totalEarnings + goldGained,
      };
    });
  }, [addNotification]);

  /**
   * 添加钻石（看广告奖励）
   */
  const addDiamonds = useCallback((diamonds: number) => {
    setGameState((prev) => {
      addNotification({
        type: 'success',
        title: '🎉 获得钻石！',
        message: `观看广告获得 ${(diamonds / 1000000).toFixed(2)}M 💎`,
        icon: '💎',
        duration: 3000,
      });
      
      return {
        ...prev,
        diamonds: prev.diamonds + diamonds,
      };
    });
  }, [addNotification]);

  // 检查成就
  useEffect(() => {
    checkAchievements(gameState);
  }, [gameState, checkAchievements]);

  return {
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
    buildFacility,
    upgradeFacility,
    buildTerminal,
    togglePause,
    setGameSpeed,
    selectAirport,
    selectRoute,
    toggleAirportNameDisplay,
    claimLevelReward,
    claimedRewards,
    calculateLevelBonus,
    claimAchievementReward,
    claimMissionReward,
    addNotification,
    removeNotification,
    addCoinAnimation,
    removeCoinAnimation,
    // 数据持久化方法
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
  };
}
