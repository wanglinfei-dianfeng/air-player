'use client';

import { useState, useEffect } from 'react';
import { Facility } from '@/types/game';
import { FACILITY_TYPES } from '@/constants/gameData';

interface FacilityInteractionProps {
  facility: Facility;
  isOpen: boolean;
  onClose: () => void;
}

// 供水设施场景 - 人们排队接水
const WaterFacilityScene = ({ isAnimating }: { isAnimating: boolean }) => {
  const [people, setPeople] = useState<{ id: number; x: number; progress: number }[]>([]);

  useEffect(() => {
    if (isAnimating) {
      // 初始化排队的人
      const initialPeople = [0, 1, 2, 3].map(i => ({
        id: i,
        x: 20 + i * 30,
        progress: i * 25,
      }));
      setPeople(initialPeople);

      // 动画：人移动接水
      const interval = setInterval(() => {
        setPeople(prev => prev.map(p => ({
          ...p,
          progress: p.progress >= 100 ? 0 : p.progress + 5,
        })));
      }, 100);

      return () => clearInterval(interval);
    }
  }, [isAnimating]);

  return (
    <div className="relative w-full h-48 bg-gradient-to-b from-blue-100 to-blue-50 rounded-lg overflow-hidden">
      {/* 水龙头 */}
      <div className="absolute left-1/2 top-4 -translate-x-1/2">
        <div className="text-5xl">🚰</div>
        {/* 水流动画 */}
        <div className={`absolute top-12 left-1/2 -translate-x-1/2 w-2 h-16 bg-blue-400 rounded-b-full ${isAnimating ? 'animate-pulse' : ''}`}
          style={{ animation: isAnimating ? 'waterFlow 0.5s ease-in-out infinite' : 'none' }}
        />
      </div>

      {/* 排队的人 */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
        {people.map(person => (
          <div
            key={person.id}
            className="text-3xl transition-all duration-300"
            style={{
              transform: `translateY(${person.progress >= 80 ? -10 : 0}px)`,
              opacity: person.progress >= 80 ? 1 : 0.7,
            }}
          >
            {person.id % 2 === 0 ? '👨' : '👩'}
          </div>
        ))}
      </div>

      {/* 水桶 */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
        <div className="text-2xl">🪣</div>
      </div>

      {/* 水滴动画 */}
      {isAnimating && (
        <div className="absolute inset-0 pointer-events-none">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className="absolute text-xl"
              style={{
                left: '48%',
                top: '60px',
                animation: `drop ${0.8 + i * 0.2}s ease-in ${i * 0.3}s infinite`,
              }}
            >
              💧
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        @keyframes waterFlow {
          0%, 100% { opacity: 0.6; height: 60px; }
          50% { opacity: 1; height: 70px; }
        }
        @keyframes drop {
          0% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(80px); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

// 燃油设施场景 - 汽车加油
const FuelFacilityScene = ({ isAnimating }: { isAnimating: boolean }) => {
  const [carPosition, setCarPosition] = useState(-50);
  const [isFueling, setIsFueling] = useState(false);
  const [fuelLevel, setFuelLevel] = useState(0);

  useEffect(() => {
    if (isAnimating) {
      // 汽车驶入
      const driveIn = setTimeout(() => {
        setCarPosition(30);
        setTimeout(() => setIsFueling(true), 500);
      }, 500);

      // 加油进度
      const fuelInterval = setInterval(() => {
        if (isFueling) {
          setFuelLevel(prev => {
            if (prev >= 100) {
              setIsFueling(false);
              setTimeout(() => setCarPosition(150), 500);
              return 100;
            }
            return prev + 2;
          });
        }
      }, 50);

      return () => {
        clearTimeout(driveIn);
        clearInterval(fuelInterval);
      };
    }
  }, [isAnimating, isFueling]);

  return (
    <div className="relative w-full h-48 bg-gradient-to-b from-amber-100 to-amber-50 rounded-lg overflow-hidden">
      {/* 加油站 */}
      <div className="absolute right-8 top-4">
        <div className="text-5xl">⛽</div>
      </div>

      {/* 加油枪 */}
      {isFueling && (
        <div className="absolute right-20 top-16 text-2xl animate-pulse">
          🔫
        </div>
      )}

      {/* 汽车动画 */}
      <div
        className="absolute bottom-4 text-4xl transition-all duration-1000"
        style={{ left: `${carPosition}%` }}
      >
        🚗
      </div>

      {/* 油量指示器 */}
      <div className="absolute top-4 left-4 bg-white rounded-lg p-2 shadow">
        <div className="text-xs text-gray-500 mb-1">油量</div>
        <div className="w-24 h-3 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all duration-100"
            style={{ width: `${fuelLevel}%` }}
          />
        </div>
      </div>

      {/* 油滴动画 */}
      {isFueling && (
        <div className="absolute right-24 top-20">
          {[0, 1].map(i => (
            <div
              key={i}
              className="absolute text-sm"
              style={{
                animation: `fuelDrop 0.5s ease-in ${i * 0.25}s infinite`,
              }}
            >
              💧
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        @keyframes fuelDrop {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(30px) rotate(180deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

// 消防设施场景 - 消防车演练
const FireFacilityScene = ({ isAnimating }: { isAnimating: boolean }) => {
  const [siren, setSiren] = useState(false);
  const [waterSpray, setWaterSpray] = useState(false);

  useEffect(() => {
    if (isAnimating) {
      const sirenTimer = setTimeout(() => setSiren(true), 300);
      const sprayTimer = setTimeout(() => setWaterSpray(true), 800);

      return () => {
        clearTimeout(sirenTimer);
        clearTimeout(sprayTimer);
      };
    }
  }, [isAnimating]);

  return (
    <div className="relative w-full h-48 bg-gradient-to-b from-red-100 to-orange-50 rounded-lg overflow-hidden">
      {/* 消防车 */}
      <div className="absolute left-1/2 bottom-4 -translate-x-1/2 text-6xl">
        🚒
        {/* 警灯闪烁 */}
        {siren && (
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 flex gap-1">
            <div className="w-3 h-3 bg-red-500 rounded-full animate-ping" />
            <div className="w-3 h-3 bg-blue-500 rounded-full animate-ping" style={{ animationDelay: '0.5s' }} />
          </div>
        )}
      </div>

      {/* 水枪喷射 */}
      {waterSpray && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2">
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map(i => (
              <div
                key={i}
                className="text-2xl"
                style={{
                  animation: `spray 0.3s ease-out ${i * 0.1}s infinite`,
                  transform: `translateY(${-20 - i * 10}px) translateX(${(i - 2) * 15}px)`,
                }}
              >
                💦
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 消防员 */}
      <div className="absolute left-8 bottom-8 text-3xl">👨‍🚒</div>
      <div className="absolute right-8 bottom-8 text-3xl">👩‍🚒</div>

      {/* 火焰（模拟） */}
      <div className="absolute right-12 top-8 text-3xl animate-bounce">🔥</div>

      <style jsx>{`
        @keyframes spray {
          0% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.5); }
        }
      `}</style>
    </div>
  );
};

// 电力设施场景 - 电力输送
const PowerFacilityScene = ({ isAnimating }: { isAnimating: boolean }) => {
  const [currentFlow, setCurrentFlow] = useState(false);
  const [lightOn, setLightOn] = useState(false);

  useEffect(() => {
    if (isAnimating) {
      setCurrentFlow(true);
      const lightTimer = setTimeout(() => setLightOn(true), 500);
      return () => clearTimeout(lightTimer);
    }
  }, [isAnimating]);

  return (
    <div className="relative w-full h-48 bg-gradient-to-b from-yellow-100 to-yellow-50 rounded-lg overflow-hidden">
      {/* 电塔 */}
      <div className="absolute left-1/2 -translate-x-1/2 text-5xl">🔌</div>

      {/* 电流动画 */}
      {currentFlow && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2">
          {[0, 1, 2, 3, 4].map(i => (
            <div
              key={i}
              className="absolute text-xl"
              style={{
                animation: `flow 0.5s linear ${i * 0.1}s infinite`,
                left: `${(i - 2) * 30}px`,
              }}
            >
              ⚡
            </div>
          ))}
        </div>
      )}

      {/* 灯泡 */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
        <div className={`text-5xl ${lightOn ? 'animate-pulse' : 'opacity-30'}`}>
          💡
        </div>
        {lightOn && (
          <div className="absolute inset-0 bg-yellow-200 rounded-full blur-xl opacity-50 animate-pulse" />
        )}
      </div>

      {/* 建筑物 */}
      <div className="absolute left-4 bottom-4 text-3xl opacity-60">🏠</div>
      <div className="absolute right-4 bottom-4 text-3xl opacity-60">🏢</div>

      <style jsx>{`
        @keyframes flow {
          0% { transform: translateX(-20px); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateX(20px); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

// 跑道场景 - 飞机起降
const RunwayFacilityScene = ({ isAnimating }: { isAnimating: boolean }) => {
  const [planePosition, setPlanePosition] = useState({ x: -20, y: 50 });
  const [isFlying, setIsFlying] = useState(false);

  useEffect(() => {
    if (isAnimating) {
      // 飞机滑行
      const taxi = setTimeout(() => {
        setPlanePosition({ x: 30, y: 50 });
      }, 300);

      // 飞机起飞
      const takeoff = setTimeout(() => {
        setIsFlying(true);
        setPlanePosition({ x: 80, y: 20 });
      }, 1500);

      return () => {
        clearTimeout(taxi);
        clearTimeout(takeoff);
      };
    }
  }, [isAnimating]);

  return (
    <div className="relative w-full h-48 bg-gradient-to-b from-sky-200 to-green-100 rounded-lg overflow-hidden">
      {/* 跑道 */}
      <div className="absolute bottom-8 left-0 right-0 h-12 bg-gray-600 rounded">
        {/* 跑道标线 */}
        <div className="flex justify-center gap-4 mt-4">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="w-8 h-1 bg-white" />
          ))}
        </div>
      </div>

      {/* 飞机 */}
      <div
        className="absolute text-4xl transition-all duration-1000"
        style={{
          left: `${planePosition.x}%`,
          top: `${planePosition.y}%`,
          transform: isFlying ? 'rotate(-30deg)' : 'rotate(0deg)',
        }}
      >
        ✈️
      </div>

      {/* 云朵 */}
      <div className="absolute top-4 left-8 text-2xl opacity-60">☁️</div>
      <div className="absolute top-8 right-12 text-xl opacity-40">☁️</div>

      {/* 塔台 */}
      <div className="absolute right-4 bottom-16 text-2xl">🗼</div>
    </div>
  );
};

// 默认场景
const DefaultScene = ({ icon, name }: { icon: string; name: string }) => (
  <div className="relative w-full h-48 bg-gradient-to-b from-gray-100 to-gray-50 rounded-lg flex items-center justify-center">
    <div className="text-center">
      <div className="text-6xl mb-4">{icon}</div>
      <div className="text-lg font-bold text-gray-600">{name}</div>
    </div>
  </div>
);

export default function FacilityInteraction({
  facility,
  isOpen,
  onClose,
}: FacilityInteractionProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsAnimating(true);
    } else {
      setIsAnimating(false);
    }
  }, [isOpen]);

  const facilityInfo = FACILITY_TYPES[facility.type];
  if (!facilityInfo) return null;

  const renderScene = () => {
    switch (facility.type) {
      case 'support-water':
        return <WaterFacilityScene isAnimating={isAnimating} />;
      case 'support-fuel':
        return <FuelFacilityScene isAnimating={isAnimating} />;
      case 'support-fire':
        return <FireFacilityScene isAnimating={isAnimating} />;
      case 'support-power':
        return <PowerFacilityScene isAnimating={isAnimating} />;
      case 'flight-runway':
        return <RunwayFacilityScene isAnimating={isAnimating} />;
      default:
        return <DefaultScene icon={facilityInfo.icon} name={facilityInfo.name} />;
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl p-6 w-[400px] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* 标题 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{facilityInfo.icon}</span>
            <div>
              <h3 className="font-bold text-lg">{facilityInfo.name}</h3>
              <p className="text-sm text-gray-500">Lv.{facility.level}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ✕
          </button>
        </div>

        {/* 场景动画 */}
        {renderScene()}

        {/* 信息 */}
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-gray-500">收入</div>
            <div className="font-bold text-green-600">
              {facilityInfo.baseIncome > 0 
                ? `+${(facilityInfo.baseIncome + (facility.level - 1) * facilityInfo.incomePerLevel).toFixed(1)}/秒`
                : '无（基础设施）'}
            </div>
          </div>
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-gray-500">升级费用</div>
            <div className="font-bold text-blue-600">{facility.upgradeCost} 💰</div>
          </div>
        </div>

        {/* 提示 */}
        {facilityInfo.baseIncome === 0 && (
          <div className="mt-4 p-3 bg-amber-50 rounded-lg text-sm text-amber-700">
            💡 这是基础设施，不产生直接收入，但对机场运营至关重要
          </div>
        )}
      </div>
    </div>
  );
}
