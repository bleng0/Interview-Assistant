import asyncio
from unittest.mock import MagicMock

from app.services.ml_engine import APTITUDE_SUB_CRITERIA_KEYS, score_aptitude_attempt
from app.services.intelligent_question_engine import (
    ensure_minimum_aptitude_questions,
    select_questions_intelligently,
)


def test_score_aptitude_attempt_optimal_and_zero_move_guard():
    optimal = score_aptitude_attempt(
        {
            "puzzle_type": "eight_puzzle",
            "seed": 42,
            "difficulty": "easy",
            "solved": True,
            "completion_ratio": 1.0,
            "moves_taken": 12,
            "optimal_moves": 12,
            "duration_seconds": 25.0,
            "first_move_latency_ms": 3200,
            "rule_violations": 0,
            "state_revisits": 0,
            "resets_used": 0,
            "move_log": ["UP", "RIGHT"],
        },
        time_limit_seconds=180,
    )
    for k in APTITUDE_SUB_CRITERIA_KEYS:
        assert k in optimal["sub_scores"]
    assert optimal["sub_scores"]["move_optimality"] == 100.0
    assert optimal["sub_scores"]["rule_accuracy"] == 100.0
    assert optimal["final"] >= 90.0

    zero_move = score_aptitude_attempt(
        {
            "puzzle_type": "eight_puzzle",
            "seed": 42,
            "difficulty": "easy",
            "solved": False,
            "completion_ratio": 0.0,
            "moves_taken": 0,
            "optimal_moves": 12,
            "duration_seconds": 180.0,
            "first_move_latency_ms": 180000,
            "rule_violations": 0,
            "state_revisits": 0,
            "resets_used": 0,
            "move_log": [],
        },
        time_limit_seconds=180,
    )
    assert zero_move["sub_scores"]["move_optimality"] == 0.0
    assert zero_move["final"] <= 25.0


def test_every_domain_and_question_count_guarantees_at_least_one_aptitude_puzzle():
    verbal_pool = [
        {"id": i, "question": f"Q{i}", "ideal_answer": "A", "category": "behavioral", "domain": d}
        for i, d in enumerate(
            ["management", "software_engineering", "finance", "teaching", "sales"] * 4, start=1
        )
    ]
    for domain in ["management", "software_engineering", "finance", "teaching", "sales"]:
        for n in [1, 3, 5, 10]:
            result = asyncio.run(
                select_questions_intelligently(
                    all_questions=verbal_pool,
                    target_domain=domain,
                    num_questions=n,
                )
            )
            selected = result.questions
            apt_count = sum(1 for q in selected if q.category == "aptitude")
            assert apt_count >= 1, f"domain={domain}, n={n} had 0 aptitude questions"
            for q in selected:
                if q.category == "aptitude":
                    assert any(kw.startswith("puzzle:") for kw in q.keywords)


def test_create_attempt_coerces_virtual_negative_question_id_to_none(monkeypatch):
    from app.services import supabase_db

    inserted_payloads = []
    mock_table = MagicMock()
    mock_table.insert.side_effect = lambda payload: (
        inserted_payloads.append(payload)
        or MagicMock(execute=MagicMock(return_value=MagicMock(data=[{"id": 999}])))
    )
    mock_sb = MagicMock()
    mock_sb.table.return_value = mock_table
    monkeypatch.setattr(supabase_db, "get_supabase", lambda: mock_sb)

    asyncio.run(
        supabase_db.create_attempt(
            user_id="user-1",
            session_id="sess-1",
            question_id=-101,
            question_order=1,
            transcript="[EIGHT_PUZZLE] Solved",
            duration_seconds=20.0,
            scores={"content": 90, "delivery": 90, "communication": 90, "final": 90},
            question_text="8-Puzzle",
        )
    )
    assert len(inserted_payloads) == 1
    assert inserted_payloads[0]["question_id"] is None
