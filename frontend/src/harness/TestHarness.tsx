import React, { useState } from "react";
import EvaluationWebChart from "../components/EvaluationWebChart";
import EightPuzzleGame from "../components/aptitude/EightPuzzleGame";
import TowerOfHanoiGame from "../components/aptitude/TowerOfHanoiGame";
import GeoSudokuGame from "../components/aptitude/GeoSudokuGame";
import PipeConnectGame from "../components/aptitude/PipeConnectGame";
import PatternMemoryGame from "../components/aptitude/PatternMemoryGame";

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
      <output data-testid="harness-result" className="sr-only">
        {lastResult ? JSON.stringify(lastResult) : ""}
      </output>
    </div>
  );
};

export default TestHarness;
