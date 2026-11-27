#!/usr/bin/env bash
# Copy the public site into dist/ for deployment. Only what is listed here is published;
# README, AGENTS, TODO, tools/ and editor files stay out. Add new top-level pages or
# folders to SITE when you create them.
#
# Cloudflare Pages: build command `bash tools/build_site.sh`, output directory `dist`.
set -euo pipefail

cd "$(dirname "$0")/.."

SITE=(
  index.html
  404.html
  knowledge
  models
  about
  modules
  assets
)

rm -rf dist
mkdir dist
for item in "${SITE[@]}"; do
  cp -R "$item" dist/
done
find dist -name '.DS_Store' -delete

echo "Built dist/: $(find dist -type f | wc -l | tr -d ' ') files"
