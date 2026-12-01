import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Undo2, CheckCircle2 } from "lucide-react";
import {
  applyDirectionMove,
  generateEightPuzzle,
  isGoalBoard,
} from "./eightPuzzleEngine";
import { DirectionInput, PuzzleComponentProps } from "./types";

const DIR_ARROW: Record<DirectionInput, string> = {
  UP: "↑",
  DOWN: "↓",
  LEFT: "←",
  RIGHT: "→",
};

export const EightPuzzleGame: React.FC<PuzzleComponentProps> = ({
  seed,
  difficulty,
  onComplete,
  onProgress,
  harnessMode = false,
}) => {
  const puzzle = useMemo(() => generateEightPuzzle(seed, difficulty), [seed, difficulty]);
  const [board, setBoard] = useState<number[]>(puzzle.initialBoard);
  const [history, setHistory] = useState<Array<{ board: number[]; dir: DirectionInput }>>([]);
  const [ruleViolations, setRuleViolations] = useState(0);
  const [resetsUsed, setResetsUsed] = useState(0);
  const [stateRevisits, setStateRevisits] = useState(0);

  const visitedRef = useRef<Set<string>>(new Set([puzzle.initialBoard.join(",")]));
  const startTimeRef = useRef<number>(Date.now());
  const firstMoveLatencyRef = useRef<number | null>(null);

  const solved = useMemo(() => isGoalBoard(board, puzzle.goalBoard), [board, puzzle.goalBoard]);

  useEffect(() => {
    setBoard(puzzle.initialBoard);
    setHistory([]);
    setRuleViolations(0);
    setResetsUsed(0);
    setStateRevisits(0);
    visitedRef.current = new Set([puzzle.initialBoard.join(",")]);
    startTimeRef.current = Date.now();
    firstMoveLatencyRef.current = null;
  }, [puzzle]);

  useEffect(() => {
    onProgress?.(history.length, puzzle.optimalMoves);
  }, [history.length, puzzle.optimalMoves, onProgress]);

  const handleDirection = useCallback(
    (dir: DirectionInput) => {
      if (solved) return;
      if (firstMoveLatencyRef.current === null) {
        firstMoveLatencyRef.current = Date.now() - startTimeRef.current;
      }
      const { nextBoard, moved } = applyDirectionMove(board, dir);
      if (!moved) {
        setRuleViolations((v) => v + 1);
        return;
      }
      const key = nextBoard.join(",");
      if (visitedRef.current.has(key)) {
        setStateRevisits((r) => r + 1);
      } else {
        visitedRef.current.add(key);
      }
      setHistory((prev) => [...prev, { board, dir }]);
      setBoard(nextBoard);
    },
    [board, solved]
  );

  const handleUndo = useCallback(() => {
    if (solved || history.length === 0) return;
    const prev = history[history.length - 1];
    setBoard(prev.board);
    setHistory((h) => h.slice(0, -1));
  }, [history, solved]);

  const handleReset = useCallback(() => {
    setBoard(puzzle.initialBoard);
    setHistory([]);
    setResetsUsed((r) => r + 1);
  }, [puzzle.initialBoard]);

  const handleSubmit = useCallback(() => {
    const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);
    let matches = 0;
    for (let i = 0; i < 9; i++) {
      if (board[i] === puzzle.goalBoard[i]) matches++;
    }
    const completionRatio = solved ? 1 : Math.round((matches / 9) * 100) / 100;
    onComplete({
      puzzle_type: "eight_puzzle",
      seed,
      difficulty,
      solved,
      completion_ratio: completionRatio,
      moves_taken: history.length,
      optimal_moves: puzzle.optimalMoves,
      duration_seconds: Math.round(durationSeconds * 10) / 10,
      first_move_latency_ms: firstMoveLatencyRef.current ?? Math.round(durationSeconds * 1000),
      rule_violations: ruleViolations,
      state_revisits: stateRevisits,
      resets_used: resetsUsed,
      move_log: history.map((h) => h.dir),
    });
  }, [board, difficulty, history, onComplete, puzzle.goalBoard, puzzle.optimalMoves, resetsUsed, ruleViolations, seed, solved, stateRevisits]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        handleDirection("UP");
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        handleDirection("DOWN");
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        handleDirection("LEFT");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        handleDirection("RIGHT");
      } else if (e.key === "z" || e.key === "Z") {
        e.preventDefault();
        handleUndo();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleReset();
      } else if (e.key === "Enter" && solved) {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDirection, handleReset, handleSubmit, handleUndo, solved]);

  const handleTileClick = (idx: number) => {
    if (solved) return;
    const blankIdx = board.indexOf(0);
    const r1 = Math.floor(idx / 3);
    const c1 = idx % 3;
    const r0 = Math.floor(blankIdx / 3);
    const c0 = blankIdx % 3;
    if (r1 === r0 + 1 && c1 === c0) handleDirection("UP");
    else if (r1 === r0 - 1 && c1 === c0) handleDirection("DOWN");
    else if (c1 === c0 + 1 && r1 === r0) handleDirection("LEFT");
    else if (c1 === c0 - 1 && r1 === r0) handleDirection("RIGHT");
  };

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-5xl grid grid-cols-12 gap-4 lg:gap-6 items-center">
        {/* Left/Center: 3x3 Board */}
        <div className="col-span-7 flex flex-col items-center justify-center gap-3">
          <div
            data-testid="eight-puzzle-board"
            data-solution-directions={harnessMode ? JSON.stringify(puzzle.solutionDirections) : undefined}
            className="w-[clamp(220px,min(44dvh,34vw),380px)] aspect-square grid grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl"
          >
            {board.map((val, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleTileClick(idx)}
                disabled={val === 0 || solved}
                className={`rounded-xl font-bold text-2xl sm:text-3xl flex items-center justify-center transition-all ${
                  val === 0
                    ? "bg-slate-950/60 border border-dashed border-slate-800 cursor-default"
                    : solved
                    ? "bg-emerald-600/90 text-white border border-emerald-400 shadow-lg"
                    : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 shadow-md active:scale-95"
                }`}
              >
                {val !== 0 ? val : ""}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>Moves: <strong className="text-slate-100">{history.length}</strong> / Par {puzzle.optimalMoves}</span>
            <span>Violations: <strong data-testid="rule-violations" className="text-amber-400">{ruleViolations}</strong></span>
            {solved && (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Goal Reached!
              </span>
            )}
          </div>
        </div>

        {/* Right Panel: Goal Preview + D-Pad + Tape + Actions */}
        <div className="col-span-5 flex flex-col gap-3 max-h-full">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 flex items-center gap-4">
            <div
              data-testid="eight-puzzle-goal"
              className="w-[clamp(96px,14dvh,132px)] aspect-square grid grid-cols-3 gap-1 p-1.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0"
            >
              {puzzle.goalBoard.map((val, idx) => (
                <div
                  key={idx}
                  className={`rounded text-xs font-bold flex items-center justify-center ${
                    val === 0 ? "bg-slate-900/40" : "bg-sky-900/50 text-sky-200 border border-sky-700/40"
                  }`}
                >
                  {val !== 0 ? val : ""}
                </div>
              ))}
            </div>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">Goal State</div>
              <p className="text-slate-400">Slide tiles into the empty slot using Arrow keys, WASD, D-Pad, or tile clicks.</p>
            </div>
          </div>

          {/* D-Pad */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 flex flex-col items-center gap-1.5">
            <button
              type="button"
              data-testid="dpad-UP"
              onClick={() => handleDirection("UP")}
              disabled={solved}
              className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-white disabled:opacity-40"
              aria-label="Slide Up"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="dpad-LEFT"
                onClick={() => handleDirection("LEFT")}
                disabled={solved}
                className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-white disabled:opacity-40"
                aria-label="Slide Left"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="dpad-DOWN"
                onClick={() => handleDirection("DOWN")}
                disabled={solved}
                className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-white disabled:opacity-40"
                aria-label="Slide Down"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="dpad-RIGHT"
                onClick={() => handleDirection("RIGHT")}
                disabled={solved}
                className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-white disabled:opacity-40"
                aria-label="Slide Right"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Move Direction Tape */}
          <div
            data-testid="move-tape"
            className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-300 max-h-16 overflow-y-auto"
          >
            <span className="text-slate-500 mr-2">Tape:</span>
            {history.length === 0 ? (
              <span className="text-slate-600">No moves yet</span>
            ) : (
              history.map((h, i) => (
                <span key={i} className="inline-block mr-1.5 font-mono text-sky-300">
                  {DIR_ARROW[h.dir]}
                </span>
              ))
            )}
          </div>

          {/* Actions */}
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
            <button
              type="button"
              data-testid="puzzle-submit-btn"
              onClick={handleSubmit}
              className="flex-[1.4] py-2 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white shadow"
            >
              Submit Solution
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EightPuzzleGame;
