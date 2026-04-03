'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { User, Sparkles, CheckCircle, Loader2 } from 'lucide-react';
import { PlatformUserInfo } from '@/utils/adService';
import { submitStaticRanking, shouldUseStaticRanking } from '@/lib/staticRanking';

// 预设头像 emoji
const PRESET_AVATARS = [
  '👨‍✈️', '👩‍✈️', '🧑‍✈️', '🛫', '✈️', '🛬', '🧳', '🌎', '🌍', '🌏',
  '🚁', '🚀', '🌟', '⭐', '🎯', '🏆', '👑', '💎', '🔥', '💪',
];

// 用户数据存储键
export const USER_DATA_KEY = 'airport_tycoon_user_v2';

export interface UserData {
  id: string;
  name: string;
  avatar: string;
  avatarType: 'emoji' | 'image';
  createdAt: number;
}

// 生成唯一用户ID
const generateUserId = (): string => {
  return `user_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
};

// 从 localStorage 获取用户数据
export const getStoredUserData = (): UserData | null => {
  if (typeof window === 'undefined') return null;
  
  const stored = localStorage.getItem(USER_DATA_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
};

// 保存用户数据到 localStorage
export const saveUserData = (userData: UserData): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
};

// 检测是否在平台环境中
const isPlatformEnvironment = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // 检查是否有4399 H5 API
  if (window.h5api) {
    return true;
  }
  
  // 检查URL参数中是否有平台标识
  const urlParams = new URLSearchParams(window.location.search);
  const platform = urlParams.get('platform');
  if (platform === '4399' || platform === 'h5') {
    return true;
  }
  
  // 检查是否在iframe中（通常平台会以iframe嵌入游戏）
  try {
    if (window.self !== window.top) {
      return true;
    }
  } catch {
    return true;
  }
  
  return false;
};

// 从平台获取用户信息
const getPlatformUserInfo = (): Promise<PlatformUserInfo | null> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(null);
      return;
    }
    
    // 尝试从4399 H5 API获取用户信息
    if (window.h5api?.getUserInfo) {
      try {
        window.h5api.getUserInfo((data: PlatformUserInfo) => {
          console.log('[Platform] 获取到平台用户信息:', data);
          resolve(data);
        });
        return;
      } catch (err) {
        console.warn('[Platform] 获取平台用户信息失败:', err);
      }
    }
    
    // 尝试从URL参数获取用户信息（平台可能通过URL传递）
    const urlParams = new URLSearchParams(window.location.search);
    const uid = urlParams.get('uid');
    const username = urlParams.get('username') || urlParams.get('nickname');
    
    if (uid || username) {
      resolve({
        uid: uid || undefined,
        username: username || undefined,
        nickname: username || undefined,
      });
      return;
    }
    
    resolve(null);
  });
};

interface UserAccountDialogProps {
  isOpen: boolean;
  onClose: (userData: UserData) => void;
}

export default function UserAccountDialog({ isOpen, onClose }: UserAccountDialogProps) {
  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLoadingPlatform, setIsLoadingPlatform] = useState(false);
  const [platformDetected, setPlatformDetected] = useState(false);

  // 随机选择一个头像
  useEffect(() => {
    const randomAvatar = PRESET_AVATARS[Math.floor(Math.random() * PRESET_AVATARS.length)];
    setSelectedAvatar(randomAvatar);
  }, []);

  // 检测平台环境并自动获取用户信息
  const checkPlatformAndAutoLogin = useCallback(async () => {
    if (!isOpen) return;
    
    const isPlatform = isPlatformEnvironment();
    console.log('[Account] 平台环境检测:', isPlatform);
    
    if (isPlatform) {
      setIsLoadingPlatform(true);
      setPlatformDetected(true);
      
      try {
        const userInfo = await getPlatformUserInfo();
        
        if (userInfo) {
          // 使用平台用户名
          const platformName = userInfo.nickname || userInfo.username || '';
          
          if (platformName) {
            setName(platformName);
            console.log('[Account] 从平台获取用户名:', platformName);
          }
          
          // 如果有平台UID，可以用来生成用户ID
          if (userInfo.uid) {
            console.log('[Account] 平台UID:', userInfo.uid);
          }
          
          // 如果平台提供了头像
          if (userInfo.avatar) {
            console.log('[Account] 平台头像:', userInfo.avatar);
          }
        }
      } catch (err) {
        console.warn('[Account] 获取平台用户信息失败:', err);
      }
      
      setIsLoadingPlatform(false);
    }
  }, [isOpen]);

  // 打开对话框时检测平台
  useEffect(() => {
    if (isOpen) {
      checkPlatformAndAutoLogin();
    }
  }, [isOpen, checkPlatformAndAutoLogin]);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      setError('请输入用户名');
      return;
    }
    
    if (trimmedName.length < 2) {
      setError('用户名至少2个字符');
      return;
    }
    
    if (trimmedName.length > 12) {
      setError('用户名最多12个字符');
      return;
    }
    
    setIsSubmitting(true);
    setError('');

    // 创建用户数据
    const userData: UserData = {
      id: generateUserId(),
      name: trimmedName,
      avatar: selectedAvatar,
      avatarType: 'emoji',
      createdAt: Date.now(),
    };

    // 保存到 localStorage
    saveUserData(userData);

    // 同步到排行榜系统
    try {
      const isStatic = await shouldUseStaticRanking();
      
      if (isStatic) {
        // 使用静态排行榜
        submitStaticRanking({
          userId: userData.id,
          name: userData.name,
          avatar: userData.avatar,
          routes: 0,
          level: 1,
          totalEarnings: 0,
          airports: 0,
          cityRoutes: {},
        });
      } else {
        // 使用API
        const response = await fetch('/api/ranking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: userData.id,
            name: userData.name,
            avatar: userData.avatar,
            routes: 0,
            level: 1,
            totalEarnings: 0,
            airports: 0,
            cityRoutes: {},
          }),
        });

        if (!response.ok) {
          console.warn('Failed to sync user to server, but local data is saved');
        }
      }
    } catch (err) {
      console.warn('Error when syncing user:', err);
      // 降级到静态排行榜
      submitStaticRanking({
        userId: userData.id,
        name: userData.name,
        avatar: userData.avatar,
        routes: 0,
        level: 1,
        totalEarnings: 0,
        airports: 0,
        cityRoutes: {},
      });
    }

    setIsSubmitting(false);
    onClose(userData);
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900 border-white/20 text-white" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-2xl text-center flex items-center justify-center gap-2">
            <Sparkles className="w-6 h-6 text-yellow-400" />
            欢迎来到机场大亨
            <Sparkles className="w-6 h-6 text-yellow-400" />
          </DialogTitle>
          <DialogDescription className="text-center text-blue-200">
            创建您的账户，开始航空帝国之旅
          </DialogDescription>
        </DialogHeader>

        {/* 平台检测加载状态 */}
        {isLoadingPlatform && (
          <div className="flex items-center justify-center gap-2 py-4 text-blue-200">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>正在获取平台账户信息...</span>
          </div>
        )}

        {!isLoadingPlatform && (
          <div className="space-y-6 py-4">
            {/* 平台账户提示 */}
            {platformDetected && name && (
              <div className="bg-green-500/20 border border-green-400/30 rounded-lg px-4 py-2 text-center">
                <p className="text-green-300 text-sm">
                  ✓ 已从平台获取账户名
                </p>
              </div>
            )}

            {/* 头像选择 */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-blue-200">选择头像</label>
              <div className="flex flex-wrap gap-2 justify-center">
                {PRESET_AVATARS.map((avatar) => (
                  <button
                    key={avatar}
                    type="button"
                    onClick={() => setSelectedAvatar(avatar)}
                    className={`w-12 h-12 text-2xl rounded-xl transition-all ${
                      selectedAvatar === avatar
                        ? 'bg-white/30 scale-110 ring-2 ring-yellow-400'
                        : 'bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    {avatar}
                  </button>
                ))}
              </div>
            </div>

            {/* 用户名输入 */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-blue-200">您的昵称</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-300" />
                <Input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="输入您的昵称（2-12个字符）"
                  className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-blue-300"
                  maxLength={12}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSubmit();
                    }
                  }}
                />
              </div>
              {error && (
                <p className="text-red-400 text-sm">{error}</p>
              )}
            </div>

            {/* 说明 */}
            <div className="text-xs text-blue-300 text-center space-y-1">
              <p>您的账户数据将保存在本地浏览器中</p>
              <p>下次访问时会自动登录</p>
            </div>
          </div>
        )}

        {!isLoadingPlatform && (
          <div className="flex justify-center gap-3">
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !name.trim()}
              className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-8 py-2 text-lg"
            >
              {isSubmitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  创建中...
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5 mr-2" />
                  开始游戏
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
