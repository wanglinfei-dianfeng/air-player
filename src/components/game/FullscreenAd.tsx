'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

// 格式化钻石数量
function formatDiamonds(diamonds: number): string {
  if (diamonds >= 1000000) {
    return (diamonds / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'M';
  } else if (diamonds >= 1000) {
    return (diamonds / 1000).toFixed(1).replace(/\.?0+$/, '') + 'K';
  }
  return diamonds.toString();
}

interface FullscreenAdProps {
  isOpen: boolean;
  onClose: () => void;
  onAdComplete: () => void;
  adType: 'incomeBoost' | 'speedBoost' | 'investment' | 'diamonds';
  duration?: number; // 广告时长（秒），默认5秒
  diamondsReward?: number; // 钻石奖励数量（仅 adType 为 'diamonds' 时使用）
}

const AD_CONFIG = {
  incomeBoost: {
    title: '收益翻倍',
    icon: '💰',
    gradient: 'from-amber-500 to-yellow-500',
    bgColor: 'bg-gradient-to-br from-amber-400 via-yellow-400 to-orange-400',
  },
  speedBoost: {
    title: '游戏加速',
    icon: '⚡',
    gradient: 'from-blue-500 to-cyan-500',
    bgColor: 'bg-gradient-to-br from-blue-400 via-cyan-400 to-teal-400',
  },
  investment: {
    title: '高级投资',
    icon: '💎',
    gradient: 'from-purple-500 to-fuchsia-500',
    bgColor: 'bg-gradient-to-br from-purple-400 via-fuchsia-400 to-pink-400',
  },
  diamonds: {
    title: '获得钻石',
    icon: '💎',
    gradient: 'from-cyan-500 to-blue-500',
    bgColor: 'bg-gradient-to-br from-cyan-400 via-blue-400 to-indigo-400',
  },
};

export default function FullscreenAd({
  isOpen,
  onClose,
  onAdComplete,
  adType,
  duration = 5,
  diamondsReward = 0,
}: FullscreenAdProps) {
  const [countdown, setCountdown] = useState(duration);
  const [adPhase, setAdPhase] = useState<'loading' | 'playing' | 'completing'>('loading');
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const config = AD_CONFIG[adType];

  // 重置状态
  useEffect(() => {
    if (isOpen) {
      setCountdown(duration);
      setAdPhase('loading');
      setShowCloseConfirm(false);
      
      // 模拟广告加载
      const loadingTimer = setTimeout(() => {
        setAdPhase('playing');
      }, 500);
      
      return () => clearTimeout(loadingTimer);
    }
  }, [isOpen, duration]);

  // 倒计时
  useEffect(() => {
    if (!isOpen || adPhase !== 'playing') return;

    if (countdown <= 0) {
      setAdPhase('completing');
      // 广告完成
      setTimeout(() => {
        onAdComplete();
        onClose();
      }, 500);
      return;
    }

    const timer = setTimeout(() => {
      setCountdown(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isOpen, adPhase, countdown, onAdComplete, onClose]);

  // 中途关闭（不获得奖励）
  const handleCloseMidway = useCallback(() => {
    setShowCloseConfirm(true);
  }, []);

  // 确认中途关闭
  const confirmCloseMidway = useCallback(() => {
    setShowCloseConfirm(false);
    onClose();
  }, [onClose]);

  // 取消关闭，继续观看
  const cancelClose = useCallback(() => {
    setShowCloseConfirm(false);
  }, []);

  if (!isOpen) return null;

  const isAdPlaying = adPhase === 'playing' && countdown > 0;

  return (
    <>
      <div 
        className="fixed inset-0 z-[99999] flex items-center justify-center"
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
      >
        {/* 全屏广告背景 */}
        <div className={`absolute inset-0 ${config.bgColor}`}>
          {/* 动态背景效果 */}
          <div className="absolute inset-0 overflow-hidden">
            {/* 移动的光效 */}
            <div className="absolute w-[200%] h-[200%] -top-1/2 -left-1/2 animate-spin-slow">
              <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-white/20 rounded-full blur-3xl" />
              <div className="absolute top-3/4 right-1/4 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
            </div>
            
            {/* 浮动的图标 */}
            <div className="absolute inset-0">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="absolute text-6xl opacity-20 animate-float"
                  style={{
                    left: `${10 + (i * 12)}%`,
                    top: `${20 + (i % 3) * 30}%`,
                    animationDelay: `${i * 0.5}s`,
                    animationDuration: `${3 + (i % 2)}s`,
                  }}
                >
                  {config.icon}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 广告内容 */}
        <div className="relative z-10 text-center text-white px-4">
          {/* 加载阶段 */}
          {adPhase === 'loading' && (
            <div className="animate-pulse">
              <div className="text-6xl mb-4">🎬</div>
              <div className="text-2xl font-bold">加载广告中...</div>
            </div>
          )}

          {/* 播放阶段 */}
          {adPhase === 'playing' && (
            <>
              {/* 广告标题 */}
              <div className="mb-8">
                <div className="text-8xl mb-4 animate-bounce">{config.icon}</div>
                <h2 className="text-4xl font-bold mb-2 drop-shadow-lg">
                  {adType === 'diamonds' ? '观看广告得钻石' : config.title}
                </h2>
                <p className="text-xl opacity-90">
                  {adType === 'diamonds' 
                    ? `完成后可获得 ${formatDiamonds(diamondsReward)} 💎` 
                    : '感谢观看广告支持游戏发展'
                  }
                </p>
              </div>

              {/* 倒计时 */}
              <div className="mb-8">
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-white/20 backdrop-blur-sm border-4 border-white/40">
                  <span className="text-5xl font-bold">{countdown}</span>
                </div>
                <p className="mt-4 text-lg opacity-80">
                  广告剩余 <span className="font-bold">{countdown}</span> 秒
                </p>
              </div>

              {/* 进度条 */}
              <div className="w-64 mx-auto">
                <div className="h-2 bg-white/30 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-white transition-all duration-1000 ease-linear rounded-full"
                    style={{ width: `${((duration - countdown) / duration) * 100}%` }}
                  />
                </div>
              </div>

              {/* 提示 */}
              <div className="mt-8 text-sm opacity-70">
                <p>广告播放完成后自动激活功能</p>
                <p className="text-yellow-200 mt-1">⚠️ 中途关闭将无法获得奖励</p>
              </div>
            </>
          )}

          {/* 完成阶段 */}
          {adPhase === 'completing' && (
            <div className="animate-pulse">
              <div className="text-6xl mb-4">✅</div>
              <div className="text-2xl font-bold">广告播放完成！</div>
              {adType === 'diamonds' ? (
                <div className="text-lg mt-2 opacity-80">
                  获得 <span className="text-yellow-300 font-bold text-2xl">{formatDiamonds(diamondsReward)}</span> 💎
                </div>
              ) : (
                <div className="text-lg mt-2 opacity-80">正在激活功能...</div>
              )}
            </div>
          )}
        </div>

        {/* 关闭按钮 - 广告播放中显示 */}
        {isAdPlaying && (
          <button
            onClick={handleCloseMidway}
            className="absolute top-4 right-4 z-20 bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-full backdrop-blur-sm transition-colors flex items-center gap-2"
          >
            <span className="text-lg">✕</span>
            <span>跳过</span>
          </button>
        )}
      </div>

      {/* 中途关闭确认弹窗 */}
      <Dialog open={showCloseConfirm} onOpenChange={setShowCloseConfirm}>
        <DialogContent className="max-w-sm z-[100000]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-600">
              <span className="text-2xl">⚠️</span>
              确认跳过广告？
            </DialogTitle>
            <DialogDescription>
              跳过广告将无法获得奖励
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="bg-orange-50 rounded-lg p-4 text-center">
              <div className="text-4xl mb-2">😢</div>
              <div className="text-sm text-gray-600">
                还差 <span className="font-bold text-orange-600">{countdown}</span> 秒即可获得奖励
              </div>
            </div>
          </div>
          
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={cancelClose}
              className="flex-1"
            >
              继续观看
            </Button>
            <Button 
              variant="destructive"
              onClick={confirmCloseMidway}
              className="flex-1"
            >
              确认跳过
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
