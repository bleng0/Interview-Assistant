export type PuzzleType =
  | "eight_puzzle"
  | "tower_of_hanoi"
  | "geo_sudoku"
  | "pipe_connect"
  | "pattern_memory";

export type DirectionInput = "UP" | "DOWN" | "LEFT" | "RIGHT";

export type PuzzleDifficulty = "easy" | "medium" | "hard";

export interface PuzzleTelemetry {
  puzzle_type: PuzzleType;
  seed: number;
  difficulty: PuzzleDifficulty;
  solved: boolean;
  completion_ratio: number;
  moves_taken: number;
  optimal_moves: number;
  duration_seconds: number;
  first_move_latency_ms: number;
  rule_violations: number;
  state_revisits: number;
  resets_used: number;
  move_log: string[];
}

export interface PuzzleComponentProps {
  seed: number;
  difficulty: PuzzleDifficulty;
  onComplete: (telemetry: PuzzleTelemetry) => void;
  onProgress?: (moves: number, optimalMoves: number) => void;
  harnessMode?: boolean;
}
