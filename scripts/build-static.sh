#!/bin/bash
# 4399小游戏 / APK 静态导出构建脚本

set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
cd "${COZE_WORKSPACE_PATH}"

echo "=========================================="
echo "  4399小游戏 / APK 静态导出构建"
echo "=========================================="

# 创建临时备份目录
BACKUP_DIR=".static_backup_temp"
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

rm -rf "$BACKUP_DIR"

# Step 5: 检查并输出结果
echo ""
echo "=========================================="
echo "  构建结果"
echo "=========================================="

if [ -d "out" ] && [ -f "out/index.html" ]; then
  echo ""
  echo "✅ 静态导出成功！"
  echo ""
  echo "📁 输出目录: out/"
  echo "📄 入口文件: out/index.html"
  echo ""
  echo "--- 上传到 4399 ---"
  echo "  将 out/ 目录下所有文件打包上传"
  echo ""
  echo "--- 打包 APK ---"
  echo "  继续执行: npx cap add android && npx cap sync android"
  echo ""
  
  echo "--- 文件统计 ---"
  echo "  总大小: $(du -sh out/ 2>/dev/null | cut -f1 || echo 'N/A')"
  echo "  文件数: $(find out/ -type f 2>/dev/null | wc -l)"
else
  echo "❌ 静态导出失败！"
  echo "未找到 out/index.html"
  exit 1
fi

echo "=========================================="
