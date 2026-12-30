// Force-included when compiling the search. Abseil's hash maps iterate in a random order, which makes a search with a
// fixed seed unrepeatable; ordered maps do not.
#include "open_spiel/abseil-cpp/absl/container/btree_map.h"
#include "open_spiel/abseil-cpp/absl/container/flat_hash_map.h"
#define flat_hash_map btree_map
