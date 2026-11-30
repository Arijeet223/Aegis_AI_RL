"""Random Forest academic risk predictor with per-student driver explainability."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

import numpy as np
from sklearn.ensemble import RandomForestClassifier

from .db_manager import DatabaseManager

FEATURE_NAMES = [
    "latest_marks",
    "marks_slope_4wk",
    "attendance_pct",
    "weekly_study_hours",
    "quiz_avg",
    "assignment_completion",
]


class RiskPredictor:
    """Trains a RandomForestClassifier on longitudinal records and explains risk drivers."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.model = RandomForestClassifier(
            n_estimators=120,
            max_depth=5,
            min_samples_leaf=14,
            random_state=42,
            class_weight="balanced",
        )
        self.is_trained = False
        self.safe_baseline = np.array([78.0, 2.0, 88.0, 10.0, 78.0, 88.0], dtype=float)
        self.importances = {name: round(1.0 / len(FEATURE_NAMES), 3) for name in FEATURE_NAMES}

    @staticmethod
    def extract_features(records: list[dict[str, Any]]) -> np.ndarray:
        """Compute the 6D feature vector from chronological academic records."""
        if not records:
            return np.array([65.0, 0.0, 75.0, 6.0, 65.0, 75.0], dtype=float)
        latest = records[-1]
        anchor = records[max(0, len(records) - 4)]
        slope_4wk = float(latest["marks_obtained"]) - float(anchor["marks_obtained"])
        return np.array([
            float(latest["marks_obtained"]),
            slope_4wk,
            float(latest["attendance_pct"]),
            float(latest["weekly_study_hours"]),
            float(latest["quiz_avg"]),
            float(latest["assignment_completion"]),
        ], dtype=float)

    def train_from_db(self) -> dict[str, Any]:
        """Build longitudinal training windows from SQLite and fit Random Forest."""
        rows = self.db.fetch_all(
            "SELECT student_id, subject_id, recorded_at, marks_obtained, attendance_pct, "
            "weekly_study_hours, quiz_avg, assignment_completion "
            "FROM academic_records ORDER BY student_id, subject_id, recorded_at ASC"
        )
        grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
        for row in rows:
            grouped[(row["student_id"], row["subject_id"])].append(row)

        x_list: list[np.ndarray] = []
        y_list: list[int] = []
        for seq in grouped.values():
            if len(seq) < 5:
                continue
            for idx in range(3, len(seq) - 1):
                window = seq[: idx + 1]
                horizon = seq[min(len(seq) - 1, idx + 2)]
                cur_marks = float(window[-1]["marks_obtained"])
                fut_marks = float(horizon["marks_obtained"])
                fut_att = float(horizon["attendance_pct"])
                at_risk = (
                    1
                    if (
                        fut_marks < 50.0
                        or (cur_marks - fut_marks) > 15.0
                        or (fut_att < 64.0 and fut_marks < 60.0)
                    )
                    else 0
                )
                x_list.append(self.extract_features(window))
                y_list.append(at_risk)

        if len(x_list) < 10 or len(set(y_list)) < 2:
            self.is_trained = False
            return {"trained": False, "samples": len(x_list)}

        x_arr = np.vstack(x_list)
        y_arr = np.array(y_list, dtype=int)
        self.model.fit(x_arr, y_arr)
        self.is_trained = True

        safe_mask = y_arr == 0
        if np.any(safe_mask):
            self.safe_baseline = np.median(x_arr[safe_mask], axis=0)
        self.importances = {
            name: round(float(val), 4)
            for name, val in zip(FEATURE_NAMES, self.model.feature_importances_)
        }
        return {
            "trained": True,
            "samples": int(len(y_arr)),
            "positive_rate": round(float(np.mean(y_arr)), 3),
        }

    def predict(self, records: list[dict[str, Any]]) -> dict[str, Any]:
        """Predict risk score, tier, 4-week trend, and top 2 negative drivers."""
        vec = self.extract_features(records)
        if not self.is_trained:
            prob = float(np.clip((65.0 - vec[0]) / 45.0, 0.05, 0.95))
        else:
            prob = float(self.model.predict_proba(vec.reshape(1, -1))[0][1])

        tier = "High Risk" if prob >= 0.68 else ("Watchlist" if prob >= 0.32 else "Safe")
        drivers = self._explain_drivers(vec, prob)
        return {
            "risk_prob": round(prob, 4),
            "risk_pct": round(prob * 100.0, 1),
            "risk_tier": tier,
            "trend_4wk": round(float(vec[1]), 1),
            "features": {name: round(float(v), 2) for name, v in zip(FEATURE_NAMES, vec)},
            "top_drivers": drivers,
            "feature_importances": self.importances,
        }

    def _explain_drivers(self, vec: np.ndarray, base_prob: float) -> list[str]:
        """Measure local risk reduction when genuine deficits are restored to safe median."""
        impacts: list[tuple[float, str]] = []
        min_deficits = [72.0, -1.5, 78.0, 7.0, 70.0, 78.0]
        for idx, name in enumerate(FEATURE_NAMES):
            val = float(vec[idx])
            if name == "marks_slope_4wk":
                if val >= min_deficits[idx]:
                    continue
                shortfall = float(self.safe_baseline[idx] - val)
            else:
                if val >= min_deficits[idx] or val >= float(self.safe_baseline[idx]):
                    continue
                shortfall = float(self.safe_baseline[idx] - val)

            delta_prob = 0.0
            if self.is_trained:
                patched = vec.copy()
                patched[idx] = self.safe_baseline[idx]
                new_prob = float(self.model.predict_proba(patched.reshape(1, -1))[0][1])
                delta_prob = max(0.0, base_prob - new_prob)
            imp = self.importances.get(name, 0.15)
            score = delta_prob * 100.0 + imp * shortfall
            impacts.append((score, self._format_driver(name, val, shortfall)))

        impacts.sort(key=lambda item: item[0], reverse=True)
        if not impacts:
            return ["Consistent performance across marks and attendance"]
        return [item[1] for item in impacts[:2]]

    @staticmethod
    def _format_driver(name: str, val: float, shortfall: float) -> str:
        if name == "latest_marks":
            return f"Marks below safe benchmark ({val:.0f}%, -{shortfall:.0f} pts)"
        if name == "marks_slope_4wk":
            return f"4-week score decline ({val:+.1f} pts)"
        if name == "attendance_pct":
            return f"Attendance drop ({val:.0f}%, -{shortfall:.0f}% vs safe)"
        if name == "weekly_study_hours":
            return f"Low study cadence ({val:.1f} hrs/wk)"
        if name == "quiz_avg":
            return f"Weak quiz average ({val:.0f}%)"
        return f"Assignment gap ({val:.0f}% completed)"
