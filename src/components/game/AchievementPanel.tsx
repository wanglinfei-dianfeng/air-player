'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ACHIEVEMENTS } from '@/constants/achievements';
import { PLAYER_LEVEL_REWARDS } from '@/constants/gameData';
import { Button } from '@/components/ui/button';

interface AchievementPanelProps {
  open: boolean;
  onClose: () => void;
  achievements: Map<string, { unlocked: boolean; unlockedAt?: number; claimed?: boolean }>;
  onClaimReward: (achievementId: string) => void;
  playerLevel?: number;
  claimedLevelRewards?: Set<number>;
  onClaimLevelReward?: (level: number) => void;
}

export default function AchievementPanel({
  open,
  onClose,
  achievements,
  onClaimReward,
  playerLevel = 1,
  claimedLevelRewards = new Set(),
  onClaimLevelReward,
}: AchievementPanelProps) {
  const [selectedTab, setSelectedTab] = useState('all');

  // 统计成就
  const unlockedAchievements = ACHIEVEMENTS.filter(a => achievements.get(a.id)?.unlocked);

  // 统计等级奖励
  const availableLevelRewards = Object.entries(PLAYER_LEVEL_REWARDS).filter(
    ([lvl]) => parseInt(lvl) <= playerLevel && !claimedLevelRewards.has(parseInt(lvl))
  );
  const totalLevelRewards = Object.keys(PLAYER_LEVEL_REWARDS).length;
  const claimedLevelRewardsCount = claimedLevelRewards.size;

  // 成就分类
  const achievementCategories: Record<string, { name: string; icon: string; color: string }> = {
    money: { name: '财富', icon: '💰', color: 'from-yellow-400 to-amber-500' },
    airport: { name: '机场', icon: '✈️', color: 'from-blue-400 to-indigo-500' },
    aircraft: { name: '飞机', icon: '🛩️', color: 'from-sky-400 to-cyan-500' },
    facility: { name: '设施', icon: '🏗️', color: 'from-orange-400 to-red-500' },
    passenger: { name: '旅客', icon: '👥', color: 'from-green-400 to-emerald-500' },
    level: { name: '等级', icon: '⭐', color: 'from-purple-400 to-pink-500' },
    route: { name: '航线', icon: '🛤️', color: 'from-indigo-400 to-blue-500' },
    international: { name: '国际', icon: '🌏', color: 'from-teal-400 to-cyan-500' },
  };

  // 渲染成就
  const renderAchievement = (achievement: typeof ACHIEVEMENTS[0]) => {
    const achievementData = achievements.get(achievement.id);
    const isUnlocked = achievementData?.unlocked;
    const isClaimed = achievementData?.claimed;
    const category = achievementCategories[achievement.type] || achievementCategories.money;

    return (
      <div
        key={achievement.id}
        className={`relative rounded-xl p-2 md:p-4 transition-all duration-300 ${
          isClaimed
            ? 'bg-gray-50 border-2 border-gray-300'
            : isUnlocked
            ? 'bg-gradient-to-br from-white to-gray-50 shadow-lg border-2 border-yellow-300'
            : 'bg-gray-100 border-2 border-gray-200 opacity-60'
        }`}
      >
        {/* 已领取标记 */}
        {isClaimed && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-gray-200 text-gray-600 text-xs rounded-full">
            ✓ 已领取
          </div>
        )}

        {/* 待领取标记 */}
        {isUnlocked && !isClaimed && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-green-100 text-green-600 text-xs rounded-full animate-pulse">
            待领取
          </div>
        )}

        {/* 成就图标 */}
        <div className="flex items-start gap-2 md:gap-4">
          <div
            className={`w-12 h-12 md:w-16 md:h-16 rounded-xl flex items-center justify-center text-2xl md:text-3xl shrink-0 ${
              isUnlocked
                ? `bg-gradient-to-br ${category.color} shadow-lg animate-pulse`
                : 'bg-gray-300 grayscale'
            }`}
          >
            {isUnlocked ? achievement.icon : '🔒'}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`font-bold text-sm md:text-lg ${isUnlocked ? 'text-gray-800' : 'text-gray-500'}`}>
                {achievement.name}
              </h3>
              {isUnlocked && (
                <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">
                  ✓ 已达成
                </span>
              )}
            </div>
            
            <p className="text-xs md:text-sm text-gray-600 mt-1">{achievement.description}</p>
            
            {/* 进度条 */}
            <div className="mt-2">
              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                <span>{category.icon} {category.name}成就</span>
                <span>{achievement.requirement.toLocaleString()}</span>
              </div>
              <div className="h-1.5 md:h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isUnlocked
                      ? `bg-gradient-to-r ${category.color}`
                      : 'bg-gray-400'
                  }`}
                  style={{ width: isUnlocked ? '100%' : '0%' }}
                />
              </div>
            </div>

            {/* 奖励 */}
            {isUnlocked && (
              <div className="mt-2 md:mt-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs md:text-sm">
                  <span className="text-gray-500">奖励:</span>
                  <span className="font-bold text-yellow-600">
                    💰 {achievement.reward?.money || 0}
                  </span>
                  {(achievement.reward?.diamonds || 0) > 0 && (
                    <span className="font-bold text-cyan-600">
                      💎 {achievement.reward?.diamonds || 0}
                    </span>
                  )}
                </div>
                {isClaimed ? (
                  <span className="text-xs text-gray-400">已领取</span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => onClaimReward(achievement.id)}
                    className="bg-gradient-to-r from-yellow-400 to-amber-500 text-white h-7 text-xs"
                  >
                    领取
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 动画光效 */}
        {isUnlocked && (
          <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
            <div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              style={{
                animation: 'shimmer 3s infinite',
                transform: 'translateX(-100%)',
              }}
            />
          </div>
        )}
      </div>
    );
  };

  // 渲染等级奖励
  const renderLevelReward = (level: string, reward: { money: number; description: string }) => {
    const rewardLevel = parseInt(level);
    const isUnlocked = playerLevel >= rewardLevel;
    const isClaimed = claimedLevelRewards.has(rewardLevel);

    return (
      <div
        key={level}
        className={`relative rounded-xl p-2 md:p-4 transition-all duration-300 ${
          isClaimed
            ? 'bg-gray-50 border-2 border-gray-300'
            : isUnlocked
            ? 'bg-gradient-to-br from-yellow-50 to-amber-50 shadow-lg border-2 border-yellow-300'
            : 'bg-gray-100 border-2 border-gray-200 opacity-60'
        }`}
      >
        {/* 已领取标记 */}
        {isClaimed && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-gray-200 text-gray-600 text-xs rounded-full">
            ✓ 已领取
          </div>
        )}

        {/* 待领取标记 */}
        {isUnlocked && !isClaimed && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-green-100 text-green-600 text-xs rounded-full animate-pulse">
            待领取
          </div>
        )}

        <div className="flex items-start gap-2 md:gap-4">
          {/* 等级图标 */}
          <div
            className={`w-12 h-12 md:w-16 md:h-16 rounded-xl flex items-center justify-center text-xl md:text-2xl font-bold shrink-0 ${
              isUnlocked
                ? 'bg-gradient-to-br from-purple-400 to-pink-500 shadow-lg text-white'
                : 'bg-gray-300 text-gray-500'
            }`}
          >
            {isClaimed ? '✓' : `Lv.${level}`}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`font-bold text-sm md:text-lg ${isUnlocked ? 'text-gray-800' : 'text-gray-500'}`}>
                等级 {level} 奖励
              </h3>
              {isUnlocked && !isClaimed && (
                <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">
                  可领取
                </span>
              )}
              {!isUnlocked && (
                <span className="px-2 py-0.5 bg-gray-200 text-gray-500 text-xs rounded-full">
                  需要 Lv.{level}
                </span>
              )}
            </div>
            
            <p className="text-xs md:text-sm text-gray-600 mt-1">{reward.description}</p>
            
            {/* 进度 */}
            <div className="mt-2">
              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                <span>当前等级</span>
                <span>{playerLevel} / {level}</span>
              </div>
              <div className="h-1.5 md:h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 to-pink-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, (playerLevel / rewardLevel) * 100)}%` }}
                />
              </div>
            </div>

            {/* 奖励 */}
            {isUnlocked && (
              <div className="mt-2 md:mt-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs md:text-sm">
                  <span className="text-gray-500">奖励:</span>
                  <span className="font-bold text-yellow-600">
                    💰 {reward.money.toLocaleString()}
                  </span>
                </div>
                {isClaimed ? (
                  <span className="text-xs text-gray-400">已领取</span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => onClaimLevelReward?.(rewardLevel)}
                    className="bg-gradient-to-r from-purple-400 to-pink-500 text-white h-7 text-xs"
                  >
                    领取
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[85vh] p-0">
        <DialogHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-3 md:p-4">
          <DialogTitle className="text-lg md:text-xl flex items-center gap-2 flex-wrap">
            <span className="text-xl md:text-2xl">🏆</span>
            <span>成就系统</span>
            <span className="ml-auto text-xs md:text-sm font-normal bg-white/20 px-2 md:px-3 py-1 rounded-full">
              {unlockedAchievements.length} / {ACHIEVEMENTS.length} 已解锁
            </span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            成就系统，查看已解锁的成就和等级奖励
          </DialogDescription>
        </DialogHeader>

        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="flex-1">
          <TabsList className="w-full grid grid-cols-3 p-1 md:p-2 bg-gray-50 h-auto">
            <TabsTrigger value="all" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5">
              📋 成就 ({ACHIEVEMENTS.length})
            </TabsTrigger>
            <TabsTrigger value="unlocked" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5">
              ✅ 已达成 ({unlockedAchievements.length})
            </TabsTrigger>
            <TabsTrigger value="level" className="data-[state=active]:bg-white text-xs md:text-sm py-1.5 relative">
              ⭐ 等级奖励
              {availableLevelRewards.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {availableLevelRewards.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[40vh] md:h-[500px]">
            <TabsContent value="all" className="p-2 md:p-4 space-y-2 md:space-y-3">
              {ACHIEVEMENTS.map(renderAchievement)}
            </TabsContent>

            <TabsContent value="unlocked" className="p-2 md:p-4 space-y-2 md:space-y-3">
              {unlockedAchievements.length > 0 ? (
                unlockedAchievements.map(renderAchievement)
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-6xl mb-4">🔒</div>
                  <p>还没有解锁任何成就</p>
                  <p className="text-sm mt-2">继续努力吧！</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="level" className="p-2 md:p-4 space-y-2 md:space-y-3">
              <div className="mb-3 p-3 bg-purple-50 rounded-lg">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-purple-700">当前等级: <strong>Lv.{playerLevel}</strong></span>
                  <span className="text-purple-600">
                    已领取: {claimedLevelRewardsCount} / {totalLevelRewards}
                  </span>
                </div>
              </div>
              {Object.entries(PLAYER_LEVEL_REWARDS)
                .sort(([a], [b]) => parseInt(a) - parseInt(b))
                .map(([level, reward]) => renderLevelReward(level, reward))
              }
            </TabsContent>
          </ScrollArea>
        </Tabs>

        {/* 成就统计 */}
        <div className="border-t p-2 md:p-4 bg-gray-50">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 md:gap-2">
            {Object.entries(achievementCategories).map(([key, cat]) => {
              const count = unlockedAchievements.filter(a => a.type === key).length;
              const total = ACHIEVEMENTS.filter(a => a.type === key).length;
              return (
                <div key={key} className="text-center bg-white rounded-lg p-1.5 md:p-2">
                  <div className="text-lg md:text-2xl">{cat.icon}</div>
                  <div className="text-xs text-gray-500 mt-0.5 md:mt-1">
                    {count}/{total}
                  </div>
                  <div className="h-0.5 md:h-1 bg-gray-200 rounded-full mt-0.5 md:mt-1">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${cat.color}`}
                      style={{ width: `${(count / total) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
