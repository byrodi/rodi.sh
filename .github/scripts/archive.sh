#!/usr/bin/env bash
set -euo pipefail

# Git assigns the current time to a tree archive unless an mtime is specified.
export TZ=UTC
git archive --format=zip --mtime="$(git show -s --format=%cI HEAD)" \
  --output=rodi.sh-pages.zip HEAD:terminal . ':(exclude)tests' ':(exclude)tests/**'
unzip -tq rodi.sh-pages.zip
