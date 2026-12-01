import { createSeededRng } from "./prng";
import { PuzzleDifficulty } from "./types";

// Index 0 = bottom disk, last = top disk; disk 1 is smallest, N is largest
export type PegState = [number[], number[], number[]];

export function clonePegs(pegs: PegState): PegState {
  return [[...pegs[0]], [...pegs[1]], [...pegs[2]]];
}

export function canMoveDisk(pegs: PegState, from: number, to: number): boolean {
  if (from === to || from < 0 || from > 2 || to < 0 || to > 2) return false;
  const src = pegs[from];
  const dst = pegs[to];
  if (src.length === 0) return false;
  if (dst.length === 0) return true;
  return src[src.length - 1] < dst[dst.length - 1];
}

export function applyPegMove(pegs: PegState, from: number, to: number): { nextPegs: PegState; moved: boolean } {
  if (!canMoveDisk(pegs, from, to)) return { nextPegs: pegs, moved: false };
  const nextPegs = clonePegs(pegs);
  const disk = nextPegs[from].pop()!;
  nextPegs[to].push(disk);
  return { nextPegs, moved: true };
}

function pegsKey(pegs: PegState): string {
  return `${pegs[0].join(",")}|${pegs[1].join(",")}|${pegs[2].join(",")}`;
}

export function isGoalPegs(pegs: PegState, goal: PegState): boolean {
  return pegsKey(pegs) === pegsKey(goal);
}

export function solveTowerOfHanoi(
  initialPegs: PegState,
  goalPegs: PegState
): { optimalMoves: number; solutionMoves: Array<[number, number]> } {
  const startKey = pegsKey(initialPegs);
  const goalKey = pegsKey(goalPegs);
  if (startKey === goalKey) return { optimalMoves: 0, solutionMoves: [] };

  const queue: Array<{ pegs: PegState; path: Array<[number, number]> }> = [
    { pegs: initialPegs, path: [] },
  ];
  const visited = new Set<string>([startKey]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (let f = 0; f < 3; f++) {
      for (let t = 0; t < 3; t++) {
        if (f === t) continue;
        const { nextPegs, moved } = applyPegMove(curr.pegs, f, t);
        if (!moved) continue;
        const key = pegsKey(nextPegs);
        if (visited.has(key)) continue;
        const nextPath: Array<[number, number]> = [...curr.path, [f, t]];
        if (key === goalKey) {
          return { optimalMoves: nextPath.length, solutionMoves: nextPath };
        }
        visited.add(key);
        queue.push({ pegs: nextPegs, path: nextPath });
      }
    }
  }

  return { optimalMoves: 1, solutionMoves: [] };
}

export function generateTowerPuzzle(
  seed: number,
  difficulty: PuzzleDifficulty
): {
  initialPegs: PegState;
  goalPegs: PegState;
  diskCount: number;
  optimalMoves: number;
  solutionMoves: Array<[number, number]>;
} {
  const rng = createSeededRng(seed);
  const diskCount = difficulty === "hard" ? 4 : 3;
  const disks = Array.from({ length: diskCount }, (_, i) => diskCount - i); // [3,2,1] or [4,3,2,1]
  const initialPegs: PegState = [disks, [], []];

  // Build a non-trivial target configuration by scrambling from standard goal [ [], [], disks ]
  const targetPeg = rng() > 0.5 ? 2 : 1;
  const goalPegs: PegState = [[], [], []];
  goalPegs[targetPeg] = [...disks];

  // For medium/hard, optionally shift smallest disk to another peg for a custom mid-state target
  if (difficulty !== "easy") {
    const otherPeg = targetPeg === 2 ? 1 : 2;
    const top = goalPegs[targetPeg].pop()!;
    goalPegs[otherPeg].push(top);
  }

  const solved = solveTowerOfHanoi(initialPegs, goalPegs);
  return {
    initialPegs,
    goalPegs,
    diskCount,
    optimalMoves: solved.optimalMoves,
    solutionMoves: solved.solutionMoves,
  };
}
