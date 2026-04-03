'use client';

import { useState, useEffect } from 'react';
import { CoinAnimation } from '@/types/game';
import { cn } from '@/lib/utils';

interface CoinAnimationManagerProps {
  animations: CoinAnimation[];
  onAnimationEnd: (id: string) => void;
}

export default function CoinAnimationManager({
  animations,
  onAnimationEnd,
}: CoinAnimationManagerProps) {
  return (
    <div className="fixed inset-0 pointer-events-none z-50">
      {animations.map((animation) => (
        <CoinParticle
          key={animation.id}
          animation={animation}
          onAnimationEnd={onAnimationEnd}
        />
      ))}
    </div>
  );
}

function CoinParticle({
  animation,
  onAnimationEnd,
}: {
  animation: CoinAnimation;
  onAnimationEnd: (id: string) => void;
}) {
  const [phase, setPhase] = useState<'float' | 'fly'>('float');
  const [position, setPosition] = useState({ x: animation.startX, y: animation.startY });

  useEffect(() => {
    // 先浮动一下
    const floatTimer = setTimeout(() => {
      setPhase('fly');
    }, 200);

    // 飞向目标
    const flyTimer = setTimeout(() => {
      onAnimationEnd(animation.id);
    }, 800);

    // 更新位置
    if (phase === 'fly') {
      const startTime = Date.now();
      const duration = 600;

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(1, elapsed / duration);
        
        // 使用缓动函数
        const easeOut = 1 - Math.pow(1 - progress, 3);
        
        setPosition({
          x: animation.startX + (animation.endX - animation.startX) * easeOut,
          y: animation.startY + (animation.endY - animation.startY) * easeOut,
        });

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    }

    return () => {
      clearTimeout(floatTimer);
      clearTimeout(flyTimer);
    };
  }, [animation, onAnimationEnd, phase]);

  return (
    <div
      className={cn(
        'absolute transition-all',
        phase === 'float' ? 'animate-bounce' : ''
      )}
      style={{
        left: position.x,
        top: position.y,
        transform: 'translate(-50%, -50%)',
      }}
    >
      <div className="relative">
        <span className="text-2xl drop-shadow-lg">💰</span>
        <span className="absolute -top-1 -right-4 text-xs font-bold text-yellow-600 bg-yellow-100 rounded-full px-1.5">
          +{animation.amount}
        </span>
      </div>
    </div>
  );
}

// Hook for managing coin animations
export function useCoinAnimations() {
  const [animations, setAnimations] = useState<CoinAnimation[]>([]);

  const addCoinAnimation = useCallback((
    amount: number,
    startX: number,
    startY: number,
    endX: number = 100,
    endY: number = 20
  ) => {
    const newAnimation: CoinAnimation = {
      id: `coin-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      amount,
      startX,
      startY,
      endX,
      endY,
      timestamp: Date.now(),
    };
    setAnimations((prev) => [...prev, newAnimation]);
  }, []);

  const removeAnimation = useCallback((id: string) => {
    setAnimations((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return {
    animations,
    addCoinAnimation,
    removeAnimation,
  };
}

// 需要导入useCallback
import { useCallback } from 'react';
