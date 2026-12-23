#!/usr/bin/env bash
# Commit data files and push them, also when another robot has pushed in the meantime.
# Usage: scripts/commit_data.sh "message" file [file ...]
set -u
msg="$1"; shift
git config user.name "epipulse-news-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -- "$@"
if git diff --cached --quiet; then echo "nothing new to save"; exit 0; fi
git commit -q -m "$msg"
for n in 1 2 3 4 5; do
  # in a rebase "theirs" is this commit: today's freshly collected data wins over an older copy
  if git pull -q --rebase -X theirs && git push -q; then echo "saved (try $n)"; exit 0; fi
  git rebase --abort 2>/dev/null || true
  echo "another robot was saving; trying again"
  sleep "${RETRY_SECONDS:-10}"
done
echo "::error::Could not save the new data after 5 tries"
exit 1
