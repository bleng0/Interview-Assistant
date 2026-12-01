from app.services.ml_engine import (
    VERBAL_SUB_CRITERIA_KEYS,
    compute_22_verbal_sub_scores,
    backfill_sub_scores_from_attempt,
    score_answer,
)


def test_compute_22_verbal_sub_scores_returns_all_clamped_keys():
    transcript = (
        "In my previous backend role, our API latency spiked by 40 percent. "
        "My task was to isolate the bottleneck within 24 hours. "
        "First, I profiled the PostgreSQL queries; furthermore, I implemented Redis caching "
        "and connection pooling. As a result, p95 latency dropped from 800ms to 120ms."
    )
    subs = compute_22_verbal_sub_scores(
        transcript=transcript,
        duration_seconds=22.0,
        ideal_answer="Describe debugging API latency using profiling, Redis caching, and measurable p95 reduction.",
        keywords=["latency", "postgresql", "redis", "caching"],
        time_limit_seconds=120,
        video_metrics={
            "eye_contact_percent": 84.0,
            "movement_stability": 91.0,
            "expression": "happy",
            "visual_confidence": 88.0,
        },
    )
    assert set(subs.keys()) == set(VERBAL_SUB_CRITERIA_KEYS)
    assert len(subs) == 22
    for key, val in subs.items():
        assert 0.0 <= val <= 100.0, f"{key} out of range: {val}"
    assert subs["eye_contact"] == 84.0
    assert subs["posture_stability"] == 91.0
    assert subs["situation_framing"] >= 70.0
    assert subs["result_quantification"] >= 80.0


def test_hedging_penalizes_verbal_decisiveness():
    hedged = "Um maybe I guess I sort of helped the team possibly fix a bug probably."
    confident = "I diagnosed the race condition, wrote a regression test, and deployed the fix."
    s_hedged = compute_22_verbal_sub_scores(hedged, 10.0, "Fix a bug.")
    s_conf = compute_22_verbal_sub_scores(confident, 10.0, "Fix a bug.")
    assert s_conf["verbal_decisiveness"] > s_hedged["verbal_decisiveness"] + 20.0


def test_backfill_sub_scores_from_legacy_attempt_has_no_nan():
    legacy_attempt = {
        "content_score": 80,
        "delivery_score": 75,
        "communication_score": 85,
        "voice_score": None,
        "confidence_score": 72,
        "structure_score": 65,
        "ml_scores": "{}",
    }
    subs = backfill_sub_scores_from_attempt(legacy_attempt)
    assert set(subs.keys()) == set(VERBAL_SUB_CRITERIA_KEYS)
    assert subs["semantic_alignment"] == 80.0
    assert subs["pitch_expressiveness"] == 70.0


def test_score_answer_includes_sub_scores():
    subs = compute_22_verbal_sub_scores(
        transcript="I led the migration to microservices and reduced latency by 30 percent.",
        duration_seconds=10.0,
        ideal_answer="Led microservices migration and reduced latency.",
        keywords=["microservices", "latency"],
        precomputed={"relevance": 0.82, "keyword_match_pct": 100.0},
    )
    assert len(subs) == 22
    assert subs["semantic_alignment"] == 82.0
    assert subs["keyword_coverage"] == 100.0
