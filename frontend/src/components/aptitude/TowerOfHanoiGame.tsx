import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, RotateCcw, Undo2 } from "lucide-react";
import {
  PegState,
  applyPegMove,
  generateTowerPuzzle,
  isGoalPegs,
} from "./towerOfHanoiEngine";
import { PuzzleComponentProps } from "./types";

const DISK_COLORS = [
  "bg-sky-500 border-sky-300",
  "bg-emerald-500 border-emerald-300",
  "bg-amber-500 border-amber-300",
  "bg-rose-500 border-rose-300",
];

export const TowerOfHanoiGame: React.FC<PuzzleComponentProps> = ({
  seed,
  difficulty,
  onComplete,
  onProgress,
  harnessMode = false,
}) => {
  const puzzle = useMemo(() => generateTowerPuzzle(seed, difficulty), [seed, difficulty]);
  const [pegs, setPegs] = useState<PegState>(puzzle.initialPegs);
  const [selectedPeg, setSelectedPeg] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<{ pegs: PegState; move: string }>>([]);
  const [ruleViolations, setRuleViolations] = useState(0);
  const [resetsUsed, setResetsUsed] = useState(0);
  const [stateRevisits, setStateRevisits] = useState(0);

  const visitedRef = useRef<Set<string>>(new Set());
  const startTimeRef = useRef<number>(Date.now());
  const firstMoveLatencyRef = useRef<number | null>(null);

  const solved = useMemo(() => isGoalPegs(pegs, puzzle.goalPegs), [pegs, puzzle.goalPegs]);

  useEffect(() => {
    setPegs(puzzle.initialPegs);
    setSelectedPeg(null);
    setHistory([]);
    setRuleViolations(0);
    setResetsUsed(0);
    setStateRevisits(0);
    visitedRef.current = new Set([JSON.stringify(puzzle.initialPegs)]);
    startTimeRef.current = Date.now();
    firstMoveLatencyRef.current = null;
  }, [puzzle]);

  useEffect(() => {
    onProgress?.(history.length, puzzle.optimalMoves);
  }, [history.length, puzzle.optimalMoves, onProgress]);

  const handlePegInteract = useCallback(
    (pegIdx: number) => {
      if (solved) return;
      if (selectedPeg === null) {
        if (pegs[pegIdx].length > 0) setSelectedPeg(pegIdx);
        return;
      }
      if (selectedPeg === pegIdx) {
        setSelectedPeg(null);
        return;
      }
      if (firstMoveLatencyRef.current === null) {
        firstMoveLatencyRef.current = Date.now() - startTimeRef.current;
      }
      const { nextPegs, moved } = applyPegMove(pegs, selectedPeg, pegIdx);
      setSelectedPeg(null);
      if (!moved) {
        setRuleViolations((v) => v + 1);
        return;
      }
      const key = JSON.stringify(nextPegs);
      if (visitedRef.current.has(key)) setStateRevisits((r) => r + 1);
      else visitedRef.current.add(key);

      setHistory((h) => [...h, { pegs, move: `${selectedPeg + 1}->${pegIdx + 1}` }]);
      setPegs(nextPegs);
    },
    [pegs, selectedPeg, solved]
  );

  const handleUndo = useCallback(() => {
    if (solved || history.length === 0) return;
    const prev = history[history.length - 1];
    setPegs(prev.pegs);
    setSelectedPeg(null);
    setHistory((h) => h.slice(0, -1));
  }, [history, solved]);

  const handleReset = useCallback(() => {
    setPegs(puzzle.initialPegs);
    setSelectedPeg(null);
    setHistory([]);
    setResetsUsed((r) => r + 1);
  }, [puzzle.initialPegs]);

  const handleSubmit = useCallback(() => {
    const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);
    onComplete({
      puzzle_type: "tower_of_hanoi",
      seed,
      difficulty,
      solved,
      completion_ratio: solved ? 1 : 0.3,
      moves_taken: history.length,
      optimal_moves: puzzle.optimalMoves,
      duration_seconds: Math.round(durationSeconds * 10) / 10,
      first_move_latency_ms: firstMoveLatencyRef.current ?? Math.round(durationSeconds * 1000),
      rule_violations: ruleViolations,
      state_revisits: stateRevisits,
      resets_used: resetsUsed,
      move_log: history.map((h) => h.move),
    });
  }, [difficulty, history, onComplete, puzzle.optimalMoves, resetsUsed, ruleViolations, seed, solved, stateRevisits]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "1") handlePegInteract(0);
      else if (e.key === "2") handlePegInteract(1);
      else if (e.key === "3") handlePegInteract(2);
      else if (e.key === "z" || e.key === "Z") handleUndo();
      else if (e.key === "r" || e.key === "R") handleReset();
      else if (e.key === "Enter" && solved) handleSubmit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePegInteract, handleReset, handleSubmit, handleUndo, solved]);

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-5xl grid grid-cols-12 gap-4 lg:gap-6 items-center">
        {/* Left: 3-Peg Stage */}
        <div className="col-span-8 flex flex-col items-center gap-3">
          <div
            data-testid="hanoi-stage"
            data-solution-moves={harnessMode ? JSON.stringify(puzzle.solutionMoves) : undefined}
            className="w-full h-[clamp(240px,42dvh,360px)] rounded-2xl border border-slate-700 bg-slate-900 p-4 grid grid-cols-3 gap-4 items-end"
          >
            {pegs.map((peg, pegIdx) => {
              const isSelected = selectedPeg === pegIdx;
              return (
                <button
                  key={pegIdx}
                  type="button"
                  data-testid={`hanoi-peg-${pegIdx}`}
                  onClick={() => handlePegInteract(pegIdx)}
                  className={`relative h-full rounded-xl border flex flex-col-reverse items-center justify-start pb-3 pt-6 transition ${
                    isSelected
                      ? "border-sky-400 bg-sky-950/30"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-600"
                  }`}
                >
                  <div className="w-2 h-[75%] bg-slate-700 rounded-full absolute bottom-3 pointer-events-none" />
                  <div className="w-[88%] h-2 bg-slate-700 rounded-full z-10" />
                  <div className="flex flex-col-reverse items-center gap-1.5 z-10 w-full mb-1">
                    {peg.map((disk) => {
                      const widthPct = 32 + disk * 14;
                      return (
                        <div
                          key={disk}
                          style={{ width: `${widthPct}%` }}
                          className={`h-6 rounded-md border text-[11px] font-bold text-white flex items-center justify-center shadow ${
                            DISK_COLORS[(disk - 1) % DISK_COLORS.length]
                          }`}
                        >
                          {disk}
                        </div>
                      );
                    })}
                  </div>
                  <span className="absolute top-2 text-[11px] font-semibold text-slate-400">
                    Peg {pegIdx + 1} (Key {pegIdx + 1})
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>Moves: <strong className="text-slate-100">{history.length}</strong> / Par {puzzle.optimalMoves}</span>
            <span>Violations: <strong data-testid="rule-violations" className="text-amber-400">{ruleViolations}</strong></span>
            {solved && (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Target Reached!
              </span>
            )}
          </div>
        </div>

        {/* Right: Target Preview + Controls */}
        <div className="col-span-4 flex flex-col gap-3">
          <div
            data-testid="hanoi-goal-preview"
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2"
          >
            <div className="text-xs font-semibold text-white">Target Peg Configuration</div>
            <div className="grid grid-cols-3 gap-2 h-24 items-end bg-slate-950 rounded-lg p-2 border border-slate-800">
              {puzzle.goalPegs.map((peg, idx) => (
                <div key={idx} className="flex flex-col-reverse items-center gap-1">
                  {peg.map((disk) => (
                    <div
                      key={disk}
                      style={{ width: `${32 + disk * 14}%` }}
                      className={`h-3 rounded-sm ${DISK_COLORS[(disk - 1) % DISK_COLORS.length]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Click pegs or press <kbd className="px-1 bg-slate-800 rounded">1</kbd> <kbd className="px-1 bg-slate-800 rounded">2</kbd> <kbd className="px-1 bg-slate-800 rounded">3</kbd>. Never place a larger disk on a smaller one.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={solved || history.length === 0}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              data-testid="puzzle-reset-btn"
              onClick={handleReset}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>

          <button
            type="button"
            data-testid="puzzle-submit-btn"
            onClick={handleSubmit}
            className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white shadow"
          >
            Submit Solution
          </button>
        </div>
      </div>
    </div>
  );
};

export default TowerOfHanoiGame;
