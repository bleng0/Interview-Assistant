import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import {
  PipeTile,
  computeEnergizedCells,
  generatePipePuzzle,
  getOpenings,
} from "./pipeConnectEngine";
import { PuzzleComponentProps } from "./types";

const PipeSvg: React.FC<{ tile: PipeTile; energized: boolean }> = ({ tile, energized }) => {
  if (tile.type === "rock") {
    return (
      <svg viewBox="0 0 48 48" className="w-full h-full">
        <polygon points="10,36 14,14 28,10 38,22 34,38" fill="#475569" stroke="#64748B" strokeWidth="2" />
      </svg>
    );
  }
  const stroke = energized ? "#38BDF8" : "#64748B";
  const open = getOpenings(tile);
  return (
    <svg viewBox="0 0 48 48" className="w-full h-full">
      {(open & 1) !== 0 && <line x1="24" y1="24" x2="24" y2="0" stroke={stroke} strokeWidth="8" strokeLinecap="round" />}
      {(open & 2) !== 0 && <line x1="24" y1="24" x2="48" y2="24" stroke={stroke} strokeWidth="8" strokeLinecap="round" />}
      {(open & 4) !== 0 && <line x1="24" y1="24" x2="24" y2="48" stroke={stroke} strokeWidth="8" strokeLinecap="round" />}
      {(open & 8) !== 0 && <line x1="24" y1="24" x2="0" y2="24" stroke={stroke} strokeWidth="8" strokeLinecap="round" />}
      <circle
        cx="24"
        cy="24"
        r={tile.type === "source" || tile.type === "sink" ? 10 : 5}
        fill={tile.type === "source" ? "#22C55E" : tile.type === "sink" ? (energized ? "#38BDF8" : "#F59E0B") : stroke}
      />
    </svg>
  );
};

export const PipeConnectGame: React.FC<PuzzleComponentProps> = ({
  seed,
  difficulty,
  onComplete,
  onProgress,
  harnessMode = false,
}) => {
  const puzzle = useMemo(() => generatePipePuzzle(seed, difficulty), [seed, difficulty]);
  const [tiles, setTiles] = useState<PipeTile[][]>(() =>
    puzzle.tiles.map((row) => row.map((t) => ({ ...t })))
  );
  const [movesTaken, setMovesTaken] = useState(0);
  const [ruleViolations, setRuleViolations] = useState(0);
  const [resetsUsed, setResetsUsed] = useState(0);
  const [moveLog, setMoveLog] = useState<string[]>([]);

  const startTimeRef = useRef<number>(Date.now());
  const firstMoveLatencyRef = useRef<number | null>(null);

  useEffect(() => {
    setTiles(puzzle.tiles.map((row) => row.map((t) => ({ ...t }))));
    setMovesTaken(0);
    setRuleViolations(0);
    setResetsUsed(0);
    setMoveLog([]);
    startTimeRef.current = Date.now();
    firstMoveLatencyRef.current = null;
  }, [puzzle]);

  const { energized, reachesSink } = useMemo(() => computeEnergizedCells(tiles), [tiles]);

  useEffect(() => {
    onProgress?.(movesTaken, puzzle.optimalMoves);
  }, [movesTaken, puzzle.optimalMoves, onProgress]);

  const handleRotate = useCallback(
    (r: number, c: number) => {
      if (reachesSink) return;
      const tile = tiles[r][c];
      if (tile.locked) {
        setRuleViolations((v) => v + 1);
        return;
      }
      if (firstMoveLatencyRef.current === null) {
        firstMoveLatencyRef.current = Date.now() - startTimeRef.current;
      }
      const next = tiles.map((row) => row.map((t) => ({ ...t })));
      next[r][c].rotation = (next[r][c].rotation + 1) % 4;
      setTiles(next);
      setMovesTaken((m) => m + 1);
      setMoveLog((l) => [...l, `${r},${c}`]);
    },
    [reachesSink, tiles]
  );

  const handleReset = useCallback(() => {
    setTiles(puzzle.tiles.map((row) => row.map((t) => ({ ...t }))));
    setMovesTaken(0);
    setResetsUsed((r) => r + 1);
  }, [puzzle.tiles]);

  const handleSubmit = useCallback(() => {
    const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);
    onComplete({
      puzzle_type: "pipe_connect",
      seed,
      difficulty,
      solved: reachesSink,
      completion_ratio: reachesSink ? 1 : 0.4,
      moves_taken: movesTaken,
      optimal_moves: puzzle.optimalMoves,
      duration_seconds: Math.round(durationSeconds * 10) / 10,
      first_move_latency_ms: firstMoveLatencyRef.current ?? Math.round(durationSeconds * 1000),
      rule_violations: ruleViolations,
      state_revisits: 0,
      resets_used: resetsUsed,
      move_log: moveLog,
    });
  }, [difficulty, moveLog, movesTaken, onComplete, puzzle.optimalMoves, reachesSink, resetsUsed, ruleViolations, seed]);

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-12 gap-6 items-center">
        <div className="col-span-7 flex flex-col items-center gap-3">
          <div
            data-testid="pipe-grid"
            data-rotations-needed={harnessMode ? JSON.stringify(puzzle.rotationsNeeded) : undefined}
            style={{ gridTemplateColumns: `repeat(${puzzle.gridSize}, minmax(0, 1fr))` }}
            className="w-[clamp(240px,min(46dvh,36vw),390px)] aspect-square grid gap-1.5 p-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl"
          >
            {tiles.map((row, r) =>
              row.map((tile, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  data-testid={`pipe-cell-${r}-${c}`}
                  data-pipe-type={tile.type}
                  onClick={() => handleRotate(r, c)}
                  className={`rounded-lg border p-1 transition ${
                    energized[r][c]
                      ? "border-sky-500/60 bg-sky-950/30"
                      : tile.type === "rock"
                      ? "border-slate-800 bg-slate-950/90 cursor-not-allowed"
                      : "border-slate-800 bg-slate-950/70 hover:border-slate-600"
                  }`}
                >
                  <PipeSvg tile={tile} energized={energized[r][c]} />
                </button>
              ))
            )}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>Rotations: <strong className="text-slate-100">{movesTaken}</strong> / Par {puzzle.optimalMoves}</span>
            <span>Blocked: <strong data-testid="rule-violations" className="text-amber-400">{ruleViolations}</strong></span>
          </div>
        </div>

        <div className="col-span-5 flex flex-col gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2 text-xs">
            <div className="font-semibold text-white">Conduit Status</div>
            <div data-testid="sink-status" className={`font-semibold ${reachesSink ? "text-emerald-400" : "text-amber-400"}`}>
              {reachesSink ? (
                <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Connected</span>
              ) : (
                "Disconnected"
              )}
            </div>
            <p className="text-slate-400">
              Click conduit tiles to rotate 90° clockwise and route flow from Source (top-left) to Goal (bottom-right).
            </p>
          </div>

          <button
            type="button"
            data-testid="puzzle-reset-btn"
            onClick={handleReset}
            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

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

export default PipeConnectGame;
