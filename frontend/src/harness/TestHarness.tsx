import React, { useState } from "react";
import EvaluationWebChart from "../components/EvaluationWebChart";
import EightPuzzleGame from "../components/aptitude/EightPuzzleGame";
import TowerOfHanoiGame from "../components/aptitude/TowerOfHanoiGame";
import GeoSudokuGame from "../components/aptitude/GeoSudokuGame";
import PipeConnectGame from "../components/aptitude/PipeConnectGame";
import PatternMemoryGame from "../components/aptitude/PatternMemoryGame";
import AptitudeArena from "../components/aptitude/AptitudeArena";
import { AudioFeedbackResponse } from "../api/apiClient";

declare global {
  interface Window {
    __HARNESS_LAST_RESULT__?: unknown;
  }
}

export const TestHarness: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const harness = params.get("harness") || "ping";
  const mode = params.get("mode") || "26";
  const seed = Number(params.get("seed") || "42");
  const flashMs = Number(params.get("flashMs") || "600");
  const difficulty = (params.get("difficulty") as "easy" | "medium" | "hard") || "easy";
  const [lastResult, setLastResult] = useState<unknown>(null);
  const [flowStage, setFlowStage] = useState<"arena" | "feedback" | "summary">("arena");
  const [flowFeedback, setFlowFeedback] = useState<AudioFeedbackResponse | null>(null);

  const reportResult = (res: unknown) => {
    window.__HARNESS_LAST_RESULT__ = res;
    setLastResult(res);
  };

  // Suppress unused warnings until puzzle harnesses are wired in Tasks 3-8
  void seed;
  void difficulty;
  void reportResult;

  return (
    <div
      data-testid="harness-root"
      className="min-h-screen h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4"
    >
      {harness === "ping" && (
        <div data-testid="harness-ready" className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-4 text-sm">
          MAIDA TestHarness Ready (seed={seed}, difficulty={difficulty})
        </div>
      )}
      {harness === "web-chart" && (
        <div className="w-full max-w-4xl rounded-xl border border-slate-800 bg-slate-900/90 p-4">
          <EvaluationWebChart
            variant={mode === "legacy" ? "verbal" : "combined"}
            scores={{ content: 82, delivery: 76, communication: 84, voice: 71, confidence: 79, structure: 85, final: 80 }}
            subScores={mode === "legacy" ? {} : { result_quantification: 92, move_optimality: 88 }}
          />
        </div>
      )}
      {harness === "eight-puzzle" && (
        <EightPuzzleGame seed={seed} difficulty={difficulty} onComplete={reportResult} harnessMode />
      )}
      {harness === "tower-of-hanoi" && (
        <TowerOfHanoiGame seed={seed} difficulty={difficulty} onComplete={reportResult} harnessMode />
      )}
      {harness === "geo-sudoku" && (
        <GeoSudokuGame seed={seed} difficulty={difficulty} onComplete={reportResult} harnessMode />
      )}
      {harness === "pipe-connect" && (
        <PipeConnectGame seed={seed} difficulty={difficulty} onComplete={reportResult} harnessMode />
      )}
      {harness === "pattern-memory" && (
        <PatternMemoryGame
          seed={seed}
          difficulty={difficulty}
          onComplete={reportResult}
          flashStepMs={flashMs}
          harnessMode
        />
      )}
      {harness === "interview-flow" && (
        <div className="w-full h-full flex flex-col items-center justify-center">
          <span data-testid="flow-stage" className="sr-only">{flowStage}</span>
          {flowStage === "arena" && (
            <AptitudeArena
              question={{
                id: -101,
                question: "Interactive Spatial Search (8-Puzzle)",
                ideal_answer: "Solve in minimal moves",
                category: "aptitude",
                question_type: "aptitude",
                puzzle_type: "eight_puzzle",
                puzzle_seed: seed,
                difficulty,
                time_limit_seconds: 180,
              }}
              questionIndex={0}
              totalQuestions={2}
              userId="test-user"
              sessionId="test-session"
              domain="general"
              harnessMode
              onComplete={(fb) => {
                setFlowFeedback(fb);
                setFlowStage("feedback");
              }}
              onSkip={() => setFlowStage("summary")}
              onBack={() => setFlowStage("arena")}
            />
          )}
          {flowStage === "feedback" && flowFeedback && (
            <div className="w-full max-w-4xl rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
              <EvaluationWebChart
                variant="aptitude"
                scores={flowFeedback.scores as unknown as Record<string, number>}
                subScores={flowFeedback.scores.sub_scores}
              />
              <button
                type="button"
                data-testid="flow-to-summary-btn"
                onClick={() => setFlowStage("summary")}
                className="px-4 py-2 rounded-lg bg-sky-600 text-xs font-semibold text-white"
              >
                Continue to Summary
              </button>
            </div>
          )}
          {flowStage === "summary" && (
            <div className="w-full max-w-4xl rounded-xl border border-slate-800 bg-slate-900 p-4">
              <EvaluationWebChart
                variant="combined"
                scores={{ content: 84, delivery: 80, communication: 82, voice: 78, confidence: 85, structure: 86, final: 83 }}
                subScores={{ ...(flowFeedback?.scores.sub_scores || {}), move_optimality: 95 }}
              />
            </div>
          )}
        </div>
      )}
      <output data-testid="harness-result" className="sr-only">
        {lastResult ? JSON.stringify(lastResult) : ""}
      </output>
    </div>
  );
};

export default TestHarness;
