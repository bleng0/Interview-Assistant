import { createSeededRng } from "./prng";
import { PuzzleDifficulty } from "./types";

export type PipeTileType = "straight" | "corner" | "tee" | "source" | "sink" | "rock";

export interface PipeTile {
  r: number;
  c: number;
  type: PipeTileType;
  rotation: number; // 0, 1, 2, 3 (x 90 deg CW)
  locked: boolean;
}

// Bitmask of openings: N=1, E=2, S=4, W=8
const BASE_OPENINGS: Record<PipeTileType, number[]> = {
  straight: [1 | 4, 2 | 8, 1 | 4, 2 | 8],
  corner: [1 | 2, 2 | 4, 4 | 8, 8 | 1],
  tee: [1 | 2 | 8, 1 | 2 | 4, 2 | 4 | 8, 1 | 4 | 8],
  source: [1 | 2 | 4 | 8, 1 | 2 | 4 | 8, 1 | 2 | 4 | 8, 1 | 2 | 4 | 8],
  sink: [1 | 2 | 4 | 8, 1 | 2 | 4 | 8, 1 | 2 | 4 | 8, 1 | 2 | 4 | 8],
  rock: [0, 0, 0, 0],
};

export function getOpenings(tile: PipeTile): number {
  return BASE_OPENINGS[tile.type][tile.rotation % 4];
}

export function computeEnergizedCells(tiles: PipeTile[][]): {
  energized: boolean[][];
  reachesSink: boolean;
} {
  const n = tiles.length;
  const energized = Array.from({ length: n }, () => Array(n).fill(false));
  const queue: Array<[number, number]> = [[0, 0]];
  energized[0][0] = true;

  const dirs: Array<{ dr: number; dc: number; outBit: number; inBit: number }> = [
    { dr: -1, dc: 0, outBit: 1, inBit: 4 },
    { dr: 0, dc: 1, outBit: 2, inBit: 8 },
    { dr: 1, dc: 0, outBit: 4, inBit: 1 },
    { dr: 0, dc: -1, outBit: 8, inBit: 2 },
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const open = getOpenings(tiles[r][c]);
    for (const d of dirs) {
      if ((open & d.outBit) === 0) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= n || energized[nr][nc]) continue;
      const neighborOpen = getOpenings(tiles[nr][nc]);
      if ((neighborOpen & d.inBit) !== 0) {
        energized[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
  }

  return { energized, reachesSink: energized[n - 1][n - 1] };
}

function dirBit(dr: number, dc: number): number {
  if (dr === -1) return 1;
  if (dc === 1) return 2;
  if (dr === 1) return 4;
  return 8;
}

export function generatePipePuzzle(
  seed: number,
  difficulty: PuzzleDifficulty
): {
  gridSize: number;
  tiles: PipeTile[][];
  optimalMoves: number;
  rotationsNeeded: Array<{ r: number; c: number; clicks: number }>;
} {
  const rng = createSeededRng(seed);
  const gridSize = difficulty === "easy" ? 4 : 5;

  // Carve a monotone-ish path from [0,0] to [N-1,N-1]
  const path: Array<[number, number]> = [[0, 0]];
  let cr = 0;
  let cc = 0;
  while (cr < gridSize - 1 || cc < gridSize - 1) {
    if (cr === gridSize - 1) cc++;
    else if (cc === gridSize - 1) cr++;
    else if (rng() > 0.5) cr++;
    else cc++;
    path.push([cr, cc]);
  }

  const pathSet = new Set(path.map(([r, c]) => `${r},${c}`));
  const tiles: PipeTile[][] = Array.from({ length: gridSize }, (_, r) =>
    Array.from({ length: gridSize }, (_, c) => ({
      r,
      c,
      type: "corner" as PipeTileType,
      rotation: Math.floor(rng() * 4),
      locked: false,
    }))
  );

  tiles[0][0] = { r: 0, c: 0, type: "source", rotation: 0, locked: true };
  tiles[gridSize - 1][gridSize - 1] = {
    r: gridSize - 1,
    c: gridSize - 1,
    type: "sink",
    rotation: 0,
    locked: true,
  };

  const rotationsNeeded: Array<{ r: number; c: number; clicks: number }> = [];
  let optimalMoves = 0;

  for (let i = 1; i < path.length - 1; i++) {
    const [pr, pc] = path[i - 1];
    const [r, c] = path[i];
    const [nr, nc] = path[i + 1];
    const needMask = dirBit(pr - r, pc - c) | dirBit(nr - r, nc - c);

    let type: PipeTileType = "corner";
    let solvedRot = 0;
    if (needMask === (1 | 4) || needMask === (2 | 8)) {
      type = "straight";
      solvedRot = needMask === (1 | 4) ? 0 : 1;
    } else {
      type = "corner";
      solvedRot = BASE_OPENINGS.corner.indexOf(needMask);
      if (solvedRot < 0) solvedRot = 0;
    }

    const offset = 1 + Math.floor(rng() * (type === "straight" ? 1 : 3));
    const scrambledRot = (solvedRot + offset) % 4;
    const clicksNeeded =
      type === "straight" ? (scrambledRot % 2 === solvedRot % 2 ? 0 : 1) : (4 - offset) % 4;

    tiles[r][c] = { r, c, type, rotation: scrambledRot, locked: false };
    if (clicksNeeded > 0) {
      rotationsNeeded.push({ r, c, clicks: clicksNeeded });
      optimalMoves += clicksNeeded;
    }
  }

  // Fill off-path cells with distractors + at least 1 rock
  let placedRock = false;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (pathSet.has(`${r},${c}`)) continue;
      if (!placedRock || rng() < 0.25) {
        tiles[r][c] = { r, c, type: "rock", rotation: 0, locked: true };
        placedRock = true;
      } else {
        const dType: PipeTileType = rng() > 0.5 ? "tee" : "corner";
        tiles[r][c] = { r, c, type: dType, rotation: Math.floor(rng() * 4), locked: false };
      }
    }
  }

  return { gridSize, tiles, optimalMoves: Math.max(1, optimalMoves), rotationsNeeded };
}
