'use client';

import { useState, useEffect, useRef } from 'react';
import { GameState } from '@/types/game';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { PLAYER_LEVEL_EXP, PLAYER_LEVEL_REWARDS, MAX_PLAYER_LEVEL, GAME_CONFIG } from '@/constants/gameData';
import { formatMoney } from '@/utils/formatMoney';
import { RouteColors } from '@/hooks/useRouteColors';
import RouteColorSettings from './RouteColorSettings';
import { calculateDiamondReward, formatDiamonds, playRewardAd } from '@/utils/adService';
import {
  Play,
  Pause,
  Gift,
  TrendingUp,
  RotateCcw,
  ShoppingBag,
  Trophy,
  ClipboardList,
  BarChart3,
  User,
  Pencil,
  Camera,
  Upload,
  Zap,
  Diamond,
  Rocket,
  Settings,
  Volume2,
  VolumeX,
  Volume1,
  Palette,
  LogOut,
  Video,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import RankingPanel from './RankingPanel';
import { useBackgroundMusic, ModuleType } from '@/hooks/useBackgroundMusic';

interface IncomeStats {
  baseIncome: number;
  facilityIncome: number;
  routeIncome: number;
  totalIncome: number;
}

interface StatusBarProps {
  gameState: GameState;
  onTogglePause: () => void;
  onSetSpeed: (speed: number) => void;
  onClaimLevelReward: (level: number) => void;
  claimedRewards: Set<number>;
  calculateLevelBonus: (level: number) => number;
  incomeStats?: IncomeStats;
  onResetGame?: () => void;
  // 新增：功能按钮回调
  onOpenShop?: (tab: 'airports' | 'routes' | 'aircraft') => void;
  onOpenAchievements?: () => void;
  onOpenMissions?: () => void;
  // 新增：红点提示数据
  hasUnlockedAirports?: boolean;
  hasUnlockedRoutes?: boolean;
  hasClaimableAchievements?: boolean;
  hasClaimableMissions?: boolean;
  // ========== 广告位接口 ==========
  /** 【广告位接口】激活收益翻倍回调 */
  onActivateIncomeBoost?: () => void;
  /** 【广告位接口】激活游戏加速回调 */
  onActivateSpeedBoost?: () => void;
  /** 【广告位接口】领取高级投资奖励回调 */
  onClaimInvestment?: () => void;
  /** 收益翻倍剩余时间（秒） */
  incomeBoostRemainingTime?: number;
  /** 游戏加速剩余时间（秒） */
  speedBoostRemainingTime?: number;
  /** 高级投资冷却剩余时间（秒） */
  investmentCooldownRemaining?: number;
  // ========== 钻石 ==========
  /** 钻石兑换金币回调 */
  onExchangeDiamonds?: (diamonds: number) => void;
  /** 看广告得钻石回调 */
  onWatchAdForDiamonds?: (diamonds: number) => void;
  // ========== 航线颜色设置 ==========
  /** 航线颜色配置（卫星模式） */
  routeColors: RouteColors;
  /** 航线颜色配置（边界线模式） */
  boundaryColors: RouteColors;
  /** 更新航线颜色回调 */
  onUpdateRouteColor: (key: keyof RouteColors, color: string, isBoundaryMode: boolean) => void;
  /** 重置航线颜色回调 */
  onResetRouteColors: (isBoundaryMode: boolean) => void;
  // ========== 用户账户 ==========
  /** 用户数据 */
  userData: { id: string; name: string; avatar: string; avatarType: 'emoji' | 'image' } | null;
  /** 更新用户数据回调 */
  onUpdateUserData: (updates: { name?: string; avatar?: string; avatarType?: 'emoji' | 'image' }) => void;
  /** 退出账号回调 */
  onLogout?: () => void;
}

// 预设头像 emoji
const PRESET_AVATARS = [
  '👨‍✈️', '👩‍✈️', '🧑‍✈️', '🛫', '✈️', '🛬', '🧳', '🌎', '🌍', '🌏',
  '🚁', '🚀', '🌟', '⭐', '🎯', '🏆', '👑', '💎', '🔥', '💪',
];

export default function StatusBar({
  gameState,
  onTogglePause,
  onSetSpeed,
  onClaimLevelReward,
  claimedRewards,
  calculateLevelBonus,
  incomeStats,
  onResetGame,
  onOpenShop,
  onOpenAchievements,
  onOpenMissions,
  hasUnlockedAirports = false,
  hasUnlockedRoutes = false,
  hasClaimableAchievements = false,
  hasClaimableMissions = false,
  // ========== 广告位接口 ==========
  onActivateIncomeBoost,
  onActivateSpeedBoost,
  onClaimInvestment,
  incomeBoostRemainingTime = 0,
  speedBoostRemainingTime = 0,
  investmentCooldownRemaining = 0,
  // ========== 紫色五角星 ==========
  onExchangeDiamonds,
  onWatchAdForDiamonds,
  // ========== 航线颜色设置 ==========
  routeColors,
  boundaryColors,
  onUpdateRouteColor,
  onResetRouteColors,
  // ========== 用户账户 ==========
  userData,
  onUpdateUserData,
  onLogout,
}: StatusBarProps) {
  // 解决 Hydration mismatch 问题：客户端挂载后才渲染动态内容
  const [mounted, setMounted] = useState(false);
  
  // 排名面板
  const [showRanking, setShowRanking] = useState(false);
  
  // 修改用户信息弹窗
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editAvatarType, setEditAvatarType] = useState<'emoji' | 'image'>('emoji');
  
  // ========== 广告位弹窗状态 ==========
  const [showIncomeBoostDialog, setShowIncomeBoostDialog] = useState(false);
  const [showSpeedBoostDialog, setShowSpeedBoostDialog] = useState(false);
  const [showInvestmentDialog, setShowInvestmentDialog] = useState(false);
  
  // ========== 航线颜色设置 ==========
  const [showRouteColorSettings, setShowRouteColorSettings] = useState(false);
  
  // ========== 背景音乐 ==========
  const { isPlaying: isMusicPlaying, volume: musicVolume, setVolume: setMusicVolume, toggle: toggleMusic, playSound } = useBackgroundMusic();
  
  // ========== 广告播放 ==========
  // 播放广告并处理奖励
  const handlePlayAd = (adType: 'incomeBoost' | 'speedBoost' | 'investment' | 'diamonds') => {
    const diamondsReward = calculateDiamondReward(level);
    
    playRewardAd(
      () => {
        // 广告播放完成，发放奖励
        switch (adType) {
          case 'incomeBoost':
            onActivateIncomeBoost?.();
            break;
          case 'speedBoost':
            onActivateSpeedBoost?.();
            break;
          case 'investment':
            onClaimInvestment?.();
            break;
          case 'diamonds':
            onWatchAdForDiamonds?.(diamondsReward);
            playSound('success');
            break;
        }
      },
      (message) => {
        // 广告播放失败（静默处理，不打扰用户）
        console.warn('[Ad] 广告播放失败:', message);
      }
    );
  };
  
  // 看广告得钻石 - 直接播放广告
  const handleWatchAdForDiamonds = () => {
    handlePlayAd('diamonds');
  };
  
  // 文件上传引用
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // 打开修改用户信息弹窗
  const handleOpenUserDialog = () => {
    if (!userData) return;
    setEditName(userData.name);
    setEditAvatar(userData.avatar);
    setEditAvatarType(userData.avatarType);
    setShowUserDialog(true);
  };
  
  // 处理图片上传
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // 检查文件类型
    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件');
      return;
    }
    
    // 检查文件大小（限制为 10MB，上传后会压缩）
    if (file.size > 10 * 1024 * 1024) {
      alert('图片大小不能超过 10MB');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        // 创建 canvas 进行图片压缩和裁剪
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          alert('图片处理失败，请重试');
          return;
        }
        
        // 设置输出尺寸为正方形（128x128 适合头像显示）
        const size = 128;
        canvas.width = size;
        canvas.height = size;
        
        // 计算裁剪区域（居中裁剪为正方形）
        let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;
        if (img.width > img.height) {
          sx = (img.width - img.height) / 2;
          sWidth = img.height;
        } else {
          sy = (img.height - img.width) / 2;
          sHeight = img.width;
        }
        
        // 使用白色背景（防止透明背景显示异常）
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        
        // 绘制裁剪并压缩后的图片
        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, size, size);
        
        // 转为 PNG 格式 base64
        // PNG 格式保证图片质量，128x128 尺寸确保存储大小合理
        const base64 = canvas.toDataURL('image/png');
        
        // 检查压缩后的大小（base64 约为原始大小的 4/3）
        const base64Length = base64.length - 'data:image/png;base64,'.length;
        const sizeInBytes = Math.ceil(base64Length * 3 / 4);
        
        // 如果仍然超过 100KB，使用 JPEG 格式进一步压缩
        if (sizeInBytes > 100 * 1024) {
          const jpegBase64 = canvas.toDataURL('image/jpeg', 0.7);
          setEditAvatar(jpegBase64);
        } else {
          setEditAvatar(base64);
        }
        setEditAvatarType('image');
      };
      
      img.onerror = () => {
        alert('图片加载失败，请选择其他图片');
      };
      
      img.src = event.target?.result as string;
    };
    
    reader.onerror = () => {
      alert('图片读取失败，请重试');
    };
    
    reader.readAsDataURL(file);
    
    // 清空 input，允许重复选择同一文件
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };
  
  // 选择预设 emoji
  const handleSelectEmoji = (emoji: string) => {
    setEditAvatar(emoji);
    setEditAvatarType('emoji');
  };
  
  // 保存用户信息
  const handleSaveUser = () => {
    if (editName.trim() && userData) {
      onUpdateUserData({
        name: editName.trim(),
        avatar: editAvatar,
        avatarType: editAvatarType,
      });
      setShowUserDialog(false);
    }
  };
  
  const level = gameState.playerLevel;
  const exp = gameState.playerExp;
  const currentLevelExp = PLAYER_LEVEL_EXP[level - 1] || 0;
  const nextLevelExp = PLAYER_LEVEL_EXP[level] || PLAYER_LEVEL_EXP[PLAYER_LEVEL_EXP.length - 1];
  const expProgress = ((exp - currentLevelExp) / (nextLevelExp - currentLevelExp)) * 100;

  // 获取可领取的等级奖励
  const availableRewards = Object.entries(PLAYER_LEVEL_REWARDS).filter(
    ([lvl]) => parseInt(lvl) <= level && !claimedRewards.has(parseInt(lvl))
  );

  const totalIncome = incomeStats?.totalIncome || 0;
  
  // 重置游戏确认对话框
  const [showResetDialog, setShowResetDialog] = useState(false);
  
  // 处理重置游戏
  const handleResetGame = () => {
    if (onResetGame) {
      onResetGame();
      setShowResetDialog(false);
    }
  };
  
  // 用户航线数量
  const userRoutes = gameState.routes.filter(r => r.unlocked).length;
  const userAirports = gameState.airports.filter(a => a.unlocked).length;
  
  // 渲染头像
  const renderAvatar = (avatar: string, avatarType: 'emoji' | 'image', size: string = 'normal') => {
    const sizeClass = size === 'large' ? 'w-20 h-20 text-4xl' : 'w-7 h-7 md:w-8 md:h-8 text-lg md:text-xl';
    
    if (avatarType === 'image' && avatar.startsWith('data:')) {
      return (
        <img 
          src={avatar} 
          alt="用户头像" 
          className={`${sizeClass} rounded-full object-cover shadow-lg`}
        />
      );
    }
    
    return (
      <div className={`${sizeClass} rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center shadow-lg`}>
        {avatar}
      </div>
    );
  };

  return (
    <>
      {/* 排名面板 */}
      {showRanking && userData && (
        <RankingPanel
          isOpen={showRanking}
          onClose={() => setShowRanking(false)}
          userId={userData.id}
          userName={userData.name}
          userAvatar={userData.avatar}
          userRoutes={userRoutes}
          userLevel={level}
          userTotalEarnings={gameState.totalEarnings}
          userAirports={userAirports}
          routes={gameState.routes}
          airports={gameState.airports}
        />
      )}
      
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-lg">
        {/* 第一行：用户信息和主要资源 */}
        <div className="flex items-center gap-2 md:gap-3 px-2 md:px-4 py-1.5 border-b border-white/10">
          {/* 用户信息 - 左上角 */}
          <div 
            className="flex items-center gap-2 bg-white/10 rounded-full px-2 md:px-3 py-1 shrink-0 cursor-pointer hover:bg-white/20 transition-colors"
            onClick={handleOpenUserDialog}
          >
            {mounted && userData ? renderAvatar(userData.avatar, userData.avatarType) : renderAvatar('👨‍✈️', 'emoji')}
            <div className="hidden sm:block">
              <div className="text-xs md:text-sm font-bold truncate max-w-[80px] flex items-center gap-1">
                {mounted && userData ? userData.name : '航空大亨'}
                <Pencil className="w-3 h-3 opacity-50" />
              </div>
            </div>
          </div>
          
          {/* 玩家等级 */}
          <div className="flex items-center gap-1.5 md:gap-2 bg-white/10 rounded-lg px-2 md:px-3 py-1 shrink-0">
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center font-bold text-xs md:text-base shadow-lg">
              {mounted ? level : 1}
            </div>
            <div className="hidden md:block">
              <div className="text-xs font-bold">Lv.{mounted ? level : 1}/{MAX_PLAYER_LEVEL}</div>
              <div className="w-20">
                <Progress value={mounted ? expProgress : 0} className="h-1 bg-white/20" />
              </div>
            </div>
          </div>

          {/* 主要资源 */}
          <div className="flex items-center gap-1.5 md:gap-3 flex-1 flex-wrap">
            {/* 金币 */}
            <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1">
              <span className="text-base md:text-lg">💰</span>
              <div className="text-xs md:text-sm font-bold">
                {mounted && !isNaN(gameState.money) && isFinite(gameState.money) 
                  ? formatMoney(gameState.money)
                  : '0'
                }
              </div>
            </div>

            {/* 钻石 */}
            <div 
              className="flex items-center gap-1 bg-cyan-500/30 rounded-lg px-2 py-1 border border-cyan-400/50 cursor-pointer hover:bg-cyan-500/40 transition-colors"
              onClick={() => {
                if (gameState.diamonds > 0 && onExchangeDiamonds) {
                  onExchangeDiamonds(gameState.diamonds);
                }
              }}
              title={`点击兑换 ${formatMoney((gameState.diamonds || 0) * GAME_CONFIG.diamondToGoldRate)} 金币`}
            >
              <span className="text-base md:text-lg">💎</span>
              <div className="text-xs md:text-sm font-bold text-cyan-200">
                {mounted ? formatDiamonds(gameState.diamonds || 0) : 0}
              </div>
            </div>

            {/* 看广告得钻石 */}
            <Button
              variant="ghost"
              size="sm"
              className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white h-7 px-2 md:px-3 shadow-md text-xs"
              onClick={handleWatchAdForDiamonds}
              title={`观看广告获得 ${formatDiamonds(calculateDiamondReward(level))} 💎`}
            >
              <Video className="w-3 h-3 md:w-4 md:h-4" />
              <span className="hidden sm:inline ml-1">+{formatDiamonds(calculateDiamondReward(level))}💎</span>
            </Button>

            {/* 实时收入 */}
            <div className="flex items-center gap-1 bg-green-500/30 rounded-lg px-2 py-1 border border-green-400/50">
              <TrendingUp className="w-3 h-3 md:w-4 md:h-4 text-green-300" />
              <div className="text-xs md:text-sm font-bold text-green-300">
                +{mounted && !isNaN(totalIncome) && isFinite(totalIncome) ? Math.floor(totalIncome) : 0}
              </div>
            </div>
          </div>

          {/* 游戏控制 */}
          <div className="flex items-center gap-1 shrink-0">
            {/* 设置按钮 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="bg-white/10 hover:bg-white/20 text-white h-7 w-7 md:h-8 md:w-8 p-0"
                >
                  <Settings className="w-3 h-3 md:w-4 md:h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 z-[9999]">
                <div className="px-2 py-1.5 text-sm font-medium">游戏设置</div>
                <DropdownMenuItem className="cursor-pointer">
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      {isMusicPlaying ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                      <span>背景音乐</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-10 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMusic();
                      }}
                    >
                      {isMusicPlaying ? '关闭' : '开启'}
                    </Button>
                  </div>
                </DropdownMenuItem>
                {isMusicPlaying && (
                  <DropdownMenuItem className="cursor-pointer">
                    <div className="flex items-center gap-2 w-full">
                      <Volume1 className="w-4 h-4" />
                      <span className="text-sm">音量</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={musicVolume * 100}
                        onChange={(e) => setMusicVolume(parseInt(e.target.value) / 100)}
                        className="flex-1 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="text-xs text-gray-500 w-8">{Math.round(musicVolume * 100)}%</span>
                    </div>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="cursor-pointer" onClick={handleOpenUserDialog}>
                  <User className="w-4 h-4 mr-2" />
                  <span>个人信息</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => {
                  playSound('settings');
                  setShowRouteColorSettings(true);
                }}>
                  <Palette className="w-4 h-4 mr-2" />
                  <span>航线颜色</span>
                </DropdownMenuItem>
                {onLogout && (
                  <DropdownMenuItem className="cursor-pointer text-orange-500 focus:text-orange-500" onClick={onLogout}>
                    <LogOut className="w-4 h-4 mr-2" />
                    <span>退出账号</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="cursor-pointer text-red-500 focus:text-red-500" onClick={onResetGame}>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  <span>重新开始</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        
        {/* 第二行：功能按钮 */}
        <div className="flex items-center gap-1 md:gap-2 px-2 md:px-4 py-1.5">
          {/* 商店按钮 */}
          <Button
            variant="ghost"
            size="sm"
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white h-7 px-2 md:px-3 relative shadow-md text-xs"
            onClick={() => {
              playSound('shop');
              onOpenShop?.('airports');
            }}
          >
            <ShoppingBag className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline ml-1">商店</span>
            {mounted && (hasUnlockedAirports || hasUnlockedRoutes) && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </Button>

          {/* 成就按钮 */}
          <Button
            variant="ghost"
            size="sm"
            className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white h-7 px-2 md:px-3 relative shadow-md text-xs"
            onClick={() => {
              playSound('achievement');
              onOpenAchievements?.();
            }}
          >
            <Trophy className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline ml-1">成就</span>
            {mounted && (hasClaimableAchievements || availableRewards.length > 0) && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </Button>

          {/* 任务按钮 */}
          <Button
            variant="ghost"
            size="sm"
            className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white h-7 px-2 md:px-3 relative shadow-md text-xs"
            onClick={() => {
              playSound('mission');
              onOpenMissions?.();
            }}
          >
            <ClipboardList className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline ml-1">任务</span>
            {mounted && hasClaimableMissions && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </Button>

          {/* 排名按钮 - 放在最后 */}
          <Button
            variant="ghost"
            size="sm"
            className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white h-7 px-2 md:px-3 shadow-md text-xs"
            onClick={() => {
              playSound('ranking');
              setShowRanking(true);
            }}
          >
            <BarChart3 className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline ml-1">排名</span>
          </Button>
          
          <div className="flex-1" />
        </div>
      </div>
      
      {/* 重置游戏确认对话框 */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>⚠️ 确认重新开始</DialogTitle>
            <DialogDescription>
              这将删除所有游戏进度，包括：
              <ul className="list-disc list-inside mt-2 text-sm">
                <li>所有机场和设施</li>
                <li>所有飞机和航线</li>
                <li>金币和等级进度</li>
                <li>成就和任务记录</li>
              </ul>
              <p className="mt-2 text-red-500 font-medium">此操作无法撤销！</p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowResetDialog(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleResetGame}>
              确认重新开始
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* 修改用户信息弹窗 */}
      <Dialog open={showUserDialog} onOpenChange={setShowUserDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              个人信息设置
            </DialogTitle>
            <DialogDescription>
              设置你的头像和昵称，将在排行榜中显示
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {/* 头像预览和上传 */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative group">
                {editAvatarType === 'image' && editAvatar.startsWith('data:') ? (
                  <img 
                    src={editAvatar} 
                    alt="头像预览" 
                    className="w-20 h-20 rounded-full object-cover shadow-lg ring-2 ring-purple-400 ring-offset-2"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-4xl shadow-lg ring-2 ring-purple-400 ring-offset-2">
                    {editAvatar}
                  </div>
                )}
                
                {/* 上传按钮覆盖层 */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  <Camera className="w-6 h-6 text-white" />
                </button>
              </div>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2"
              >
                <Upload className="w-4 h-4" />
                上传头像
              </Button>
              
              <p className="text-xs text-gray-500">支持 JPG、PNG 格式，将自动裁剪压缩</p>
            </div>
            
            {/* 预设头像选择 */}
            <div>
              <p className="text-sm font-medium mb-2 text-gray-700">或选择预设头像</p>
              <div className="grid grid-cols-10 gap-1">
                {PRESET_AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => handleSelectEmoji(emoji)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-lg hover:bg-gray-100 transition-colors ${
                      editAvatar === emoji && editAvatarType === 'emoji' 
                        ? 'bg-purple-100 ring-2 ring-purple-400' 
                        : 'bg-gray-50'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
            
            {/* 昵称输入 */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">
                昵称
              </label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="请输入昵称"
                maxLength={12}
                className="w-full"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveUser();
                  }
                }}
              />
              <p className="text-xs text-gray-500 mt-1">最多12个字符</p>
            </div>
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowUserDialog(false)}>
              取消
            </Button>
            <Button onClick={handleSaveUser} className="bg-gradient-to-r from-blue-500 to-purple-500 text-white">
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* ========== 广告位弹窗 ========== */}
      
      {/* 【广告位接口】收益翻倍确认弹窗 */}
      <Dialog open={showIncomeBoostDialog} onOpenChange={setShowIncomeBoostDialog}>
        <DialogContent className="max-w-sm z-[10000]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <Rocket className="w-5 h-5" />
              收益翻倍
            </DialogTitle>
            <DialogDescription>
              激活后所有收益将翻2倍，持续2分钟
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg p-4 text-center">
              <div className="text-4xl mb-2">💰</div>
              <div className="text-lg font-bold text-amber-700">收益 x2</div>
              <div className="text-sm text-gray-500 mt-1">持续 2 分钟</div>
            </div>
            
            {/* 【广告位接口】此处为广告展示位置提示 */}
            <p className="text-xs text-center text-gray-400 mt-4">
              观看广告后即可激活
            </p>
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowIncomeBoostDialog(false)}>
              取消
            </Button>
            <Button 
              className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white"
              onClick={() => {
                setShowIncomeBoostDialog(false);
                handlePlayAd('incomeBoost');
              }}
            >
              观看广告激活
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* 【广告位接口】游戏加速确认弹窗 */}
      <Dialog open={showSpeedBoostDialog} onOpenChange={setShowSpeedBoostDialog}>
        <DialogContent className="max-w-sm z-[10000]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <Zap className="w-5 h-5" />
              游戏加速
            </DialogTitle>
            <DialogDescription>
              激活后游戏速度将翻2倍，持续2分钟
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg p-4 text-center">
              <div className="text-4xl mb-2">⚡</div>
              <div className="text-lg font-bold text-blue-700">速度 x2</div>
              <div className="text-sm text-gray-500 mt-1">持续 2 分钟</div>
            </div>
            
            {/* 【广告位接口】此处为广告展示位置提示 */}
            <p className="text-xs text-center text-gray-400 mt-4">
              观看广告后即可激活
            </p>
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSpeedBoostDialog(false)}>
              取消
            </Button>
            <Button 
              className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
              onClick={() => {
                setShowSpeedBoostDialog(false);
                handlePlayAd('speedBoost');
              }}
            >
              观看广告激活
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* 【广告位接口】高级投资确认弹窗 */}
      <Dialog open={showInvestmentDialog} onOpenChange={setShowInvestmentDialog}>
        <DialogContent className="max-w-sm z-[10000]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-purple-600">
              <Diamond className="w-5 h-5" />
              高级投资
            </DialogTitle>
            <DialogDescription>
              根据您的等级获得金币奖励，等级越高奖励越多（每10分钟一次）
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-lg p-4 text-center">
              <div className="text-4xl mb-2">💎</div>
              <div className="text-lg font-bold text-purple-700">
                预计获得: {Math.floor(1000000 * Math.pow(1.03, (mounted ? gameState.playerLevel : 1) - 1)).toLocaleString()} 金币
              </div>
              <div className="text-sm text-gray-500 mt-1">当前等级: Lv.{mounted ? gameState.playerLevel : 1}</div>
            </div>
            
            {/* 冷却时间提示 */}
            {investmentCooldownRemaining && investmentCooldownRemaining > 0 ? (
              <div className="mt-4 text-center">
                <div className="text-orange-600 font-medium">
                  ⏳ 冷却中: {Math.floor(investmentCooldownRemaining / 60)}分{investmentCooldownRemaining % 60}秒
                </div>
                <p className="text-xs text-gray-400 mt-2">请等待冷却结束后再试</p>
              </div>
            ) : (
              <p className="text-xs text-center text-gray-400 mt-4">
                观看广告后即可领取
              </p>
            )}
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowInvestmentDialog(false)}>
              取消
            </Button>
            <Button 
              className="bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white"
              disabled={investmentCooldownRemaining !== undefined && investmentCooldownRemaining > 0}
              onClick={() => {
                setShowInvestmentDialog(false);
                handlePlayAd('investment');
              }}
            >
              {investmentCooldownRemaining && investmentCooldownRemaining > 0 ? '冷却中' : '观看广告领取'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 航线颜色设置 */}
      <RouteColorSettings
        open={showRouteColorSettings}
        onClose={() => setShowRouteColorSettings(false)}
        routeColors={routeColors}
        boundaryColors={boundaryColors}
        onUpdateRouteColor={onUpdateRouteColor}
        onResetRouteColors={onResetRouteColors}
        currentMapMode="satellite"
      />
    </>
  );
}
