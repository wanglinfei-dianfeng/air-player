'use client';

import { useState, useEffect, useRef } from 'react';

interface BuildAnimationProps {
  isOpen: boolean;
  type: 'facility' | 'aircraft' | 'airport' | 'route';
  name: string;
  icon: string;
  duration?: number;
  onComplete: () => void;
}

// 粒子类型
interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  speedX: number;
  speedY: number;
  life: number;
}

export default function BuildAnimation({
  isOpen,
  type,
  name,
  icon,
  duration = 2000,
  onComplete,
}: BuildAnimationProps) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'prepare' | 'building' | 'complete'>('prepare');
  const [show, setShow] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [glowIntensity, setGlowIntensity] = useState(0);
  const onCompleteRef = useRef(onComplete);
  const particleIdRef = useRef(0);

  // 保持最新的onComplete引用
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // 粒子生成
  useEffect(() => {
    if (!isOpen || stage !== 'building') {
      setParticles([]);
      return;
    }

    const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];
    const interval = setInterval(() => {
      const newParticles: Particle[] = [];
      for (let i = 0; i < 3; i++) {
        newParticles.push({
          id: particleIdRef.current++,
          x: 200 + (Math.random() - 0.5) * 100,
          y: 150 + (Math.random() - 0.5) * 50,
          size: 3 + Math.random() * 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          speedX: (Math.random() - 0.5) * 4,
          speedY: -Math.random() * 3 - 1,
          life: 1,
        });
      }
      setParticles(prev => [...prev, ...newParticles].slice(-50));
    }, 100);

    return () => clearInterval(interval);
  }, [isOpen, stage]);

  // 粒子动画
  useEffect(() => {
    if (particles.length === 0) return;

    const interval = setInterval(() => {
      setParticles(prev => 
        prev
          .map(p => ({
            ...p,
            x: p.x + p.speedX,
            y: p.y + p.speedY,
            life: p.life - 0.02,
            speedY: p.speedY + 0.1, // 重力
          }))
          .filter(p => p.life > 0)
      );
    }, 50);

    return () => clearInterval(interval);
  }, [particles.length > 0]);

  // 光晕效果
  useEffect(() => {
    if (!isOpen || stage !== 'building') {
      setGlowIntensity(0);
      return;
    }

    const interval = setInterval(() => {
      setGlowIntensity(prev => {
        const target = 0.5 + Math.sin(Date.now() / 200) * 0.3;
        return prev + (target - prev) * 0.1;
      });
    }, 50);

    return () => clearInterval(interval);
  }, [isOpen, stage]);

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setProgress(0);
      setStage('prepare');
      setParticles([]);

      // 准备阶段
      const prepareTimer = setTimeout(() => {
        setStage('building');
      }, 300);

      // 建设进度
      const interval = setInterval(() => {
        setProgress(prev => {
          const newProgress = prev + (100 / (duration / 50));
          if (newProgress >= 100) {
            clearInterval(interval);
            setStage('complete');
            return 100;
          }
          return newProgress;
        });
      }, 50);

      // 完成后自动关闭
      const completeTimer = setTimeout(() => {
        setShow(false);
        setProgress(0);
        setStage('prepare');
        onCompleteRef.current();
      }, duration + 1200);

      return () => {
        clearTimeout(prepareTimer);
        clearInterval(interval);
        clearTimeout(completeTimer);
      };
    }
  }, [isOpen, duration]);

  if (!show) return null;

  const typeLabels = {
    facility: '建设设施',
    aircraft: '购买飞机',
    airport: '解锁机场',
    route: '开通航线',
  };

  const typeColors = {
    facility: 'from-blue-400 to-indigo-500',
    aircraft: 'from-sky-400 to-cyan-500',
    airport: 'from-amber-400 to-orange-500',
    route: 'from-green-400 to-emerald-500',
  };

  const typeGlowColors = {
    facility: 'rgba(99, 102, 241, 0.6)',
    aircraft: 'rgba(14, 165, 233, 0.6)',
    airport: 'rgba(245, 158, 11, 0.6)',
    route: 'rgba(16, 185, 129, 0.6)',
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="relative bg-white rounded-2xl p-8 w-[420px] shadow-2xl overflow-hidden">
        {/* 动态光晕背景 */}
        {stage === 'building' && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at 50% 30%, ${typeGlowColors[type]} ${glowIntensity * 30}%, transparent 70%)`,
              transition: 'opacity 0.1s',
            }}
          />
        )}

        {/* 粒子效果 */}
        {particles.map(p => (
          <div
            key={p.id}
            className="absolute pointer-events-none"
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              borderRadius: '50%',
              opacity: p.life,
              transform: 'translate(-50%, -50%)',
              boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
            }}
          />
        ))}

        {/* 标题 */}
        <div className="text-center mb-6 relative z-10">
          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r ${typeColors[type]} text-white font-bold shadow-lg`}>
            {typeLabels[type]}
          </div>
        </div>

        {/* 图标和名称 */}
        <div className="text-center mb-8 relative z-10">
          <div
            className="text-7xl mb-4 inline-block relative"
            style={{
              animation: stage === 'building' ? 'iconBounce 0.5s ease-in-out infinite' : stage === 'complete' ? 'iconPop 0.5s ease-out' : undefined,
            }}
          >
            {/* 图标光晕 */}
            {stage === 'building' && (
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: `radial-gradient(circle, ${typeGlowColors[type]} 0%, transparent 70%)`,
                  transform: 'scale(1.5)',
                  opacity: glowIntensity,
                }}
              />
            )}
            <span className="relative z-10">{icon}</span>
          </div>
          <h3 className="text-xl font-bold text-gray-800">{name}</h3>
        </div>

        {/* 进度条 */}
        <div className="mb-6 relative z-10">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>进度</span>
            <span className="font-bold">{Math.floor(progress)}%</span>
          </div>
          <div className="h-5 bg-gray-200 rounded-full overflow-hidden shadow-inner">
            <div
              className={`h-full bg-gradient-to-r ${typeColors[type]} transition-all duration-100 rounded-full relative overflow-hidden`}
              style={{ width: `${progress}%` }}
            >
              {/* 进度条闪光效果 */}
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
                  animation: progress > 0 ? 'shimmer 1.5s infinite' : 'none',
                }}
              />
            </div>
          </div>
        </div>

        {/* 建设动画效果 */}
        {stage === 'building' && (
          <div className="flex justify-center gap-2 mb-4 relative z-10">
            {[0, 1, 2, 3, 4].map(i => (
              <div
                key={i}
                className={`w-3 h-3 rounded-full bg-gradient-to-r ${typeColors[type]} shadow-md`}
                style={{
                  animation: `dotBounce 0.6s ease-in-out ${i * 0.1}s infinite`,
                }}
              />
            ))}
          </div>
        )}

        {/* 完成效果 */}
        {stage === 'complete' && (
          <div className="text-center relative z-10">
            <div
              className="text-4xl font-bold"
              style={{
                animation: 'completePop 0.5s ease-out',
                background: `linear-gradient(135deg, ${type === 'facility' ? '#6366f1' : type === 'aircraft' ? '#0ea5e9' : type === 'airport' ? '#f59e0b' : '#10b981'}, #fff)`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              ✨ 完成！✨
            </div>
            {/* 完成时的爆炸粒子 */}
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={i}
                className="absolute pointer-events-none"
                style={{
                  left: '50%',
                  top: '40%',
                  width: 6,
                  height: 6,
                  backgroundColor: ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1'][i % 4],
                  borderRadius: '50%',
                  animation: `explode ${0.8 + Math.random() * 0.4}s ease-out ${i * 0.02}s forwards`,
                  transform: `rotate(${i * 18}deg) translateX(0)`,
                }}
              />
            ))}
          </div>
        )}

        {/* 背景装饰星星 */}
        {stage === 'building' && Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="absolute pointer-events-none"
            style={{
              left: `${10 + Math.random() * 80}%`,
              top: `${10 + Math.random() * 80}%`,
              fontSize: 12,
              opacity: 0.3 + Math.random() * 0.3,
              animation: `twinkle ${1 + Math.random()}s ease-in-out ${i * 0.2}s infinite`,
            }}
          >
            ⭐
          </div>
        ))}
      </div>

      <style jsx>{`
        @keyframes iconBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-15px) scale(1.1); }
        }
        @keyframes iconPop {
          0% { transform: scale(0) rotate(-180deg); }
          50% { transform: scale(1.3) rotate(10deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes dotBounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        @keyframes completePop {
          0% { transform: scale(0); opacity: 0; }
          50% { transform: scale(1.2); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.5); }
        }
        @keyframes explode {
          0% { transform: rotate(var(--rotation)) translateX(0); opacity: 1; }
          100% { transform: rotate(var(--rotation)) translateX(100px); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
