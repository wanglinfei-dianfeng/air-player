'use client';

import { useState, useEffect } from 'react';
import { Smartphone, RotateCw } from 'lucide-react';

interface OrientationPromptProps {
  /** 是否显示提示（通常在移动设备上显示） */
  show?: boolean;
}

/**
 * 横屏提示组件
 * 在移动设备竖屏模式下显示，提示用户横屏使用以获得更好体验
 */
export default function OrientationPrompt({ show = true }: OrientationPromptProps) {
  const [isPortrait, setIsPortrait] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // 检查是否为移动设备
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      const isSmallScreen = window.innerWidth < 768;
      return isMobileDevice || isSmallScreen;
    };

    // 检查屏幕方向
    const checkOrientation = () => {
      // 使用 matchMedia 检测屏幕方向
      const portrait = window.matchMedia('(orientation: portrait)').matches;
      // 或者通过宽高比判断
      const isPortraitBySize = window.innerHeight > window.innerWidth;
      return portrait || isPortraitBySize;
    };

    setIsMobile(checkMobile());
    setIsPortrait(checkOrientation());

    // 监听屏幕方向变化
    const mediaQuery = window.matchMedia('(orientation: portrait)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsPortrait(e.matches);
    };

    // 添加监听器
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
    } else {
      // 兼容旧版浏览器
      mediaQuery.addListener(handleChange);
    }

    // 监听 resize 事件作为备用
    const handleResize = () => {
      setIsPortrait(checkOrientation());
      setIsMobile(checkMobile());
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleChange);
      } else {
        mediaQuery.removeListener(handleChange);
      }
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // 不显示的情况：非移动设备、横屏模式、已关闭提示
  if (!show || !isMobile || !isPortrait || dismissed) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-gradient-to-br from-blue-900/95 via-indigo-900/95 to-purple-900/95 backdrop-blur-sm">
      <div className="text-center text-white px-8 py-10 max-w-sm mx-4">
        {/* 动画图标 */}
        <div className="relative w-24 h-24 mx-auto mb-6">
          <Smartphone className="w-20 h-20 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white/30" />
          <RotateCw className="w-10 h-10 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-yellow-400 animate-spin-slow" />
        </div>
        
        {/* 提示文字 */}
        <h2 className="text-xl font-bold mb-3">请旋转设备</h2>
        <p className="text-sm text-white/80 mb-6">
          横屏模式下游戏体验更佳，可以看到完整的地图和更多信息
        </p>
        
        {/* 关闭按钮 */}
        <button
          onClick={() => setDismissed(true)}
          className="px-6 py-2 bg-white/20 hover:bg-white/30 rounded-full text-sm transition-colors"
        >
          继续竖屏使用
        </button>
        
        {/* 提示小字 */}
        <p className="text-xs text-white/50 mt-4">
          此提示仅显示一次，旋转设备后自动消失
        </p>
      </div>
    </div>
  );
}
