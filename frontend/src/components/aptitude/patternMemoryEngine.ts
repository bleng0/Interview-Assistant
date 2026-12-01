import { createSeededRng } from "./prng";
import { PuzzleDifficulty } from "./types";

export function generatePatternRounds(
  seed: number,
  difficulty: PuzzleDifficulty
): { gridSize: 4; rounds: number[][] } {
  const rng = createSeededRng(seed);
  const lengths =
    difficulty === "easy" ? [3, 4, 5] : difficulty === "medium" ? [4, 5, 6] : [5, 6, 7];

  const rounds: number[][] = lengths.map((len) => {
    const pool = Array.from({ length: 16 }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, len);
  });

  return { gridSize: 4, rounds };
}
