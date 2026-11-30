"""Starter faculty reference notes written to disk for each core CSE subject."""

from __future__ import annotations

from pathlib import Path

STARTER_NOTES: dict[str, tuple[str, str]] = {
    "SUB_CS301": (
        "DBMS Normalization, Transactions & B+ Trees (Verified Faculty Note)",
        """Database Management Systems (CS301) - Core Exam & Concept Guide

1. Normalization Forms:
- 1NF requires atomic column values with no repeating groups.
- 2NF eliminates partial dependencies where a non-prime attribute depends on part of a composite candidate key.
- 3NF removes transitive dependencies: for every functional dependency X -> A, either X is a superkey or A is a prime attribute.
- BCNF (Boyce-Codd Normal Form) requires that for every non-trivial functional dependency X -> Y, X must be a superkey. Every BCNF relation is in 3NF, though not every 3NF relation is in BCNF.

2. ACID Transactions & Concurrency Control:
- Atomicity (all-or-nothing via undo logs), Consistency (integrity constraints hold), Isolation (serializability via Two-Phase Locking 2PL), Durability (redo write-ahead logging).
- Conflict serializability is checked using a precedence graph; an acyclic graph guarantees a serializable schedule.

3. Indexing & B+ Trees:
- B+ Trees keep all data pointers in leaf nodes linked sequentially, supporting fast range queries and balanced O(log_B N) lookups.""",
    ),
    "SUB_CS302": (
        "OS Scheduling, Deadlocks & Virtual Memory (Verified Faculty Note)",
        """Operating Systems (CS302) - Core Concept Summary

1. CPU Scheduling:
- Shortest Job First (SJF) minimizes average waiting time but risks starvation; Round Robin guarantees fairness via time quantum q.
- Multilevel Feedback Queues adapt priority dynamically based on CPU burst behavior.

2. Deadlocks (Coffman Conditions):
- Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait must all hold simultaneously for deadlock.
- Banker's Algorithm avoids deadlock by checking safe resource allocation sequences before granting requests.

3. Virtual Memory & Page Replacement:
- Demand paging triggers a page fault when a referenced page is not in physical frames.
- Belady's Anomaly can occur in FIFO replacement; LRU and Optimal algorithms are stack algorithms and never suffer Belady's anomaly.""",
    ),
    "SUB_CS303": (
        "Computer Networks TCP Congestion & Routing (Verified Faculty Note)",
        """Computer Networks (CS303) - Protocols & Routing Guide

1. TCP Reliability & Congestion Control:
- Three-way handshake (SYN, SYN-ACK, ACK) establishes sequence numbers.
- Slow Start doubles cwnd exponentially up to ssthresh; Congestion Avoidance increases cwnd linearly per RTT.
- Three duplicate ACKs trigger Fast Retransmit and Fast Recovery without dropping cwnd to 1 MSS.

2. IP Addressing & Routing Algorithms:
- CIDR eliminates classful waste using variable-length subnet masks.
- Distance Vector (Bellman-Ford, RIP) suffers count-to-infinity; Link State (Dijkstra, OSPF) floods topology LSAs for fast convergence.""",
    ),
    "SUB_CS304": (
        "DAA Dynamic Programming & Graph Algorithms (Verified Faculty Note)",
        """Design & Analysis of Algorithms (CS304) - Problem Patterns

1. Dynamic Programming Essentials:
- Optimal substructure and overlapping subproblems define DP applicability.
- 0/1 Knapsack runs in O(nW) pseudo-polynomial time; Longest Common Subsequence takes O(mn) time.

2. Graph Algorithms & Complexity:
- Dijkstra finds single-source shortest paths with non-negative weights in O((V + E) log V).
- Bellman-Ford handles negative edge weights and detects negative cycles in O(VE).
- Kruskal and Prim compute Minimum Spanning Trees greedily using cut property.""",
    ),
    "SUB_CS305": (
        "AI & ML Gradient Descent, Trees & Evaluation (Verified Faculty Note)",
        """Artificial Intelligence & Machine Learning (CS305) - Core Foundations

1. Supervised Learning & Optimization:
- Gradient Descent updates weights iteratively opposite the loss gradient using learning rate alpha.
- Regularization (L1 Lasso for sparsity, L2 Ridge for weight decay) curbs overfitting and high variance.

2. Ensemble Methods & Random Forests:
- Random Forests reduce variance through bootstrap aggregating (bagging) and random feature subsampling at each split.
- Cross-validation and ROC-AUC / F1-score are critical under class imbalance.""",
    ),
}


def write_starter_notes(target_dir: Path) -> dict[str, tuple[str, Path]]:
    """Persist starter faculty notes to disk and return {subject_id: (title, path)}."""
    target_dir.mkdir(parents=True, exist_ok=True)
    written: dict[str, tuple[str, Path]] = {}
    for subject_id, (title, body) in STARTER_NOTES.items():
        path = target_dir / f"{subject_id}_faculty_notes.txt"
        if not path.exists():
            path.write_text(body.strip() + "\n", encoding="utf-8")
        written[subject_id] = (title, path)
    return written
