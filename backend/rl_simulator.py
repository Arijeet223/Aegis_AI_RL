"""Synthetic student response environment and state discretization for RL."""

from __future__ import annotations

import math
import random

from .config import RL_ACTIONS


def build_state_vector(features: dict[str, float], risk_prob: float) -> list[float]:
    """Normalize 5D state [marks, attendance, study_hours, quiz_avg, risk_prob]."""
    return [
        round(min(1.0, max(0.0, features.get("latest_marks", 60.0) / 100.0)), 4),
        round(min(1.0, max(0.0, features.get("attendance_pct", 75.0) / 100.0)), 4),
        round(min(1.0, max(0.0, features.get("weekly_study_hours", 6.0) / 15.0)), 4),
        round(min(1.0, max(0.0, features.get("quiz_avg", 60.0) / 100.0)), 4),
        round(min(1.0, max(0.0, risk_prob)), 4),
    ]


def discretize_state(state_vec: list[float]) -> str:
    """Map continuous 5D normalized state into one of 162 discrete Q-table bins."""
    m, a, h, q, r = state_vec
    mb = 0 if m < 0.52 else (1 if m < 0.72 else 2)
    ab = 0 if a < 0.70 else (1 if a < 0.85 else 2)
    hb = 0 if h < 0.42 else 1
    qb = 0 if q < 0.56 else (1 if q < 0.76 else 2)
    rb = 0 if r < 0.35 else (1 if r < 0.65 else 2)
    return f"{mb}_{ab}_{hb}_{qb}_{rb}"


def softmax_probs(q_vals: list[float], temp: float = 4.0) -> list[float]:
    """Convert Q-values to action probabilities via temperature-scaled softmax."""
    scaled = [v / temp for v in q_vals]
    m = max(scaled)
    exps = [math.exp(v - m) for v in scaled]
    total = sum(exps) or 1.0
    return [round(e / total, 4) for e in exps]


def simulate_env_step(
    rng: random.Random, state: list[float], action: int, compliance: str = "high"
) -> tuple[list[float], float, float, float]:
    """Simulate +2 week marks/quiz deltas and exact PRD reward for (state, action)."""
    comp_mult = {"high": 1.0, "medium": 0.6, "low": 0.2}.get(compliance, 1.0)
    marks, att, hrs, quiz, risk = (
        state[0] * 100.0,
        state[1] * 100.0,
        state[2] * 15.0,
        state[3] * 100.0,
        state[4],
    )
    noise = rng.uniform(-1.2, 1.5)
    if action == 0:
        d_marks = (8.5 if hrs < 7.0 else 5.0) * comp_mult + noise
        d_quiz = 6.0 * comp_mult + noise * 0.5
    elif action == 1:
        d_marks = (9.5 if quiz < 65.0 else 5.5) * comp_mult + noise
        d_quiz = (12.0 if quiz < 70.0 else 7.0) * comp_mult + noise * 0.5
    elif action == 2:
        d_marks = (9.0 if marks < 70.0 and att >= 68.0 else 5.2) * comp_mult + noise
        d_quiz = 8.0 * comp_mult + noise * 0.5
    else:
        d_marks = (15.5 if (risk >= 0.62 or att < 70.0) else 6.0) * comp_mult + noise
        d_quiz = (11.0 if risk >= 0.62 else 5.0) * comp_mult + noise * 0.5

    next_marks = min(99.0, max(15.0, marks + d_marks))
    next_quiz = min(99.0, max(15.0, quiz + d_quiz))
    cost = float(RL_ACTIONS[action]["cost"])
    reward = (next_marks - marks) * 1.5 + (next_quiz - quiz) - cost
    next_state = [
        round(next_marks / 100.0, 4),
        round(min(1.0, state[1] + (0.06 if action == 3 else 0.02) * comp_mult), 4),
        round(min(1.0, state[2] + (0.15 if action == 0 else 0.06) * comp_mult), 4),
        round(next_quiz / 100.0, 4),
        round(max(0.05, risk - max(0.0, d_marks) * 0.025), 4),
    ]
    return next_state, round(next_marks, 1), round(next_quiz, 1), round(reward, 3)
