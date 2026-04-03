// 格式化金币数字
// K = 千（10³）
// M = 百万（10⁶）
// B / b = 十亿（10⁹）
// T = 万亿（10¹²）
// Qa / aa = 千万亿（10¹⁵）
// Qi / bb = 亿亿（10¹⁸）
// Sx = 10²¹
// Sp = 10²⁴

export function formatMoney(value: number): string {
  if (value < 0) {
    return '-' + formatMoney(-value);
  }
  
  if (value < 1000) {
    return Math.floor(value).toString();
  }
  
  const absValue = Math.abs(value);
  
  if (absValue < 1e6) {
    // 千 (K)
    const k = value / 1e3;
    return k < 10 ? k.toFixed(1) + 'K' : Math.floor(k) + 'K';
  }
  
  if (absValue < 1e9) {
    // 百万 (M)
    const m = value / 1e6;
    return m < 10 ? m.toFixed(1) + 'M' : Math.floor(m) + 'M';
  }
  
  if (absValue < 1e12) {
    // 十亿 (B)
    const b = value / 1e9;
    return b < 10 ? b.toFixed(1) + 'B' : Math.floor(b) + 'B';
  }
  
  if (absValue < 1e15) {
    // 万亿 (T)
    const t = value / 1e12;
    return t < 10 ? t.toFixed(1) + 'T' : Math.floor(t) + 'T';
  }
  
  if (absValue < 1e18) {
    // 千万亿 (Qa)
    const qa = value / 1e15;
    return qa < 10 ? qa.toFixed(1) + 'Qa' : Math.floor(qa) + 'Qa';
  }
  
  if (absValue < 1e21) {
    // 亿亿 (Qi)
    const qi = value / 1e18;
    return qi < 10 ? qi.toFixed(1) + 'Qi' : Math.floor(qi) + 'Qi';
  }
  
  if (absValue < 1e24) {
    // 10²¹ (Sx)
    const sx = value / 1e21;
    return sx < 10 ? sx.toFixed(1) + 'Sx' : Math.floor(sx) + 'Sx';
  }
  
  // 10²⁴ (Sp)
  const sp = value / 1e24;
  return sp < 10 ? sp.toFixed(1) + 'Sp' : Math.floor(sp) + 'Sp';
}

// 格式化金币数字（带完整提示）
export function formatMoneyWithTip(value: number): { short: string; full: string } {
  return {
    short: formatMoney(value),
    full: Math.floor(value).toLocaleString(),
  };
}
