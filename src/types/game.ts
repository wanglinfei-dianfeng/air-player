// 游戏核心类型定义

// 机场等级配置 - 等级与基础航线数量关联
export const AIRPORT_LEVEL_CONFIG = {
  1: { baseRoutes: 2, name: '小型机场', upgradeCost: 1000 },
  2: { baseRoutes: 4, name: '中型机场', upgradeCost: 3000 },
  3: { baseRoutes: 6, name: '大型机场', upgradeCost: 8000 },
  4: { baseRoutes: 8, name: '枢纽机场', upgradeCost: 20000 },
  5: { baseRoutes: 10, name: '国际枢纽', upgradeCost: 50000 },
  6: { baseRoutes: 500, name: '超级枢纽', upgradeCost: 100000 }, // 200级解锁的超级枢纽机场
} as const;

// 每个航站楼增加的航线数量
export const ROUTES_PER_TERMINAL = 8;

// 最大航线数量上限（普通机场）
export const MAX_ROUTES_LIMIT = 50;

// 超级枢纽机场最大航线数量
export const SUPER_HUB_MAX_ROUTES = 500;

// 解锁超级枢纽机场的玩家等级
export const SUPER_HUB_UNLOCK_LEVEL = 200;

// 机场类型
export interface Airport {
  id: string;
  name: string;
  city: string;
  level: number; // 机场等级 1-6，6为超级枢纽机场
  position: { x: number; y: number };
  passengerCapacity: number; // 乘客容量
  cargoCapacity: number; // 货物容量
  unlocked: boolean;
  unlockCost: number;
  dailyIncome: number; // 每日基础收入
  terminals?: Terminal[]; // 航站楼列表
  nameEn?: string; // 英文名称
  country?: string; // 国家代码
  tier?: 'hub' | 'trunk' | 'regional' | 'super-hub'; // 机场等级
  baseIncome?: number; // 基础收入率
  priceTier?: number; // 价格层级 1-20
  maxRoutes?: number; // 最大航线数量（根据等级计算）
  currentRoutes?: number; // 当前航线数量
  latitude?: number; // 纬度
  longitude?: number; // 经度
  showNameOnMap?: boolean; // 是否在地图上显示名称（用户可控）
  districtName?: string; // 所在县区名称
  cityAirportIndex?: number; // 该城市的第几个机场
  isSuperHub?: boolean; // 是否为超级枢纽机场（200级解锁）
  levelBonusExtra?: number; // 200级后新建机场获得的额外等级加成（每超1级增加0.5%）
}

// 获取机场最大航线数量
// 基础航线 = 机场等级对应的数量
// 每个航站楼增加 ROUTES_PER_TERMINAL 条航线
// 普通机场最大上限 MAX_ROUTES_LIMIT
// 超级枢纽机场（等级6）最大上限 SUPER_HUB_MAX_ROUTES
export const getAirportMaxRoutes = (level: number, terminalCount: number = 0): number => {
  const baseRoutes = AIRPORT_LEVEL_CONFIG[level as keyof typeof AIRPORT_LEVEL_CONFIG]?.baseRoutes || 2;
  
  // 超级枢纽机场（等级6）直接返回500
  if (level === 6) {
    return SUPER_HUB_MAX_ROUTES;
  }
  
  const totalRoutes = baseRoutes + terminalCount * ROUTES_PER_TERMINAL;
  return Math.min(totalRoutes, MAX_ROUTES_LIMIT);
};

// 航站楼类型
export interface Terminal {
  id: string;
  type: 'T1' | 'T2' | 'T3' | 'T4' | 'satellite';
  level: number;
  capacity: number;
  airportId: string;
}

// 飞机类型
export interface Aircraft {
  id: string;
  name: string;
  type: 'small' | 'medium' | 'large';
  passengerCapacity: number;
  cargoCapacity: number;
  capacity: number; // 载客量（兼容）
  range: number; // 航程
  speed: number; // 飞行速度
  purchaseCost: number;
  maintenanceCost: number;
  icon: string; // 飞机图标
}

// 已拥有的飞机
export interface OwnedAircraft {
  id: string;
  aircraftId: string;
  airportId: string; // 停放的机场
  status: 'idle' | 'flying' | 'maintenance';
  routeId?: string;
  lastMaintenance: number;
}

// 航线类型
export type RouteCategory = 'passenger' | 'cargo'; // 客运/货运
export type RouteTier = 'trunk' | 'regional' | 'international'; // 干线/支线/国际

export interface Route {
  id: string;
  fromAirportId: string;
  toAirportId: string;
  distance: number; // 距离（公里）
  aircraftId?: string; // 执飞的飞机（主飞机）
  aircraftIds?: string[]; // 执飞的多架飞机ID列表
  status: 'available' | 'operating' | 'closed';
  passengerPrice: number; // 乘客票价
  cargoPrice: number; // 货物单价
  ticketPrice: number; // 票价（兼容）
  capacity: number; // 航线容量
  unlockCost: number;
  unlocked: boolean;
  bidirectional?: boolean; // 是否双向航线
  category?: RouteCategory; // 航线类别
  tier?: RouteTier; // 航线等级
  incomePerSecond?: number; // 每秒收入
  flightTime?: number; // 飞行时间（秒），根据距离计算
  maxAircraft?: number; // 最大飞机数量，默认根据航线等级确定
}

// 设施类型
export interface Facility {
  id: string;
  name: string;
  type: string; // 扩展为支持所有设施类型
  level: number;
  airportId: string;
  position: { x: number; y: number };
  upgradeCost: number;
  incomePerSecond: number; // 每秒收入
  lastIncomeTime: number; // 上次收取收入时间
}

// 小人类型
export interface Passenger {
  id: string;
  airportId: string;
  position: { x: number; y: number };
  targetPosition: { x: number; y: number };
  status: 'walking' | 'waiting' | 'boarding';
  type: 'passenger' | 'worker' | 'pilot';
}

// 游戏状态
export interface GameState {
  money: number;
  passengers: number; // 等待运输的乘客
  cargo: number; // 等待运输的货物
  reputation: number; // 声望值
  day: number; // 游戏天数
  playerLevel: number; // 玩家等级 1-50
  playerExp: number; // 玩家经验值
  totalEarnings: number; // 累计收入
  diamonds: number; // 钻石（运营航线、完成任务成就获得，可兑换金币或购买）
  airports: Airport[];
  ownedAircraft: OwnedAircraft[];
  routes: Route[];
  facilities: Facility[];
  passengerList: Passenger[]; // 地图上的小人
  selectedAirport: string | null;
  selectedRoute: string | null;
  gameSpeed: number; // 游戏速度倍率
  isPaused: boolean;
  focusedAirport: string | null; // 当前聚焦的机场（地图放大时）
  
  // ========== 广告位相关状态 ==========
  // 【广告位接口】收益翻倍状态
  incomeBoostEndTime: number; // 收益翻倍结束时间戳（0表示未激活）
  incomeBoostMultiplier: number; // 收益翻倍倍率（默认2倍）
  
  // 【广告位接口】游戏加速状态
  speedBoostEndTime: number; // 游戏加速结束时间戳（0表示未激活）
  speedBoostMultiplier: number; // 游戏加速倍率（默认2倍）
  
  // 【广告位接口】高级投资冷却
  lastInvestmentTime: number; // 上次高级投资时间戳（0表示从未使用）
}

// 游戏事件
export interface GameEvent {
  id: string;
  type: 'income' | 'expense' | 'unlock' | 'upgrade' | 'flight';
  message: string;
  amount?: number;
  timestamp: number;
}

// 商店物品
export interface ShopItem {
  id: string;
  name: string;
  type: 'aircraft' | 'facility' | 'upgrade';
  cost: number;
  description: string;
  icon: string;
  requirement?: {
    level?: number;
    money?: number;
    airportId?: string;
  };
}

// 成就类型
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: 'money' | 'airport' | 'aircraft' | 'facility' | 'passenger' | 'level' | 'route' | 'international';
  requirement: number;
  reward: {
    money?: number;
    exp?: number;
    diamonds?: number;
  };
  unlocked: boolean;
  unlockedAt?: number;
  claimed?: boolean;
}

// 任务类型
export interface Mission {
  id: string;
  name: string;
  title: string;
  description: string;
  icon: string;
  type: 'daily' | 'weekly' | 'special';
  targetType: 'money' | 'facility' | 'route' | 'airport' | 'flight' | 'aircraft' | 'c919' | 'international' | 'terminal' | 'level';
  target: number;
  progress: number;
  reward: {
    money: number;
    exp: number;
    diamonds?: number;
  };
  completed: boolean;
  claimed: boolean;
  expiresAt?: number;
}

// 通知类型
export interface Notification {
  id: string;
  type: 'success' | 'warning' | 'info' | 'achievement' | 'reward';
  title: string;
  message: string;
  icon?: string;
  duration?: number;
  timestamp: number;
}

// 金币动画
export interface CoinAnimation {
  id: string;
  amount: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  timestamp: number;
}

// 金币气泡 - 可点击收取的金币
export interface CoinBubble {
  id: string;
  airportId: string; // 所属机场
  facilityId?: string; // 来源设施（可选）
  amount: number; // 金币数量
  position: { x: number; y: number }; // 在地图上的位置
  createdAt: number; // 创建时间
  isCollecting: boolean; // 是否正在被收取（动画中）
}

// 设施类型定义
export interface FacilityType {
  name: string;
  icon: string;
  category: string;
  baseCost: number;
  baseIncome: number;
  incomePerLevel: number;
  maxLevel: number;
  description: string;
  unlockLevel: number; // 玩家等级要求
}

// 设施分类定义
export interface FacilityCategory {
  name: string;
  icon: string;
  description: string;
}
