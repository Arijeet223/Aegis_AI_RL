"""Gaussian bell-curve calculator for teacher class distribution charts."""

from __future__ import annotations

import math
from typing import Any

import numpy as np


def build_bell_curve(marks: list[float], roster: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute class mean, std, mu - 1.5*sigma tail cutoff, Gaussian PDF, and student nodes."""
    mean = float(np.mean(marks)) if marks else 65.0
    std = max(5.0, float(np.std(marks)) if marks else 12.0)
    tail_cutoff = round(mean - 1.5 * std, 1)

    def pdf(x: float) -> float:
        coeff = 1.0 / (std * math.sqrt(2.0 * math.pi))
        return coeff * math.exp(-0.5 * ((x - mean) / std) ** 2)

    curve = [
        {"score": x, "density": round(pdf(float(x)) * 100.0, 3)}
        for x in range(10, 101, 2)
    ]
    markers = [
        {
            "student_id": r["student_id"],
            "name": r["name"],
            "roll_no": r["roll_no"],
            "score": r["marks"],
            "density": round(pdf(r["marks"]) * 100.0, 3),
            "risk_tier": r["risk_tier"],
            "risk_pct": r["risk_pct"],
        }
        for r in roster
    ]
    return {
        "mean": round(mean, 1),
        "std": round(std, 1),
        "tail_cutoff": tail_cutoff,
        "curve": curve,
        "markers": markers,
    }
