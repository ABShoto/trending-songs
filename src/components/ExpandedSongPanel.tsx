import React from 'react';
import { Check, Copy, ExternalLink, Globe, Lightbulb } from 'lucide-react';
import {
  extractYouTubeVideoId,
  getSongAllCountryItems,
  getSongYoutubeUrl,
} from '../constants';
import type { TrendingSong } from '../types';
import { CountryFlag, DailyRankTrajectoryChart } from './RankCharts';

interface ExpandedSongPanelProps {
  song: TrendingSong;
  selectedCountry: string;
  trajectoryCountry: string | null;
  onSelectTrajectoryCountry: (code: string) => void;
  copiedId: string | null;
  onCopyInfo: (song: TrendingSong) => void;
}

export const ExpandedSongPanel: React.FC<ExpandedSongPanelProps> = ({
  song,
  selectedCountry,
  trajectoryCountry,
  onSelectTrajectoryCountry,
  copiedId,
  onCopyInfo,
}) => {
  const youtubeUrl = getSongYoutubeUrl(song);
  const videoId = extractYouTubeVideoId(song.youtube_url);
  const allItems = getSongAllCountryItems(song);

  const globalEntry = song.trending_in?.find((t) => t.code.toLowerCase() === 'global');
  const gRank = song.global_rank || globalEntry?.rank;

  const ranks = (song.trending_in || []).map((t) => t.rank).filter((r) => r > 0);
  if (song.rank > 0) ranks.push(song.rank);
  if (song.best_rank > 0) ranks.push(song.best_rank);
  const peak = ranks.length > 0 ? Math.min(...ranks) : song.rank;

  const activeCount = allItems.filter((c) => c.is_active !== false).length;

  return (
    <div
      className="mt-3 pt-3 border-t border-slate-800/80 space-y-3"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Quick Stats Strip */}
      <div className="grid grid-cols-4 gap-1.5 text-center">
        <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="text-[9.5px] uppercase tracking-wider text-slate-500 font-semibold">Global</div>
          <div className="text-xs font-bold font-mono text-cyan-300 mt-0.5">{gRank ? `#${gRank}` : '—'}</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="text-[9.5px] uppercase tracking-wider text-slate-500 font-semibold">Peak</div>
          <div className="text-xs font-bold font-mono text-amber-400 mt-0.5">#{peak}</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="text-[9.5px] uppercase tracking-wider text-slate-500 font-semibold">On Chart</div>
          <div className="text-xs font-bold font-mono text-slate-200 mt-0.5">{song.periods_on_chart}d</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="text-[9.5px] uppercase tracking-wider text-slate-500 font-semibold">Countries</div>
          <div className="text-xs font-bold font-mono text-emerald-400 mt-0.5">{activeCount}</div>
        </div>
      </div>

      {/* Rank Trajectory Chart */}
      <DailyRankTrajectoryChart
        song={song}
        defaultCountry={selectedCountry}
        selectedCountryProp={trajectoryCountry || undefined}
        onSelectCountry={onSelectTrajectoryCountry}
      />

      {/* Country Rankings Grid */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            <span>Country Rankings ({allItems.length})</span>
          </span>
          <span className="text-[10px] text-slate-500">Tap country for graph</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
          {allItems.length > 0 ? (
            allItems.map((item) => {
              const isHistorical = item.is_active === false;
              const isSelected = (trajectoryCountry || '').toLowerCase() === item.code.toLowerCase();
              return (
                <button
                  key={item.code.toLowerCase()}
                  type="button"
                  onClick={() => onSelectTrajectoryCountry(item.code)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-xl border text-xs text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-950/45 border-cyan-500/60 ring-1 ring-cyan-500/30'
                      : isHistorical
                      ? 'bg-slate-950/40 border-slate-800/60 text-slate-400'
                      : 'bg-slate-900/70 hover:bg-slate-900 border-slate-800/80 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CountryFlag code={item.code} className="w-4 h-3" />
                    <span className={`font-medium truncate ${isHistorical ? 'text-slate-400' : 'text-slate-200'}`}>
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono">
                    {!isHistorical ? (
                      <>
                        <span className="font-bold text-amber-400">#{item.rank}</span>
                        {item.rank_change === 'NEW' ? (
                          <span className="text-[8px] font-bold text-cyan-400 px-1 rounded bg-cyan-950/60">NEW</span>
                        ) : item.rank_change === 'UP' ? (
                          <span className="text-[10px] text-emerald-400 font-bold">
                            ▲{item.change_diff > 0 ? item.change_diff : ''}
                          </span>
                        ) : item.rank_change === 'DOWN' ? (
                          <span className="text-[10px] text-rose-400 font-bold">
                            ▼{item.change_diff > 0 ? item.change_diff : ''}
                          </span>
                        ) : (
                          <span className="text-slate-600 text-[10px]">-</span>
                        )}
                      </>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-500">
                        Peak #{item.peak_rank || item.rank}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="col-span-full p-3 text-center text-xs text-slate-500">
              Only charted in current selection
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 pt-0.5">
        <a
          href={youtubeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 h-9 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>YouTube</span>
        </a>
        {videoId && (
          <a
            href={`https://www.youtube.com/source/${videoId}/shorts`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 h-9 px-3 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-purple-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
            <span>Shorts</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => onCopyInfo(song)}
          className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
        >
          {copiedId === song.id ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Copy className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{copiedId === song.id ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
};
