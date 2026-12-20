#!/bin/bash
# Build the Bhagavad Gita site into docs/bhagwadgita/ and deploy.
# GitHub Pages serves master/docs, so the commit *is* the deploy.
# The hub pages (src/ -> docs/) are hand-copied and not touched here.
set -e
cd "$(dirname "$0")"

echo -e "\033[0;32mBuilding bhagwadgita…\033[0m"
(cd bhagwadgita && hugo --minify)

git add .
msg="rebuilding bhagwadgita `date`"
[ $# -eq 1 ] && msg="$1"
git commit -m "$msg"
git push origin master
