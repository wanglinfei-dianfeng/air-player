'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Medal, Crown, TrendingUp, RefreshCw, Building2 } from 'lucide-react';
import { Route, Airport } from '@/types/game';
import { 
  getStaticRankings, 
  submitStaticRanking, 
  getStaticCityRankings,
  shouldUseStaticRanking 
} from '@/lib/staticRanking';

interface RankingEntry {
  id: string;
  name: string;
  avatar: string;
  routes: number;
  level: number;
  totalEarnings: number;
  airports: number;
}

interface CityRanking {
  city: string;
  routes: number;
  province?: string;
}

interface RankingPanelProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  userAvatar: string;
  userRoutes: number;
  userLevel: number;
  userTotalEarnings: number;
  userAirports: number;
  routes?: Route[];
  airports?: Airport[];
}

export default function RankingPanel({
  isOpen,
  onClose,
  userId,
  userName,
  userAvatar,
  userRoutes,
  userLevel,
  userTotalEarnings,
  userAirports,
  routes = [],
  airports = [],
}: RankingPanelProps) {
  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [userRank, setUserRank] = useState<number>(-1);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('player');
  const [cityRankings, setCityRankings] = useState<CityRanking[]>([]);
  const [cityLoading, setCityLoading] = useState(false);
  
  // 使用 ref 防止重复请求
  const hasLoadedRef = useRef(false);

  // 计算当前用户的城市航线统计
  const userCityRoutes = useMemo(() => {
    const cityRouteCount: Record<string, number> = {};
    
    routes.filter(r => r.unlocked).forEach(route => {
      const fromAirport = airports.find(a => a.id === route.fromAirportId);
      const toAirport = airports.find(a => a.id === route.toAirportId);
      
      if (fromAirport?.city) {
        cityRouteCount[fromAirport.city] = (cityRouteCount[fromAirport.city] || 0) + 1;
      }
      if (toAirport?.city && toAirport.city !== fromAirport?.city) {
        cityRouteCount[toAirport.city] = (cityRouteCount[toAirport.city] || 0) + 1;
      }
    });
    
    return cityRouteCount;
  }, [routes, airports]);

  // 是否使用静态排行榜
  const [useStatic, setUseStatic] = useState(false);

  // 提交用户数据并获取排名
  const submitAndGetRankings = async () => {
    setLoading(true);
    try {
      // 检查是否应该使用静态版本
      const isStatic = await shouldUseStaticRanking();
      setUseStatic(isStatic);
      
      if (isStatic) {
        // 使用静态版本
        submitStaticRanking({
          userId: userId,
          name: userName,
          avatar: userAvatar,
          routes: Math.max(0, Number(userRoutes) || 0),
          level: Math.max(1, Number(userLevel) || 1),
          totalEarnings: Math.max(0, Math.floor(Number(userTotalEarnings) || 0)),
          airports: Math.max(0, Number(userAirports) || 0),
          cityRoutes: userCityRoutes,
        });
        
        const result = getStaticRankings(userId);
        setRankings(result.rankings.map(r => ({
          id: r.id,
          name: r.name,
          avatar: r.avatar,
          routes: r.routes,
          level: r.level,
          totalEarnings: r.total_earnings,
          airports: r.airports,
        })));
        setUserRank(result.userRank);
      } else {
        // 使用API版本
        await fetch('/api/ranking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: userId,
            name: userName,
            avatar: userAvatar,
            routes: Math.max(0, Number(userRoutes) || 0),
            level: Math.max(1, Number(userLevel) || 1),
            totalEarnings: Math.max(0, Math.floor(Number(userTotalEarnings) || 0)),
            airports: Math.max(0, Number(userAirports) || 0),
            cityRoutes: userCityRoutes,
          }),
        });
        
        const response = await fetch(`/api/ranking?userId=${userId}`);
        const data = await response.json();
        setRankings(data.rankings || []);
        setUserRank(data.userRank || -1);
      }
    } catch (error) {
      console.error('获取排名失败:', error);
      // 降级到静态版本
      setUseStatic(true);
      const result = getStaticRankings(userId);
      setRankings(result.rankings.map(r => ({
        id: r.id,
        name: r.name,
        avatar: r.avatar,
        routes: r.routes,
        level: r.level,
        totalEarnings: r.total_earnings,
        airports: r.airports,
      })));
      setUserRank(result.userRank);
    } finally {
      setLoading(false);
    }
  };

  // 获取城市排名（不提交数据，只获取）
  const fetchCityRankingsOnly = async () => {
    setCityLoading(true);
    try {
      if (useStatic) {
        const result = getStaticCityRankings();
        setCityRankings(result.cityRankings);
      } else {
        const response = await fetch('/api/ranking?type=city');
        const data = await response.json();
        setCityRankings(data.cityRankings || []);
      }
    } catch (error) {
      console.error('获取城市排名失败:', error);
      // 降级到静态版本
      const result = getStaticCityRankings();
      setCityRankings(result.cityRankings);
    } finally {
      setCityLoading(false);
    }
  };

  // 刷新当前 tab 的数据
  const handleRefresh = () => {
    if (activeTab === 'player') {
      submitAndGetRankings();
    } else {
      fetchCityRankingsOnly();
    }
  };

  // 打开面板时只获取一次数据
  useEffect(() => {
    if (isOpen && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      submitAndGetRankings();
      fetchCityRankingsOnly();
    }
    
    // 关闭时重置标记，下次打开重新加载
    if (!isOpen) {
      hasLoadedRef.current = false;
    }
  }, [isOpen]);

  // 渲染头像
  const renderAvatar = (avatar: string, size: 'small' | 'medium' | 'large' = 'medium') => {
    const sizeClass = {
      small: 'w-6 h-6 text-base',
      medium: 'w-8 h-8 text-lg',
      large: 'w-10 h-10 text-xl',
    }[size];
    
    if (avatar.startsWith('data:image')) {
      return (
        <img 
          src={avatar} 
          alt="头像" 
          className={`${sizeClass} rounded-full object-cover shadow-sm`}
        />
      );
    }
    
    return (
      <div className={`${sizeClass} rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center shadow-sm`}>
        {avatar}
      </div>
    );
  };

  // 获取排名图标
  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="w-5 h-5 text-yellow-400" />;
      case 2:
        return <Medal className="w-5 h-5 text-gray-300" />;
      case 3:
        return <Medal className="w-5 h-5 text-amber-600" />;
      default:
        return <span className="w-5 h-5 flex items-center justify-center text-sm font-bold text-gray-400">{rank}</span>;
    }
  };

  // 获取排名背景色
  const getRankBg = (rank: number, isUser: boolean = false): string => {
    if (isUser) return 'bg-gradient-to-r from-blue-500/20 to-purple-500/20 border-blue-400';
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-400';
      case 2:
        return 'bg-gradient-to-r from-gray-400/20 to-gray-300/20 border-gray-400';
      case 3:
        return 'bg-gradient-to-r from-amber-600/20 to-orange-500/20 border-amber-500';
      default:
        return 'bg-white/50 border-gray-200';
    }
  };

  // 获取城市排名背景色
  const getCityRankBg = (rank: number): string => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-400';
      case 2:
        return 'bg-gradient-to-r from-gray-400/20 to-gray-300/20 border-gray-400';
      case 3:
        return 'bg-gradient-to-r from-amber-600/20 to-orange-500/20 border-amber-500';
      default:
        return 'bg-white/50 border-gray-200';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] max-h-[85vh] p-0 overflow-hidden">
        {/* 头部 */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-4 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Trophy className="w-5 h-5" />
              排行榜
            </DialogTitle>
            <DialogDescription className="sr-only">
              玩家排名和城市航线排名
            </DialogDescription>
          </DialogHeader>
          
          {/* 我的排名 */}
          <div className="mt-3 bg-white/10 rounded-lg p-3 backdrop-blur">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {renderAvatar(userAvatar, 'large')}
                <div>
                  <div className="font-bold text-sm">{userName}</div>
                  <div className="text-xs text-purple-200">Lv.{userLevel}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold flex items-center gap-1">
                  {userRank > 0 ? (
                    <>
                      <TrendingUp className="w-4 h-4" />
                      第 {userRank} 名
                    </>
                  ) : (
                    '未上榜'
                  )}
                </div>
                <div className="text-xs text-purple-200">{userRoutes} 条航线</div>
              </div>
            </div>
          </div>
          
          {/* 刷新按钮 */}
          <div className="flex gap-2 mt-3">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1 bg-white/20 hover:bg-white/30 text-white text-xs"
              onClick={handleRefresh}
              disabled={loading || cityLoading}
            >
              <RefreshCw className={`w-3 h-3 mr-1 ${(loading || cityLoading) ? 'animate-spin' : ''}`} />
              刷新
            </Button>
          </div>
        </div>

        {/* Tab切换 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
          <TabsList className="w-full grid grid-cols-2 p-1 bg-gray-50 h-auto">
            <TabsTrigger value="player" className="data-[state=active]:bg-white text-xs py-1.5">
              👥 玩家排行
            </TabsTrigger>
            <TabsTrigger value="city" className="data-[state=active]:bg-white text-xs py-1.5">
              🏙️ 城市航线
            </TabsTrigger>
          </TabsList>

          {/* 玩家排行榜 */}
          <TabsContent value="player" className="m-0">
            <ScrollArea className="h-[45vh]">
              <div className="p-3 space-y-2">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
                  </div>
                ) : rankings.length === 0 ? (
                  <div className="text-center text-gray-400 py-8">
                    暂无排名数据
                  </div>
                ) : (
                  rankings.map((entry, index) => {
                    const rank = index + 1;
                    const isUser = entry.id === userId;
                    
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center gap-3 p-2 rounded-lg border ${getRankBg(rank, isUser)}`}
                      >
                        {/* 排名 */}
                        <div className="w-8 flex justify-center">
                          {getRankIcon(rank)}
                        </div>
                        
                        {/* 头像和名称 */}
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {renderAvatar(entry.avatar, 'medium')}
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">
                              {entry.name}
                              {isUser && <span className="text-xs text-blue-500 ml-1">(我)</span>}
                            </div>
                            <div className="text-xs text-gray-500">
                              Lv.{entry.level} · {entry.airports}机场
                            </div>
                          </div>
                        </div>
                        
                        {/* 航线数 */}
                        <div className="text-right shrink-0">
                          <div className="font-bold text-sm">{entry.routes}</div>
                          <div className="text-xs text-gray-500">航线</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* 城市航线排行 */}
          <TabsContent value="city" className="m-0">
            <ScrollArea className="h-[45vh]">
              <div className="p-3 space-y-2">
                {cityLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
                  </div>
                ) : cityRankings.length === 0 ? (
                  <div className="text-center text-gray-400 py-8">
                    <Building2 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                    <p>暂无航线数据</p>
                    <p className="text-xs mt-1">开通航线后可查看城市排行</p>
                  </div>
                ) : (
                  cityRankings.map((entry, index) => {
                    const rank = index + 1;
                    
                    return (
                      <div
                        key={entry.city}
                        className={`flex items-center gap-3 p-2 rounded-lg border ${getCityRankBg(rank)}`}
                      >
                        {/* 排名 */}
                        <div className="w-8 flex justify-center">
                          {getRankIcon(rank)}
                        </div>
                        
                        {/* 城市名称 */}
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-xl">🏙️</span>
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">
                              {entry.city}
                            </div>
                            <div className="text-xs text-gray-500">
                              航线枢纽
                            </div>
                          </div>
                        </div>
                        
                        {/* 航线数 */}
                        <div className="text-right shrink-0">
                          <div className="font-bold text-sm">{entry.routes}</div>
                          <div className="text-xs text-gray-500">航线</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* 底部说明 */}
        <div className="p-3 bg-gray-50 text-xs text-gray-500 text-center">
          {activeTab === 'player' ? '玩家排名按航线数量排序' : '城市排名统计所有用户航线'}
        </div>
      </DialogContent>
    </Dialog>
  );
}
