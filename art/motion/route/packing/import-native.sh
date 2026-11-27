#!/bin/sh
set -eu
# Official editor only. This script cannot synthesize a native project itself.
: "${SPINE_EDITOR:?Set SPINE_EDITOR to the licensed Spine executable path}"
motion_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
"$SPINE_EDITOR" -u 4.2 -i "$motion_dir/packing_berth.json" -o "$motion_dir/packing_berth.spine" -r packing_berth
test -s "$motion_dir/packing_berth.spine"
printf '%s\n' 'Native project created by official editor. Open, verify images/keys, save and record actual editor version before ready.'
