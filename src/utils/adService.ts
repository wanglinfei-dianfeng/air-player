/**
 * 4399激励广告服务
 * 文档: https://open.4399.cn/console/doc#/h5mini/api/rewardad
 * 
 * 重要：直接调用广告播放API即可，不用判定次数！不要自行加任何提示！
 */

// 广告状态码
export const AD_STATUS = {
  START: 10000,    // 开始播放
  END: 10001,      // 播放结束
  ERROR: -1,       // 广告异常
} as const;

// 广告回调数据类型
export interface AdCallbackData {
  code: number;
  message: string;
}

// 平台用户信息类型
export interface PlatformUserInfo {
  uid?: string;
  username?: string;
  nickname?: string;
  avatar?: string;
}

/**
 * 计算看广告获得的钻石数量
 * 规则：每5级一个档次，从1000起算，系数1.09
 * 
 * @param level 玩家等级
 * @returns 钻石数量
 */
export function calculateDiamondReward(level: number): number {
  // 计算档次 (1-5级=1档, 6-10级=2档, 依此类推)
  const tier = Math.floor((level - 1) / 5) + 1;
  
  // 基础钻石 1000（原1M除以1000）
  const baseDiamond = 1000;
  
  // 每档乘以系数1.09
  const reward = baseDiamond * Math.pow(1.09, tier - 1);
  
  // 返回整数
  return Math.floor(reward);
}

/**
 * 格式化钻石数量显示（只显示整数）
 * @param diamonds 钻石数量
 * @returns 格式化后的字符串（如 1M, 2M, 100K）
 */
export function formatDiamonds(diamonds: number): string {
  if (diamonds >= 1000000) {
    return Math.floor(diamonds / 1000000) + 'M';
  } else if (diamonds >= 1000) {
    return Math.floor(diamonds / 1000) + 'K';
  }
  return diamonds.toString();
}

/**
 * 检查是否在4399平台环境中
 * @returns 是否在4399环境
 */
function isIn4399Environment(): boolean {
  if (typeof window === 'undefined') return false;
  
  try {
    // 检查当前域名是否为4399
    const hostname = window.location.hostname;
    if (hostname.includes('4399.com') || hostname.includes('4399.cn')) {
      return true;
    }
    
    // 尝试安全地访问 h5api（可能抛出跨域错误）
    // 使用 in 操作符检查，避免直接访问跨域属性
    return 'h5api' in window && typeof window.h5api === 'object' && window.h5api !== null;
  } catch {
    // 跨域访问会抛出错误，说明不在4399环境
    return false;
  }
}

/**
 * 安全获取 h5api 对象
 * @returns h5api 对象或 null
 */
function getH5Api(): { playAd: (callback: (data: AdCallbackData) => void) => void; getUserInfo?: (callback: (data: PlatformUserInfo) => void) => void } | null {
  if (typeof window === 'undefined') return null;
  
  try {
    // 先检查是否在4399环境
    if (!isIn4399Environment()) return null;
    
    // 再次安全访问
    const win = window as unknown as Record<string, unknown>;
    const h5api = win.h5api;
    if (h5api && typeof h5api === 'object' && 'playAd' in h5api) {
      return h5api as { playAd: (callback: (data: AdCallbackData) => void) => void; getUserInfo?: (callback: (data: PlatformUserInfo) => void) => void };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 播放激励广告
 * 直接调用广告播放API，不用判定次数，不要自行加任何提示
 * 
 * @param onAdEnd 广告播放结束回调（发放奖励）
 * @param onAdError 广告播放错误回调（可选）
 */
export function playRewardAd(
  onAdEnd: () => void,
  onAdError?: (message: string) => void
): void {
  const h5api = getH5Api();
  
  if (h5api?.playAd) {
    // 直接调用4399广告API
    try {
      h5api.playAd((data: AdCallbackData) => {
        if (data.code === AD_STATUS.END) {
          // 广告播放结束，发放奖励
          onAdEnd();
        } else if (data.code === AD_STATUS.ERROR && onAdError) {
          // 广告异常
          onAdError(data.message);
        }
        // START 状态不需要处理，广告正在播放中
      });
    } catch (error) {
      // 跨域或其他错误，静默处理
      console.warn('[AdService] 广告调用失败:', error);
      // 在非4399环境，直接发放奖励（开发测试用）
      onAdEnd();
    }
  } else {
    // 非H5环境或SDK未加载，直接发放奖励（开发测试用）
    console.log('[AdService] 非4399环境，跳过广告');
    onAdEnd();
  }
}

/**
 * 获取平台用户信息
 * @param callback 回调函数
 */
export function getPlatformUserInfo(callback: (data: PlatformUserInfo) => void): void {
  const h5api = getH5Api();
  
  if (h5api?.getUserInfo) {
    try {
      h5api.getUserInfo(callback);
    } catch {
      callback({});
    }
  } else {
    // 非H5环境，返回空信息
    callback({});
  }
}

// 扩展Window接口类型定义
declare global {
  interface Window {
    h5api?: {
      playAd: (callback: (data: AdCallbackData) => void) => void;
      getUserInfo?: (callback: (data: PlatformUserInfo) => void) => void;
    };
  }
}
