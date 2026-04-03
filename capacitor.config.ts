import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.airport.tycoon',
  appName: '机场大亨',
  webDir: 'out',
  server: {
    // 开发模式下可以使用本地服务器
    // url: 'http://localhost:5000',
    cleartext: true,
  },
  android: {
    buildOptions: {
      // 发布版本
      releaseType: 'APK',
    },
    // 允许混合内容（地图瓦片需要）
    allowMixedContent: true,
  },
  plugins: {
    // SplashScreen 配置
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#1e3a5f',
      showSpinner: false,
    },
    // 状态栏配置
    StatusBar: {
      style: 'Dark',
      backgroundColor: '#1e3a5f',
    },
  },
};

export default config;
