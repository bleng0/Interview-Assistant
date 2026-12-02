import { test, expect, Page } from "@playwright/test";
import { assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

const FAKE_USER = {
  id: "fe1ed148-6dfe-44a0-acc3-aa470c7d1429",
  aud: "authenticated",
  role: "authenticated",
  email: "debug@maida.test",
  email_confirmed_at: "2026-12-01T00:00:00Z",
  user_metadata: { full_name: "Debug Candidate" },
  app_metadata: { provider: "email" },
  created_at: "2026-12-01T00:00:00Z",
};

const FAKE_SESSION = {
  access_token: "fake-jwt-access-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "fake-jwt-refresh-token",
  user: FAKE_USER,
};

async function setupMockSupabaseAuth(page: Page) {
  await page.route("**/auth/v1/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/token") || url.includes("/signup")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(FAKE_SESSION),
      });
      return;
    }
    if (url.includes("/user")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(FAKE_USER),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.addInitScript((session) => {
    for (const key of [
      "sb-qxturvqdhegvsegpxhtt-auth-token",
      "supabase.auth.token",
    ]) {
      window.localStorage.setItem(key, JSON.stringify(session));
    }
  }, FAKE_SESSION);
}

async function ensureSignedInAndStartSession(page: Page) {
  await page.goto("/");
  const signInBtn = page.getByRole("button", { name: /sign in|log in/i }).first();
  if (await signInBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await signInBtn.click();
    await page.locator('input[type="email"]').fill("debug@maida.test");
    await page.locator('input[type="password"]').fill("Password123!");
    await page.locator('button[type="submit"]').click();
  }

  await page.getByRole("button", { name: /^Practice$/i }).first().click();
  await page.getByText("Software Engineering", { exact: false }).first().click();
  await page
    .locator("textarea")
    .fill(
      "We are hiring a Senior Software Engineer skilled in distributed systems, Python, FastAPI, React, TypeScript, and problem solving."
    );
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: /Skip & Continue/i }).click();
}

function makeSubScores(val: number, aptVal?: number): Record<string, number> {
  const subs: Record<string, number> = {
    semantic_alignment: val,
    keyword_coverage: val,
    conceptual_depth: val,
    pace_optimality: val,
    filler_control: val,
    conciseness: val,
    grammar_accuracy: val,
    lexical_diversity: val,
    sentence_cadence: val,
    transition_flow: val,
    professional_register: val,
    pitch_expressiveness: val,
    vocal_projection: val,
    pause_cadence: val,
    verbal_decisiveness: val,
    eye_contact: val,
    posture_stability: val,
    facial_engagement: val,
    situation_framing: val,
    task_ownership: val,
    action_specificity: val,
    result_quantification: val,
  };
  if (aptVal !== undefined) {
    subs.move_optimality = aptVal;
    subs.planning_latency = aptVal;
    subs.rule_accuracy = aptVal;
    subs.backtrack_control = aptVal;
  }
  return subs;
}

test.describe("Debug Suite — Feature 1 & Feature 2 End-to-End Verification", () => {
  test("Feature 1: Every puzzle question text/keyword matches the exact mounted puzzle in AptitudeArena (all 5 puzzles)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await setupMockSupabaseAuth(page);

    const ALL_FIVE_PUZZLES = [
      {
        id: -102,
        question:
          "Interactive Constraint Planning (Tower of Hanoi): Transfer all disks to the target peg configuration without placing a larger disk on a smaller one.",
        ideal_answer: "Optimal moves.",
        category: "aptitude",
        domain: "general",
        difficulty: "easy",
        keywords: ["puzzle:tower_of_hanoi", "recursive"],
        time_limit_seconds: 180,
        expectedType: "tower_of_hanoi",
        expectedBoardSelector: '[data-testid="hanoi-stage"]',
        forbiddenSelector: '[data-testid="eight-puzzle-board"]',
      },
      {
        id: -101,
        question:
          "Interactive Spatial Search (8-Puzzle): Slide the numbered tiles into the Goal State in as few moves as possible.",
        ideal_answer: "Optimal moves.",
        category: "aptitude",
        domain: "general",
        difficulty: "easy",
        keywords: ["puzzle:eight_puzzle", "spatial"],
        time_limit_seconds: 180,
        expectedType: "eight_puzzle",
        expectedBoardSelector: '[data-testid="eight-puzzle-board"]',
        forbiddenSelector: '[data-testid="hanoi-stage"]',
      },
      {
        id: -103,
        question:
          "Interactive Deductive Logic (Geo-Sudoku): Fill the 4x4 grid so every row, column, and 2x2 box contains each geometric symbol once.",
        ideal_answer: "Unique symbols.",
        category: "aptitude",
        domain: "general",
        difficulty: "medium",
        keywords: ["puzzle:geo_sudoku", "deduction"],
        time_limit_seconds: 180,
        expectedType: "geo_sudoku",
        expectedBoardSelector: '[data-testid="geosudoku-grid"]',
        forbiddenSelector: '[data-testid="eight-puzzle-board"]',
      },
      {
        id: -104,
        question:
          "Interactive Network Pathfinding (Pipe Connect): Rotate conduit tiles to route flow from Source to Goal.",
        ideal_answer: "Minimal rotations.",
        category: "aptitude",
        domain: "general",
        difficulty: "medium",
        keywords: ["puzzle:pipe_connect", "pathfinding"],
        time_limit_seconds: 180,
        expectedType: "pipe_connect",
        expectedBoardSelector: '[data-testid="pipe-grid"]',
        forbiddenSelector: '[data-testid="eight-puzzle-board"]',
      },
      {
        id: -105,
        question:
          "Interactive Working Memory (Pattern Matrix): Memorize and recall the 3 progressive spatial sequences in exact order.",
        ideal_answer: "Exact recall.",
        category: "aptitude",
        domain: "general",
        difficulty: "easy",
        keywords: ["puzzle:pattern_memory", "memory"],
        time_limit_seconds: 180,
        expectedType: "pattern_memory",
        expectedBoardSelector: '[data-testid="memory-grid"]',
        forbiddenSelector: '[data-testid="eight-puzzle-board"]',
      },
    ];

    const submittedTelemetryTypes: string[] = [];

    await page.route("**/api/v1/dashboard/overview**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: { id: FAKE_USER.id, email: FAKE_USER.email },
          stats: {
            total_attempts: 0,
            total_sessions: 0,
            average_score: 0,
            best_score: 0,
            score_trend: "stable",
            practice_streak: 0,
            strengths: [],
            weaknesses: [],
          },
          recent_sessions: [],
          score_history: [],
          sub_score_averages: {},
          sub_score_deltas: {},
        }),
      });
    });

    await page.route("**/api/v1/sessions/create", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session_id: "sess-all-5-puzzles",
          // Simulate raw question objects (even if puzzle_type is omitted or present via keywords)
          questions: ALL_FIVE_PUZZLES.map(({ expectedType: _e, expectedBoardSelector: _b, forbiddenSelector: _f, ...rest }) => rest),
          total_questions: 5,
          domain: "software_engineering",
          category_distribution: { aptitude: 5 },
          difficulty_distribution: { easy: 3, medium: 2 },
        }),
      });
    });

    await page.route("**/api/v1/submit_aptitude", async (route) => {
      const body = route.request().postDataJSON();
      submittedTelemetryTypes.push(body.telemetry.puzzle_type);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          attempt_id: submittedTelemetryTypes.length,
          question_id: body.question_id,
          question_text: body.question_text,
          transcript: `[${String(body.telemetry.puzzle_type).toUpperCase()}] Attempted`,
          duration_seconds: 12,
          scores: {
            content: 85,
            delivery: 85,
            communication: 90,
            voice: 85,
            confidence: 90,
            structure: 88,
            final: 87,
            wpm: 0,
            filler_count: 0,
            grammar_errors: 0,
            relevance: 1,
            sub_scores: {
              move_optimality: 88,
              planning_latency: 85,
              rule_accuracy: 92,
              backtrack_control: 90,
              completion_completeness: 100,
              first_move_deliberation: 86,
              time_efficiency: 84,
              pace_steadiness: 90,
            },
          },
          feedback: {
            summary: "Great puzzle attempt.",
            tips: ["Keep planning ahead."],
          },
          keywords_found: [],
          keywords_missing: [],
          puzzle_metrics: body.telemetry,
        }),
      });
    });

    await page.route("**/api/v1/sessions/*/complete**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ session_id: "sess-all-5-puzzles", status: "completed" }),
      });
    });

    await ensureSignedInAndStartSession(page);

    for (let i = 0; i < ALL_FIVE_PUZZLES.length; i++) {
      const spec = ALL_FIVE_PUZZLES[i];
      await expect(page.getByText(spec.question, { exact: false }).first()).toBeVisible();
      await page.getByRole("button", { name: /Start Interactive Puzzle/i }).click();

      // Verify AptitudeArena mounts the EXACT matching puzzle board AND displays the matching question text
      await expect(
        page.locator(spec.expectedBoardSelector),
        `Question "${spec.question}" must mount ${spec.expectedBoardSelector}`
      ).toBeVisible({ timeout: 2500 });
      await expect(page.locator(spec.forbiddenSelector)).toHaveCount(0);
      await expect(page.locator('[data-testid="aptitude-arena"]')).toContainText(
        spec.question.slice(0, 35)
      );

      await assertFitsViewportWithoutClipping(page, '[data-testid="aptitude-arena"]', [
        '[data-testid="arena-question-text"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      await page.locator('[data-testid="puzzle-submit-btn"]').click();
      await expect.poll(() => submittedTelemetryTypes[i]).toBe(spec.expectedType);

      // FeedbackCard must render the 8-spoke cognitive EvaluationWebChart
      await expect(page.locator('[data-testid="evaluation-web-svg"]')).toBeVisible();

      if (i < ALL_FIVE_PUZZLES.length - 1) {
        await page.getByRole("button", { name: /Next Question/i }).click();
        await page.waitForTimeout(450);
      }
    }
  });

  test("Feature 2: Completing each session calls /complete, updates Radial Web, and shows +/- difference for latest completion ONLY", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await setupMockSupabaseAuth(page);

    const completedSessionIds: string[] = [];
    let nextSessionNum = 1;

    await page.route("**/api/v1/sessions/create", async (route) => {
      const sid = `sess-${nextSessionNum++}`;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session_id: sid,
          questions: [
            {
              id: -101,
              question: "Interactive Spatial Search (8-Puzzle): Slide tiles into Goal State.",
              ideal_answer: "Optimal moves.",
              category: "aptitude",
              question_type: "aptitude",
              puzzle_type: "eight_puzzle",
              puzzle_seed: 42,
              domain: "general",
              difficulty: "easy",
              keywords: ["puzzle:eight_puzzle"],
              time_limit_seconds: 180,
            },
          ],
          total_questions: 1,
          domain: "software_engineering",
        }),
      });
    });

    await page.route("**/api/v1/submit_aptitude", async (route) => {
      const body = route.request().postDataJSON();
      const score = body.session_id === "sess-1" ? 60 : body.session_id === "sess-2" ? 80 : 40;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          attempt_id: completedSessionIds.length + 1,
          question_id: body.question_id,
          question_text: body.question_text,
          transcript: `[EIGHT_PUZZLE] Score ${score}`,
          duration_seconds: 15,
          scores: {
            content: score,
            delivery: score,
            communication: score,
            voice: score,
            confidence: score,
            structure: score,
            final: score,
            wpm: 0,
            filler_count: 0,
            grammar_errors: 0,
            relevance: 1,
            sub_scores: makeSubScores(score, score),
          },
          feedback: { summary: "Done", tips: ["Tip"] },
          keywords_found: [],
          keywords_missing: [],
          puzzle_metrics: body.telemetry,
        }),
      });
    });

    await page.route("**/api/v1/sessions/*/complete**", async (route) => {
      const url = route.request().url();
      const match = url.match(/\/sessions\/([^/?]+)\/complete/);
      if (match) completedSessionIds.push(match[1]);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ session_id: match?.[1] || "unknown", status: "completed" }),
      });
    });

    await page.route("**/api/v1/dashboard/overview**", async (route) => {
      const count = completedSessionIds.length;
      if (count === 0) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            user: { id: FAKE_USER.id, email: FAKE_USER.email },
            stats: {
              total_attempts: 0,
              total_sessions: 0,
              average_score: 0,
              best_score: 0,
              score_trend: "stable",
              practice_streak: 0,
              strengths: [],
              weaknesses: [],
            },
            recent_sessions: [],
            score_history: [],
            sub_score_averages: {},
            sub_score_deltas: {},
            latest_completed_session_id: null,
          }),
        });
        return;
      }

      if (count === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            user: { id: FAKE_USER.id, email: FAKE_USER.email },
            stats: {
              total_attempts: 1,
              total_sessions: 1,
              average_score: 60,
              best_score: 60,
              score_trend: "stable",
              practice_streak: 1,
              strengths: [],
              weaknesses: [],
            },
            recent_sessions: [
              {
                id: "sess-1",
                domain: "software_engineering",
                status: "completed",
                total_questions: 1,
                completed_questions: 1,
                avg_score: 60,
                created_at: "2026-12-01T10:00:00Z",
              },
            ],
            score_history: [],
            sub_score_averages: makeSubScores(60, 60),
            previous_sub_score_averages: {},
            sub_score_deltas: {},
            latest_completed_session_id: "sess-1",
          }),
        });
        return;
      }

      if (count === 2) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            user: { id: FAKE_USER.id, email: FAKE_USER.email },
            stats: {
              total_attempts: 2,
              total_sessions: 2,
              average_score: 70,
              best_score: 80,
              score_trend: "improving",
              practice_streak: 1,
              strengths: [],
              weaknesses: [],
            },
            recent_sessions: [
              {
                id: "sess-2",
                domain: "software_engineering",
                status: "completed",
                total_questions: 1,
                completed_questions: 1,
                avg_score: 80,
                created_at: "2026-12-01T12:00:00Z",
              },
              {
                id: "sess-1",
                domain: "software_engineering",
                status: "completed",
                total_questions: 1,
                completed_questions: 1,
                avg_score: 60,
                created_at: "2026-12-01T10:00:00Z",
              },
            ],
            score_history: [],
            sub_score_averages: makeSubScores(70, 70),
            previous_sub_score_averages: makeSubScores(60, 60),
            sub_score_deltas: makeSubScores(10, 10),
            latest_completed_session_id: "sess-2",
          }),
        });
        return;
      }

      // count >= 3: S3 scored 40 -> cumulative drops from 70 to 60 (-10 delta for latest completion ONLY)
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: { id: FAKE_USER.id, email: FAKE_USER.email },
          stats: {
            total_attempts: 3,
            total_sessions: 3,
            average_score: 60,
            best_score: 80,
            score_trend: "declining",
            practice_streak: 1,
            strengths: [],
            weaknesses: [],
          },
          recent_sessions: [
            {
              id: "sess-3",
              domain: "software_engineering",
              status: "completed",
              total_questions: 1,
              completed_questions: 1,
              avg_score: 40,
              created_at: "2026-12-01T14:00:00Z",
            },
            {
              id: "sess-2",
              domain: "software_engineering",
              status: "completed",
              total_questions: 1,
              completed_questions: 1,
              avg_score: 80,
              created_at: "2026-12-01T12:00:00Z",
            },
            {
              id: "sess-1",
              domain: "software_engineering",
              status: "completed",
              total_questions: 1,
              completed_questions: 1,
              avg_score: 60,
              created_at: "2026-12-01T10:00:00Z",
            },
          ],
          score_history: [],
          sub_score_averages: makeSubScores(60, 60),
          previous_sub_score_averages: makeSubScores(70, 70),
          sub_score_deltas: makeSubScores(-10, -10),
          latest_completed_session_id: "sess-3",
        }),
      });
    });

    // --- Complete Session 1 (Baseline) ---
    await ensureSignedInAndStartSession(page);
    await page.getByRole("button", { name: /Start Interactive Puzzle/i }).click();
    await page.locator('[data-testid="puzzle-submit-btn"]').click();
    await page.getByRole("button", { name: /View Summary/i }).click();

    // Answering the final question and clicking View Summary MUST call POST /sessions/sess-1/complete!
    await expect.poll(() => completedSessionIds).toContain("sess-1");
    await expect(page.locator('[data-testid="evaluation-web-svg"]')).toBeVisible();
    // Baseline session (1st completion): zero +/- delta badges
    await expect(page.locator('[data-testid^="web-delta-"]')).toHaveCount(0);

    await page.getByRole("button", { name: /Back to Dashboard/i }).first().click();
    await expect(page.locator('[data-testid^="web-vertex-"]')).toHaveCount(26);
    await expect(page.locator('[data-testid^="web-delta-"]')).toHaveCount(0);

    // --- Complete Session 2 (+10.0 Shift) ---
    await ensureSignedInAndStartSession(page);
    await page.getByRole("button", { name: /Start Interactive Puzzle/i }).click();
    await page.locator('[data-testid="puzzle-submit-btn"]').click();
    await page.getByRole("button", { name: /View Summary/i }).click();

    await expect.poll(() => completedSessionIds).toContain("sess-2");
    await expect(page.locator('[data-testid="web-delta-semantic_alignment"]')).toContainText("+10");

    await page.getByRole("button", { name: /Back to Dashboard/i }).first().click();
    await expect(page.locator('[data-testid="web-delta-semantic_alignment"]')).toContainText("+10");
    await expect(page.locator('[data-testid="web-delta-move_optimality"]')).toContainText("+10");

    // --- Complete Session 3 (-10.0 Shift — Must Replace +10 with -10 for Latest Completion ONLY) ---
    await ensureSignedInAndStartSession(page);
    await page.getByRole("button", { name: /Start Interactive Puzzle/i }).click();
    await page.locator('[data-testid="puzzle-submit-btn"]').click();
    await page.getByRole("button", { name: /View Summary/i }).click();

    await expect.poll(() => completedSessionIds).toContain("sess-3");
    await expect(page.locator('[data-testid="web-delta-semantic_alignment"]')).toContainText("-10");

    await page.getByRole("button", { name: /Back to Dashboard/i }).first().click();
    await expect(page.locator('[data-testid="web-delta-semantic_alignment"]')).toContainText("-10");
    await expect(page.locator('[data-testid="web-delta-semantic_alignment"]')).not.toContainText("+10");

    // --- Historical Session Guard: Opening older completed session sess-2 in Summary MUST NOT show +/- deltas ---
    await page.route("**/api/v1/sessions?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sessions: [
            {
              id: "sess-3",
              domain: "software_engineering",
              session_name: "Latest Session 3",
              status: "completed",
              total_questions: 1,
              completed_questions: 1,
              avg_final_score: 40,
              created_at: "2026-12-01T14:00:00Z",
              completed_at: "2026-12-01T14:15:00Z",
            },
            {
              id: "sess-2",
              domain: "software_engineering",
              session_name: "Older Session 2",
              status: "completed",
              total_questions: 1,
              completed_questions: 1,
              avg_final_score: 80,
              created_at: "2026-12-01T12:00:00Z",
              completed_at: "2026-12-01T12:15:00Z",
            },
          ],
          total: 2,
          has_more: false,
        }),
      });
    });

    await page.route("**/api/v1/sessions/sess-2**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session: {
            id: "sess-2",
            domain: "software_engineering",
            session_name: "Older Session 2",
            status: "completed",
            questions: [
              {
                id: -101,
                question: "Interactive Spatial Search (8-Puzzle): Slide tiles into Goal State.",
                ideal_answer: "Optimal moves.",
                category: "aptitude",
                question_type: "aptitude",
                puzzle_type: "eight_puzzle",
              },
            ],
          },
          attempts: [
            {
              id: 2,
              question_id: null,
              question_order: 1,
              question_text: "Interactive Spatial Search (8-Puzzle): Slide tiles into Goal State.",
              transcript: "[EIGHT_PUZZLE] Score 80",
              audio_duration: 15,
              content_score: 80,
              delivery_score: 80,
              communication_score: 80,
              voice_score: 80,
              confidence_score: 80,
              structure_score: 80,
              final_score: 80,
              ml_scores: JSON.stringify({ sub_scores: makeSubScores(80, 80) }),
              llm_feedback: JSON.stringify({ summary: "Good", tips: ["Nice"] }),
            },
          ],
          completed_count: 1,
          skipped_count: 0,
        }),
      });
    });

    await page.getByRole("button", { name: /^History$/i }).click();
    await page.getByText("Older Session 2").click();
    await page.getByRole("button", { name: /View Summary/i }).click();
    await expect(page.locator('[data-testid="evaluation-web-svg"]')).toBeVisible();
    // Non-latest historical session summary MUST NOT show latest-completion +/- delta badges!
    await expect(page.locator('[data-testid^="web-delta-"]')).toHaveCount(0);
  });
});
