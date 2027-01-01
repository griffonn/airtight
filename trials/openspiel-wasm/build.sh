#!/usr/bin/env bash
# Usage: build.sh <dir with the unpacked open_spiel 2.0.2 wheel> <build dir>. Needs an activated Emscripten SDK.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); src=$(cd "$1" && pwd); mkdir -p "$2"; out=$(cd "$2" && pwd)
flags="-O3 -std=c++17 -DNDEBUG -fexceptions -I$src -I$src/open_spiel/abseil-cpp -I$src/open_spiel/json/include -w"
os=$src/open_spiel; absl=$os/abseil-cpp/absl
{
  for f in spiel spiel_utils game_parameters observer policy spiel_bots algorithms/mcts algorithms/is_mcts utils/usage_logging utils/status; do echo "$os/$f.cc"; done
  find "$absl" -name '*.cc' | grep -vE '_test|test_|benchmark|_bench|mock|testing|/flags/|/log/|_win32|gaussian_distribution_gentables|print_hash_of|matchers'
  echo "$here/bridge.cc"
} > "$out/sources"
xargs -P "$(nproc)" -I{} bash -c 'o='"$out"'/$(echo "{}" | md5sum | cut -c1-12).o; [ "$o" -nt "{}" ] || em++ '"$flags"' $(case "{}" in */is_mcts.cc|*/bridge.cc) echo "-include '"$here"'/ordered_maps.h";; esac) -c "{}" -o "$o"' < "$out/sources"
em++ $flags "$out"/*.o -o "$out/search.mjs" -Wl,--gc-sections -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node \
  -sALLOW_MEMORY_GROWTH -sSTACK_SIZE=1MB -sEXPORTED_FUNCTIONS=_malloc,_free -sEXPORTED_RUNTIME_METHODS=HEAP32,HEAPF64
ls -l "$out"/search.*
