import { createSeededRng } from "./prng";
import { DirectionInput, PuzzleDifficulty } from "./types";

export const GOAL_BOARD: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 0];

const INVERSE_DIR: Record<DirectionInput, DirectionInput> = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

/**
 * Directional input slides a tile INTO the blank space along `direction`:
 * - UP: tile below blank slides UP into blank
 * - DOWN: tile above blank slides DOWN into blank
 * - LEFT: tile to the right of blank slides LEFT into blank
 * - RIGHT: tile to the left of blank slides RIGHT into blank
 */
export function applyDirectionMove(
  board: number[],
  direction: DirectionInput
): { nextBoard: number[]; moved: boolean } {
  const blankIdx = board.indexOf(0);
  const row = Math.floor(blankIdx / 3);
  const col = blankIdx % 3;

  let targetRow = row;
  let targetCol = col;

  if (direction === "UP") targetRow = row + 1;
  else if (direction === "DOWN") targetRow = row - 1;
  else if (direction === "LEFT") targetCol = col + 1;
  else if (direction === "RIGHT") targetCol = col - 1;

  if (targetRow < 0 || targetRow > 2 || targetCol < 0 || targetCol > 2) {
    return { nextBoard: board, moved: false };
  }

  const targetIdx = targetRow * 3 + targetCol;
  const nextBoard = [...board];
  nextBoard[blankIdx] = nextBoard[targetIdx];
  nextBoard[targetIdx] = 0;
  return { nextBoard, moved: true };
}

export function isGoalBoard(board: number[], goal: number[] = GOAL_BOARD): boolean {
  return board.every((v, i) => v === goal[i]);
}

function manhattanDistance(board: number[], goal: number[]): number {
  let dist = 0;
  for (let i = 0; i < 9; i++) {
    const val = board[i];
    if (val === 0) continue;
    const goalIdx = goal.indexOf(val);
    const r1 = Math.floor(i / 3);
    const c1 = i % 3;
    const r2 = Math.floor(goalIdx / 3);
    const c2 = goalIdx % 3;
    dist += Math.abs(r1 - r2) + Math.abs(c1 - c2);
  }
  return dist;
}

export function solveEightPuzzle(
  initialBoard: number[],
  goalBoard: number[] = GOAL_BOARD
): { optimalMoves: number; solutionDirections: DirectionInput[] } {
  const startKey = initialBoard.join(",");
  const goalKey = goalBoard.join(",");
  if (startKey === goalKey) return { optimalMoves: 0, solutionDirections: [] };

  interface Node {
    board: number[];
    key: string;
    g: number;
    f: number;
    path: DirectionInput[];
  }

  const open: Node[] = [
    {
      board: initialBoard,
      key: startKey,
      g: 0,
      f: manhattanDistance(initialBoard, goalBoard),
      path: [],
    },
  ];
  const bestG = new Map<string, number>([[startKey, 0]]);
  const dirs: DirectionInput[] = ["UP", "DOWN", "LEFT", "RIGHT"];

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0];
    if (current.key === goalKey) {
      return { optimalMoves: current.g, solutionDirections: current.path };
    }

    for (const d of dirs) {
      const { nextBoard, moved } = applyDirectionMove(current.board, d);
      if (!moved) continue;
      const key = nextBoard.join(",");
      const nextG = current.g + 1;
      const prevBest = bestG.get(key);
      if (prevBest !== undefined && prevBest <= nextG) continue;
      bestG.set(key, nextG);
      open.push({
        board: nextBoard,
        key,
        g: nextG,
        f: nextG + manhattanDistance(nextBoard, goalBoard),
        path: [...current.path, d],
      });
    }
  }

  return { optimalMoves: 1, solutionDirections: [] };
}

export function generateEightPuzzle(
  seed: number,
  difficulty: PuzzleDifficulty
): {
  initialBoard: number[];
  goalBoard: number[];
  optimalMoves: number;
  solutionDirections: DirectionInput[];
} {
  const rng = createSeededRng(seed);
  const scrambleSteps = difficulty === "easy" ? 8 : difficulty === "medium" ? 14 : 20;
  const dirs: DirectionInput[] = ["UP", "DOWN", "LEFT", "RIGHT"];

  let board = [...GOAL_BOARD];
  let lastDir: DirectionInput | null = null;

  for (let step = 0; step < scrambleSteps; step++) {
    const valid = dirs.filter((d) => {
      if (lastDir && d === INVERSE_DIR[lastDir]) return false;
      return applyDirectionMove(board, d).moved;
    });
    const chosen = valid[Math.floor(rng() * valid.length)];
    board = applyDirectionMove(board, chosen).nextBoard;
    lastDir = chosen;
  }

  const solved = solveEightPuzzle(board, GOAL_BOARD);
  if (solved.optimalMoves < 4) {
    return generateEightPuzzle(seed + 1, difficulty);
  }

  return {
    initialBoard: board,
    goalBoard: [...GOAL_BOARD],
    optimalMoves: solved.optimalMoves,
    solutionDirections: solved.solutionDirections,
  };
}
