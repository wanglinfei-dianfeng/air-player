'use client';

import { useState, useEffect, useMemo } from 'react';
import { Airport, Facility } from '@/types/game';
import { FACILITY_TYPES, FACILITY_CATEGORIES } from '@/constants/gameData';

interface AirportSceneProps {
  airport: Airport;
  facilities: Facility[];
  onBuildFacility?: () => void;
}

// 跑道起飞动画组件
const TakeoffAircraft = ({ delay = 0 }: { delay?: number }) => {
  return (
    <g style={{ 
      animation: `takeoff 4s ease-in-out infinite`,
      animationDelay: `${delay}s`
    }}>
      {/* 飞机从跑道起飞 */}
      <text 
        x="50" 
        y="155" 
        fontSize="20"
        style={{ 
          filter: 'drop-shadow(2px 2px 2px rgba(0,0,0,0.3))',
        }}
      >
        ✈️
      </text>
    </g>
  );
};

// 空中飞行的飞机
const FlyingAircraft = ({ 
  startX, 
  startY, 
  speed, 
  direction = 1,
  size = 16,
  delay = 0 
}: { 
  startX: number;
  startY: number;
  speed: number;
  direction?: 1 | -1;
  size?: number;
  delay?: number;
}) => {
  return (
    <g style={{ 
      animation: `flyAcross${direction === -1 ? 'Reverse' : ''} ${speed}s linear infinite`,
      animationDelay: `${delay}s`,
      opacity: 0.9
    }}>
      <text 
        x={startX} 
        y={startY} 
        fontSize={size}
        style={{ 
          transform: direction === -1 ? 'scaleX(-1)' : undefined,
          transformOrigin: 'center',
          filter: 'drop-shadow(1px 1px 2px rgba(0,0,0,0.2))'
        }}
      >
        ✈️
      </text>
    </g>
  );
};

// 云朵动画
const Cloud = ({ y, size, speed, delay }: { y: number; size: number; speed: number; delay: number }) => {
  return (
    <g style={{ 
      animation: `cloud ${speed}s linear infinite`,
      animationDelay: `${delay}s`,
      opacity: 0.7
    }}>
      <text x="-40" y={y} fontSize={size}>☁️</text>
    </g>
  );
};

export default function AirportScene({ airport, facilities, onBuildFacility }: AirportSceneProps) {
  // 计算各类设施数量统计
  const facilityStats = useMemo(() => {
    const stats: Record<string, { count: number; maxLevel: number; totalLevel: number }> = {};
    
    facilities.forEach(facility => {
      const facilityType = FACILITY_TYPES[facility.type];
      if (!facilityType) return;
      
      const category = facilityType.category;
      if (!stats[category]) {
        stats[category] = { count: 0, maxLevel: 0, totalLevel: 0 };
      }
      stats[category].count++;
      stats[category].maxLevel = Math.max(stats[category].maxLevel, facility.level);
      stats[category].totalLevel += facility.level;
    });
    
    return stats;
  }, [facilities]);

  // 计算总设施等级
  const totalFacilityLevel = useMemo(() => {
    return facilities.reduce((sum, f) => sum + f.level, 0);
  }, [facilities]);

  return (
    <div className="relative w-full h-[300px] bg-gradient-to-b from-sky-300 via-sky-100 to-emerald-100 rounded-lg overflow-hidden">
      {/* CSS动画定义 */}
      <style jsx>{`
        @keyframes takeoff {
          0% { 
            transform: translate(0, 0) rotate(0deg); 
            opacity: 1;
          }
          30% { 
            transform: translate(80px, -10px) rotate(-5deg); 
            opacity: 1;
          }
          60% { 
            transform: translate(180px, -50px) rotate(-10deg); 
            opacity: 0.8;
          }
          100% { 
            transform: translate(320px, -120px) rotate(-15deg); 
            opacity: 0;
          }
        }
        @keyframes flyAcross {
          0% { transform: translateX(0); }
          100% { transform: translateX(450px); }
        }
        @keyframes flyAcrossReverse {
          0% { transform: translateX(0); }
          100% { transform: translateX(-450px); }
        }
        @keyframes cloud {
          0% { transform: translateX(0); }
          100% { transform: translateX(450px); }
        }
        @keyframes beacon {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes propeller {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* SVG场景 */}
      <svg className="w-full h-full" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
        <defs>
          {/* 天空渐变 */}
          <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4FC3F7" />
            <stop offset="40%" stopColor="#81D4FA" />
            <stop offset="100%" stopColor="#E1F5FE" />
          </linearGradient>
          
          {/* 草地渐变 */}
          <linearGradient id="grassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#81C784" />
            <stop offset="100%" stopColor="#4CAF50" />
          </linearGradient>
          
          {/* 跑道渐变 */}
          <linearGradient id="runwayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#424242" />
            <stop offset="50%" stopColor="#616161" />
            <stop offset="100%" stopColor="#424242" />
          </linearGradient>
          
          {/* 航站楼渐变 */}
          <linearGradient id="terminalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E3F2FD" />
            <stop offset="100%" stopColor="#BBDEFB" />
          </linearGradient>
          
          {/* 玻璃效果 */}
          <linearGradient id="glassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#81D4FA" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#29B6F6" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* ========== 背景天空 ========== */}
        <rect x="0" y="0" width="400" height="180" fill="url(#skyGrad)" />
        
        {/* 云朵 */}
        <Cloud y={25} size={20} speed={35} delay={0} />
        <Cloud y={40} size={16} speed={45} delay={-15} />
        <Cloud y={55} size={22} speed={55} delay={-25} />

        {/* ========== 空中飞行的飞机 ========== */}
        {airport.unlocked && (
          <>
            {/* 高空飞行的飞机 */}
            <FlyingAircraft startX={-20} startY={30} speed={20} direction={1} size={14} delay={0} />
            <FlyingAircraft startX={420} startY={50} speed={25} direction={-1} size={12} delay={-8} />
            <FlyingAircraft startX={-20} startY={70} speed={30} direction={1} size={10} delay={-15} />
          </>
        )}

        {/* ========== 远景 - 航站楼群 ========== */}
        {/* 主航站楼 */}
        <g transform="translate(120, 95)">
          {/* 航站楼主体 */}
          <rect x="0" y="30" width="160" height="50" rx="4" fill="url(#terminalGrad)" stroke="#90CAF9" strokeWidth="1" />
          
          {/* 航站楼顶部 - 弧形 */}
          <path d="M 0 30 Q 80 -10 160 30" fill="url(#terminalGrad)" stroke="#90CAF9" strokeWidth="1" />
          
          {/* 玻璃幕墙 */}
          <rect x="10" y="35" width="35" height="40" rx="2" fill="url(#glassGrad)" />
          <rect x="55" y="35" width="50" height="40" rx="2" fill="url(#glassGrad)" />
          <rect x="115" y="35" width="35" height="40" rx="2" fill="url(#glassGrad)" />
          
          {/* 控制塔 */}
          <rect x="140" y="-10" width="15" height="45" fill="#E3F2FD" stroke="#90CAF9" strokeWidth="1" />
          <rect x="135" y="-20" width="25" height="15" rx="3" fill="#BBDEFB" stroke="#64B5F6" strokeWidth="1" />
          {/* 控制塔玻璃 */}
          <rect x="137" y="-18" width="21" height="11" rx="2" fill="#4FC3F7" opacity="0.7" />
          {/* 信标灯 */}
          <circle cx="147" cy="-25" r="3" fill="#F44336" style={{ animation: 'beacon 1.5s ease-in-out infinite' }} />
        </g>

        {/* 侧翼建筑 */}
        <g transform="translate(40, 115)">
          <rect x="0" y="20" width="70" height="35" rx="3" fill="#E8F5E9" stroke="#A5D6A7" strokeWidth="1" />
          <rect x="5" y="25" width="25" height="25" rx="1" fill="#C8E6C9" />
          <rect x="35" y="25" width="30" height="25" rx="1" fill="#C8E6C9" />
        </g>
        
        <g transform="translate(290, 115)">
          <rect x="0" y="20" width="70" height="35" rx="3" fill="#E8F5E9" stroke="#A5D6A7" strokeWidth="1" />
          <rect x="5" y="25" width="30" height="25" rx="1" fill="#C8E6C9" />
          <rect x="40" y="25" width="25" height="25" rx="1" fill="#C8E6C9" />
        </g>

        {/* ========== 地面 ========== */}
        <rect x="0" y="160" width="400" height="100" fill="url(#grassGrad)" />

        {/* ========== 停机坪 ========== */}
        <rect x="60" y="165" width="280" height="35" fill="#BDBDBD" stroke="#9E9E9E" strokeWidth="1" />
        {/* 停机位标线 */}
        <line x1="110" y1="165" x2="110" y2="200" stroke="white" strokeWidth="1" strokeDasharray="5,3" />
        <line x1="200" y1="165" x2="200" y2="200" stroke="white" strokeWidth="1" strokeDasharray="5,3" />
        <line x1="290" y1="165" x2="290" y2="200" stroke="white" strokeWidth="1" strokeDasharray="5,3" />
        
        {/* 停放的飞机 */}
        {airport.unlocked && (
          <>
            <g transform="translate(130, 175)">
              <text fontSize="22" style={{ filter: 'drop-shadow(1px 1px 2px rgba(0,0,0,0.3))' }}>✈️</text>
            </g>
            <g transform="translate(220, 178)">
              <text fontSize="18" style={{ filter: 'drop-shadow(1px 1px 2px rgba(0,0,0,0.3))' }}>🛩️</text>
            </g>
          </>
        )}

        {/* ========== 跑道 ========== */}
        <rect x="0" y="210" width="400" height="30" fill="url(#runwayGrad)" />
        
        {/* 跑道中心线 */}
        <line x1="20" y1="225" x2="380" y2="225" stroke="white" strokeWidth="2" strokeDasharray="20,15" />
        
        {/* 跑道边线 */}
        <line x1="5" y1="212" x2="395" y2="212" stroke="white" strokeWidth="1" />
        <line x1="5" y1="238" x2="395" y2="238" stroke="white" strokeWidth="1" />
        
        {/* 跑道编号标记 */}
        <text x="25" y="230" fontSize="12" fill="white" fontWeight="bold">09</text>
        <text x="365" y="230" fontSize="12" fill="white" fontWeight="bold">27</text>

        {/* ========== 跑道起飞动画 ========== */}
        {airport.unlocked && <TakeoffAircraft delay={0} />}

        {/* ========== 设施统计显示 ========== */}
        <g transform="translate(10, 248)">
          <rect width="380" height="10" rx="2" fill="rgba(0,0,0,0.4)" />
        </g>
      </svg>

      {/* 设施统计面板 */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
        <div className="flex items-center justify-between gap-2 text-white text-xs">
          {/* 设施分类统计 */}
          {Object.entries(FACILITY_CATEGORIES).slice(0, 5).map(([key, category]) => {
            const stat = facilityStats[key];
            return (
              <div key={key} className="flex items-center gap-1 bg-white/10 rounded-full px-2 py-1">
                <span>{category.icon}</span>
                <span className="font-medium">{stat?.count || 0}</span>
              </div>
            );
          })}
          
          {/* 总等级 */}
          <div className="flex items-center gap-1 bg-yellow-500/30 rounded-full px-2 py-1">
            <span>⭐</span>
            <span className="font-medium">Lv.{totalFacilityLevel}</span>
          </div>
        </div>
      </div>

      {/* 快速建设按钮 */}
      <button
        onClick={onBuildFacility}
        className="absolute top-2 right-2 px-3 py-1.5 bg-white/90 backdrop-blur-sm rounded-full text-xs font-medium shadow-lg hover:shadow-xl transition-all hover:scale-105 flex items-center gap-1"
      >
        <span>🏗️</span>
        <span>建设设施</span>
      </button>
    </div>
  );
}
