#!/usr/bin/env bash
# Copy the public site into dist/ for deployment. Only what is listed here is published;
# README, AGENTS, TODO, tools/ and editor files stay out. Add new top-level pages or
# folders to SITE when you create them.
#
# Cloudflare: build command `bash tools/build_site.sh`, deploy command `npx wrangler deploy`
# (wrangler.jsonc points the deploy at dist/).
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

# Drafts: a volume marked <a class="volume draft" href="../modules/<slug>/index.html"> in
# knowledge/index.html stays listed, but its module is not published and its link is removed.
# Locally (file:// or serving the repo root) drafts open as normal.
for slug in $(grep -o 'class="volume draft" href="\.\./modules/[^/"]*/' knowledge/index.html | sed 's#.*/modules/##; s#/$##'); do
  rm -rf "dist/modules/$slug"
  sed -i.bak "s#class=\"volume draft\" href=\"\.\./modules/$slug/index\.html\"#class=\"volume draft\"#" dist/knowledge/index.html
  rm dist/knowledge/index.html.bak
  echo "Draft withheld: modules/$slug"
done

echo "Built dist/: $(find dist -type f | wc -l | tr -d ' ') files"
