#!/bin/bash
# APK 打包脚本

set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
cd "${COZE_WORKSPACE_PATH}"

echo "=========================================="
echo "  机场大亨 APK 打包工具"
echo "=========================================="

# 创建临时备份目录
BACKUP_DIR=".apk_backup_temp"
mkdir -p "$BACKUP_DIR"

# Step 1: 备份不支持静态导出的文件
echo ""
echo "Step 1: 备份服务端相关文件..."

# 备份 API Routes 目录
if [ -d "src/app/api" ]; then
  echo "  - 备份 src/app/api"
  mv src/app/api "$BACKUP_DIR/api"
fi

# 备份数据库相关文件
if [ -d "src/storage/database" ]; then
  echo "  - 备份 src/storage/database"
  mv src/storage/database "$BACKUP_DIR/database"
fi

# 备份服务端文件
if [ -f "src/server.ts" ]; then
  echo "  - 备份 src/server.ts"
  mv src/server.ts "$BACKUP_DIR/server.ts"
fi

# 备份 robots.ts（静态导出不支持动态路由）
if [ -f "src/app/robots.ts" ]; then
  echo "  - 备份 src/app/robots.ts"
  mv src/app/robots.ts "$BACKUP_DIR/robots.ts"
fi

# Step 2: 创建静态导出配置
echo ""
echo "Step 2: 创建静态导出配置..."
cp next.config.ts "$BACKUP_DIR/next.config.ts"

cat > next.config.ts << 'EOF'
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  images: {
    unoptimized: true,
  },
  trailingSlash: false,
};

export default nextConfig;
EOF

# Step 3: 执行构建
echo ""
echo "Step 3: 执行静态导出构建..."
pnpm next build

# Step 4: 恢复文件
echo ""
echo "Step 4: 恢复原文件..."
mv "$BACKUP_DIR/next.config.ts" next.config.ts

if [ -d "$BACKUP_DIR/api" ]; then
  mkdir -p src/app
  mv "$BACKUP_DIR/api" src/app/api
fi

if [ -d "$BACKUP_DIR/database" ]; then
  mkdir -p src/storage
  mv "$BACKUP_DIR/database" src/storage/database
fi

if [ -f "$BACKUP_DIR/server.ts" ]; then
  mv "$BACKUP_DIR/server.ts" src/server.ts
fi

if [ -f "$BACKUP_DIR/robots.ts" ]; then
  mv "$BACKUP_DIR/robots.ts" src/app/robots.ts
fi

# Step 5: 检查构建结果
if [ ! -d "out" ] || [ ! -f "out/index.html" ]; then
    echo "❌ 错误: 静态构建失败"
    rm -rf "$BACKUP_DIR"
    exit 1
fi

echo ""
echo "✅ 静态构建完成！"

# Step 6: 初始化 Android 平台
echo ""
echo "Step 5: 配置 Android 平台..."

if [ ! -d "android" ]; then
    echo "  - 初始化 Android 平台..."
    npx cap add android || {
        echo "❌ 添加 Android 平台失败"
        echo "请确保已安装: pnpm add -D @capacitor/cli @capacitor/core @capacitor/android"
        rm -rf "$BACKUP_DIR"
        exit 1
    }
else
    echo "  - Android 平台已存在"
fi

# 清理临时目录
rm -rf "$BACKUP_DIR"

# Step 7: 同步资源
echo ""
echo "Step 6: 同步资源到 Android..."
npx cap sync android

echo ""
echo "=========================================="
echo "  构建完成！"
echo "=========================================="
echo ""
echo "使用 Android Studio 构建 APK："
echo "  1. 打开 Android Studio"
echo "  2. Open Project → 选择 'android' 文件夹"
echo "  3. Build → Build APK(s)"
echo "  4. APK 位于: android/app/build/outputs/apk/debug/app-debug.apk"
echo ""
echo "=========================================="
