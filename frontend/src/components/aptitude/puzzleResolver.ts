import { PuzzleType } from "./types";

export const VALID_PUZZLE_TYPES: readonly PuzzleType[] = [
  "eight_puzzle",
  "tower_of_hanoi",
  "geo_sudoku",
  "pipe_connect",
  "pattern_memory",
];

const VIRTUAL_ID_TO_PUZZLE: Record<number, PuzzleType> = {
  [-101]: "eight_puzzle",
  [-102]: "tower_of_hanoi",
  [-103]: "geo_sudoku",
  [-104]: "pipe_connect",
  [-105]: "pattern_memory",
};

export interface PuzzleResolvable {
  id?: number;
  question?: string;
  category?: string;
  puzzle_type?: string;
  puzzle_seed?: number;
  keywords?: string[];
}

export function resolvePuzzleType(q: PuzzleResolvable | null | undefined): PuzzleType | null {
  if (!q) return null;

  // Tier 1: explicit puzzle_type
  if (q.puzzle_type && (VALID_PUZZLE_TYPES as readonly string[]).includes(q.puzzle_type.trim())) {
    return q.puzzle_type.trim() as PuzzleType;
  }

  // Tier 2: keywords tag puzzle:<type>
  if (Array.isArray(q.keywords)) {
    for (const kw of q.keywords) {
      if (typeof kw === "string" && kw.startsWith("puzzle:")) {
        const candidate = kw.slice("puzzle:".length).trim();
        if ((VALID_PUZZLE_TYPES as readonly string[]).includes(candidate)) {
          return candidate as PuzzleType;
        }
      }
    }
  }

  // Tier 3: virtual negative ID
  if (typeof q.id === "number" && q.id in VIRTUAL_ID_TO_PUZZLE) {
    return VIRTUAL_ID_TO_PUZZLE[q.id];
  }

  // Tier 4: deterministic text match
  const lower = (q.question || "").toLowerCase();
  if (lower.includes("tower of hanoi")) return "tower_of_hanoi";
  if (lower.includes("geo-sudoku") || lower.includes("sudoku")) return "geo_sudoku";
  if (lower.includes("pipe connect") || lower.includes("conduit")) return "pipe_connect";
  if (lower.includes("pattern matrix") || lower.includes("pattern memory") || lower.includes("working memory")) {
    return "pattern_memory";
  }
  if (lower.includes("8-puzzle") || lower.includes("eight puzzle") || lower.includes("sliding")) {
    return "eight_puzzle";
  }

  return null;
}

export function resolvePuzzleSeed(q: PuzzleResolvable, sessionId?: string): number {
  if (typeof q.puzzle_seed === "number" && Number.isFinite(q.puzzle_seed) && q.puzzle_seed >= 1) {
    return Math.floor(q.puzzle_seed);
  }
  const input = `${sessionId || "local"}:${q.id ?? 0}:${q.question || ""}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 100 + (Math.abs(hash) % 900000);
}

export const VIRTUAL_APTITUDE_FALLBACKS = [
  {
    id: -101,
    question: "Interactive Spatial Search (8-Puzzle): Slide the numbered tiles into the Goal State in as few moves as possible.",
    ideal_answer: "Solve the 8-puzzle using minimal state-space transitions.",
    category: "aptitude",
    domain: "general",
    difficulty: "medium",
    keywords: ["puzzle:eight_puzzle", "spatial", "planning"],
    time_limit_seconds: 180,
    question_type: "aptitude" as const,
    puzzle_type: "eight_puzzle" as PuzzleType,
  },
  {
    id: -102,
    question: "Interactive Constraint Planning (Tower of Hanoi): Transfer all disks to the target peg configuration without placing a larger disk on a smaller one.",
    ideal_answer: "Transfer disks recursively in optimal moves.",
    category: "aptitude",
    domain: "general",
    difficulty: "medium",
    keywords: ["puzzle:tower_of_hanoi", "recursive", "planning"],
    time_limit_seconds: 180,
    question_type: "aptitude" as const,
    puzzle_type: "tower_of_hanoi" as PuzzleType,
  },
  {
    id: -103,
    question: "Interactive Deductive Logic (Geo-Sudoku): Fill the 4x4 grid so every row, column, and 2x2 box contains each geometric symbol once.",
    ideal_answer: "Deduce unique symbol placements without rule conflicts.",
    category: "aptitude",
    domain: "general",
    difficulty: "medium",
    keywords: ["puzzle:geo_sudoku", "deduction", "logic"],
    time_limit_seconds: 180,
    question_type: "aptitude" as const,
    puzzle_type: "geo_sudoku" as PuzzleType,
  },
  {
    id: -104,
    question: "Interactive Network Pathfinding (Pipe Connect): Rotate conduit tiles to route flow from Source to Goal.",
    ideal_answer: "Connect Source to Sink with minimal rotations.",
    category: "aptitude",
    domain: "general",
    difficulty: "medium",
    keywords: ["puzzle:pipe_connect", "rotation", "pathfinding"],
    time_limit_seconds: 180,
    question_type: "aptitude" as const,
    puzzle_type: "pipe_connect" as PuzzleType,
  },
  {
    id: -105,
    question: "Interactive Working Memory (Pattern Matrix): Memorize and recall the 3 progressive spatial sequences in exact order.",
    ideal_answer: "Recall all 3 spatial sequences accurately.",
    category: "aptitude",
    domain: "general",
    difficulty: "medium",
    keywords: ["puzzle:pattern_memory", "memory", "sequence"],
    time_limit_seconds: 180,
    question_type: "aptitude" as const,
    puzzle_type: "pattern_memory" as PuzzleType,
  },
];
