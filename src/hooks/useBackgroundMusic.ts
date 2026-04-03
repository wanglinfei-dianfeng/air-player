'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

// 音频上下文实例
let audioContext: AudioContext | null = null;

// 获取或创建音频上下文
function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

// 音符频率映射（扩展版）
const NOTE_FREQ: Record<string, number> = {
  // 低音区
  'C2': 65.41, 'D2': 73.42, 'E2': 82.41, 'F2': 87.31, 'G2': 98.00, 'A2': 110.00, 'B2': 123.47,
  // 中低音区
  'C3': 130.81, 'D3': 146.83, 'E3': 164.81, 'F3': 174.61, 'G3': 196.00, 'A3': 220.00, 'B3': 246.94,
  // 中音区
  'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00, 'A4': 440.00, 'B4': 493.88,
  // 中高音区
  'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99, 'A5': 880.00, 'B5': 987.77,
  // 高音区
  'C6': 1046.50, 'D6': 1174.66, 'E6': 1318.51, 'F6': 1396.91, 'G6': 1567.98,
};

// 安全获取音符频率
function getNoteFreq(note: string): number {
  const freq = NOTE_FREQ[note];
  return Number.isFinite(freq) ? freq : 440;
}

// 安全音量值
function safeVolume(value: number, min = 0.0001, max = 1): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

// ========== 欢快小游戏背景音乐 ==========

// 主旋律 - 欢快跳跃的旋律（类似超级马里奥/星之卡比风格）
const MELODY_PATTERNS = [
  // 第一段 - 开场欢快
  ['C5', 'E5', 'G5', 'C5', 'E5', 'G5', 'E5', 'C5'],
  ['D5', 'F5', 'A5', 'D5', 'F5', 'A5', 'F5', 'D5'],
  ['E5', 'G5', 'C6', 'E5', 'G5', 'C6', 'G5', 'E5'],
  ['G5', 'E5', 'C5', 'G4', 'E5', 'C5', 'G4', 'E4'],
  // 第二段 - 发展
  ['A4', 'C5', 'E5', 'A5', 'G5', 'E5', 'C5', 'A4'],
  ['F4', 'A4', 'C5', 'F5', 'E5', 'C5', 'A4', 'F4'],
  ['G4', 'B4', 'D5', 'G5', 'F5', 'D5', 'B4', 'G4'],
  ['C5', 'E5', 'G5', 'E5', 'C5', 'E5', 'G5', 'C6'],
  // 第三段 - 高潮
  ['C6', 'G5', 'E5', 'C5', 'E5', 'G5', 'E5', 'C5'],
  ['D5', 'A5', 'F5', 'D5', 'F5', 'A5', 'F5', 'D5'],
  ['E5', 'C6', 'G5', 'E5', 'G5', 'C6', 'G5', 'E5'],
  ['G5', 'D5', 'B4', 'G4', 'B4', 'D5', 'B4', 'G4'],
  // 第四段 - 回归
  ['A4', 'E5', 'C5', 'A4', 'C5', 'E5', 'C5', 'A4'],
  ['F4', 'C5', 'A4', 'F4', 'A4', 'C5', 'A4', 'F4'],
  ['G4', 'D5', 'B4', 'G4', 'C5', 'E5', 'G5', 'C5'],
  ['C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'C5', 'G4'],
];

// 和弦伴奏
const CHORD_PATTERNS = [
  ['C4', 'E4', 'G4'],  // C
  ['G3', 'B3', 'D4'],  // G
  ['A3', 'C4', 'E4'],  // Am
  ['F3', 'A3', 'C4'],  // F
  ['C4', 'E4', 'G4'],  // C
  ['G3', 'B3', 'D4'],  // G
  ['A3', 'C4', 'E4'],  // Am
  ['F3', 'A3', 'C4'],  // F
  ['G3', 'B3', 'D4'],  // G
  ['C4', 'E4', 'G4'],  // C
  ['D4', 'F4', 'A4'],  // Dm
  ['G3', 'B3', 'D4'],  // G
  ['C4', 'E4', 'G4'],  // C
  ['F3', 'A3', 'C4'],  // F
  ['G3', 'B3', 'D4'],  // G
  ['C4', 'E4', 'G4'],  // C
];

// 低音线
const BASS_PATTERNS = [
  'C3', 'G2', 'A2', 'F2',
  'C3', 'G2', 'A2', 'F2',
  'G2', 'C3', 'D3', 'G2',
  'C3', 'F2', 'G2', 'C3',
];

// ========== 模块音效 ==========

// 模块音效类型
export type ModuleType = 'shop' | 'achievement' | 'ranking' | 'mission' | 'airport' | 'route' | 'settings' | 'success' | 'error' | 'coin' | 'levelup';

// 模块音效配置
const MODULE_SOUNDS: Record<ModuleType, { notes: string[]; tempo: number; type: OscillatorType; style: 'ascending' | 'descending' | 'bounce' | 'sparkle' }> = {
  // 商店 - 欢快上升音
  shop: { notes: ['C5', 'E5', 'G5', 'C6'], tempo: 80, type: 'triangle', style: 'ascending' },
  // 成就 - 胜利音效
  achievement: { notes: ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], tempo: 60, type: 'sine', style: 'sparkle' },
  // 排名 - 庄重音效
  ranking: { notes: ['C4', 'G4', 'C5', 'E5', 'G5'], tempo: 100, type: 'triangle', style: 'ascending' },
  // 任务 - 提示音
  mission: { notes: ['G4', 'C5', 'E5'], tempo: 100, type: 'triangle', style: 'bounce' },
  // 机场 - 飞行音效
  airport: { notes: ['C4', 'F4', 'A4', 'C5'], tempo: 90, type: 'sine', style: 'ascending' },
  // 航线 - 连接音效
  route: { notes: ['E5', 'G5', 'C6'], tempo: 80, type: 'triangle', style: 'sparkle' },
  // 设置 - 简洁音效
  settings: { notes: ['G4', 'D5'], tempo: 120, type: 'sine', style: 'bounce' },
  // 成功 - 胜利音
  success: { notes: ['C5', 'E5', 'G5', 'C6'], tempo: 80, type: 'triangle', style: 'sparkle' },
  // 错误 - 下降音
  error: { notes: ['G4', 'E4', 'C4'], tempo: 100, type: 'sawtooth', style: 'descending' },
  // 金币 - 清脆音
  coin: { notes: ['C6', 'E6', 'G6'], tempo: 60, type: 'sine', style: 'sparkle' },
  // 升级 - 欢呼音
  levelup: { notes: ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], tempo: 50, type: 'triangle', style: 'sparkle' },
};

// 播放模块音效（导出供外部使用）
export function playModuleSound(type: ModuleType, masterVolume: number = 0.3): void {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  const config = MODULE_SOUNDS[type];
  const now = ctx.currentTime;
  
  // 创建主音量节点
  const masterGain = ctx.createGain();
  masterGain.gain.value = safeVolume(masterVolume * 0.15);
  masterGain.connect(ctx.destination);

  config.notes.forEach((note, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = config.type;
    osc.frequency.value = getNoteFreq(note);
    
    const startTime = now + (i * config.tempo / 1000);
    
    // 根据风格设置不同的包络
    if (config.style === 'sparkle') {
      // 闪烁风格 - 快速上升下降
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(safeVolume(0.2), startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(safeVolume(0.1), startTime + 0.08);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + 0.15);
    } else if (config.style === 'bounce') {
      // 弹跳风格 - 有弹性的声音
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(safeVolume(0.25), startTime + 0.01);
      gain.gain.linearRampToValueAtTime(safeVolume(0.15), startTime + 0.05);
      gain.gain.linearRampToValueAtTime(safeVolume(0.2), startTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(safeVolume(0.1), startTime + 0.12);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + 0.2);
    } else if (config.style === 'ascending') {
      // 上升风格 - 渐强
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(safeVolume(0.15 + i * 0.02), startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(safeVolume(0.08), startTime + 0.1);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + 0.2);
    } else {
      // 下降风格
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(safeVolume(0.2 - i * 0.03), startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(safeVolume(0.08), startTime + 0.1);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + 0.2);
    }

    osc.connect(gain);
    gain.connect(masterGain);
    
    osc.start(startTime);
    osc.stop(startTime + 0.25);
  });
}

// ========== Hook ==========

export function useBackgroundMusic() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.3);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPlayingRef = useRef(false);
  const volumeRef = useRef(0.3);
  const beatIndexRef = useRef(0);
  const patternIndexRef = useRef(0);

  // 保持 ref 同步
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  // 播放一拍音乐
  const playBeat = useCallback(() => {
    if (!isPlayingRef.current) return;

    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    // 主音量节点
    const masterGain = ctx.createGain();
    masterGain.gain.value = safeVolume(volumeRef.current * 0.1);
    masterGain.connect(ctx.destination);

    const melodyPattern = MELODY_PATTERNS[patternIndexRef.current % MELODY_PATTERNS.length];
    const chordPattern = CHORD_PATTERNS[patternIndexRef.current % CHORD_PATTERNS.length];
    const bassNote = BASS_PATTERNS[patternIndexRef.current % BASS_PATTERNS.length];

    // 主旋律 - 清脆的三角波
    const melodyNote = melodyPattern[beatIndexRef.current % melodyPattern.length];
    if (melodyNote) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.value = getNoteFreq(melodyNote);
      
      // 欢快的包络 - 有弹性的声音
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeVolume(0.18), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(safeVolume(0.08), now + 0.08);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(gain);
      gain.connect(masterGain);
      
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // 和弦伴奏 - 每两拍一次
    if (beatIndexRef.current % 2 === 0) {
      chordPattern.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.value = getNoteFreq(note);
        
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(safeVolume(0.06), now + 0.04);
        gain.gain.linearRampToValueAtTime(safeVolume(0.04), now + 0.15);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.35);

        osc.connect(gain);
        gain.connect(masterGain);
        
        osc.start(now);
        osc.stop(now + 0.4);
      });
    }

    // 低音 - 每四拍一次
    if (beatIndexRef.current % 4 === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.value = getNoteFreq(bassNote);
      
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeVolume(0.1), now + 0.025);
      gain.gain.linearRampToValueAtTime(safeVolume(0.06), now + 0.2);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.4);

      osc.connect(gain);
      gain.connect(masterGain);
      
      osc.start(now);
      osc.stop(now + 0.45);
    }

    // 更新索引
    beatIndexRef.current++;
    if (beatIndexRef.current % 8 === 0) {
      patternIndexRef.current++;
    }
    if (patternIndexRef.current >= MELODY_PATTERNS.length) {
      patternIndexRef.current = 0;
      beatIndexRef.current = 0;
    }
  }, []);

  // 播放音乐
  const play = useCallback(() => {
    const ctx = getAudioContext();
    
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    beatIndexRef.current = 0;
    patternIndexRef.current = 0;
    isPlayingRef.current = true;
    setIsPlaying(true);

    // 立即播放第一拍
    playBeat();
    
    // 每200ms一拍（300 BPM - 欢快快节奏）
    intervalRef.current = setInterval(playBeat, 200);
  }, [playBeat]);

  // 停止音乐
  const stop = useCallback(() => {
    isPlayingRef.current = false;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  // 切换播放状态
  const toggle = useCallback(() => {
    if (isPlayingRef.current) {
      stop();
    } else {
      play();
    }
  }, [play, stop]);

  // 播放模块音效
  const playSound = useCallback((type: ModuleType) => {
    playModuleSound(type, volumeRef.current);
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return {
    isPlaying,
    volume,
    setVolume,
    play,
    stop,
    toggle,
    playSound, // 新增：播放模块音效
  };
}

// ========== 单例音乐管理器 ==========

export class BackgroundMusicManager {
  private static instance: BackgroundMusicManager;
  private audioContext: AudioContext | null = null;
  private isPlaying: boolean = false;
  private volume: number = 0.3;
  private intervalId: NodeJS.Timeout | null = null;
  private beatIndex: number = 0;
  private patternIndex: number = 0;

  static getInstance(): BackgroundMusicManager {
    if (!BackgroundMusicManager.instance) {
      BackgroundMusicManager.instance = new BackgroundMusicManager();
    }
    return BackgroundMusicManager.instance;
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return this.audioContext;
  }

  play(): void {
    if (this.isPlaying) return;

    const ctx = this.getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    this.beatIndex = 0;
    this.patternIndex = 0;
    this.isPlaying = true;
    this.startMusic();
  }

  stop(): void {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  getVolume(): number {
    return this.volume;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  // 播放模块音效
  playSound(type: ModuleType): void {
    playModuleSound(type, this.volume);
  }

  private startMusic(): void {
    const ctx = this.getAudioContext();
    
    const playBeat = () => {
      if (!this.isPlaying) return;

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.value = safeVolume(this.volume * 0.1);
      masterGain.connect(ctx.destination);

      const melodyPattern = MELODY_PATTERNS[this.patternIndex % MELODY_PATTERNS.length];
      const chordPattern = CHORD_PATTERNS[this.patternIndex % CHORD_PATTERNS.length];
      const bassNote = BASS_PATTERNS[this.patternIndex % BASS_PATTERNS.length];

      // 旋律
      const melodyNote = melodyPattern[this.beatIndex % melodyPattern.length];
      if (melodyNote) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.value = getNoteFreq(melodyNote);
        
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(safeVolume(0.18), now + 0.015);
        gain.gain.exponentialRampToValueAtTime(safeVolume(0.08), now + 0.08);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.18);

        osc.connect(gain);
        gain.connect(masterGain);
        
        osc.start(now);
        osc.stop(now + 0.2);
      }

      // 和弦
      if (this.beatIndex % 2 === 0) {
        chordPattern.forEach(note => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          
          osc.type = 'sine';
          osc.frequency.value = getNoteFreq(note);
          
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(safeVolume(0.06), now + 0.04);
          gain.gain.linearRampToValueAtTime(safeVolume(0.04), now + 0.15);
          gain.gain.linearRampToValueAtTime(0.0001, now + 0.35);

          osc.connect(gain);
          gain.connect(masterGain);
          
          osc.start(now);
          osc.stop(now + 0.4);
        });
      }

      // 低音
      if (this.beatIndex % 4 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.value = getNoteFreq(bassNote);
        
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(safeVolume(0.1), now + 0.025);
        gain.gain.linearRampToValueAtTime(safeVolume(0.06), now + 0.2);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.4);

        osc.connect(gain);
        gain.connect(masterGain);
        
        osc.start(now);
        osc.stop(now + 0.45);
      }

      this.beatIndex++;
      if (this.beatIndex % 8 === 0) {
        this.patternIndex++;
      }
      if (this.patternIndex >= MELODY_PATTERNS.length) {
        this.patternIndex = 0;
        this.beatIndex = 0;
      }
    };

    playBeat();
    this.intervalId = setInterval(playBeat, 200);
  }
}
