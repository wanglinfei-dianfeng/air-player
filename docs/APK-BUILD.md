# 机场大亨 APK 打包指南

## 快速开始

### 1. 安装依赖

```bash
# 安装 Capacitor
pnpm add -D @capacitor/cli @capacitor/core @capacitor/android
```

### 2. 运行打包脚本

```bash
# Linux/Mac
./scripts/build-apk.sh

# Windows (Git Bash 或 WSL)
bash scripts/build-apk.sh
```

### 3. 使用 Android Studio 构建 APK

1. 打开 Android Studio
2. 选择 **Open an Existing Project**
3. 选择项目中的 `android` 文件夹
4. 等待 Gradle 同步完成
5. 点击 **Build > Build Bundle(s) / APK(s) > Build APK(s)**
6. APK 文件位于: `android/app/build/outputs/apk/debug/app-debug.apk`

## 前置要求

### 必须安装
- **Node.js** 18+ (推荐 20+)
- **Java JDK** 17+
- **Android Studio** (包含 Android SDK)
- **Gradle** (通常由 Android Studio 自动安装)

### 环境变量配置

确保以下环境变量已设置：

```bash
# Windows (系统环境变量)
JAVA_HOME=C:\Program Files\Java\jdk-17
ANDROID_HOME=C:\Users\你的用户名\AppData\Local\Android\Sdk

# Linux/Mac (添加到 ~/.bashrc 或 ~/.zshrc)
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools
```

## 手动构建步骤

如果脚本执行失败，可以手动执行以下步骤：

### Step 1: 静态导出

```bash
# 1. 临时移除不支持静态导出的文件
mv src/app/api src/app/api_backup
mv src/storage/database src/storage/database_backup
mv src/server.ts src/server.ts.backup

# 2. 修改 next.config.ts
# 添加 output: 'export'

# 3. 构建
pnpm build

# 4. 恢复文件
mv src/app/api_backup src/app/api
mv src/storage/database_backup src/storage/database
mv src/server.ts.backup src/server.ts
mv next.config.ts.backup next.config.ts  # 如果有备份
```

### Step 2: 初始化 Android

```bash
# 初始化 Capacitor（如果还没初始化）
npx cap init "机场大亨" "com.airport.tycoon"

# 添加 Android 平台
npx cap add android
```

### Step 3: 同步并构建

```bash
# 同步资源
npx cap sync android

# 打开 Android Studio
npx cap open android
```

## 常见问题

### Q: 构建时提示 "Cannot find module 'drizzle-orm'"
A: 运行 `./scripts/build-apk.sh` 脚本会自动处理这个问题。

### Q: Android Studio 找不到 SDK
A: 在 Android Studio 中打开 **File > Settings > Appearance & Behavior > System Settings > Android SDK**，设置 SDK 路径。

### Q: Gradle 同步失败
A: 
1. 检查 Java 版本是否为 JDK 17
2. 在 `android/build.gradle` 中修改 Gradle 版本

### Q: APK 安装后白屏
A: 检查 `capacitor.config.ts` 中的配置，确保 `webDir` 指向正确的目录。

## 发布到应用商店

如果要发布到 Google Play，需要：

1. 生成签名密钥：
```bash
keytool -genkey -v -keystore airport-tycoon.keystore -alias airport-tycoon -keyalg RSA -keysize 2048 -validity 10000
```

2. 在 `android/app/build.gradle` 中配置签名

3. 构建发布版本：
```bash
cd android && ./gradlew assembleRelease
```

## 替代方案：PWA

如果 APK 打包困难，可以考虑将游戏作为 PWA（渐进式 Web 应用）：

1. 用户通过浏览器访问
2. 点击"添加到主屏幕"
3. 即可像原生应用一样使用

PWA 优势：
- 无需审核
- 自动更新
- 跨平台支持
