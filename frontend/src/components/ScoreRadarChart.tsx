import React from "react";
import EvaluationWebChart, { EvaluationWebChartProps } from "./EvaluationWebChart";
import { SubScoresMap } from "../types/evaluation";

interface ScoreRadarChartProps extends Omit<EvaluationWebChartProps, "scores"> {
  scores: Record<string, number | undefined | null>;
  subScores?: SubScoresMap;
  showLabels?: boolean;
  size?: number;
}

export const ScoreRadarChart: React.FC<ScoreRadarChartProps> = ({
  scores,
  subScores,
  variant = "verbal",
  title,
  compact = false,
}) => {
  return (
    <EvaluationWebChart
      scores={scores}
      subScores={subScores}
      variant={variant}
      title={title}
      compact={compact}
    />
  );
};

export const MiniRadarChart: React.FC<{
  scores: Record<string, number | undefined | null>;
  subScores?: SubScoresMap;
}> = ({ scores, subScores }) => {
  return (
    <EvaluationWebChart
      scores={scores}
      subScores={subScores}
      variant="verbal"
      compact
    />
  );
};

export default ScoreRadarChart;
