'use client';

import { ModuleType, playModuleSound } from '@/hooks/useBackgroundMusic';

// 全局音量
let globalVolume = 0.3;

// 音效服务类 - 单例模式
class SoundService {
  private static instance: SoundService;
  private enabled: boolean = true;

  static getInstance(): SoundService {
    if (!SoundService.instance) {
      SoundService.instance = new SoundService();
    }
    return SoundService.instance;
  }

  // 播放音效
  play(type: ModuleType): void {
    if (this.enabled) {
      playModuleSound(type, globalVolume);
    }
  }

  // 设置音量
  setVolume(volume: number): void {
    globalVolume = Math.max(0, Math.min(1, volume));
  }

  // 获取音量
  getVolume(): number {
    return globalVolume;
  }

  // 启用/禁用音效
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  // 获取启用状态
  isEnabled(): boolean {
    return this.enabled;
  }
}

// 导出单例实例
export const soundService = SoundService.getInstance();

// 便捷函数
export const playSound = (type: ModuleType) => soundService.play(type);
