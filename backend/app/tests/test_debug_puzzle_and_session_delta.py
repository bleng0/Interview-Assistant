"""
Red-capable Debug & Regression Test Suite for:
1. Feature 1: Every aptitude question's text/keywords/ID matches the exact puzzle_type
   across QuestionScore.to_dict(), /sessions/create, /questions/smart, /questions/random,
   and /sessions/{session_id} (both DB-seeded and virtual fallback questions).
2. Feature 2: Completing an interview session excludes SKIPPED attempts, counts virtual
   aptitude attempts (question_id=None), updates the Dashboard 26-criterion radial web
   after every completed session, and computes +/- sub_score_deltas & category_deltas
   for the LATEST completed interview session ONLY.
"""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.services.intelligent_question_engine import (
    select_questions_intelligently,
)


EXPECTED_PUZZLE_MATCHES = [
    ("eight_puzzle", "8-Puzzle"),
    ("tower_of_hanoi", "Tower of Hanoi"),
    ("geo_sudoku", "Geo-Sudoku"),
    ("pipe_connect", "Pipe Connect"),
    ("pattern_memory", "Pattern"),
]


def _infer_expected_puzzle_from_text(text: str) -> str:
    lower = text.lower()
    if "tower of hanoi" in lower:
        return "tower_of_hanoi"
    if "geo-sudoku" in lower or "sudoku" in lower:
        return "geo_sudoku"
    if "pipe connect" in lower or "conduit" in lower:
        return "pipe_connect"
    if "pattern matrix" in lower or "pattern memory" in lower or "working memory" in lower:
        return "pattern_memory"
    if "8-puzzle" in lower or "eight puzzle" in lower or "sliding" in lower:
        return "eight_puzzle"
    raise AssertionError(f"Unrecognized aptitude question text: {text}")


@pytest.fixture
def authed_client():
    from app.main import app
    from app.services.auth_service import require_auth

    fake_user = {"id": "debug-user-1", "email": "debug@example.com", "full_name": "Debug User"}
    app.dependency_overrides[require_auth] = lambda: fake_user
    with TestClient(app) as c:
        yield c, fake_user
    app.dependency_overrides.pop(require_auth, None)


# ============================================================================
# FEATURE 1 DEBUG TESTS: Puzzle Question <-> Puzzle Type Exact Match
# ============================================================================


def test_feature1_question_score_to_dict_includes_matching_puzzle_type_for_all_5_puzzles():
    """Every aptitude QuestionScore serialized via .to_dict() MUST carry puzzle_type matching its question text."""
    db_aptitude_pool = [
        {
            "id": 501,
            "question": "Interactive Spatial Search (8-Puzzle): Slide numbered tiles to Goal State.",
            "ideal_answer": "Optimal moves.",
            "category": "aptitude",
            "domain": "general",
            "difficulty": "easy",
            "keywords": ["puzzle:eight_puzzle", "spatial"],
            "time_limit_seconds": 180,
        },
        {
            "id": 502,
            "question": "Interactive Constraint Planning (Tower of Hanoi): Transfer all disks to target peg.",
            "ideal_answer": "Optimal moves.",
            "category": "aptitude",
            "domain": "general",
            "difficulty": "medium",
            "keywords": ["puzzle:tower_of_hanoi", "recursive"],
            "time_limit_seconds": 180,
        },
        {
            "id": 503,
            "question": "Interactive Deductive Logic (Geo-Sudoku): Fill the 4x4 grid.",
            "ideal_answer": "Unique symbols.",
            "category": "aptitude",
            "domain": "general",
            "difficulty": "medium",
            "keywords": ["puzzle:geo_sudoku", "deduction"],
            "time_limit_seconds": 180,
        },
        {
            "id": 504,
            "question": "Interactive Network Pathfinding (Pipe Connect): Route flow from Source to Goal.",
            "ideal_answer": "Minimal rotations.",
            "category": "aptitude",
            "domain": "general",
            "difficulty": "medium",
            "keywords": ["puzzle:pipe_connect", "pathfinding"],
            "time_limit_seconds": 180,
        },
        {
            "id": 505,
            "question": "Interactive Working Memory (Pattern Matrix): Recall 3 progressive spatial sequences.",
            "ideal_answer": "Exact recall.",
            "category": "aptitude",
            "domain": "general",
            "difficulty": "hard",
            "keywords": ["puzzle:pattern_memory", "memory"],
            "time_limit_seconds": 180,
        },
    ]

    result = asyncio.run(
        select_questions_intelligently(
            all_questions=db_aptitude_pool,
            target_domain="software_engineering",
            num_questions=5,
            randomization_factor=0.0,
        )
    )
    serialized = [q.to_dict() for q in result.questions]
    seen_types = set()
    for q_dict in serialized:
        expected_type = _infer_expected_puzzle_from_text(q_dict["question"])
        assert q_dict.get("question_type") == "aptitude", f"Missing question_type on {q_dict}"
        assert q_dict.get("puzzle_type") == expected_type, (
            f"MISMATCH: Question '{q_dict['question']}' expected puzzle_type='{expected_type}', "
            f"got puzzle_type={q_dict.get('puzzle_type')!r}"
        )
        assert isinstance(q_dict.get("puzzle_seed"), int) and q_dict["puzzle_seed"] >= 100
        seen_types.add(q_dict["puzzle_type"])

    assert seen_types == {
        "eight_puzzle",
        "tower_of_hanoi",
        "geo_sudoku",
        "pipe_connect",
        "pattern_memory",
    }


def test_feature1_sessions_create_returns_matching_puzzle_type_on_virtual_and_db_questions(
    authed_client, monkeypatch
):
    """Reproduces the exact screenshot bug: /sessions/create returned Tower of Hanoi without puzzle_type."""
    client, user = authed_client

    verbal_only_questions = [
        {
            "id": i,
            "question": f"Explain software architecture concept #{i}.",
            "ideal_answer": "Detailed answer.",
            "category": "technical" if i % 2 == 0 else "behavioral",
            "domain": "software_engineering",
            "difficulty": "medium",
            "keywords": ["architecture"],
            "time_limit_seconds": 120,
        }
        for i in range(1, 9)
    ]

    monkeypatch.setattr("app.api.v1.get_all_questions", AsyncMock(return_value=verbal_only_questions))
    monkeypatch.setattr(
        "app.services.supabase_db.get_user_attempts", AsyncMock(return_value=[])
    )
    monkeypatch.setattr(
        "app.services.supabase_db.create_session",
        AsyncMock(return_value={"id": "sess-debug-101"}),
    )

    resp = client.post(
        "/api/v1/sessions/create",
        json={
            "user_id": user["id"],
            "domain": "software_engineering",
            "num_questions": 10,
        },
    )
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    aptitude_qs = [q for q in payload["questions"] if q.get("category") == "aptitude"]
    assert len(aptitude_qs) >= 2

    for q in aptitude_qs:
        expected_type = _infer_expected_puzzle_from_text(q["question"])
        assert q.get("question_type") == "aptitude"
        assert q.get("puzzle_type") == expected_type, (
            f"SCREENSHOT BUG REPRODUCED: /sessions/create returned '{q['question']}' "
            f"with puzzle_type={q.get('puzzle_type')!r} instead of '{expected_type}'!"
        )
        assert isinstance(q.get("puzzle_seed"), int)


def test_feature1_get_session_preserves_virtual_aptitude_questions_and_attempts(
    authed_client, monkeypatch
):
    """GET /api/v1/sessions/{id} must not drop virtual negative question IDs (-102) or attempts with question_id=None."""
    client, user = authed_client

    monkeypatch.setattr(
        "app.services.supabase_db.get_session_by_id",
        AsyncMock(
            return_value={
                "id": "sess-virtual-1",
                "user_id": user["id"],
                "domain": "software_engineering",
                "question_ids": [1, -102],
                "total_questions": 2,
            }
        ),
    )
    monkeypatch.setattr(
        "app.services.supabase_db.get_session_attempts",
        AsyncMock(
            return_value=[
                {
                    "id": 10,
                    "question_id": 1,
                    "question_order": 1,
                    "question_text": "Tell me about yourself.",
                    "transcript": "I am a software engineer...",
                    "final_score": 80.0,
                },
                {
                    "id": 11,
                    "question_id": None,  # Virtual aptitude ID coerced to None on DB insert
                    "question_order": 2,
                    "question_text": "Interactive Constraint Planning (Tower of Hanoi): Transfer all disks.",
                    "transcript": "[TOWER_OF_HANOI] Solved in 7 moves",
                    "final_score": 95.0,
                },
            ]
        ),
    )

    mock_sb = MagicMock()
    mock_sb.table.return_value.select.return_value.in_.return_value.execute.return_value = MagicMock(
        data=[
            {
                "id": 1,
                "question": "Tell me about yourself.",
                "ideal_answer": "Background.",
                "category": "behavioral",
                "domain": "general",
                "difficulty": "easy",
                "keywords": [],
            }
        ]
    )
    monkeypatch.setattr("app.models.supabase_client.get_supabase", lambda: mock_sb)

    resp = client.get("/api/v1/sessions/sess-virtual-1")
    assert resp.status_code == 200, resp.text
    body = resp.json()

    # Must retain BOTH attempts (including question_id=None virtual puzzle attempt!)
    assert len(body["attempts"]) == 2, f"Virtual aptitude attempt was dropped: {body['attempts']}"
    # Must reconstruct virtual question -102 with puzzle_type == 'tower_of_hanoi'
    qs = body["session"]["questions"]
    assert len(qs) == 2, f"Virtual aptitude question -102 was dropped from session.questions: {qs}"
    assert qs[1]["category"] == "aptitude"
    assert qs[1].get("puzzle_type") == "tower_of_hanoi"


# ============================================================================
# FEATURE 2 DEBUG TESTS: Session Completion, Radial Web Update & Latest-Only +/- Delta
# ============================================================================


def test_feature2_complete_session_excludes_skipped_and_counts_virtual_aptitude(monkeypatch):
    """Reproduces live log bug where 9 SKIPPED attempts + 1 score=30 puzzle gave avg_final_score=2.95 instead of 30.0."""
    from app.services import supabase_db

    attempts_in_db = [
        {
            "id": i,
            "question_id": i,
            "question_order": i,
            "transcript": "SKIPPED",
            "content_score": 0,
            "delivery_score": 0,
            "communication_score": 0,
            "voice_score": 0,
            "confidence_score": 0,
            "structure_score": 0,
            "final_score": 0,
        }
        for i in range(1, 9)
    ] + [
        {
            "id": 9,
            "question_id": None,  # Virtual aptitude question
            "question_order": 9,
            "transcript": "[TOWER_OF_HANOI] Solved in 7 moves",
            "content_score": 18.0,
            "delivery_score": 24.0,
            "communication_score": 100.0,
            "voice_score": 90.0,
            "confidence_score": 40.0,
            "structure_score": 50.0,
            "final_score": 29.5,
        },
        {
            "id": 10,
            "question_id": None,
            "question_order": 10,
            "transcript": "SKIPPED",
            "content_score": 0,
            "delivery_score": 0,
            "communication_score": 0,
            "voice_score": 0,
            "confidence_score": 0,
            "structure_score": 0,
            "final_score": 0,
        },
    ]

    captured_updates = {}

    async def fake_update_session(session_id, updates):
        captured_updates.update(updates)
        return {"id": session_id, **updates}

    monkeypatch.setattr(supabase_db, "get_supabase", lambda: MagicMock())
    monkeypatch.setattr(supabase_db, "get_session_attempts", AsyncMock(return_value=attempts_in_db))
    monkeypatch.setattr(
        supabase_db,
        "get_session_by_id",
        AsyncMock(return_value={"id": "sess-4544", "user_id": "u1", "total_questions": 10}),
    )
    monkeypatch.setattr(supabase_db, "update_session", fake_update_session)
    monkeypatch.setattr(supabase_db, "update_user_stats", AsyncMock())

    asyncio.run(supabase_db.complete_session("sess-4544"))

    assert captured_updates["avg_final_score"] == 29.5, (
        f"SKIPPED attempts polluted session avg_final_score: got {captured_updates['avg_final_score']} instead of 29.5"
    )
    assert captured_updates["completed_questions"] >= 1


def _make_attempt(
    attempt_id: int,
    session_id: str,
    created_at: str,
    base_score: float,
    aptitude_score: float | None = None,
    skipped: bool = False,
):
    if skipped:
        return {
            "id": attempt_id,
            "session_id": session_id,
            "question_id": attempt_id,
            "question_order": 1,
            "transcript": "SKIPPED",
            "content_score": 0,
            "delivery_score": 0,
            "communication_score": 0,
            "voice_score": 0,
            "confidence_score": 0,
            "structure_score": 0,
            "final_score": 0,
            "ml_scores": "{}",
            "created_at": created_at,
        }
    sub_scores = {
        "semantic_alignment": base_score,
        "keyword_coverage": base_score,
        "conceptual_depth": base_score,
        "pace_optimality": base_score,
        "filler_control": base_score,
        "conciseness": base_score,
        "grammar_accuracy": base_score,
        "lexical_diversity": base_score,
        "sentence_cadence": base_score,
        "transition_flow": base_score,
        "professional_register": base_score,
        "pitch_expressiveness": base_score,
        "vocal_projection": base_score,
        "pause_cadence": base_score,
        "verbal_decisiveness": base_score,
        "eye_contact": base_score,
        "posture_stability": base_score,
        "facial_engagement": base_score,
        "situation_framing": base_score,
        "task_ownership": base_score,
        "action_specificity": base_score,
        "result_quantification": base_score,
    }
    if aptitude_score is not None:
        sub_scores.update(
            {
                "move_optimality": aptitude_score,
                "planning_latency": aptitude_score,
                "rule_accuracy": aptitude_score,
                "backtrack_control": aptitude_score,
            }
        )
    return {
        "id": attempt_id,
        "session_id": session_id,
        "question_id": attempt_id,
        "question_order": 1,
        "transcript": "Valid answer",
        "content_score": base_score,
        "delivery_score": base_score,
        "communication_score": base_score,
        "voice_score": base_score,
        "confidence_score": base_score,
        "structure_score": base_score,
        "final_score": base_score,
        "ml_scores": json.dumps({"sub_scores": sub_scores}),
        "created_at": created_at,
    }


def test_feature2_dashboard_radial_web_updates_per_completion_and_shows_latest_delta_only(
    authed_client, monkeypatch
):
    """
    Verifies:
    1. After Session 1 completes: radial web = S1, sub_score_deltas == {} (no prior session).
    2. After Session 2 completes (+ SKIPPED rows + an uncompleted in_progress Session 99):
       - SKIPPED rows and uncompleted in_progress session attempts do NOT pollute radial web deltas.
       - Radial web updates to cumulative(S1, S2).
       - sub_score_deltas reflects ONLY Session 2's shift: cumulative(S1, S2) - cumulative(S1) = +10.0.
    3. After Session 3 completes (lower score 40.0):
       - Radial web updates to cumulative(S1, S2, S3) = 60.0.
       - sub_score_deltas reflects ONLY Session 3's shift: 60.0 - 70.0 = -10.0 (replaces S2's +10.0!).
       - latest_completed_session_id == 'sess-3'.
    """
    client, user = authed_client

    s1_completed = {
        "id": "sess-1",
        "domain": "software_engineering",
        "status": "completed",
        "total_questions": 2,
        "completed_questions": 2,
        "avg_final_score": 60.0,
        "created_at": "2026-12-01T10:00:00Z",
        "completed_at": "2026-12-01T10:15:00Z",
    }
    s2_completed = {
        "id": "sess-2",
        "domain": "software_engineering",
        "status": "completed",
        "total_questions": 3,
        "completed_questions": 2,
        "avg_final_score": 80.0,
        "created_at": "2026-12-01T12:00:00Z",
        "completed_at": "2026-12-01T12:15:00Z",
    }
    s3_completed = {
        "id": "sess-3",
        "domain": "software_engineering",
        "status": "completed",
        "total_questions": 2,
        "completed_questions": 2,
        "avg_final_score": 40.0,
        "created_at": "2026-12-01T14:00:00Z",
        "completed_at": "2026-12-01T14:15:00Z",
    }
    s99_in_progress = {
        "id": "sess-99",
        "domain": "software_engineering",
        "status": "in_progress",
        "total_questions": 5,
        "completed_questions": 1,
        "avg_final_score": 0.0,
        "created_at": "2026-12-01T15:00:00Z",
        "completed_at": None,
    }

    # --- Stage 1: Only S1 completed ---
    s1_attempts = [_make_attempt(1, "sess-1", "2026-12-01T10:05:00Z", 60.0, aptitude_score=70.0)]
    monkeypatch.setattr(
        "app.api.dashboard.get_dashboard_stats",
        AsyncMock(
            return_value={
                "total_attempts": 1,
                "total_sessions": 1,
                "average_score": 60.0,
                "best_score": 60.0,
                "score_trend": "stable",
                "practice_streak": 1,
                "strengths": [],
                "weaknesses": [],
                "recent_sessions": [s1_completed],
            }
        ),
    )
    monkeypatch.setattr("app.api.dashboard.get_user_attempts", AsyncMock(return_value=s1_attempts))

    r1 = client.get("/api/v1/dashboard/overview")
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["sub_score_averages"]["semantic_alignment"] == 60.0
    assert d1.get("latest_completed_session_id") == "sess-1"
    assert d1.get("sub_score_deltas") == {}

    # --- Stage 2: S1 + S2 completed (+ 2 SKIPPED rows + in_progress sess-99 attempt) ---
    s2_attempts = [
        _make_attempt(5, "sess-99", "2026-12-01T15:02:00Z", 10.0),  # Uncompleted session!
        _make_attempt(4, "sess-2", "2026-12-01T12:08:00Z", 0.0, skipped=True),
        _make_attempt(3, "sess-2", "2026-12-01T12:06:00Z", 0.0, skipped=True),
        _make_attempt(2, "sess-2", "2026-12-01T12:05:00Z", 80.0, aptitude_score=90.0),
        *s1_attempts,
    ]
    monkeypatch.setattr(
        "app.api.dashboard.get_dashboard_stats",
        AsyncMock(
            return_value={
                "total_attempts": 2,
                "total_sessions": 3,
                "average_score": 70.0,
                "best_score": 80.0,
                "score_trend": "improving",
                "practice_streak": 1,
                "strengths": [],
                "weaknesses": [],
                "recent_sessions": [s99_in_progress, s2_completed, s1_completed],
            }
        ),
    )
    monkeypatch.setattr("app.api.dashboard.get_user_attempts", AsyncMock(return_value=s2_attempts))

    r2 = client.get("/api/v1/dashboard/overview")
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2.get("latest_completed_session_id") == "sess-2"
    assert d2["sub_score_averages"]["semantic_alignment"] == 70.0
    assert d2["previous_sub_score_averages"]["semantic_alignment"] == 60.0
    assert d2["sub_score_deltas"]["semantic_alignment"] == 10.0
    assert d2["sub_score_deltas"]["move_optimality"] == 10.0

    # --- Stage 3: S3 completed with score=40.0 (must show ONLY S3's -10.0 delta, NOT S2's +10.0) ---
    s3_attempts = [
        _make_attempt(6, "sess-3", "2026-12-01T14:05:00Z", 40.0, aptitude_score=60.0),
        _make_attempt(2, "sess-2", "2026-12-01T12:05:00Z", 80.0, aptitude_score=90.0),
        *s1_attempts,
    ]
    monkeypatch.setattr(
        "app.api.dashboard.get_dashboard_stats",
        AsyncMock(
            return_value={
                "total_attempts": 3,
                "total_sessions": 3,
                "average_score": 60.0,
                "best_score": 80.0,
                "score_trend": "declining",
                "practice_streak": 1,
                "strengths": [],
                "weaknesses": [],
                "recent_sessions": [s3_completed, s2_completed, s1_completed],
            }
        ),
    )
    monkeypatch.setattr("app.api.dashboard.get_user_attempts", AsyncMock(return_value=s3_attempts))

    r3 = client.get("/api/v1/dashboard/overview")
    assert r3.status_code == 200
    d3 = r3.json()
    assert d3.get("latest_completed_session_id") == "sess-3"
    assert d3["sub_score_averages"]["semantic_alignment"] == 60.0
    assert d3["previous_sub_score_averages"]["semantic_alignment"] == 70.0
    assert d3["sub_score_deltas"]["semantic_alignment"] == -10.0
    assert d3["sub_score_deltas"]["move_optimality"] == -6.7


def test_feature2_first_time_aptitude_spokes_in_s2_do_not_emit_spurious_deltas(
    authed_client, monkeypatch
):
    """When S1 is verbal-only (22 keys) and S2 introduces aptitude (26 keys), aptitude keys must NOT emit deltas."""
    client, _ = authed_client
    s1 = {
        "id": "sess-v1",
        "domain": "software_engineering",
        "status": "completed",
        "total_questions": 1,
        "completed_questions": 1,
        "avg_final_score": 70.0,
        "created_at": "2026-12-01T10:00:00Z",
        "completed_at": "2026-12-01T10:10:00Z",
    }
    s2 = {
        "id": "sess-v2",
        "domain": "software_engineering",
        "status": "completed",
        "total_questions": 1,
        "completed_questions": 1,
        "avg_final_score": 85.0,
        "created_at": "2026-12-01T12:00:00Z",
        "completed_at": "2026-12-01T12:10:00Z",
    }
    attempts = [
        _make_attempt(2, "sess-v2", "2026-12-01T12:05:00Z", 80.0, aptitude_score=92.0),
        _make_attempt(1, "sess-v1", "2026-12-01T10:05:00Z", 70.0, aptitude_score=None),
    ]
    monkeypatch.setattr(
        "app.api.dashboard.get_dashboard_stats",
        AsyncMock(
            return_value={
                "total_attempts": 2,
                "total_sessions": 2,
                "average_score": 75.0,
                "best_score": 80.0,
                "score_trend": "improving",
                "practice_streak": 1,
                "strengths": [],
                "weaknesses": [],
                "recent_sessions": [s2, s1],
            }
        ),
    )
    monkeypatch.setattr("app.api.dashboard.get_user_attempts", AsyncMock(return_value=attempts))

    resp = client.get("/api/v1/dashboard/overview")
    assert resp.status_code == 200
    d = resp.json()
    assert d["sub_score_averages"]["move_optimality"] == 92.0
    assert "move_optimality" not in d["sub_score_deltas"]
    assert d["sub_score_deltas"]["semantic_alignment"] == 5.0
