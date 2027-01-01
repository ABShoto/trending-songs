import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  ALL_TRENDING_COUNTRIES,
  formatChartDate,
  getCountryRpmRank,
  getSongRankHistory,
} from '../constants';
import type { DailyRankPoint, TrendingSong } from '../types';

export const CountryFlag: React.FC<{ code: string; className?: string }> = ({
  code,
  className = 'w-4 h-3',
}) => {
  const [imgError, setImgError] = useState(false);
  const c = (code || 'global').toLowerCase();
  const country = ALL_TRENDING_COUNTRIES.find((x) => x.id === c);

  if (imgError) {
    return <span className="text-xs select-none">{country?.flag || '🌐'}</span>;
  }

  return (
    <img
      src={`./flags/${c}.svg`}
      alt={code.toUpperCase()}
      className={`${className} object-cover rounded-xs shadow-xs inline-block align-middle shrink-0`}
      onError={() => setImgError(true)}
    />
  );
};

export const SongBreakoutBadge: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span
    className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 whitespace-nowrap shrink-0"
    title="Breakout song: newly charted, 3+ rank jump, or ≤7 days on chart"
  >
    <Sparkles className="w-2.5 h-2.5 text-amber-400 shrink-0" />
    {!compact && <span>Breakout</span>}
  </span>
);

function parseChartDateMs(dateStr: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

interface TrajectoryGeometry {
  coords: Array<{ x: number; y: number }>;
  runs: Array<{
    pathD: string;
    areaPathD: string;
  }>;
  gaps: Array<{
    pathD: string;
    midX: number;
    missingDays: number;
    startDate: string;
    endDate: string;
  }>;
}

function buildTrajectoryGeometry(
  points: DailyRankPoint[],
  padLeft: number,
  usableW: number,
  padTop: number,
  usableH: number,
  chartMin: number,
  range: number
): TrajectoryGeometry {
  if (points.length === 0) {
    return { coords: [], runs: [], gaps: [] };
  }

  const bottomY = padTop + usableH;
  const parsedMs = points.map((p) => parseChartDateMs(p.date));
  const hasValidDates = parsedMs.every((ms): ms is number => ms !== null);
  const firstMs = hasValidDates ? parsedMs[0]! : 0;
  const lastMs = hasValidDates ? parsedMs[parsedMs.length - 1]! : 0;
  const useCalendarX = hasValidDates && lastMs > firstMs;

  const getY = (rank: number) => padTop + ((rank - chartMin) / range) * usableH;
  const getX = (idx: number) => {
    if (points.length <= 1) return padLeft + usableW / 2;
    if (useCalendarX) {
      return padLeft + ((parsedMs[idx]! - firstMs) / (lastMs - firstMs)) * usableW;
    }
    return padLeft + (idx / (points.length - 1)) * usableW;
  };

  const coords = points.map((p, i) => ({ x: getX(i), y: getY(p.rank) }));
  const runs: TrajectoryGeometry['runs'] = [];
  const gaps: TrajectoryGeometry['gaps'] = [];

  let currentRun: Array<{ x: number; y: number }> = [coords[0]];

  const flushRun = (run: Array<{ x: number; y: number }>) => {
    if (run.length < 2) return;
    const pathD = run
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const areaPathD =
      `M ${run[0].x.toFixed(1)},${bottomY.toFixed(1)} ` +
      run.map((pt) => `L ${pt.x.toFixed(1)},${pt.y.toFixed(1)} `).join('') +
      `L ${run[run.length - 1].x.toFixed(1)},${bottomY.toFixed(1)} Z`;
    runs.push({ pathD, areaPathD });
  };

  for (let i = 1; i < points.length; i++) {
    const prevMs = parsedMs[i - 1];
    const currMs = parsedMs[i];
    const dayDiff = prevMs !== null && currMs !== null ? Math.round((currMs - prevMs) / 86400000) : 1;
    const pt = coords[i];

    if (dayDiff > 1 && useCalendarX) {
      flushRun(currentRun);
      const prevPt = currentRun[currentRun.length - 1];
      const gapStartX = padLeft + ((prevMs! + 86400000 - firstMs) / (lastMs - firstMs)) * usableW;
      const gapEndX = padLeft + ((currMs! - 86400000 - firstMs) / (lastMs - firstMs)) * usableW;
      const startDate = new Date(prevMs! + 86400000).toISOString().slice(0, 10);
      const endDate = new Date(currMs! - 86400000).toISOString().slice(0, 10);
      gaps.push({
        pathD: `M ${prevPt.x.toFixed(1)} ${prevPt.y.toFixed(1)} L ${gapStartX.toFixed(1)} ${bottomY.toFixed(1)} L ${gapEndX.toFixed(1)} ${bottomY.toFixed(1)} L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
        midX: (gapStartX + gapEndX) / 2,
        missingDays: dayDiff - 1,
        startDate,
        endDate,
      });
      currentRun = [pt];
    } else {
      currentRun.push(pt);
    }
  }
  flushRun(currentRun);

  return { coords, runs, gaps };
}

export const MiniRankSparkline: React.FC<{
  points: DailyRankPoint[];
  width?: number;
  height?: number;
  className?: string;
}> = ({ points, width = 36, height = 16, className = '' }) => {
  if (!points || points.length === 0) return null;

  if (points.length === 1) {
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`shrink-0 overflow-visible ${className}`}>
        <circle cx={width / 2} cy={height / 2} r={2} fill="#64748b" />
      </svg>
    );
  }

  const ranks = points.map((p) => p.rank);
  const minRank = Math.min(...ranks);
  const maxRank = Math.max(...ranks);
  const padY = 2.5;
  const padX = 2;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const range = maxRank === minRank ? 2 : maxRank - minRank;

  const { coords, runs, gaps } = buildTrajectoryGeometry(points, padX, usableW, padY, usableH, minRank, range);
  const firstRank = points[0].rank;
  const lastRank = points[points.length - 1].rank;
  const strokeColor = lastRank < firstRank ? '#10b981' : lastRank > firstRank ? '#f43f5e' : '#38bdf8';
  const lastPt = coords[coords.length - 1];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`shrink-0 overflow-visible ${className}`}>
      {gaps.map((gap, idx) => (
        <path
          key={`gap-${idx}`}
          d={gap.pathD}
          fill="none"
          stroke="#64748b"
          strokeWidth="1.2"
          strokeDasharray="2,2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {runs.map((run, idx) => (
        <path
          key={`run-${idx}`}
          d={run.pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={lastPt.x} cy={lastPt.y} r={1.8} fill={strokeColor} />
    </svg>
  );
};

export const DailyRankTrajectoryChart: React.FC<{
  song: TrendingSong;
  defaultCountry?: string;
  selectedCountryProp?: string;
  onSelectCountry?: (code: string) => void;
}> = ({ song, defaultCountry = 'us', selectedCountryProp, onSelectCountry }) => {
  const availableCountries = useMemo(() => {
    const fromTrending = song.trending_in?.map((t) => t.code) || [];
    const fromHist = Object.keys(song.rank_history || {});
    const set = new Set<string>([...fromTrending, ...fromHist]);
    if (set.size === 0) return ['us'];
    return Array.from(set).sort((a, b) => getCountryRpmRank(a) - getCountryRpmRank(b));
  }, [song]);

  const [activeCountry, setActiveCountry] = useState<string>(() => {
    const target = selectedCountryProp || defaultCountry;
    if (target && target !== 'all' && availableCountries.includes(target)) return target;
    return availableCountries[0] || 'us';
  });

  useEffect(() => {
    const target = selectedCountryProp || defaultCountry;
    if (target && target !== 'all' && availableCountries.includes(target)) {
      setActiveCountry(target);
    } else if (!availableCountries.includes(activeCountry)) {
      setActiveCountry(availableCountries[0] || 'us');
    }
  }, [song, defaultCountry, selectedCountryProp, availableCountries, activeCountry]);

  const points = useMemo(() => getSongRankHistory(song, activeCountry), [song, activeCountry]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveIdx(null);
  }, [song.id, activeCountry]);

  const ranks = points.map((p) => p.rank);
  const minRank = Math.min(...ranks);
  const maxRank = Math.max(...ranks);
  const chartMin = Math.max(1, minRank - (maxRank === minRank ? 2 : 1));
  const chartMax = Math.min(50, maxRank + (maxRank === minRank ? 2 : 1));
  const range = chartMax - chartMin || 1;

  const svgW = 320;
  const svgH = 104;
  const padTop = 14;
  const padBottom = 20;
  const padLeft = 28;
  const padRight = 16;
  const usableW = svgW - padLeft - padRight;
  const usableH = svgH - padTop - padBottom;
  const bottomY = padTop + usableH;

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const rankDelta = firstPoint && lastPoint ? firstPoint.rank - lastPoint.rank : 0;
  const isRising = rankDelta > 0;
  const isDropping = rankDelta < 0;
  const strokeColor = isRising ? '#10b981' : isDropping ? '#f43f5e' : '#38bdf8';

  const { coords, runs, gaps } = useMemo(
    () => buildTrajectoryGeometry(points, padLeft, usableW, padTop, usableH, chartMin, range),
    [points, padLeft, usableW, padTop, usableH, chartMin, range]
  );

  const selectedPt = activeIdx !== null ? points[activeIdx] : null;
  const selectedCoord = activeIdx !== null ? coords[activeIdx] : null;

  return (
    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <CountryFlag code={activeCountry} className="w-4 h-3" />
          <span className="text-xs font-bold text-slate-200 truncate">
            {activeCountry.toUpperCase()} Rank History
          </span>
        </div>
        {rankDelta !== 0 ? (
          <span
            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
              isRising
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {isRising ? `▲ +${rankDelta}` : `▼ ${rankDelta}`}
          </span>
        ) : (
          <span className="text-[10px] font-mono text-slate-400">
            #{lastPoint?.rank ?? '-'}
          </span>
        )}
      </div>

      {/* Country selector pills */}
      {availableCountries.length > 1 && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {availableCountries.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setActiveCountry(code);
                onSelectCountry?.(code);
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-1 shrink-0 border transition cursor-pointer ${
                activeCountry === code
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-bold'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <CountryFlag code={code} className="w-3 h-2" />
              <span>{code.toUpperCase()}</span>
            </button>
          ))}
        </div>
      )}

      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible select-none">
        {/* Horizontal Gridlines */}
        {[chartMin, Math.round((chartMin + chartMax) / 2), chartMax].map((r, i) => {
          const y = padTop + ((r - chartMin) / range) * usableH;
          return (
            <g key={i}>
              <line x1={padLeft} y1={y} x2={svgW - padRight} y2={y} stroke="#1e293b" strokeDasharray="3,3" strokeWidth="1" />
              <text x={padLeft - 5} y={y + 3} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
                #{r}
              </text>
            </g>
          );
        })}

        {/* Area & line runs */}
        {runs.map((run, idx) => (
          <g key={`run-${idx}`}>
            <path d={run.areaPathD} fill={strokeColor} fillOpacity="0.12" />
            <path d={run.pathD} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}

        {/* Drop-off gaps */}
        {gaps.map((gap, idx) => (
          <path
            key={`gap-${idx}`}
            d={gap.pathD}
            fill="none"
            stroke="#64748b"
            strokeWidth="1.5"
            strokeDasharray="3,3"
            strokeLinecap="round"
          />
        ))}

        {/* Points */}
        {coords.map((pt, idx) => {
          const isActive = activeIdx === idx || (activeIdx === null && idx === coords.length - 1);
          return (
            <g
              key={idx}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
            >
              <circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 4 : 2.5}
                fill={isActive ? '#ffffff' : strokeColor}
                stroke={strokeColor}
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* Start / End date labels */}
        {firstPoint && (
          <text x={padLeft} y={bottomY + 13} textAnchor="start" className="fill-slate-500 text-[9px] font-mono">
            {formatChartDate(firstPoint.date)}
          </text>
        )}
        {lastPoint && points.length > 1 && (
          <text x={svgW - padRight} y={bottomY + 13} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
            {formatChartDate(lastPoint.date)}
          </text>
        )}
      </svg>

      {selectedPt && selectedCoord && (
        <div className="text-[11px] font-mono text-cyan-300 text-center bg-slate-950/60 border border-slate-800 rounded-md py-1">
          {formatChartDate(selectedPt.date)} — Rank #{selectedPt.rank}
        </div>
      )}
    </div>
  );
};
