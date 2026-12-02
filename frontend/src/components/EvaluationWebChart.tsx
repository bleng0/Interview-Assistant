import React, { useMemo, useState } from "react";
import {
  ALL_26_SUB_CRITERIA_META,
  APTITUDE_8_SPOKE_META,
  EVALUATION_SECTORS,
  EvaluationSectorKey,
  SECTOR_COLOR_MAP,
  SubCriterionMeta,
  SubScoresMap,
  VERBAL_SUB_CRITERIA_META,
  deriveSubScoresFromLegacyScores,
} from "../types/evaluation";

export interface EvaluationWebChartProps {
  scores: Record<string, number | undefined | null>;
  subScores?: SubScoresMap;
  previousSubScores?: SubScoresMap;
  subScoreDeltas?: SubScoresMap;
  variant?: "verbal" | "aptitude" | "combined" | "auto";
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

interface PositionedSpoke {
  meta: SubCriterionMeta;
  score: number;
  angleDeg: number;
  angleRad: number;
  vx: number;
  vy: number;
  lx: number;
  ly: number;
  tickX: number;
  tickY: number;
  textAnchor: "start" | "end" | "middle";
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeArc(cx: number, cy: number, r: number, startRad: number, endRad: number): string {
  const start = polarToCartesian(cx, cy, r, startRad);
  const end = polarToCartesian(cx, cy, r, endRad);
  const largeArc = endRad - startRad > Math.PI ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const EvaluationWebChart: React.FC<EvaluationWebChartProps> = ({
  scores,
  subScores,
  previousSubScores,
  subScoreDeltas,
  variant = "auto",
  title,
  subtitle,
  compact = false,
}) => {
  const [activeSector, setActiveSector] = useState<EvaluationSectorKey | "all">("all");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const resolvedSubScores = useMemo(
    () => deriveSubScoresFromLegacyScores(scores || {}, subScores),
    [scores, subScores]
  );

  const resolvedVariant: "verbal" | "aptitude" | "combined" = useMemo(() => {
    if (variant !== "auto") return variant;
    const hasAptitude =
      subScores &&
      APTITUDE_8_SPOKE_META.some(
        (m) => subScores[m.key] !== undefined && subScores[m.key] !== null
      );
    return hasAptitude ? "combined" : "verbal";
  }, [variant, subScores]);

  const activeMetas: SubCriterionMeta[] = useMemo(() => {
    if (resolvedVariant === "aptitude") return APTITUDE_8_SPOKE_META;
    if (resolvedVariant === "combined") return ALL_26_SUB_CRITERIA_META;
    return VERBAL_SUB_CRITERIA_META;
  }, [resolvedVariant]);

  const visibleSectors = useMemo(() => {
    const present = new Set(activeMetas.map((m) => m.sector));
    return EVALUATION_SECTORS.filter((s) => present.has(s.key));
  }, [activeMetas]);

  const cx = 340;
  const cy = 280;
  const radius = 165;

  const spokes: PositionedSpoke[] = useMemo(() => {
    const n = activeMetas.length;
    const raw = activeMetas.map((meta, i) => {
      const angleDeg = -90 + (i * 360) / n;
      const angleRad = (angleDeg * Math.PI) / 180;
      const score = Number.isFinite(resolvedSubScores[meta.key]) ? resolvedSubScores[meta.key] : 70;
      const rVal = (Math.max(0, Math.min(100, score)) / 100) * radius;
      const v = polarToCartesian(cx, cy, rVal, angleRad);
      const tick = polarToCartesian(cx, cy, radius * 1.07, angleRad);
      const lbl = polarToCartesian(cx, cy, radius * 1.24, angleRad);
      const cosA = Math.cos(angleRad);
      const textAnchor: "start" | "end" | "middle" =
        Math.abs(cosA) < 0.12 ? "middle" : cosA > 0 ? "start" : "end";

      return {
        meta,
        score,
        angleDeg,
        angleRad,
        vx: v.x,
        vy: v.y,
        lx: lbl.x,
        ly: lbl.y,
        tickX: tick.x,
        tickY: tick.y,
        textAnchor,
      };
    });

    // De-collide labels per hemisphere (minimum 16px vertical separation)
    const separateHemisphere = (items: PositionedSpoke[]) => {
      const sorted = [...items].sort((a, b) => a.ly - b.ly);
      for (let i = 1; i < sorted.length; i++) {
        const minGap = 16;
        if (sorted[i].ly - sorted[i - 1].ly < minGap) {
          sorted[i].ly = sorted[i - 1].ly + minGap;
        }
      }
      // Clamp within SVG height
      for (let i = sorted.length - 1; i >= 0; i--) {
        if (sorted[i].ly > 542) sorted[i].ly = 542;
        if (i < sorted.length - 1 && sorted[i + 1].ly - sorted[i].ly < 15) {
          sorted[i].ly = sorted[i + 1].ly - 15;
        }
      }
    };

    separateHemisphere(raw.filter((s) => s.textAnchor === "start" || (s.textAnchor === "middle" && s.ly < cy)));
    separateHemisphere(raw.filter((s) => s.textAnchor === "end" || (s.textAnchor === "middle" && s.ly >= cy)));

    return raw;
  }, [activeMetas, resolvedSubScores]);

  const polygonPoints = useMemo(
    () => spokes.map((s) => `${s.vx.toFixed(1)},${s.vy.toFixed(1)}`).join(" "),
    [spokes]
  );

  const prevPolygonPoints = useMemo(() => {
    if (!previousSubScores || Object.keys(previousSubScores).length === 0) return null;
    return spokes
      .map((s) => {
        const rawPrev = previousSubScores[s.meta.key];
        const prevScore =
          rawPrev !== undefined && rawPrev !== null && Number.isFinite(Number(rawPrev))
            ? Math.max(0, Math.min(100, Number(rawPrev)))
            : s.score;
        const rVal = (prevScore / 100) * radius;
        const p = polarToCartesian(cx, cy, rVal, s.angleRad);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");
  }, [previousSubScores, spokes]);

  const sectorArcs = useMemo(() => {
    const n = spokes.length;
    if (n === 0) return [];
    const stepRad = (2 * Math.PI) / n;
    const groups: Array<{ sector: EvaluationSectorKey; startRad: number; endRad: number }> = [];
    let current: { sector: EvaluationSectorKey; startRad: number; endRad: number } | null = null;

    spokes.forEach((s) => {
      const sStart = s.angleRad - stepRad * 0.42;
      const sEnd = s.angleRad + stepRad * 0.42;
      if (!current || current.sector !== s.meta.sector) {
        if (current) groups.push(current);
        current = { sector: s.meta.sector, startRad: sStart, endRad: sEnd };
      } else {
        current.endRad = sEnd;
      }
    });
    if (current) groups.push(current);
    return groups;
  }, [spokes]);

  const hoveredSpoke = useMemo(
    () => spokes.find((s) => s.meta.key === hoveredKey) || null,
    [spokes, hoveredKey]
  );

  const filteredSpokes = useMemo(
    () => (activeSector === "all" ? spokes : spokes.filter((s) => s.meta.sector === activeSector)),
    [spokes, activeSector]
  );

  return (
    <div className="w-full flex flex-col gap-3">
      {(title || subtitle) && (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          {title && <h3 className="text-sm font-semibold text-slate-200">{title}</h3>}
          {subtitle && <span className="text-xs text-slate-400">{subtitle}</span>}
        </div>
      )}

      {/* Sector Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveSector("all")}
          className={`px-2.5 py-1 rounded-full text-xs font-medium transition ${
            activeSector === "all"
              ? "bg-slate-100 text-slate-900"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          All ({spokes.length})
        </button>
        {visibleSectors.map((sec) => {
          const isSelected = activeSector === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              data-testid={`sector-pill-${sec.key}`}
              onClick={() => setActiveSector(isSelected ? "all" : sec.key)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition flex items-center gap-1.5 border ${
                isSelected
                  ? "border-white text-white"
                  : "border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
              }`}
              style={isSelected ? { backgroundColor: sec.color } : undefined}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sec.color }} />
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* Radial Web SVG */}
      <div className="relative w-full flex justify-center">
        <svg
          data-testid="evaluation-web-svg"
          viewBox="0 0 680 560"
          className={`w-full ${compact ? "max-h-[340px]" : "max-h-[430px] xl:max-h-[520px]"} select-none`}
        >
          {/* Concentric rings */}
          {[20, 40, 60, 80, 100].map((ring) => (
            <circle
              key={ring}
              cx={cx}
              cy={cy}
              r={(ring / 100) * radius}
              fill="none"
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray={ring === 100 ? undefined : "3 3"}
              strokeWidth={ring === 100 ? 1.5 : 1}
            />
          ))}

          {/* Outer sector color arcs */}
          {sectorArcs.map((arc, idx) => (
            <path
              key={`${arc.sector}-${idx}`}
              d={describeArc(cx, cy, radius * 1.06, arc.startRad, arc.endRad)}
              fill="none"
              stroke={SECTOR_COLOR_MAP[arc.sector]}
              strokeWidth={4}
              strokeLinecap="round"
              opacity={activeSector === "all" || activeSector === arc.sector ? 0.9 : 0.25}
            />
          ))}

          {/* Spokes */}
          {spokes.map((s) => {
            const end = polarToCartesian(cx, cy, radius, s.angleRad);
            const dimmed = activeSector !== "all" && activeSector !== s.meta.sector;
            return (
              <line
                key={`spoke-${s.meta.key}`}
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke="rgba(148,163,184,0.2)"
                strokeWidth={1}
                opacity={dimmed ? 0.2 : 1}
              />
            );
          })}

          {/* Previous Session Comparison Polygon (if provided) */}
          {prevPolygonPoints && (
            <polygon
              data-testid="evaluation-web-prev-polygon"
              points={prevPolygonPoints}
              fill="none"
              stroke="rgba(148, 163, 184, 0.55)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              strokeLinejoin="round"
            />
          )}

          {/* Score Polygon */}
          <polygon
            data-testid="evaluation-web-polygon"
            points={polygonPoints}
            fill="rgba(56, 189, 248, 0.22)"
            stroke="#38BDF8"
            strokeWidth={2}
            strokeLinejoin="round"
          />

          {/* Vertices + Leader Ticks + Labels */}
          {spokes.map((s) => {
            const color = SECTOR_COLOR_MAP[s.meta.sector];
            const dimmed = activeSector !== "all" && activeSector !== s.meta.sector;
            return (
              <g key={s.meta.key} opacity={dimmed ? 0.22 : 1}>
                <polyline
                  points={`${s.tickX.toFixed(1)},${s.tickY.toFixed(1)} ${s.lx.toFixed(1)},${s.ly.toFixed(1)}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={0.9}
                  opacity={0.55}
                />
                <text
                  data-testid={`web-label-${s.meta.key}`}
                  x={s.lx}
                  y={s.ly}
                  textAnchor={s.textAnchor}
                  dominantBaseline="central"
                  fill="#CBD5E1"
                  fontSize={10.5}
                  fontWeight={500}
                >
                  {s.meta.shortLabel}
                </text>
                <circle
                  data-testid={`web-vertex-${s.meta.key}`}
                  cx={s.vx}
                  cy={s.vy}
                  r={hoveredKey === s.meta.key ? 6 : 4}
                  fill={color}
                  stroke="#0F172A"
                  strokeWidth={1.5}
                  tabIndex={0}
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => setHoveredKey(s.meta.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onFocus={() => setHoveredKey(s.meta.key)}
                  onBlur={() => setHoveredKey(null)}
                />
              </g>
            );
          })}
        </svg>

        {hoveredSpoke && (
          <div
            data-testid="web-tooltip"
            className="pointer-events-none absolute top-2 right-2 z-20 rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl"
          >
            <div className="font-semibold text-white">{hoveredSpoke.meta.fullLabel}</div>
            <div className="text-slate-300">
              Score: <span className="font-bold text-sky-400">{Math.round(hoveredSpoke.score)}</span> / 100
            </div>
            <div className="text-[11px] text-slate-400">{hoveredSpoke.meta.description}</div>
          </div>
        )}
      </div>

      {/* Compact Sub-Criteria Breakdown Grid */}
      {!compact && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-32 overflow-y-auto pr-1">
          {filteredSpokes.map((s) => {
            const rawDelta = subScoreDeltas?.[s.meta.key];
            const hasDelta = rawDelta !== undefined && rawDelta !== null && Number.isFinite(Number(rawDelta));
            const delta = hasDelta ? Number(rawDelta) : 0;
            const deltaText = delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
            const deltaCls =
              delta > 0 ? "text-emerald-400" : delta < 0 ? "text-rose-400" : "text-slate-400";
            return (
              <div
                key={s.meta.key}
                data-testid={`subscore-row-${s.meta.key}`}
                className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-xs"
              >
                <span className="truncate text-slate-300">{s.meta.shortLabel}</span>
                <span className="flex items-center gap-1.5 ml-2 shrink-0">
                  <span className="font-semibold text-slate-100">{Math.round(s.score)}</span>
                  {hasDelta && (
                    <span
                      data-testid={`web-delta-${s.meta.key}`}
                      className={`text-[10px] font-semibold ${deltaCls}`}
                    >
                      {deltaText}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default EvaluationWebChart;
