#!/bin/bash

# === 設定參數 ===
SOURCE_DIR="$(pwd)"
BUILD_DIR="$SOURCE_DIR/dist"
RELEASE_DIR="../run-meetup-hub-release"
BRANCH="master"

echo "🚀 開始部署 run-meetup-hub-release ..."

# 更新 source 專案
echo "🔁 更新 release 專案..."
git pull origin main

# 安裝套件 
echo "📦 安裝 npm 套件..."
npm install || { echo "❌ npm install 失敗"; exit 1; }

# 清空 release 但保留 .htaccess 與 api/
find "$RELEASE_DIR" -mindepth 1 \
  ! -path "$RELEASE_DIR/api*" \
  ! -path "$RELEASE_DIR/.git*" \
  ! -name ".htaccess" \
  ! -name ".git" \
  -exec rm -rf {} +

# 清空 dist 再重新 build
rm -rf "$BUILD_DIR"/*
echo "🔧 Building..."
npm run build || { echo "❌ Build 失敗"; exit 1; }

# 複製新檔案到 release
echo "📂 複製 dist 到 release 專案..."
cp -R "$BUILD_DIR"/* "$RELEASE_DIR"/

# Commit 並 push ===
cd "$RELEASE_DIR"
git pull
git add .
COMMIT_MSG="release $(date '+%Y-%m-%d %H:%M:%S')"
git commit -m "$COMMIT_MSG" || echo "⚠️ 沒有檔案變更"
git push origin $BRANCH

echo "✅ 發佈完成！"
