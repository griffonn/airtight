// Runs OpenSpiel's IS-MCTS on a game whose rules live in JavaScript. A state is a handle into a pool on the JavaScript side.
#include <emscripten.h>

#include "open_spiel/algorithms/is_mcts.h"
#include "open_spiel/algorithms/mcts.h"
#include "open_spiel/spiel.h"

// clang-format off
EM_JS(int, js_clone, (int s), { return Module.game.clone(s); });
EM_JS(void, js_free, (int s), { Module.game.free(s); });
EM_JS(int, js_resample, (int s, unsigned seed), { return Module.game.resample(s, seed); });
EM_JS(int, js_player, (int s), { return Module.game.player(s); });  // -1: game over
EM_JS(int, js_legal, (int s, int* out), { return Module.game.legal(s, HEAP32, out >> 2); });
EM_JS(void, js_apply, (int s, int action), { Module.game.apply(s, action); });
EM_JS(void, js_returns, (int s, double* out), { Module.game.returns(s, HEAPF64, out >> 3); });
EM_JS(void, js_rollout, (int s, unsigned seed, double* out), { Module.game.rollout(s, seed, HEAPF64, out >> 3); });
// 64 bits that are equal exactly when the player to act cannot tell two states of one search apart.
EM_JS(void, js_key, (int s, int* out), { Module.game.key(s, HEAP32, out >> 2); });
// clang-format on

namespace open_spiel {
namespace {

constexpr int kMaxActions = 1 << 16;
int action_buffer[kMaxActions];

class JsState : public State {
 public:
  JsState(std::shared_ptr<const Game> game, int handle) : State(game), handle_(handle) {}
  JsState(const JsState& other) : State(other), handle_(js_clone(other.handle_)) {}
  ~JsState() override { js_free(handle_); }

  int handle() const { return handle_; }
  Player CurrentPlayer() const override {
    const int player = js_player(handle_);
    return player < 0 ? kTerminalPlayerId : player;
  }
  std::vector<Action> LegalActions() const override {
    const int n = js_legal(handle_, action_buffer);
    return std::vector<Action>(action_buffer, action_buffer + n);
  }
  std::string ActionToString(Player, Action action) const override { return std::to_string(action); }
  std::string ToString() const override { return "js state"; }
  bool IsTerminal() const override { return js_player(handle_) < 0; }
  std::vector<double> Returns() const override {
    std::vector<double> out(num_players_);
    js_returns(handle_, out.data());
    return out;
  }
  std::string InformationStateString(Player) const override {
    int key[2];
    js_key(handle_, key);
    return std::string(reinterpret_cast<char*>(key), sizeof(key));
  }
  std::unique_ptr<State> Clone() const override { return std::make_unique<JsState>(*this); }
  std::unique_ptr<State> ResampleFromInfostate(int, std::function<double()> rng) const override {
    return std::make_unique<JsState>(game_, js_resample(handle_, static_cast<unsigned>(rng() * 4294967296.0)));
  }

 protected:
  void DoApplyAction(Action action) override { js_apply(handle_, static_cast<int>(action)); }

 private:
  int handle_;
};

GameType Type() {
  GameType t;
  t.short_name = t.long_name = "js";
  t.dynamics = GameType::Dynamics::kSequential;
  t.chance_mode = GameType::ChanceMode::kSampledStochastic;
  t.information = GameType::Information::kImperfectInformation;
  t.utility = GameType::Utility::kGeneralSum;
  t.reward_model = GameType::RewardModel::kTerminal;
  t.max_num_players = 4;
  t.min_num_players = 2;
  t.provides_information_state_string = true;
  t.provides_information_state_tensor = false;
  t.provides_observation_string = false;
  t.provides_observation_tensor = false;
  return t;
}

class JsGame : public Game {
 public:
  explicit JsGame(int players) : Game(Type(), {}), players_(players) {}
  int NumDistinctActions() const override { return 1 << 30; }
  std::unique_ptr<State> NewInitialState() const override { SpielFatalError("States come from JavaScript"); }
  int NumPlayers() const override { return players_; }
  double MinUtility() const override { return -1; }
  double MaxUtility() const override { return 1; }
  int MaxGameLength() const override { return 10000; }

 private:
  int players_;
};

// Playouts done entirely in JavaScript: one call instead of several per move.
class JsRollout : public algorithms::Evaluator {
 public:
  JsRollout(int players, int seed) : players_(players), rng_(seed) {}
  std::vector<double> Evaluate(const State& state) override {
    std::vector<double> out(players_);
    js_rollout(static_cast<const JsState&>(state).handle(), rng_(), out.data());
    return out;
  }
  ActionsAndProbs Prior(const State&) override { SpielFatalError("unused"); }

 private:
  int players_;
  std::mt19937 rng_;
};

}  // namespace

// Searches from a state (which it takes over) and writes each action and its share of the visits. Returns their number.
extern "C" EMSCRIPTEN_KEEPALIVE int search(int handle, int players, int simulations, double c, int seed,
                                           int plain_rollouts, int* actions, double* shares) {
  auto game = std::make_shared<JsGame>(players);
  JsState root(game, handle);
  std::shared_ptr<algorithms::Evaluator> evaluator;
  if (plain_rollouts) evaluator = std::make_shared<algorithms::RandomRolloutEvaluator>(1, seed);
  else evaluator = std::make_shared<JsRollout>(players, seed);
  algorithms::ISMCTSBot bot(seed, evaluator, c, simulations);
  int n = 0;
  for (const auto& [action, share] : bot.GetPolicy(root)) {
    actions[n] = static_cast<int>(action);
    shares[n++] = share;
  }
  return n;
}

}  // namespace open_spiel
