import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Eye, Brain } from "lucide-react";
import { generatePatternRounds } from "./patternMemoryEngine";
import { PuzzleComponentProps } from "./types";

export interface PatternMemoryGameProps extends PuzzleComponentProps {
  flashStepMs?: number;
}

export const PatternMemoryGame: React.FC<PatternMemoryGameProps> = ({
  seed,
  difficulty,
  onComplete,
  onProgress,
  harnessMode = false,
  flashStepMs = 600,
}) => {
  const puzzle = useMemo(() => generatePatternRounds(seed, difficulty), [seed, difficulty]);
  const totalTargets = useMemo(
    () => puzzle.rounds.reduce((acc, r) => acc + r.length, 0),
    [puzzle.rounds]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<"watch" | "recall" | "done">("watch");
  const [activeFlashCell, setActiveFlashCell] = useState<number | null>(null);
  const [recallStep, setRecallStep] = useState(0);
  const [movesTaken, setMovesTaken] = useState(0);
  const [ruleViolations, setRuleViolations] = useState(0);
  const [moveLog, setMoveLog] = useState<string[]>([]);

  const startTimeRef = useRef<number>(Date.now());
  const firstMoveLatencyRef = useRef<number | null>(null);

  useEffect(() => {
    setRoundIdx(0);
    setPhase("watch");
    setActiveFlashCell(null);
    setRecallStep(0);
    setMovesTaken(0);
    setRuleViolations(0);
    setMoveLog([]);
    startTimeRef.current = Date.now();
    firstMoveLatencyRef.current = null;
  }, [puzzle]);

  // Flash sequence for current round
  useEffect(() => {
    if (phase !== "watch") return;
    const seq = puzzle.rounds[roundIdx] || [];
    let cancelled = false;
    const timers: number[] = [];

    seq.forEach((cellIdx, step) => {
      const t1 = window.setTimeout(() => {
        if (!cancelled) setActiveFlashCell(cellIdx);
      }, step * flashStepMs + 60);
      const t2 = window.setTimeout(() => {
        if (!cancelled) setActiveFlashCell(null);
      }, (step + 1) * flashStepMs - 30);
      timers.push(t1, t2);
    });

    const tEnd = window.setTimeout(() => {
      if (!cancelled) {
        setActiveFlashCell(null);
        setRecallStep(0);
        setPhase("recall");
      }
    }, seq.length * flashStepMs + 80);
    timers.push(tEnd);

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [flashStepMs, phase, puzzle.rounds, roundIdx]);

  useEffect(() => {
    onProgress?.(movesTaken, totalTargets);
  }, [movesTaken, totalTargets, onProgress]);

  const handleCellClick = (idx: number) => {
    if (phase !== "recall") return;
    if (firstMoveLatencyRef.current === null) {
      firstMoveLatencyRef.current = Date.now() - startTimeRef.current;
    }

    const seq = puzzle.rounds[roundIdx];
    const expected = seq[recallStep];
    setMovesTaken((m) => m + 1);
    setMoveLog((l) => [...l, `R${roundIdx + 1}:${idx}`]);

    if (idx !== expected) {
      setRuleViolations((v) => v + 1);
      setRecallStep(0);
      setPhase("watch");
      return;
    }

    const nextStep = recallStep + 1;
    if (nextStep >= seq.length) {
      if (roundIdx + 1 >= puzzle.rounds.length) {
        setPhase("done");
      } else {
        setRoundIdx((r) => r + 1);
        setRecallStep(0);
        setPhase("watch");
      }
    } else {
      setRecallStep(nextStep);
    }
  };

  const handleSubmit = useCallback(() => {
    const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);
    const solved = phase === "done";
    const completionRatio = solved
      ? 1
      : Math.round((roundIdx / puzzle.rounds.length) * 100) / 100;

    onComplete({
      puzzle_type: "pattern_memory",
      seed,
      difficulty,
      solved,
      completion_ratio: completionRatio,
      moves_taken: movesTaken,
      optimal_moves: totalTargets,
      duration_seconds: Math.round(durationSeconds * 10) / 10,
      first_move_latency_ms: firstMoveLatencyRef.current ?? Math.round(durationSeconds * 1000),
      rule_violations: ruleViolations,
      state_revisits: 0,
      resets_used: 0,
      move_log: moveLog,
    });
  }, [difficulty, moveLog, movesTaken, onComplete, phase, puzzle.rounds.length, roundIdx, ruleViolations, seed, totalTargets]);

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-12 gap-6 items-center">
        <div className="col-span-7 flex flex-col items-center gap-3">
          <div
            data-testid="memory-grid"
            data-rounds={harnessMode ? JSON.stringify(puzzle.rounds) : undefined}
            className="w-[clamp(240px,min(46dvh,36vw),380px)] aspect-square grid grid-cols-4 gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl"
          >
            {Array.from({ length: 16 }, (_, idx) => {
              const isFlashing = activeFlashCell === idx;
              const isRecalled =
                phase === "recall" &&
                puzzle.rounds[roundIdx].slice(0, recallStep).includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  data-testid={`memory-cell-${idx}`}
                  onClick={() => handleCellClick(idx)}
                  className={`rounded-xl border transition-all ${
                    isFlashing
                      ? "bg-sky-400 border-sky-200 scale-95 shadow-lg shadow-sky-500/40"
                      : isRecalled
                      ? "bg-emerald-500/80 border-emerald-300"
                      : phase === "done"
                      ? "bg-emerald-950/40 border-emerald-700/50"
                      : "bg-slate-950/70 border-slate-800 hover:border-slate-600"
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>Taps: <strong className="text-slate-100">{movesTaken}</strong> / {totalTargets}</span>
            <span>Errors: <strong data-testid="rule-violations" className="text-amber-400">{ruleViolations}</strong></span>
          </div>
        </div>

        <div className="col-span-5 flex flex-col gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
            <div data-testid="memory-round-badge" className="text-sm font-semibold text-white">
              Round {Math.min(roundIdx + 1, puzzle.rounds.length)} / {puzzle.rounds.length}
            </div>
            <div data-testid="memory-phase" className="text-xs font-medium">
              {phase === "watch" && (
                <span className="inline-flex items-center gap-1.5 text-sky-400">
                  <Eye className="w-4 h-4" /> Watch the sequence...
                </span>
              )}
              {phase === "recall" && (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <Brain className="w-4 h-4" /> Recall: Tap {puzzle.rounds[roundIdx].length} cells in order
                </span>
              )}
              {phase === "done" && (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> All 3 Rounds Complete!
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Wait for the sequence to finish flashing, then tap the exact cells in order.
            </p>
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

export default PatternMemoryGame;
