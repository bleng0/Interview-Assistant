import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Clock, SkipForward, Sparkles } from "lucide-react";
import EightPuzzleGame from "./EightPuzzleGame";
import TowerOfHanoiGame from "./TowerOfHanoiGame";
import GeoSudokuGame from "./GeoSudokuGame";
import PipeConnectGame from "./PipeConnectGame";
import PatternMemoryGame from "./PatternMemoryGame";
import { resolvePuzzleSeed, resolvePuzzleType } from "./puzzleResolver";
import { PuzzleDifficulty, PuzzleTelemetry, PuzzleType } from "./types";
import { AudioFeedbackResponse, Question, submitAptitudeAttempt } from "../../api/apiClient";

export interface AptitudeArenaProps {
  question: Question;
  questionIndex: number;
  totalQuestions: number;
  userId: string;
  sessionId: string;
  domain: string;
  onComplete: (feedback: AudioFeedbackResponse) => void;
  onSkip: () => void;
  onBack: () => void;
  harnessMode?: boolean;
}

export const AptitudeArena: React.FC<AptitudeArenaProps> = ({
  question,
  questionIndex,
  totalQuestions,
  userId,
  sessionId,
  domain,
  onComplete,
  onSkip,
  onBack,
  harnessMode = false,
}) => {
  const puzzleType: PuzzleType = resolvePuzzleType(question) || "eight_puzzle";
  const seed = harnessMode
    ? question.puzzle_seed ?? 42
    : resolvePuzzleSeed(question, sessionId);
  const difficulty: PuzzleDifficulty =
    question.difficulty === "easy" || question.difficulty === "hard" ? question.difficulty : "medium";
  const timeLimit = question.time_limit_seconds ?? 180;

  const [secondsLeft, setSecondsLeft] = useState(timeLimit);
  const [moves, setMoves] = useState(0);
  const [par, setPar] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSecondsLeft(timeLimit);
  }, [question.id, timeLimit]);

  const handlePuzzleComplete = useCallback(
    async (telemetry: PuzzleTelemetry) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        const feedback = await submitAptitudeAttempt({
          question_id: question.id,
          question_text: question.question,
          user_id: userId,
          session_id: sessionId,
          question_order: questionIndex + 1,
          domain,
          difficulty,
          time_limit_seconds: timeLimit,
          telemetry,
        });
        onComplete(feedback);
      } catch {
        // Fallback local feedback if offline/mocked
        onComplete({
          attempt_id: 0,
          question_id: question.id,
          question_text: question.question,
          transcript: `[${puzzleType.toUpperCase()}] ${telemetry.solved ? "Solved" : "Attempted"} in ${telemetry.moves_taken} moves`,
          duration_seconds: telemetry.duration_seconds,
          scores: {
            content: telemetry.solved ? 90 : 40,
            delivery: 85,
            communication: telemetry.completion_ratio * 100,
            voice: 85,
            confidence: Math.max(0, 100 - telemetry.rule_violations * 12),
            structure: Math.max(0, 100 - telemetry.state_revisits * 8),
            final: telemetry.solved ? 88 : 45,
            wpm: 0,
            filler_count: 0,
            grammar_errors: telemetry.rule_violations,
            relevance: telemetry.completion_ratio,
            sub_scores: {
              move_optimality: telemetry.solved ? 95 : 40,
              planning_latency: 85,
              rule_accuracy: Math.max(0, 100 - telemetry.rule_violations * 12),
              backtrack_control: Math.max(0, 100 - telemetry.state_revisits * 8),
              completion_completeness: telemetry.completion_ratio * 100,
              first_move_deliberation: 85,
              time_efficiency: 85,
              pace_steadiness: 90,
            },
          },
          feedback: {
            summary: `Completed ${puzzleType.replace("_", " ")} in ${telemetry.moves_taken} moves.`,
            tips: ["Great spatial reasoning."],
          },
          keywords_found: [],
          keywords_missing: [],
          puzzle_metrics: telemetry as unknown as Record<string, unknown>,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [difficulty, domain, onComplete, puzzleType, question.id, question.question, questionIndex, sessionId, submitting, timeLimit, userId]
  );

  useEffect(() => {
    if (secondsLeft <= 0) {
      handlePuzzleComplete({
        puzzle_type: puzzleType,
        seed,
        difficulty,
        solved: false,
        completion_ratio: 0,
        moves_taken: moves,
        optimal_moves: par,
        duration_seconds: timeLimit,
        first_move_latency_ms: timeLimit * 1000,
        rule_violations: 0,
        state_revisits: 0,
        resets_used: 0,
        move_log: [],
      });
      return;
    }
    const timer = window.setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearInterval(timer);
  }, [difficulty, handlePuzzleComplete, moves, par, puzzleType, secondsLeft, seed, timeLimit]);

  const handleProgress = useCallback((m: number, p: number) => {
    setMoves(m);
    setPar(p);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div
      data-testid="aptitude-arena"
      className="h-[100dvh] max-h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100 grid grid-rows-[auto_1fr_auto]"
    >
      {/* Row 1: Top Bar */}
      <header className="h-14 px-6 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          <span className="text-xs font-semibold text-slate-300">
            Q{questionIndex + 1} / {totalQuestions}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-cyan-950 text-cyan-300 border border-cyan-800 shrink-0">
            <Sparkles className="w-3 h-3" /> Interactive Aptitude
          </span>
          <p
            data-testid="arena-question-text"
            className="hidden md:block truncate max-w-[36vw] text-xs text-slate-300"
            title={question.question}
          >
            {question.question}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-slate-300">
            Moves: <strong className="text-white">{moves}</strong> | Goal Par: <strong className="text-sky-400">{par}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 font-mono text-slate-100">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            {mins}:{secs.toString().padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1"
          >
            Skip <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Row 2: Main Split Workspace */}
      <main className="min-h-0 px-6 py-3 max-w-[1920px] mx-auto w-full flex items-center justify-center">
        {puzzleType === "eight_puzzle" && (
          <EightPuzzleGame seed={seed} difficulty={difficulty} onComplete={handlePuzzleComplete} onProgress={handleProgress} harnessMode={harnessMode} />
        )}
        {puzzleType === "tower_of_hanoi" && (
          <TowerOfHanoiGame seed={seed} difficulty={difficulty} onComplete={handlePuzzleComplete} onProgress={handleProgress} harnessMode={harnessMode} />
        )}
        {puzzleType === "geo_sudoku" && (
          <GeoSudokuGame seed={seed} difficulty={difficulty} onComplete={handlePuzzleComplete} onProgress={handleProgress} harnessMode={harnessMode} />
        )}
        {puzzleType === "pipe_connect" && (
          <PipeConnectGame seed={seed} difficulty={difficulty} onComplete={handlePuzzleComplete} onProgress={handleProgress} harnessMode={harnessMode} />
        )}
        {puzzleType === "pattern_memory" && (
          <PatternMemoryGame seed={seed} difficulty={difficulty} onComplete={handlePuzzleComplete} onProgress={handleProgress} harnessMode={harnessMode} />
        )}
      </main>

      {/* Row 3: Footer Status Strip */}
      <footer className="h-10 px-6 border-t border-slate-800 bg-slate-900/70 flex items-center justify-center text-[11px] text-slate-400">
        Keyboard shortcuts active • Z to Undo • R to Reset • Enter to Submit
      </footer>
    </div>
  );
};

export default AptitudeArena;
