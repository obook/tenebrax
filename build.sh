#!/usr/bin/env bash
# build.sh - Builds the .xpi of the Tenebrax Firefox extension
#
# Author: O. Booklage
# License: MIT
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SRC_DIR="$SCRIPT_DIR/src"
DIST_DIR="$SCRIPT_DIR/dist"

# Version read without grep -P (missing from BSD/busybox grep).
# The path is passed as an argument to avoid any interpolation in the Python code.
VERSION=$(python3 -c "import json, sys; print(json.load(open(sys.argv[1]))['version'])" "$SRC_DIR/manifest.json")
OUTPUT="$DIST_DIR/tenebrax-v${VERSION}.xpi"

# Tests run before the zip, so no .xpi is produced when they fail.
node "$SCRIPT_DIR/test.js"

mkdir -p "$DIST_DIR"

echo "Building tenebrax v${VERSION}..."

cd "$SRC_DIR"
zip -FS "$OUTPUT" manifest.json content.js icon.svg

echo "Done: $OUTPUT"
