"""Idempotent seeder for 10 curated interactive aptitude questions in Supabase public.questions."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.supabase_db import get_supabase

APTITUDE_QUESTIONS = [
    {
        "question": "Interactive Spatial Search (8-Puzzle - Easy): Slide the numbered tiles into the Goal State in as few moves as possible.",
        "ideal_answer": "Solve the 8-puzzle using minimal state-space transitions.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "easy",
        "keywords": ["puzzle:eight_puzzle", "spatial", "planning"],
    },
    {
        "question": "Interactive Spatial Search (8-Puzzle - Hard): Navigate a deeper 3x3 scramble back to the Goal State.",
        "ideal_answer": "Plan multi-step tile rotations without revisiting prior states.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "hard",
        "keywords": ["puzzle:eight_puzzle", "spatial", "lookahead"],
    },
    {
        "question": "Interactive Constraint Planning (Tower of Hanoi - Easy): Transfer all 3 disks to the target peg configuration.",
        "ideal_answer": "Transfer disks recursively without placing a larger disk on a smaller one.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "easy",
        "keywords": ["puzzle:tower_of_hanoi", "recursive", "planning"],
    },
    {
        "question": "Interactive Constraint Planning (Tower of Hanoi - Hard): Transfer 4 disks to the custom target peg configuration.",
        "ideal_answer": "Execute optimal 4-disk recursive transfers.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "hard",
        "keywords": ["puzzle:tower_of_hanoi", "recursive", "constraints"],
    },
    {
        "question": "Interactive Deductive Logic (Geo-Sudoku - Medium): Fill the 4x4 grid so every row, column, and 2x2 box contains each geometric symbol once.",
        "ideal_answer": "Deduce unique symbol placements with zero conflicts.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "medium",
        "keywords": ["puzzle:geo_sudoku", "deduction", "logic"],
    },
    {
        "question": "Interactive Deductive Logic (Geo-Sudoku - Hard): Complete the sparse 4x4 geometric constraint grid.",
        "ideal_answer": "Apply elimination across rows, columns, and 2x2 boxes.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "hard",
        "keywords": ["puzzle:geo_sudoku", "deduction", "elimination"],
    },
    {
        "question": "Interactive Network Pathfinding (Pipe Connect - Easy): Rotate conduit tiles to route flow from Source to Goal.",
        "ideal_answer": "Connect Source to Sink with minimal rotations.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "easy",
        "keywords": ["puzzle:pipe_connect", "rotation", "pathfinding"],
    },
    {
        "question": "Interactive Network Pathfinding (Pipe Connect - Medium): Route conduit flow across a 5x5 grid with obstacles.",
        "ideal_answer": "Identify the unobstructed conduit path and rotate tiles efficiently.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "medium",
        "keywords": ["puzzle:pipe_connect", "rotation", "network"],
    },
    {
        "question": "Interactive Working Memory (Pattern Matrix - Easy): Memorize and recall 3 progressive spatial sequences.",
        "ideal_answer": "Recall all 3 spatial sequences in exact order.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "easy",
        "keywords": ["puzzle:pattern_memory", "memory", "sequence"],
    },
    {
        "question": "Interactive Working Memory (Pattern Matrix - Hard): Memorize and recall 3 extended spatial sequences.",
        "ideal_answer": "Maintain visuospatial working memory across 5-7 step sequences.",
        "category": "aptitude",
        "domain": "general",
        "difficulty": "hard",
        "keywords": ["puzzle:pattern_memory", "memory", "working_memory"],
    },
]


def main():
    sb = get_supabase()
    existing = sb.table("questions").select("question").eq("category", "aptitude").execute()
    existing_texts = {row["question"] for row in (existing.data or [])}
    to_insert = [q for q in APTITUDE_QUESTIONS if q["question"] not in existing_texts]
    if to_insert:
        sb.table("questions").insert(to_insert).execute()
    print(f"Seeded {len(to_insert)} new aptitude questions (existing: {len(existing_texts)}).")


if __name__ == "__main__":
    main()
