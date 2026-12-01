import { createSeededRng } from "./prng";
import { PuzzleDifficulty } from "./types";

export type GeoSymbol = 0 | 1 | 2 | 3 | 4;

export function hasConflict(grid: number[][], r: number, c: number, val: number): boolean {
  if (val === 0) return false;
  for (let i = 0; i < 4; i++) {
    if (i !== c && grid[r][i] === val) return true;
    if (i !== r && grid[i][c] === val) return true;
  }
  const br = Math.floor(r / 2) * 2;
  const bc = Math.floor(c / 2) * 2;
  for (let dr = 0; dr < 2; dr++) {
    for (let dc = 0; dc < 2; dc++) {
      const rr = br + dr;
      const cc = bc + dc;
      if ((rr !== r || cc !== c) && grid[rr][cc] === val) return true;
    }
  }
  return false;
}

export function countGeoSudokuSolutions(grid: number[][], limit = 2): number {
  let count = 0;
  const clone = grid.map((row) => [...row]);

  function backtrack(): boolean {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (clone[r][c] === 0) {
          for (let v = 1; v <= 4; v++) {
            if (!hasConflict(clone, r, c, v)) {
              clone[r][c] = v;
              if (backtrack()) return true;
              clone[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    count++;
    return count >= limit;
  }

  backtrack();
  return count;
}

function generateSolvedGrid(rng: () => number): number[][] {
  const grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  function fill(pos: number): boolean {
    if (pos === 16) return true;
    const r = Math.floor(pos / 4);
    const c = pos % 4;
    const vals = [1, 2, 3, 4];
    for (let i = vals.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    for (const v of vals) {
      if (!hasConflict(grid, r, c, v)) {
        grid[r][c] = v;
        if (fill(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }
  fill(0);
  return grid;
}

export function generateGeoSudoku(
  seed: number,
  difficulty: PuzzleDifficulty
): {
  puzzleGrid: number[][];
  solutionGrid: number[][];
  lockedMask: boolean[][];
  emptyCount: number;
} {
  const rng = createSeededRng(seed);
  const solutionGrid = generateSolvedGrid(rng);
  const puzzleGrid = solutionGrid.map((row) => [...row]);
  const targetBlanks = difficulty === "easy" ? 6 : difficulty === "medium" ? 8 : 10;

  const coords: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) coords.push([r, c]);
  }
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [coords[i], coords[j]] = [coords[j], coords[i]];
  }

  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= targetBlanks) break;
    const prev = puzzleGrid[r][c];
    puzzleGrid[r][c] = 0;
    if (countGeoSudokuSolutions(puzzleGrid, 2) === 1) {
      removed++;
    } else {
      puzzleGrid[r][c] = prev;
    }
  }

  const lockedMask = puzzleGrid.map((row) => row.map((v) => v !== 0));
  return { puzzleGrid, solutionGrid, lockedMask, emptyCount: removed };
}
