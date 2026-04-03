'use client';

import { useState } from 'react';
import { Mission } from '@/types/game';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ClipboardList, Gift, Check, Clock, Star } from 'lucide-react';

interface MissionPanelProps {
  missions: Mission[];
  onUpdateMissions: () => void;
  onClaimReward: (missionId: string) => void;
  stats: {
    moneyEarned: number;
    facilitiesUpgraded: number;
    passengersTransported: number;
    flightsCompleted: number;
    facilitiesBuilt: number;
    routesUnlocked: number;
    airportsUnlocked: number;
    aircraftOwned: number;
    c919Owned: boolean;
    internationalRoutes: number;
    terminalBuilt: boolean;
  };
}

export default function MissionPanel({
  missions,
  onUpdateMissions,
  onClaimReward,
  stats,
}: MissionPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const dailyMissions = missions.filter((m) => m.type === 'daily');
  const specialMissions = missions.filter((m) => m.type === 'special');

  const formatTimeRemaining = (expiresAt: number) => {
    const now = Date.now();
    const remaining = expiresAt - now;
    if (remaining <= 0) return '已过期';
    
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}小时${minutes}分钟`;
  };

  return (
    <>
      {/* 触发按钮 - 已移除，由父组件控制 */}

      {/* 任务弹窗 */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] p-0 gap-0">
          {/* 头部 */}
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white p-4">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <div>
                  <DialogTitle className="text-xl font-bold flex items-center gap-2">
                    <ClipboardList className="w-5 h-5" />
                    任务系统
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    任务系统，完成任务获得丰厚奖励
                  </DialogDescription>
                  <p className="text-green-100 mt-1">
                    完成任务获得丰厚奖励
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold">
                    {missions.filter((m) => m.completed).length}/{missions.length}
                  </div>
                  <div className="text-green-200 text-sm">已完成</div>
                </div>
              </div>
            </DialogHeader>
          </div>

          <ScrollArea className="h-[500px]">
            <div className="p-4 space-y-6">
              {/* 每日任务 */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-blue-500" />
                  <h3 className="font-bold text-gray-800">每日任务</h3>
                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                    每日刷新
                  </span>
                </div>
                <div className="space-y-3">
                  {dailyMissions.map((mission) => {
                    const progressPercent = Math.min(100, (mission.progress / mission.target) * 100);

                    return (
                      <div
                        key={mission.id}
                        className={`rounded-lg p-3 border ${
                          mission.claimed
                            ? 'bg-gray-100 border-gray-200 opacity-60'
                            : mission.completed
                            ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-200'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="text-2xl">{mission.icon}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div className={`font-medium ${mission.claimed ? 'text-gray-500' : 'text-gray-900'}`}>
                                {mission.name}
                              </div>
                              {mission.claimed && (
                                <span className="bg-gray-500 text-white text-xs px-1.5 rounded-full flex items-center gap-0.5">
                                  <Check className="w-3 h-3" />
                                  已领取
                                </span>
                              )}
                              {mission.completed && !mission.claimed && (
                                <span className="bg-green-500 text-white text-xs px-1.5 rounded-full flex items-center gap-0.5 animate-pulse">
                                  <Gift className="w-3 h-3" />
                                  可领取
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-500 mt-0.5">{mission.description}</div>
                            
                            {/* 进度条 */}
                            {!mission.claimed && (
                              <div className="mt-2">
                                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all ${
                                      mission.completed
                                        ? 'bg-gradient-to-r from-green-400 to-emerald-500'
                                        : 'bg-gradient-to-r from-blue-400 to-blue-500'
                                    }`}
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {mission.progress}/{mission.target}
                                </div>
                              </div>
                            )}

                            {/* 奖励 */}
                            <div className="flex items-center gap-3 mt-2">
                              <div className="flex items-center gap-1 text-xs">
                                <span>💰</span>
                                <span className="text-green-600 font-bold">{mission.reward.money}</span>
                              </div>
                              {mission.reward.diamonds && mission.reward.diamonds > 0 && (
                                <div className="flex items-center gap-1 text-xs">
                                  <span>💎</span>
                                  <span className="text-cyan-600 font-bold">{mission.reward.diamonds}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 领取按钮 */}
                          {mission.completed && !mission.claimed && (
                            <Button
                              size="sm"
                              className="bg-gradient-to-r from-green-500 to-emerald-500 text-white"
                              onClick={() => onClaimReward(mission.id)}
                            >
                              <Gift className="w-3 h-3 mr-1" />
                              领取
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 特殊任务 */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Star className="w-4 h-4 text-yellow-500" />
                  <h3 className="font-bold text-gray-800">特殊任务</h3>
                  <span className="text-xs text-yellow-600 bg-yellow-100 px-2 py-0.5 rounded-full">
                    丰厚奖励
                  </span>
                </div>
                <div className="space-y-3">
                  {specialMissions.map((mission) => {
                    const progressPercent = Math.min(100, (mission.progress / mission.target) * 100);

                    return (
                      <div
                        key={mission.id}
                        className={`rounded-lg p-3 border ${
                          mission.claimed
                            ? 'bg-gray-100 border-gray-200 opacity-60'
                            : mission.completed
                            ? 'bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-200'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="text-2xl">{mission.icon}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div className={`font-medium ${mission.claimed ? 'text-gray-500' : 'text-gray-900'}`}>
                                {mission.name}
                              </div>
                              {mission.claimed && (
                                <span className="bg-gray-500 text-white text-xs px-1.5 rounded-full flex items-center gap-0.5">
                                  <Check className="w-3 h-3" />
                                  已领取
                                </span>
                              )}
                              {mission.completed && !mission.claimed && (
                                <span className="bg-yellow-500 text-white text-xs px-1.5 rounded-full flex items-center gap-0.5 animate-pulse">
                                  <Gift className="w-3 h-3" />
                                  可领取
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-500 mt-0.5">{mission.description}</div>
                            
                            {/* 进度条 */}
                            {!mission.claimed && (
                              <div className="mt-2">
                                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all ${
                                      mission.completed
                                        ? 'bg-gradient-to-r from-yellow-400 to-orange-500'
                                        : 'bg-gradient-to-r from-blue-400 to-blue-500'
                                    }`}
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {mission.progress}/{mission.target}
                                </div>
                              </div>
                            )}

                            {/* 奖励 */}
                            <div className="flex items-center gap-3 mt-2">
                              <div className="flex items-center gap-1 text-xs">
                                <span>💰</span>
                                <span className="text-green-600 font-bold">{mission.reward.money}</span>
                              </div>
                              {mission.reward.diamonds && mission.reward.diamonds > 0 && (
                                <div className="flex items-center gap-1 text-xs">
                                  <span>💎</span>
                                  <span className="text-cyan-600 font-bold">{mission.reward.diamonds}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 领取按钮 */}
                          {mission.completed && !mission.claimed && (
                            <Button
                              size="sm"
                              className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white"
                              onClick={() => onClaimReward(mission.id)}
                            >
                              <Gift className="w-3 h-3 mr-1" />
                              领取
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
