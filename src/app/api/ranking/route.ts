import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 排行榜数据类型
interface RankingEntry {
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
interface CityRankingEntry {
  city: string;
  routes: number;
}

// 模拟玩家名称
const MOCK_NAMES = [
  '航空大亨', '蓝天飞人', '云端霸主', '航线之王', '天空骑士',
  '飞越重洋', '翼展天下', '星际航班', '翱翔者', '风之旅人',
  '云端漫步', '翼下风景', '星空旅客', '云端帝国', '飞鹰领航',
];

const AVATARS = ['👨‍✈️', '👩‍✈️', '🧑‍✈️', '🛫', '✈️', '🛬', '🧳', '🌐', '🛩️', '📡', '🚀', '🌟', '⭐', '💫', '🎯'];

const CITIES = ['北京', '上海', '广州', '深圳', '成都', '杭州', '重庆', '西安', '武汉', '南京', 
                '天津', '苏州', '长沙', '郑州', '青岛', '厦门', '昆明', '大连', '沈阳', '哈尔滨'];

// 初始化模拟数据（仅在数据库为空时执行）
async function initializeMockData() {
  const client = getSupabaseClient();
  
  // 检查是否已有数据
  const { count, error: countError } = await client
    .from('rankings')
    .select('*', { count: 'exact', head: true });
  
  if (countError) throw new Error(`查询失败: ${countError.message}`);
  
  if (count && count > 0) return; // 已有数据，跳过初始化
  
  // 生成 50 个模拟玩家
  const mockPlayers = [];
  for (let i = 0; i < 50; i++) {
    const cityRoutes: Record<string, number> = {};
    const numCities = Math.floor(Math.random() * 10) + 1;
    for (let j = 0; j < numCities; j++) {
      const city = CITIES[Math.floor(Math.random() * CITIES.length)];
      cityRoutes[city] = (cityRoutes[city] || 0) + Math.floor(Math.random() * 5) + 1;
    }
    
    const baseRoutes = Math.max(1, Math.floor(150 - i * 3));
    const routes = Math.max(1, baseRoutes + Math.floor(Math.random() * 5));
    
    mockPlayers.push({
      user_id: `mock-player-${i}`,
      name: MOCK_NAMES[i % MOCK_NAMES.length] + (i >= MOCK_NAMES.length ? ` ${Math.floor(i / MOCK_NAMES.length) + 1}` : ''),
      avatar: AVATARS[i % AVATARS.length],
      routes,
      level: Math.floor(Math.random() * 150) + 20,
      total_earnings: Math.floor(Math.random() * 1000000000) + 1000000,
      airports: Math.floor(Math.random() * 15) + 1,
      city_routes: cityRoutes,
    });
  }
  
  const { error: insertError } = await client
    .from('rankings')
    .upsert(mockPlayers, { onConflict: 'user_id' });
  
  if (insertError) throw new Error(`初始化数据失败: ${insertError.message}`);
}

// GET: 获取排行榜
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const type = searchParams.get('type');
    
    // 确保有基础数据
    await initializeMockData();
    
    // 城市航线排名
    if (type === 'city') {
      const { data, error } = await client
        .from('rankings')
        .select('city_routes');
      
      if (error) throw new Error(`查询失败: ${error.message}`);
      
      // 汇总城市航线
      const cityTotals: Record<string, number> = {};
      (data || []).forEach((row: { city_routes: Record<string, number> | null }) => {
        if (row.city_routes) {
          Object.entries(row.city_routes).forEach(([city, count]) => {
            cityTotals[city] = (cityTotals[city] || 0) + count;
          });
        }
      });
      
      const cityRankings = Object.entries(cityTotals)
        .map(([city, routes]) => ({ city, routes }))
        .sort((a, b) => b.routes - a.routes);
      
      return NextResponse.json({
        cityRankings: cityRankings.slice(0, 50),
        total: cityRankings.length,
      });
    }
    
    // 获取排行榜前 100 名
    const { data: rankings, error } = await client
      .from('rankings')
      .select('id, user_id, name, avatar, routes, level, total_earnings, airports, city_routes, updated_at')
      .order('routes', { ascending: false })
      .limit(100);
    
    if (error) throw new Error(`查询失败: ${error.message}`);
    
    // 获取总数
    const { count, error: countError } = await client
      .from('rankings')
      .select('*', { count: 'exact', head: true });
    
    if (countError) throw new Error(`查询总数失败: ${countError.message}`);
    
    // 查找用户排名
    let userRank = -1;
    let userData = null;
    
    if (userId) {
      // 使用数据库查询计算用户排名
      const { data: userRow } = await client
        .from('rankings')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      
      if (userRow) {
        userData = userRow;
        
        // 计算排名：统计比该用户航线数多的用户数量
        const { count: higherCount } = await client
          .from('rankings')
          .select('*', { count: 'exact', head: true })
          .gt('routes', userRow.routes);
        
        userRank = (higherCount || 0) + 1;
      }
    }
    
    return NextResponse.json({
      rankings: rankings || [],
      userRank,
      userData,
      total: count || 0,
    });
  } catch (error) {
    console.error('获取排行榜失败:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

// POST: 提交/更新用户排名数据
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const body = await request.json();
    const { userId, name, avatar, routes, level, totalEarnings, airports, cityRoutes } = body;
    
    if (!userId || !name) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }
    
    // 确保 userId 是字符串格式
    const userIdStr = String(userId);
    
    // 确保数值字段是有效的整数
    const safeRoutes = Math.max(0, parseInt(String(routes || 0), 10) || 0);
    const safeLevel = Math.max(1, parseInt(String(level || 1), 10) || 1);
    const safeTotalEarnings = Math.max(0, Math.floor(parseFloat(String(totalEarnings || 0)) || 0));
    const safeAirports = Math.max(0, parseInt(String(airports || 0), 10) || 0);
    
    // 检查用户是否已存在
    const { data: existing } = await client
      .from('rankings')
      .select('id')
      .eq('user_id', userIdStr)
      .maybeSingle();
    
    const updateData = {
      user_id: userIdStr,
      name,
      avatar: avatar || '👨‍✈️',
      routes: safeRoutes,
      level: safeLevel,
      total_earnings: safeTotalEarnings,
      airports: safeAirports,
      city_routes: cityRoutes || {},
      updated_at: new Date().toISOString(),
    };
    
    if (existing) {
      // 更新现有数据
      const { error } = await client
        .from('rankings')
        .update(updateData)
        .eq('user_id', userIdStr);
      
      if (error) throw new Error(`更新失败: ${error.message}`);
    } else {
      // 插入新数据
      const { error } = await client
        .from('rankings')
        .insert(updateData);
      
      if (error) throw new Error(`插入失败: ${error.message}`);
    }
    
    // 计算用户排名
    const { count: higherCount } = await client
      .from('rankings')
      .select('*', { count: 'exact', head: true })
      .gt('routes', safeRoutes);
    
    const userRank = (higherCount || 0) + 1;
    
    // 获取总数
    const { count: total } = await client
      .from('rankings')
      .select('*', { count: 'exact', head: true });
    
    return NextResponse.json({
      success: true,
      rank: userRank,
      total: total || 0,
      userRoutes: safeRoutes,
      message: `您的航线数为 ${safeRoutes}，排名第 ${userRank}`,
    });
  } catch (error) {
    console.error('排名提交失败:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
