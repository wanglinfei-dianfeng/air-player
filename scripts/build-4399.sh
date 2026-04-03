#!/bin/bash
# 4399小游戏静态导出构建脚本
# 用于生成可上传到4399平台的静态文件

set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
cd "${COZE_WORKSPACE_PATH}"

echo "=========================================="
echo "  4399小游戏静态导出构建"
echo "=========================================="

# 创建临时备份目录（放在项目根目录外，避免被编译）
BACKUP_DIR=".static_backup_temp"
mkdir -p "$BACKUP_DIR"

# 1. 备份不支持静态导出的文件
echo ""
echo "Step 1: 备份不支持静态导出的文件..."

# 备份 API Routes 目录
API_DIR="src/app/api"
if [ -d "$API_DIR" ]; then
  echo "  - 备份 $API_DIR"
  mv "$API_DIR" "$BACKUP_DIR/api"
fi

# 备份数据库相关文件
DB_DIR="src/storage/database"
if [ -d "$DB_DIR" ]; then
  echo "  - 备份 $DB_DIR"
  mv "$DB_DIR" "$BACKUP_DIR/database"
fi

# 备份服务端文件
SERVER_FILE="src/server.ts"
if [ -f "$SERVER_FILE" ]; then
  echo "  - 备份 $SERVER_FILE"
  mv "$SERVER_FILE" "$BACKUP_DIR/server.ts"
fi

# 2. 创建静态导出配置
echo ""
echo "Step 2: 创建静态导出配置..."

# 备份原配置
cp next.config.ts "$BACKUP_DIR/next.config.ts.backup"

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

# 3. 执行构建
echo ""
echo "Step 3: 执行静态导出构建..."
pnpm next build

# 4. 恢复原配置和文件
echo ""
echo "Step 4: 恢复原配置和文件..."

# 恢复 next.config.ts
mv "$BACKUP_DIR/next.config.ts.backup" next.config.ts

# 恢复 API Routes
if [ -d "$BACKUP_DIR/api" ]; then
  echo "  - 恢复 $API_DIR"
  mkdir -p src/app
  mv "$BACKUP_DIR/api" "$API_DIR"
fi

# 恢复数据库文件
if [ -d "$BACKUP_DIR/database" ]; then
  echo "  - 恢复 $DB_DIR"
  mkdir -p src/storage
  mv "$BACKUP_DIR/database" "$DB_DIR"
fi

# 恢复服务端文件
if [ -f "$BACKUP_DIR/server.ts" ]; then
  echo "  - 恢复 $SERVER_FILE"
  mv "$BACKUP_DIR/server.ts" "$SERVER_FILE"
fi

# 清理临时目录
rm -rf "$BACKUP_DIR"

# 5. 检查结果
echo ""
echo "=========================================="
echo "  构建结果"
echo "=========================================="

if [ -d "out" ] && [ -f "out/index.html" ]; then
  echo "✅ 静态导出成功！"
  echo ""
  echo "输出目录: out/"
  echo "入口文件: out/index.html"
  echo ""
  echo "文件列表:"
  ls -la out/ | head -20
  echo ""
  echo "请将 out/ 目录下的所有文件上传到4399小游戏平台。"
else
  echo "❌ 静态导出失败！"
  echo "未找到 out/index.html 文件"
  exit 1
fi

echo ""
echo "=========================================="
echo "  完成！"
echo "=========================================="
