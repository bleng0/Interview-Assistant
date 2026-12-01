export type EvaluationSectorKey =
  | "content"
  | "delivery"
  | "communication"
  | "voice"
  | "confidence"
  | "structure"
  | "aptitude";

export type SubCriterionKey =
  | "semantic_alignment"
  | "keyword_coverage"
  | "conceptual_depth"
  | "pace_optimality"
  | "filler_control"
  | "conciseness"
  | "grammar_accuracy"
  | "lexical_diversity"
  | "sentence_cadence"
  | "transition_flow"
  | "professional_register"
  | "pitch_expressiveness"
  | "vocal_projection"
  | "pause_cadence"
  | "verbal_decisiveness"
  | "eye_contact"
  | "posture_stability"
  | "facial_engagement"
  | "situation_framing"
  | "task_ownership"
  | "action_specificity"
  | "result_quantification"
  | "move_optimality"
  | "planning_latency"
  | "rule_accuracy"
  | "backtrack_control"
  | "completion_completeness"
  | "first_move_deliberation"
  | "time_efficiency"
  | "pace_steadiness";

export type SubScoresMap = Partial<Record<SubCriterionKey | string, number>>;

export interface SectorMeta {
  key: EvaluationSectorKey;
  label: string;
  color: string;
}

export interface SubCriterionMeta {
  key: SubCriterionKey;
  sector: EvaluationSectorKey;
  shortLabel: string;
  fullLabel: string;
  description: string;
}

export const EVALUATION_SECTORS: SectorMeta[] = [
  { key: "content", label: "Content", color: "#3B82F6" },
  { key: "delivery", label: "Delivery", color: "#22C55E" },
  { key: "communication", label: "Communication", color: "#A855F7" },
  { key: "voice", label: "Voice", color: "#EAB308" },
  { key: "confidence", label: "Confidence", color: "#EF4444" },
  { key: "structure", label: "Structure", color: "#14B8A6" },
  { key: "aptitude", label: "Aptitude", color: "#06B6D4" },
];

export const SECTOR_COLOR_MAP: Record<EvaluationSectorKey, string> = {
  content: "#3B82F6",
  delivery: "#22C55E",
  communication: "#A855F7",
  voice: "#EAB308",
  confidence: "#EF4444",
  structure: "#14B8A6",
  aptitude: "#06B6D4",
};

export const VERBAL_SUB_CRITERIA_META: SubCriterionMeta[] = [
  { key: "semantic_alignment", sector: "content", shortLabel: "Semantic", fullLabel: "Semantic Match", description: "Cosine similarity to ideal answer" },
  { key: "keyword_coverage", sector: "content", shortLabel: "Keywords", fullLabel: "Keyword Hit", description: "Matched domain & ideal keywords" },
  { key: "conceptual_depth", sector: "content", shortLabel: "Depth", fullLabel: "Concept Depth", description: "Concrete metrics & multi-clause elaboration" },
  { key: "pace_optimality", sector: "delivery", shortLabel: "Pace", fullLabel: "Pace (WPM)", description: "Closeness to 130-160 WPM optimal band" },
  { key: "filler_control", sector: "delivery", shortLabel: "Fillers", fullLabel: "Filler Control", description: "Absence of filler words" },
  { key: "conciseness", sector: "delivery", shortLabel: "Concise", fullLabel: "Conciseness", description: "Focused duration & low repetition" },
  { key: "grammar_accuracy", sector: "communication", shortLabel: "Grammar", fullLabel: "Grammar", description: "Grammatical accuracy" },
  { key: "lexical_diversity", sector: "communication", shortLabel: "Lexical", fullLabel: "Lexical TTR", description: "Vocabulary richness & type-token ratio" },
  { key: "sentence_cadence", sector: "communication", shortLabel: "Cadence", fullLabel: "Cadence", description: "Sentence length variety" },
  { key: "transition_flow", sector: "communication", shortLabel: "Transitions", fullLabel: "Transitions", description: "Discourse connector density" },
  { key: "professional_register", sector: "communication", shortLabel: "Register", fullLabel: "Pro Register", description: "Action verbs & domain terminology" },
  { key: "pitch_expressiveness", sector: "voice", shortLabel: "Pitch", fullLabel: "Pitch Variety", description: "Vocal pitch expressiveness" },
  { key: "vocal_projection", sector: "voice", shortLabel: "Projection", fullLabel: "Projection", description: "Audio energy & projection" },
  { key: "pause_cadence", sector: "voice", shortLabel: "Pauses", fullLabel: "Pause Cadence", description: "Natural pause rhythm" },
  { key: "verbal_decisiveness", sector: "confidence", shortLabel: "Decisive", fullLabel: "Decisiveness", description: "Assertive phrasing without hedging" },
  { key: "eye_contact", sector: "confidence", shortLabel: "Eye Contact", fullLabel: "Eye Contact", description: "Camera eye-contact percentage" },
  { key: "posture_stability", sector: "confidence", shortLabel: "Stability", fullLabel: "Stability", description: "Head & posture steadiness" },
  { key: "facial_engagement", sector: "confidence", shortLabel: "Expression", fullLabel: "Expression", description: "Positive facial engagement" },
  { key: "situation_framing", sector: "structure", shortLabel: "Situation (S)", fullLabel: "Situation (S)", description: "Context & problem framing" },
  { key: "task_ownership", sector: "structure", shortLabel: "Task (T)", fullLabel: "Task (T)", description: "Personal responsibility & goal" },
  { key: "action_specificity", sector: "structure", shortLabel: "Action (A)", fullLabel: "Action (A)", description: "Concrete execution steps" },
  { key: "result_quantification", sector: "structure", shortLabel: "Result (R)", fullLabel: "Result (R)", description: "Quantified outcome & impact" },
];

export const APTITUDE_CORE_META: SubCriterionMeta[] = [
  { key: "move_optimality", sector: "aptitude", shortLabel: "Optimality", fullLabel: "Path Optimality", description: "Moves taken vs. optimal par" },
  { key: "planning_latency", sector: "aptitude", shortLabel: "Planning", fullLabel: "Planning Speed", description: "First-move deliberation & time margin" },
  { key: "rule_accuracy", sector: "aptitude", shortLabel: "Accuracy", fullLabel: "Rule Accuracy", description: "Constraint & rule adherence" },
  { key: "backtrack_control", sector: "aptitude", shortLabel: "Loop Ctrl", fullLabel: "Loop Avoidance", description: "Low state revisits & resets" },
];

export const APTITUDE_8_SPOKE_META: SubCriterionMeta[] = [
  ...APTITUDE_CORE_META,
  { key: "completion_completeness", sector: "aptitude", shortLabel: "Completion", fullLabel: "Completion", description: "Puzzle completion ratio" },
  { key: "first_move_deliberation", sector: "aptitude", shortLabel: "Deliberation", fullLabel: "First-Move Deliberation", description: "Initial lookahead quality" },
  { key: "time_efficiency", sector: "aptitude", shortLabel: "Time Eff.", fullLabel: "Time Efficiency", description: "Remaining time budget" },
  { key: "pace_steadiness", sector: "aptitude", shortLabel: "Steadiness", fullLabel: "Pace Steadiness", description: "Consistent move cadence" },
];

export const ALL_26_SUB_CRITERIA_META: SubCriterionMeta[] = [
  ...VERBAL_SUB_CRITERIA_META,
  ...APTITUDE_CORE_META,
];

function clamp100(val: unknown, fallback = 70): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
}

export function deriveSubScoresFromLegacyScores(
  scores: Record<string, number | undefined | null>,
  subScores?: SubScoresMap
): Record<string, number> {
  const out: Record<string, number> = {};
  const parentFallback = (sector: EvaluationSectorKey): number => {
    const raw = scores[sector] ?? scores.final ?? 70;
    return clamp100(raw, 70);
  };

  for (const meta of ALL_26_SUB_CRITERIA_META) {
    const direct = subScores?.[meta.key];
    if (direct !== undefined && direct !== null && Number.isFinite(Number(direct))) {
      out[meta.key] = clamp100(direct, 70);
    } else if (meta.sector !== "aptitude") {
      out[meta.key] = parentFallback(meta.sector);
    }
  }

  for (const meta of APTITUDE_8_SPOKE_META) {
    const direct = subScores?.[meta.key];
    if (direct !== undefined && direct !== null && Number.isFinite(Number(direct))) {
      out[meta.key] = clamp100(direct, 70);
    }
  }

  return out;
}
