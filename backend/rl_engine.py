"""Tabular Q-Learning intervention engine with 5,000-episode synthetic pre-training."""

from __future__ import annotations

import json
import random
import uuid
from pathlib import Path
from typing import Any

from .config import DEFAULT_ALPHA, DEFAULT_EPSILON, DEFAULT_GAMMA, RL_ACTIONS
from .db_manager import DatabaseManager
from .rl_simulator import (
    build_state_vector as _build_state_vector,
    discretize_state,
    simulate_env_step,
    softmax_probs,
)


class InterventionRLAgent:
    """Recommends optimal student interventions and updates Q-values via Bellman equation."""

    def __init__(self, db: DatabaseManager, policy_path: Path) -> None:
        self.db = db
        self.policy_path = Path(policy_path)
        self.alpha = DEFAULT_ALPHA
        self.default_gamma = DEFAULT_GAMMA
        self.epsilon = DEFAULT_EPSILON
        self.episodes_trained = 0
        self.q_table: dict[str, list[float]] = {}
        self._load_or_pretrain()

    build_state_vector = staticmethod(_build_state_vector)
    discretize = staticmethod(discretize_state)

    def _get_q(self, key: str) -> list[float]:
        if key not in self.q_table:
            self.q_table[key] = [0.0, 0.0, 0.0, 0.0]
        return self.q_table[key]

    def pretrain(self, episodes: int = 5000) -> None:
        """Pre-train Q-table across synthetic student trajectories to avoid cold-start."""
        rng = random.Random(42)
        train_eps = 0.45
        for ep in range(episodes):
            state = [
                rng.uniform(0.35, 0.90),
                rng.uniform(0.45, 0.96),
                rng.uniform(0.15, 0.85),
                rng.uniform(0.35, 0.90),
                rng.uniform(0.10, 0.92),
            ]
            for step in range(3):
                key = discretize_state(state)
                q_vals = self._get_q(key)
                if ep < 800:
                    action = (ep + step) % 4
                elif rng.random() < train_eps:
                    action = rng.randint(0, 3)
                else:
                    action = max(range(4), key=lambda i: q_vals[i])
                next_state, _, _, reward = simulate_env_step(rng, state, action, "high")
                next_max = max(self._get_q(discretize_state(next_state)))
                q_vals[action] += self.alpha * (
                    reward + self.default_gamma * next_max - q_vals[action]
                )
                state = next_state
        self.episodes_trained = episodes
        self._save_policy()

    def _load_or_pretrain(self) -> None:
        if self.policy_path.exists():
            try:
                data = json.loads(self.policy_path.read_text(encoding="utf-8"))
                self.q_table = {k: [float(x) for x in v] for k, v in data["q_table"].items()}
                self.episodes_trained = int(data.get("episodes_trained", 5000))
                return
            except Exception:
                pass
        self.pretrain(5000)

    def _save_policy(self) -> None:
        self.policy_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "episodes_trained": self.episodes_trained,
            "alpha": self.alpha,
            "default_gamma": self.default_gamma,
            "epsilon": self.epsilon,
            "q_table": {k: [round(x, 4) for x in v] for k, v in self.q_table.items()},
        }
        self.policy_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def recommend(self, state_vec: list[float]) -> dict[str, Any]:
        """Return greedy best action, Q-values, and softmax action probabilities."""
        key = discretize_state(state_vec)
        q_vals = [round(v, 3) for v in self._get_q(key)]
        best_id = max(range(4), key=lambda i: q_vals[i])
        meta = RL_ACTIONS[best_id]
        return {
            "state_key": key,
            "state_vector": state_vec,
            "action_id": best_id,
            "action_label": meta["label"],
            "short_label": meta["short_label"],
            "expected_lift": meta["expected_lift"],
            "description": meta["description"],
            "q_values": q_vals,
            "action_probabilities": softmax_probs(q_vals),
            "epsilon": self.epsilon,
            "default_gamma": self.default_gamma,
        }

    def simulate_two_weeks(
        self,
        student_id: str,
        subject_id: str,
        state_vec: list[float],
        action_taken: int,
        gamma: float,
        compliance: str = "high",
    ) -> dict[str, Any]:
        """Evaluate +2 weeks simulated outcome, update Q(s,a), persist DB & policy."""
        rng = random.Random()
        key = discretize_state(state_vec)
        q_vals = self._get_q(key)
        q_before = [round(v, 3) for v in q_vals]
        baseline_marks = round(state_vec[0] * 100.0, 1)

        next_state, next_marks, next_quiz, reward = simulate_env_step(
            rng, state_vec, action_taken, compliance
        )
        next_max = max(self._get_q(discretize_state(next_state)))
        td_target = reward + gamma * next_max
        q_vals[action_taken] = round(
            q_vals[action_taken] + self.alpha * (td_target - q_vals[action_taken]), 4
        )
        q_after = [round(v, 3) for v in q_vals]
        self._save_policy()

        intervention_id = f"INT_{uuid.uuid4().hex[:10].upper()}"
        self.db.execute(
            "INSERT INTO rl_interventions (intervention_id, student_id, subject_id, state_vector, "
            "action_taken, q_values_json, discount_factor, baseline_score, followup_score, "
            "reward, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'evaluated')",
            (
                intervention_id, student_id, subject_id, json.dumps(state_vec),
                action_taken, json.dumps(q_after), gamma, baseline_marks, next_marks, reward,
            ),
        )
        return {
            "intervention_id": intervention_id,
            "state_key": key,
            "action_taken": action_taken,
            "action_label": RL_ACTIONS[action_taken]["label"],
            "gamma": gamma,
            "compliance": compliance,
            "baseline_marks": baseline_marks,
            "followup_marks": next_marks,
            "followup_quiz": next_quiz,
            "reward": reward,
            "action_cost": RL_ACTIONS[action_taken]["cost"],
            "q_before": q_before,
            "q_after": q_after,
            "action_probabilities": softmax_probs(q_after),
        }
