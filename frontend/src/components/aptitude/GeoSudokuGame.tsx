import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Eraser, RotateCcw } from "lucide-react";
import { generateGeoSudoku, hasConflict } from "./geoSudokuEngine";
import { PuzzleComponentProps } from "./types";

const GLYPH_META: Record<number, { label: string; color: string }> = {
  1: { label: "Circle", color: "#38BDF8" },
  2: { label: "Triangle", color: "#22C55E" },
  3: { label: "Square", color: "#F59E0B" },
  4: { label: "Diamond", color: "#A855F7" },
};

const GlyphSvg: React.FC<{ value: number; size?: number }> = ({ value, size = 28 }) => {
  if (value === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Circle">
        <circle cx="16" cy="16" r="10" fill="#38BDF8" />
      </svg>
    );
  }
  if (value === 2) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Triangle">
        <polygon points="16,5 27,26 5,26" fill="#22C55E" />
      </svg>
    );
  }
  if (value === 3) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Square">
        <rect x="7" y="7" width="18" height="18" rx="2" fill="#F59E0B" />
      </svg>
    );
  }
  if (value === 4) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Diamond">
        <polygon points="16,4 28,16 16,28 4,16" fill="#A855F7" />
      </svg>
    );
  }
  return null;
};

export const GeoSudokuGame: React.FC<PuzzleComponentProps> = ({
  seed,
  difficulty,
  onComplete,
  onProgress,
  harnessMode = false,
}) => {
  const puzzle = useMemo(() => generateGeoSudoku(seed, difficulty), [seed, difficulty]);
  const [grid, setGrid] = useState<number[][]>(() => puzzle.puzzleGrid.map((r) => [...r]));
  const [selected, setSelected] = useState<[number, number]>([0, 0]);
  const [movesTaken, setMovesTaken] = useState(0);
  const [ruleViolations, setRuleViolations] = useState(0);
  const [resetsUsed, setResetsUsed] = useState(0);
  const [moveLog, setMoveLog] = useState<string[]>([]);

  const startTimeRef = useRef<number>(Date.now());
  const firstMoveLatencyRef = useRef<number | null>(null);

  useEffect(() => {
    setGrid(puzzle.puzzleGrid.map((r) => [...r]));
    setSelected([0, 0]);
    setMovesTaken(0);
    setRuleViolations(0);
    setResetsUsed(0);
    setMoveLog([]);
    startTimeRef.current = Date.now();
    firstMoveLatencyRef.current = null;
  }, [puzzle]);

  const conflicts = useMemo(() => {
    return grid.map((row, r) => row.map((val, c) => val !== 0 && hasConflict(grid, r, c, val)));
  }, [grid]);

  const solved = useMemo(() => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0 || conflicts[r][c]) return false;
      }
    }
    return true;
  }, [conflicts, grid]);

  useEffect(() => {
    onProgress?.(movesTaken, puzzle.emptyCount);
  }, [movesTaken, puzzle.emptyCount, onProgress]);

  const placeValue = useCallback(
    (val: number) => {
      if (solved) return;
      const [r, c] = selected;
      if (puzzle.lockedMask[r][c]) return;
      if (firstMoveLatencyRef.current === null) {
        firstMoveLatencyRef.current = Date.now() - startTimeRef.current;
      }
      const next = grid.map((row) => [...row]);
      next[r][c] = val;
      if (val !== 0 && hasConflict(next, r, c, val)) {
        setRuleViolations((v) => v + 1);
      }
      setGrid(next);
      setMovesTaken((m) => m + 1);
      setMoveLog((l) => [...l, `${r},${c}=${val}`]);
    },
    [grid, puzzle.lockedMask, selected, solved]
  );

  const handleReset = useCallback(() => {
    setGrid(puzzle.puzzleGrid.map((r) => [...r]));
    setMovesTaken(0);
    setResetsUsed((r) => r + 1);
  }, [puzzle.puzzleGrid]);

  const handleSubmit = useCallback(() => {
    const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);
    let filled = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!puzzle.lockedMask[r][c] && grid[r][c] !== 0 && !conflicts[r][c]) filled++;
      }
    }
    const completionRatio = solved ? 1 : Math.round((filled / Math.max(1, puzzle.emptyCount)) * 100) / 100;
    onComplete({
      puzzle_type: "geo_sudoku",
      seed,
      difficulty,
      solved,
      completion_ratio: completionRatio,
      moves_taken: movesTaken,
      optimal_moves: puzzle.emptyCount,
      duration_seconds: Math.round(durationSeconds * 10) / 10,
      first_move_latency_ms: firstMoveLatencyRef.current ?? Math.round(durationSeconds * 1000),
      rule_violations: ruleViolations,
      state_revisits: 0,
      resets_used: resetsUsed,
      move_log: moveLog,
    });
  }, [conflicts, difficulty, grid, moveLog, movesTaken, onComplete, puzzle.emptyCount, puzzle.lockedMask, resetsUsed, ruleViolations, seed, solved]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected(([r, c]) => [(r + 3) % 4, c]);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected(([r, c]) => [(r + 1) % 4, c]);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelected(([r, c]) => [r, (c + 3) % 4]);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelected(([r, c]) => [r, (c + 1) % 4]);
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        placeValue(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        placeValue(0);
      } else if (e.key === "Enter" && solved) {
        handleSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSubmit, placeValue, solved]);

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-12 gap-6 items-center">
        {/* Left: 4x4 Geo-Sudoku Grid */}
        <div className="col-span-7 flex flex-col items-center gap-3">
          <div
            data-testid="geosudoku-grid"
            data-solution-grid={harnessMode ? JSON.stringify(puzzle.solutionGrid) : undefined}
            className="w-[clamp(240px,min(46dvh,36vw),380px)] aspect-square grid grid-cols-4 gap-1.5 p-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl"
          >
            {grid.map((row, r) =>
              row.map((val, c) => {
                const locked = puzzle.lockedMask[r][c];
                const isSelected = selected[0] === r && selected[1] === c;
                const isConflict = conflicts[r][c];
                const boxRight = c === 1 ? "mr-1" : "";
                const boxBottom = r === 1 ? "mb-1" : "";
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    data-testid={`geosudoku-cell-${r}-${c}`}
                    data-locked={locked ? "true" : "false"}
                    data-conflict={isConflict ? "true" : "false"}
                    onClick={() => setSelected([r, c])}
                    className={`rounded-xl flex items-center justify-center border transition ${boxRight} ${boxBottom} ${
                      isConflict
                        ? "border-rose-500 bg-rose-950/50"
                        : isSelected
                        ? "border-sky-400 bg-sky-950/40 ring-2 ring-sky-400/50"
                        : locked
                        ? "border-slate-700 bg-slate-800/90"
                        : "border-slate-800 bg-slate-950/70 hover:border-slate-600"
                    }`}
                  >
                    <GlyphSvg value={val} />
                  </button>
                );
              })
            )}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>Moves: <strong className="text-slate-100">{movesTaken}</strong></span>
            <span>Conflicts: <strong data-testid="rule-violations" className="text-amber-400">{ruleViolations}</strong></span>
            {solved && (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Grid Complete!
              </span>
            )}
          </div>
        </div>

        {/* Right: Glyph Palette + Controls */}
        <div className="col-span-5 flex flex-col gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2">
            <div className="text-xs font-semibold text-white">Symbol Palette (Keys 1-4)</div>
            <div className="grid grid-cols-2 gap-2">
              {[1, 2, 3, 4].map((v) => (
                <button
                  key={v}
                  type="button"
                  data-testid={`glyph-btn-${v}`}
                  onClick={() => placeValue(v)}
                  disabled={solved}
                  className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs text-slate-100 disabled:opacity-40"
                >
                  <GlyphSvg value={v} size={20} />
                  <span>{GLYPH_META[v].label} ({v})</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Each row, column, and 2×2 box must contain all 4 symbols once.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => placeValue(0)}
              disabled={solved}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Eraser className="w-3.5 h-3.5" /> Clear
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

export default GeoSudokuGame;
