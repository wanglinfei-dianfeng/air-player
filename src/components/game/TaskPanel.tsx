'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Mission } from '@/types/game';
import { DAILY_MISSION_TEMPLATES, SPECIAL_MISSIONS } from '@/constants/achievements';

interface TaskPanelProps {
  open: boolean;
  onClose: () => void;
  missions: Mission[];
  missionStats: {
    moneyEarned: number;
    facilitiesBuilt: number;
    routesUnlocked: number;
    airportsUnlocked: number;
    flightsCompleted: number;
    aircraftOwned: number;
    c919Owned: boolean;
    internationalRoutes: number;
  };
  onClaimReward: (missionId: string) => void;
}

// 任务类型图标和颜色
const missionTypeConfig = {
  money: { icon: '💰', color: 'from-yellow-400 to-amber-500', bg: 'bg-yellow-50' },
  facility: { icon: '🏗️', color: 'from-orange-400 to-red-500', bg: 'bg-orange-50' },
  route: { icon: '✈️', color: 'from-blue-400 to-indigo-500', bg: 'bg-blue-50' },
  airport: { icon: '🛫', color: 'from-sky-400 to-cyan-500', bg: 'bg-sky-50' },
  level: { icon: '⭐', color: 'from-purple-400 to-pink-500', bg: 'bg-purple-50' },
  special: { icon: '🎯', color: 'from-rose-400 to-red-500', bg: 'bg-rose-50' },
};

export default function TaskPanel({
  open,
  onClose,
  missions,
  missionStats,
  onClaimReward,
}: TaskPanelProps) {
  const [animatedProgress, setAnimatedProgress] = useState<Record<string, number>>({});

  // 动画进度
  useEffect(() => {
    missions.forEach(mission => {
      const targetProgress = Math.min(100, (mission.progress / mission.target) * 100);
      setAnimatedProgress(prev => ({
        ...prev,
        [mission.id]: targetProgress,
      }));
    });
  }, [missions]);

  // 按状态分类任务
  const dailyMissions = missions.filter(m => m.type === 'daily');
  const specialMissions = missions.filter(m => m.type === 'special');
  const completedMissions = missions.filter(m => m.completed);

  // 计算任务进度
  const getProgress = (mission: Mission): number => {
    switch (mission.targetType) {
      case 'money':
        return missionStats.moneyEarned;
      case 'facility':
        return missionStats.facilitiesBuilt;
      case 'route':
        return missionStats.routesUnlocked;
      case 'airport':
        return missionStats.airportsUnlocked;
      case 'flight':
        return missionStats.flightsCompleted;
      case 'aircraft':
        return missionStats.aircraftOwned;
      case 'c919':
        return missionStats.c919Owned ? 1 : 0;
      default:
        return mission.progress;
    }
  };

  const renderMission = (mission: Mission) => {
    const progress = getProgress(mission);
    const progressPercent = Math.min(100, (progress / mission.target) * 100);
    const isCompleted = mission.completed;
    const isClaimed = mission.claimed;
    const canClaim = isCompleted && !isClaimed;
    const config = missionTypeConfig[mission.type as keyof typeof missionTypeConfig] || missionTypeConfig.money;

    return (
      <div
        key={mission.id}
        className={`relative rounded-xl p-2 md:p-4 transition-all duration-300 ${
          isClaimed
            ? 'bg-gray-100 opacity-60'
            : canClaim
            ? 'bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-300 shadow-lg'
            : 'bg-white border border-gray-200 shadow-sm hover:shadow-md'
        }`}
      >
        {/* 已领取标记 */}
        {isClaimed && (
          <div className="absolute top-2 right-2 w-6 h-6 md:w-8 md:h-8 bg-gray-400 rounded-full flex items-center justify-center">
            <span className="text-white text-sm md:text-lg">✓</span>
          </div>
        )}

        {/* 可领取动画 */}
        {canClaim && (
          <div className="absolute -top-1 -right-1">
            <span
              className="flex h-4 w-4 md:h-5 md:w-5"
              style={{
                animation: 'ping 1s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-4 w-4 md:h-5 md:w-5 bg-green-500" />
            </span>
          </div>
        )}

        <div className="flex items-start gap-2 md:gap-4">
          {/* 任务图标 */}
          <div
            className={`w-10 h-10 md:w-14 md:h-14 rounded-xl flex items-center justify-center text-xl md:text-2xl shrink-0 ${
              isClaimed
                ? 'bg-gray-300 grayscale'
                : canClaim
                ? 'bg-gradient-to-br from-green-400 to-emerald-500 shadow-md'
                : `bg-gradient-to-br ${config.color} shadow-md`
            }`}
          >
            {isClaimed ? '✓' : mission.icon || config.icon}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`font-bold text-sm md:text-base ${isClaimed ? 'text-gray-500 line-through' : 'text-gray-800'}`}>
                {mission.title}
              </h3>
              {mission.type === 'special' && !isClaimed && (
                <span className="px-2 py-0.5 bg-rose-100 text-rose-600 text-xs rounded-full">
                  特殊任务
                </span>
              )}
              {canClaim && (
                <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full animate-pulse">
                  可领取
                </span>
              )}
            </div>

            <p className="text-xs md:text-sm text-gray-600 mt-1">{mission.description}</p>

            {/* 进度条 */}
            <div className="mt-2 md:mt-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-gray-500">
                  进度: {Math.floor(progress).toLocaleString()} / {mission.target.toLocaleString()}
                </span>
                <span className="font-bold text-gray-700">{Math.floor(progressPercent)}%</span>
              </div>
              <div className="h-2 md:h-3 bg-gray-200 rounded-full overflow-hidden relative">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ease-out ${
                    isClaimed
                      ? 'bg-gray-400'
                      : canClaim
                      ? 'bg-gradient-to-r from-green-400 to-emerald-500'
                      : `bg-gradient-to-r ${config.color}`
                  }`}
                  style={{ width: `${animatedProgress[mission.id] || progressPercent}%` }}
                >
                  {/* 进度条动画 */}
                  {!isClaimed && (
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                      style={{
                        animation: 'shimmer 2s infinite',
                        transform: 'translateX(-100%)',
                      }}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 奖励 */}
            <div className="mt-2 md:mt-3 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs md:text-sm">
                <span className="text-gray-500">奖励:</span>
                <span className="font-bold text-yellow-600 flex items-center gap-1">
                  💰 {mission.reward.money.toLocaleString()}
                </span>
                {(mission.reward.diamonds || 0) > 0 && (
                  <span className="font-bold text-cyan-600 flex items-center gap-1">
                    💎 {mission.reward.diamonds}
                  </span>
                )}
              </div>

              {canClaim && (
                <Button
                  size="sm"
                  onClick={() => onClaimReward(mission.id)}
                  className="bg-gradient-to-r from-green-400 to-emerald-500 text-white animate-bounce h-7 text-xs"
                >
                  🎁 领取
                </Button>
              )}

              {isClaimed && (
                <span className="text-xs text-gray-400">已领取</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[85vh] p-0">
        <DialogHeader className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white p-3 md:p-4">
          <DialogTitle className="text-lg md:text-xl flex items-center gap-2 flex-wrap">
            <span className="text-xl md:text-2xl">📋</span>
            <span>任务中心</span>
            <span className="ml-auto text-xs md:text-sm font-normal bg-white/20 px-2 md:px-3 py-1 rounded-full">
              已完成 {completedMissions.length} / {missions.length}
            </span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            任务中心，完成每日任务和特殊任务获得奖励
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="daily" className="flex-1">
          <TabsList className="w-full grid grid-cols-3 p-1 md:p-2 bg-gray-50 h-auto">
            <TabsTrigger value="daily" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5">
              📅 每日 ({dailyMissions.filter(m => !m.completed).length})
            </TabsTrigger>
            <TabsTrigger value="special" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5">
              🎯 特殊 ({specialMissions.filter(m => !m.completed).length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5">
              ✅ 完成 ({completedMissions.length})
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[40vh] md:h-[500px]">
            <TabsContent value="daily" className="p-2 md:p-4 space-y-2 md:space-y-3">
              {dailyMissions.length > 0 ? (
                dailyMissions.map(renderMission)
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-6xl mb-4">📅</div>
                  <p>暂无每日任务</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="special" className="p-2 md:p-4 space-y-2 md:space-y-3">
              {specialMissions.length > 0 ? (
                specialMissions.map(renderMission)
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-6xl mb-4">🎯</div>
                  <p>暂无特殊任务</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="completed" className="p-2 md:p-4 space-y-2 md:space-y-3">
              {completedMissions.length > 0 ? (
                completedMissions.map(renderMission)
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-6xl mb-4">🏆</div>
                  <p>还没有完成任何任务</p>
                  <p className="text-sm mt-2">完成任务可获得丰厚奖励！</p>
                </div>
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>

        {/* 任务统计 */}
        <div className="border-t p-2 md:p-4 bg-gray-50">
          <div className="text-xs md:text-sm font-bold text-gray-700 mb-2">📊 今日统计</div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 md:gap-2">
            {[
              { icon: '💰', label: '赚取金币', value: missionStats.moneyEarned >= 1000 ? `${(missionStats.moneyEarned / 1000).toFixed(1)}K` : missionStats.moneyEarned.toLocaleString() },
              { icon: '🏗️', label: '建设设施', value: missionStats.facilitiesBuilt },
              { icon: '✈️', label: '开通航线', value: missionStats.routesUnlocked },
              { icon: '🛫', label: '解锁机场', value: missionStats.airportsUnlocked },
              { icon: '🛩️', label: '完成航班', value: missionStats.flightsCompleted },
              { icon: '🌍', label: '国际航线', value: missionStats.internationalRoutes },
            ].map((stat) => (
              <div key={stat.label} className="text-center bg-white rounded-lg p-1.5 md:p-2">
                <div className="text-base md:text-xl">{stat.icon}</div>
                <div className="text-xs md:text-sm font-bold text-gray-800 mt-0.5 md:mt-1">{stat.value}</div>
                <div className="text-xs text-gray-500 hidden md:block">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
