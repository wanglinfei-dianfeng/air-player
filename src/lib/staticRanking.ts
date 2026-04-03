/**
 * 静态版排行榜存储
 * 用于在不支持后端API的环境（如4399平台）中使用
 */

// 排行榜数据类型
export interface RankingEntry {
  id: string;
  user_id: string;
  name: string;
  avatar: string;
  routes: number;
  level: number;
  total_earnings: number;
  airports: number;
  city_routes: Record<string, number>;
  created_at: string;
  updated_at: string;
}

// 城市航线排名数据类型
export interface CityRankingEntry {
  city: string;
  routes: number;
}

const STORAGE_KEY = 'airport_tycoon_rankings';
const LAST_SYNC_KEY = 'airport_tycoon_rankings_last_sync';

// 模拟玩家名称
const MOCK_NAMES = [
  '航空大亨', '蓝天飞人', '云端霸主', '航线之王', '天空骑士',
  '飞越重洋', '翼展天下', '星际航班', '翱翔者', '风之旅人',
  '云端漫步', '翼下风景', '星空旅客', '云端帝国', '飞鹰领航',
];

const AVATARS = ['👨‍✈️', '👩‍✈️', '🧑‍✈️', '🛫', '✈️', '🛬', '🧳', '🌐', '🛩️', '📡', '🚀', '🌟', '⭐', '💫', '🎯'];

const CITIES = ['北京', '上海', '广州', '深圳', '成都', '杭州', '重庆', '西安', '武汉', '南京', 
                '天津', '苏州', '长沙', '郑州', '青岛', '厦门', '昆明', '大连', '沈阳', '哈尔滨'];

// 生成模拟玩家
function generateMockPlayers(count: number): RankingEntry[] {
  const players: RankingEntry[] = [];
  for (let i = 0; i < count; i++) {
    const cityRoutes: Record<string, number> = {};
    const numCities = Math.floor(Math.random() * 10) + 1;
    for (let j = 0; j < numCities; j++) {
      const city = CITIES[Math.floor(Math.random() * CITIES.length)];
      cityRoutes[city] = (cityRoutes[city] || 0) + Math.floor(Math.random() * 5) + 1;
    }
    
    const baseRoutes = Math.max(1, Math.floor(150 - i * 3));
    const routes = Math.max(1, baseRoutes + Math.floor(Math.random() * 5));
    
    players.push({
      id: `mock-player-${i}`,
      user_id: `mock-player-${i}`,
      name: MOCK_NAMES[i % MOCK_NAMES.length] + (i >= MOCK_NAMES.length ? ` ${Math.floor(i / MOCK_NAMES.length) + 1}` : ''),
      avatar: AVATARS[i % AVATARS.length],
      routes,
      level: Math.floor(Math.random() * 150) + 20,
      total_earnings: Math.floor(Math.random() * 1000000000) + 1000000,
      airports: Math.floor(Math.random() * 15) + 1,
      city_routes: cityRoutes,
      created_at: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    });
  }
  return players;
}

// 获取本地存储的排行榜数据
function getLocalRankings(): RankingEntry[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.warn('读取本地排行榜失败:', e);
  }
  
  // 初始化模拟数据
  const mockPlayers = generateMockPlayers(50);
  saveLocalRankings(mockPlayers);
  return mockPlayers;
}

// 保存排行榜数据到本地存储
function saveLocalRankings(rankings: RankingEntry[]): void {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rankings));
    localStorage.setItem(LAST_SYNC_KEY, Date.now().toString());
  } catch (e) {
    console.warn('保存本地排行榜失败:', e);
  }
}

/**
 * 获取排行榜（静态版本）
 */
export function getStaticRankings(userId?: string): {
  rankings: RankingEntry[];
  userRank: number;
  userData: RankingEntry | null;
  total: number;
} {
  const rankings = getLocalRankings();
  
  // 按航线数排序
  rankings.sort((a, b) => b.routes - a.routes);
  
  let userRank = -1;
  let userData = null;
  
  if (userId) {
    const index = rankings.findIndex(r => r.user_id === userId);
    if (index !== -1) {
      userRank = index + 1;
      userData = rankings[index];
    }
  }
  
  return {
    rankings: rankings.slice(0, 100),
    userRank,
    userData,
    total: rankings.length,
  };
}

/**
 * 提交/更新用户排名数据（静态版本）
 */
export function submitStaticRanking(data: {
  userId: string;
  name: string;
  avatar?: string;
  routes: number;
  level: number;
  totalEarnings: number;
  airports: number;
  cityRoutes?: Record<string, number>;
}): {
  success: boolean;
  rank: number;
  total: number;
  userRoutes: number;
  message: string;
} {
  const rankings = getLocalRankings();
  
  // 查找是否已存在
  const existingIndex = rankings.findIndex(r => r.user_id === data.userId);
  
  const entry: RankingEntry = {
    id: existingIndex >= 0 ? rankings[existingIndex].id : `user-${Date.now()}`,
    user_id: data.userId,
    name: data.name,
    avatar: data.avatar || '👨‍✈️',
    routes: Math.max(0, data.routes || 0),
    level: Math.max(1, data.level || 1),
    total_earnings: Math.max(0, data.totalEarnings || 0),
    airports: Math.max(0, data.airports || 0),
    city_routes: data.cityRoutes || {},
    created_at: existingIndex >= 0 ? rankings[existingIndex].created_at : new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  
  if (existingIndex >= 0) {
    rankings[existingIndex] = entry;
  } else {
    rankings.push(entry);
  }
  
  // 重新排序
  rankings.sort((a, b) => b.routes - a.routes);
  
  // 计算用户排名
  const userRank = rankings.findIndex(r => r.user_id === data.userId) + 1;
  
  // 保存
  saveLocalRankings(rankings);
  
  return {
    success: true,
    rank: userRank,
    total: rankings.length,
    userRoutes: entry.routes,
    message: `您的航线数为 ${entry.routes}，排名第 ${userRank}`,
  };
}

/**
 * 获取城市排名（静态版本）
 */
export function getStaticCityRankings(): {
  cityRankings: CityRankingEntry[];
  total: number;
} {
  const rankings = getLocalRankings();
  
  // 汇总城市航线
  const cityTotals: Record<string, number> = {};
  rankings.forEach((row) => {
    if (row.city_routes) {
      Object.entries(row.city_routes).forEach(([city, count]) => {
        cityTotals[city] = (cityTotals[city] || 0) + count;
      });
    }
  });
  
  const cityRankings = Object.entries(cityTotals)
    .map(([city, routes]) => ({ city, routes }))
    .sort((a, b) => b.routes - a.routes);
  
  return {
    cityRankings: cityRankings.slice(0, 50),
    total: cityRankings.length,
  };
}

/**
 * 检查是否应该使用静态排行榜
 * 当API不可用时自动降级
 */
export async function shouldUseStaticRanking(): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  
  // 检查是否是静态导出模式（没有API路由）
  try {
    const response = await fetch('/api/ranking', { 
      method: 'GET',
      signal: AbortSignal.timeout(3000), // 3秒超时
    });
    return !response.ok;
  } catch {
    return true; // API不可用，使用静态版本
  }
}
