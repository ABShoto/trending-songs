import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Minus,
  Music,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  TrendingDown,
  TrendingUp,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_COUNTRY_CODES,
  ALL_TRENDING_COUNTRIES,
  TOP_4_COUNTRY_CODES,
  fetchItunesPreview,
  formatTimeAgo,
  getSongAllCountryItems,
  getSongYoutubeUrl,
  isSongBreakout,
} from '../constants';
import type { SortBy, SortOrder, TrendingInItem, TrendingResponse, TrendingSong } from '../types';
import { CountryFlag, SongBreakoutBadge } from './RankCharts';
import { ExpandedSongPanel } from './ExpandedSongPanel';

const SORT_OPTIONS: Array<{
  by: SortBy;
  order: SortOrder;
  label: string;
  shortLabel: string;
  description: string;
  icon: 'trophy' | 'up' | 'down' | 'days';
}> = [
  {
    by: 'rank',
    order: 'high',
    label: 'Top Ranked (#1 → #50)',
    shortLabel: 'Rank #1→50',
    description: 'Highest charting songs first',
    icon: 'trophy',
  },
  {
    by: 'rank',
    order: 'low',
    label: 'Lowest Ranked (#50 → #1)',
    shortLabel: 'Rank #50→1',
    description: 'Lower chart positions first',
    icon: 'trophy',
  },
  {
    by: 'gainers',
    order: 'high',
    label: 'Biggest Gainers',
    shortLabel: 'Gainers',
    description: 'Fastest climbing songs today',
    icon: 'up',
  },
  {
    by: 'gainers',
    order: 'low',
    label: 'Biggest Drops',
    shortLabel: 'Drops',
    description: 'Songs dropping down the chart',
    icon: 'down',
  },
  {
    by: 'days',
    order: 'high',
    label: 'Most Days on Chart',
    shortLabel: 'Most Days',
    description: 'Longest-running hits first',
    icon: 'days',
  },
  {
    by: 'days',
    order: 'low',
    label: 'Newest on Chart',
    shortLabel: 'Newest',
    description: 'Fresh entries & shortest runs first',
    icon: 'days',
  },
];

export default function TrendingSongsWeb() {
  const [aggregatedSongs, setAggregatedSongs] = useState<TrendingSong[]>([]);
  const [chartsByRegion, setChartsByRegion] = useState<Record<string, { timestamp: number; songs: TrendingSong[] }>>({});
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedCountry, setSelectedCountry] = useState<string>('us');
  const [enabledCountries, setEnabledCountries] = useState<string[]>([...ALL_COUNTRY_CODES]);
  const [showCountryPanel, setShowCountryPanel] = useState(false);
  const [showSortSheet, setShowSortSheet] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterBreakouts, setFilterBreakouts] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('rank');
  const [sortOrder, setSortOrder] = useState<SortOrder>('high');

  // Expanded song card state (accordion)
  const [expandedSongId, setExpandedSongId] = useState<string | null>(null);
  const [trajectoryBySong, setTrajectoryBySong] = useState<Record<string, string>>({});

  // Audio player state
  const [playingSongKey, setPlayingSongKey] = useState<string | null>(null);
  const [currentPlayingSong, setCurrentPlayingSong] = useState<TrendingSong | null>(null);
  const [isAudioPaused, setIsAudioPaused] = useState(false);
  const [loadingPreviewKey, setLoadingPreviewKey] = useState<string | null>(null);
  const [unavailableKeys, setUnavailableKeys] = useState<Record<string, boolean>>({});
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewReqId = useRef(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2400);
  };

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const res = await fetch(`./data/trending.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: TrendingResponse = await res.json();
        if (!active) return;
        setAggregatedSongs(data.aggregated_songs || []);
        setChartsByRegion(data.charts_by_region || {});
        setLastUpdated(data.last_updated || null);
        setIsLoading(false);
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load trending charts');
        setIsLoading(false);
      }
    };
    loadData();
    return () => {
      active = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const activeCountriesList = useMemo(
    () => ALL_TRENDING_COUNTRIES.filter((c) => enabledCountries.includes(c.id)),
    [enabledCountries]
  );

  const aggregatedById = useMemo(() => {
    const map = new Map<string, TrendingSong>();
    for (const song of aggregatedSongs) {
      if (song.id) map.set(song.id, song);
    }
    return map;
  }, [aggregatedSongs]);

  const baseSongs = useMemo(() => {
    const ensureUniqueIds = (list: TrendingSong[]) => {
      const seen = new Map<string, number>();
      return list.map((song, idx) => {
        const baseId = song.id || `${song.title}__${song.artists?.[0] || ''}__${idx}`;
        const count = seen.get(baseId) ?? 0;
        seen.set(baseId, count + 1);
        return count === 0 && song.id ? song : { ...song, id: count === 0 ? baseId : `${baseId}::${count}` };
      });
    };

    if (selectedCountry === 'all') {
      const enabledSet = new Set(enabledCountries);
      return ensureUniqueIds(
        aggregatedSongs.filter((song) => song.trending_in?.some((t) => t.is_active !== false && enabledSet.has(t.code)))
      );
    }

    const regionSongs = chartsByRegion[selectedCountry]?.songs;
    if (Array.isArray(regionSongs) && regionSongs.length > 0) {
      const countryMeta = ALL_TRENDING_COUNTRIES.find((c) => c.id === selectedCountry);
      return ensureUniqueIds(
        regionSongs.map((s) => {
          const full = aggregatedById.get(s.id);
          const baseTrendingIn: TrendingInItem[] =
            full?.trending_in && full.trending_in.length > 0
              ? full.trending_in.map((item) => ({ ...item }))
              : s.trending_in?.map((item) => ({ ...item })) || [];

          const currentCountryEntry: TrendingInItem = {
            code: selectedCountry,
            name: countryMeta?.label || selectedCountry.toUpperCase(),
            flag: countryMeta?.flag || '🌐',
            rank: s.rank,
            rank_change: s.rank_change,
            change_diff: s.change_diff,
            periods_on_chart: s.periods_on_chart,
            is_active: true,
          };

          const existingIdx = baseTrendingIn.findIndex(
            (t) => t.code.toLowerCase() === selectedCountry.toLowerCase()
          );
          if (existingIdx >= 0) {
            baseTrendingIn[existingIdx] = { ...baseTrendingIn[existingIdx], ...currentCountryEntry };
          } else {
            baseTrendingIn.unshift(currentCountryEntry);
          }

          return {
            ...(full || {}),
            ...s,
            id: s.id || full?.id || '',
            trending_in: baseTrendingIn,
            rank_history: full?.rank_history && Object.keys(full.rank_history).length > 0 ? full.rank_history : s.rank_history,
            global_rank: full?.global_rank ?? s.global_rank,
            best_rank: full?.best_rank ?? s.best_rank,
          };
        })
      );
    }

    return ensureUniqueIds(
      aggregatedSongs.filter((s) =>
        s.trending_in?.some((t) => t.is_active !== false && t.code.toLowerCase() === selectedCountry.toLowerCase())
      )
    );
  }, [selectedCountry, enabledCountries, aggregatedSongs, chartsByRegion, aggregatedById]);

  const isRegionalChartActive =
    selectedCountry !== 'all' && (chartsByRegion[selectedCountry]?.songs?.length || 0) > 0;

  const breakoutCount = useMemo(
    () => baseSongs.filter((s) => isSongBreakout(s, selectedCountry)).length,
    [baseSongs, selectedCountry]
  );

  const displayedSongs = useMemo(() => {
    let list = [...baseSongs];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s) => s.title.toLowerCase().includes(q) || s.artists.some((a) => a.toLowerCase().includes(q))
      );
    }

    if (filterBreakouts) {
      list = list.filter((s) => isSongBreakout(s, selectedCountry));
    }

    list.sort((a, b) => {
      const getCountryEntry = (song: TrendingSong) =>
        selectedCountry !== 'all'
          ? song.trending_in?.find((t) => t.code.toLowerCase() === selectedCountry.toLowerCase())
          : null;

      if (sortBy === 'rank') {
        const rankA = isRegionalChartActive
          ? (a.rank ?? getCountryEntry(a)?.rank ?? a.best_rank ?? 999)
          : (getCountryEntry(a)?.rank ?? a.rank ?? a.best_rank ?? 999);
        const rankB = isRegionalChartActive
          ? (b.rank ?? getCountryEntry(b)?.rank ?? b.best_rank ?? 999)
          : (getCountryEntry(b)?.rank ?? b.rank ?? b.best_rank ?? 999);
        const diff = sortOrder === 'high' ? rankA - rankB : rankB - rankA;
        if (diff !== 0) return diff;
      }

      if (sortBy === 'days') {
        const diff = sortOrder === 'high' ? (b.periods_on_chart || 1) - (a.periods_on_chart || 1) : (a.periods_on_chart || 1) - (b.periods_on_chart || 1);
        if (diff !== 0) return diff;
      }

      if (sortBy === 'gainers') {
        const score = (song: TrendingSong) => {
          const entry = getCountryEntry(song);
          const change = isRegionalChartActive ? (song.rank_change || entry?.rank_change || 'SAME') : (entry?.rank_change || song.rank_change || 'SAME');
          const diff = isRegionalChartActive ? (song.change_diff ?? entry?.change_diff ?? 0) : (entry?.change_diff ?? song.change_diff ?? 0);
          if (change === 'UP') return diff;
          if (change === 'NEW') return 0;
          if (change === 'SAME') return -0.5;
          if (change === 'DOWN') return -diff;
          return 0;
        };
        const diff = sortOrder === 'high' ? score(b) - score(a) : score(a) - score(b);
        if (diff !== 0) return diff;
      }

      return (a.id || '').localeCompare(b.id || '');
    });

    return list;
  }, [baseSongs, searchQuery, filterBreakouts, sortBy, sortOrder, selectedCountry, isRegionalChartActive]);

  const top4Count = useMemo(() => {
    const set = new Set(TOP_4_COUNTRY_CODES);
    return aggregatedSongs.filter((s) => s.trending_in?.some((t) => t.is_active !== false && set.has(t.code))).length;
  }, [aggregatedSongs]);

  const isTop4Active =
    enabledCountries.length === TOP_4_COUNTRY_CODES.length &&
    TOP_4_COUNTRY_CODES.every((c) => enabledCountries.includes(c));

  const currentSortOption =
    SORT_OPTIONS.find((opt) => opt.by === sortBy && opt.order === sortOrder) || SORT_OPTIONS[0];

  const handleToggleTop4 = () => {
    if (isTop4Active) {
      setEnabledCountries([...ALL_COUNTRY_CODES]);
      setSelectedCountry('us');
      showToast('Showing USA & all 23 countries');
    } else {
      setEnabledCountries([...TOP_4_COUNTRY_CODES]);
      setSelectedCountry('all');
      showToast('Filtered to Top 4 (US, AU, CA, GB)');
    }
  };

  const teardownCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    setCurrentTime(0);
    setDuration(30);
  };

  const handleStopAudio = () => {
    previewReqId.current++;
    teardownCurrentAudio();
    setPlayingSongKey(null);
    setCurrentPlayingSong(null);
    setLoadingPreviewKey(null);
    setIsAudioPaused(false);
  };

  const handleTogglePreview = async (song: TrendingSong) => {
    const songKey = `${song.title}:::${song.artists?.join(',') || ''}`;
    setPreviewNotice(null);

    if (playingSongKey === songKey && audioRef.current) {
      if (audioRef.current.paused) {
        await audioRef.current.play().catch(() => {});
        setIsAudioPaused(false);
      } else {
        audioRef.current.pause();
        setIsAudioPaused(true);
      }
      return;
    }

    const reqId = ++previewReqId.current;
    teardownCurrentAudio();
    setPlayingSongKey(null);
    setCurrentPlayingSong(null);
    setLoadingPreviewKey(songKey);
    setIsAudioPaused(false);

    const primaryArtist = song.artists?.[0] || '';
    const primaryCountry =
      song.trending_in?.find((t) => t.is_active !== false)?.code ||
      (selectedCountry !== 'all' ? selectedCountry : '');

    const preview = await fetchItunesPreview(song.title, primaryArtist, primaryCountry);
    if (previewReqId.current !== reqId) return;
    setLoadingPreviewKey(null);

    if (!preview?.preview_url) {
      setUnavailableKeys((prev) => ({ ...prev, [songKey]: true }));
      setPreviewNotice(`No 30s preview found for "${song.title}" — tap title to open YouTube.`);
      return;
    }

    const audio = new Audio(preview.preview_url);
    audioRef.current = audio;
    audio.addEventListener('timeupdate', () => {
      if (previewReqId.current === reqId && audioRef.current === audio) {
        setCurrentTime(audio.currentTime);
        if (audio.duration && !isNaN(audio.duration)) setDuration(audio.duration);
      }
    });
    audio.addEventListener('ended', () => {
      if (previewReqId.current === reqId) handleStopAudio();
    });
    audio.addEventListener('error', () => {
      if (previewReqId.current === reqId) {
        setPreviewNotice(`Audio failed to load for "${song.title}"`);
        handleStopAudio();
      }
    });

    try {
      await audio.play();
      setPlayingSongKey(songKey);
      setCurrentPlayingSong(song);
      setIsAudioPaused(false);
    } catch {
      setPreviewNotice('Playback was blocked by your browser. Tap play again.');
      handleStopAudio();
    }
  };

  const handleCopyInfo = async (song: TrendingSong) => {
    const url = getSongYoutubeUrl(song);
    const text = `${song.title} — ${song.artists.join(', ')}\n${url}`;
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(song.id);
    showToast('Copied song & YouTube link');
    setTimeout(() => setCopiedId((prev) => (prev === song.id ? null : prev)), 1500);
  };

  const toggleExpandSong = (songId: string) => {
    setExpandedSongId((prev) => (prev === songId ? null : songId));
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-[#090c12] text-slate-200 overflow-hidden relative">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/95 border border-cyan-500/40 text-xs font-semibold text-cyan-200 shadow-xl pointer-events-none">
          {toastMsg}
        </div>
      )}

      {/* Mobile-First Header */}
      <header className="border-b border-slate-800/80 bg-[#0d1117]/95 backdrop-blur-md shrink-0">
        <div className="max-w-3xl mx-auto px-3.5 pt-3 pb-2.5 flex flex-col gap-2.5">
          {/* Row 1: Title & Country Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-600/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-xs">
                <Flame className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-white text-base leading-tight truncate">Shorts Charts</h1>
                <p className="text-[11px] text-slate-400 leading-tight">
                  {displayedSongs.length} songs · {formatTimeAgo(lastUpdated)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative flex items-center">
                <div className="absolute left-2.5 pointer-events-none flex items-center">
                  <CountryFlag code={selectedCountry} className="w-4 h-2.5" />
                </div>
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="h-9 pl-8 pr-6 text-xs bg-slate-900 border border-slate-700/80 rounded-xl font-semibold text-slate-100 appearance-none cursor-pointer focus:outline-none focus:border-cyan-500 max-w-[148px] sm:max-w-none truncate"
                >
                  <option value="all">All ({activeCountriesList.length})</option>
                  {activeCountriesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 text-slate-400 text-[9px]">▼</span>
              </div>

              <button
                type="button"
                onClick={() => setShowCountryPanel((v) => !v)}
                className={`h-9 w-9 sm:w-auto sm:px-3 text-xs rounded-xl border font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  showCountryPanel || enabledCountries.length < ALL_COUNTRY_CODES.length
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-slate-900 border-slate-700/80 text-slate-300'
                }`}
                title="Customize active countries"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Countries</span>
              </button>
            </div>
          </div>

          {/* Collapsible Country Filter Panel */}
          {showCountryPanel && (
            <div className="p-3 bg-slate-900/95 border border-slate-700/80 rounded-2xl flex flex-col gap-2.5 shadow-xl">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Countries ({enabledCountries.length}/{ALL_COUNTRY_CODES.length})</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleTop4}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 cursor-pointer"
                  >
                    Top 4
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnabledCountries([...ALL_COUNTRY_CODES])}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
                  >
                    All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto">
                {ALL_TRENDING_COUNTRIES.map((c) => {
                  const enabled = enabledCountries.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setEnabledCountries((prev) => {
                          if (prev.includes(c.id)) {
                            if (prev.length <= 1) return prev;
                            const next = prev.filter((x) => x !== c.id);
                            if (selectedCountry === c.id) {
                              setSelectedCountry(next[0] || 'all');
                            }
                            return next;
                          }
                          return [...prev, c.id];
                        })
                      }
                      className={`h-8 px-2.5 rounded-lg flex items-center justify-between text-xs border cursor-pointer ${
                        enabled
                          ? 'bg-cyan-950/40 border-cyan-500/50 text-cyan-200'
                          : 'bg-slate-900/40 border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <CountryFlag code={c.id} className="w-3.5 h-2.5" />
                        <span className="truncate">{c.label}</span>
                      </span>
                      {enabled && <Check className="w-3 h-3 text-cyan-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 2: Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search song or artist..."
              className="w-full h-9.5 pl-9 pr-9 text-xs sm:text-sm bg-slate-900/90 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Row 3: Quick Filters & Mobile-Friendly Sort */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setFilterBreakouts((v) => !v)}
                className={`h-8.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 border cursor-pointer transition ${
                  filterBreakouts
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Breakouts</span>
                <span className="font-mono text-[10px] text-amber-300">{breakoutCount}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleTop4}
                className={`h-8.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 border cursor-pointer transition ${
                  isTop4Active
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300'
                }`}
              >
                <span>Top 4</span>
                <span className="font-mono text-[10px] text-cyan-300">{top4Count}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSortSheet(true)}
              className="h-8.5 px-3 rounded-full border border-slate-800 bg-slate-900/90 hover:bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">{currentSortOption.shortLabel}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Preview unavailable notice */}
      {previewNotice && (
        <div className="max-w-3xl w-full mx-auto px-3.5 pt-2 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2 truncate">
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{previewNotice}</span>
            </span>
            <button type="button" onClick={() => setPreviewNotice(null)} className="ml-2 text-xs font-bold cursor-pointer">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Main Song Feed */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-3.5 py-3 space-y-2.5 pb-8">
          {isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
              <span className="text-sm">Loading trending songs...</span>
            </div>
          ) : errorMsg ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 text-center p-4">
              <X className="w-8 h-8 text-rose-400" />
              <div className="text-sm font-semibold text-white">Couldn&apos;t load chart data</div>
              <p className="text-xs text-slate-400">{errorMsg}</p>
            </div>
          ) : displayedSongs.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm">
              <Music className="w-8 h-8 opacity-40" />
              <span>No songs match your filters</span>
            </div>
          ) : (
            displayedSongs.map((song, index) => {
              const countryEntry =
                selectedCountry !== 'all'
                  ? song.trending_in?.find((t) => t.code.toLowerCase() === selectedCountry.toLowerCase())
                  : null;
              const effectiveRank = isRegionalChartActive
                ? (song.rank || countryEntry?.rank || song.best_rank || index + 1)
                : (countryEntry?.rank || song.rank || song.best_rank || index + 1);
              const effectiveRankChange = isRegionalChartActive
                ? (song.rank_change || countryEntry?.rank_change || 'SAME')
                : (countryEntry?.rank_change || song.rank_change || 'SAME');
              const effectiveChangeDiff = isRegionalChartActive
                ? (song.change_diff ?? countryEntry?.change_diff ?? 0)
                : (countryEntry?.change_diff ?? song.change_diff ?? 0);

              const flags = getSongAllCountryItems(song);
              const songKey = `${song.title}:::${song.artists?.join(',') || ''}`;
              const isPlaying = playingSongKey === songKey && !isAudioPaused;
              const isLoadingPreview = loadingPreviewKey === songKey;
              const isUnavailable = Boolean(unavailableKeys[songKey]);
              const breakout = isSongBreakout(song, selectedCountry);
              const isExpanded = expandedSongId === song.id;

              return (
                <article
                  key={song.id || `${song.title}-${index}`}
                  onClick={() => toggleExpandSong(song.id)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    isExpanded
                      ? 'bg-[#121826] border-cyan-500/50 shadow-lg shadow-cyan-950/20'
                      : isPlaying
                      ? 'bg-cyan-950/25 border-cyan-500/45'
                      : 'bg-[#101520] hover:bg-[#141a28] border-slate-800/80'
                  }`}
                >
                  {/* Card Summary Row */}
                  <div className="flex items-center gap-3">
                    {/* Rank & Delta */}
                    <div className="flex flex-col items-center justify-center w-8 shrink-0 text-center">
                      <span
                        className={`text-sm font-black font-mono leading-none ${
                          effectiveRank === 1
                            ? 'text-amber-400'
                            : effectiveRank === 2
                            ? 'text-slate-200'
                            : effectiveRank === 3
                            ? 'text-amber-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {effectiveRank}
                      </span>
                      <span className="text-[10px] font-mono leading-none mt-1.5 flex items-center justify-center">
                        {effectiveRankChange === 'NEW' ? (
                          <span className="text-cyan-300 font-bold text-[8px] px-1 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/30">
                            NEW
                          </span>
                        ) : effectiveRankChange === 'UP' ? (
                          <span className="text-emerald-400 flex items-center font-bold">
                            <ArrowUp className="w-2.5 h-2.5" />
                            {effectiveChangeDiff > 0 ? effectiveChangeDiff : ''}
                          </span>
                        ) : effectiveRankChange === 'DOWN' ? (
                          <span className="text-rose-400 flex items-center font-bold">
                            <ArrowDown className="w-2.5 h-2.5" />
                            {effectiveChangeDiff > 0 ? effectiveChangeDiff : ''}
                          </span>
                        ) : (
                          <Minus className="w-2.5 h-2.5 text-slate-600" />
                        )}
                      </span>
                    </div>

                    {/* Artwork + Play Preview */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePreview(song);
                      }}
                      className="w-13 h-13 rounded-xl bg-slate-900 border border-slate-700/60 overflow-hidden relative shrink-0 cursor-pointer shadow-sm"
                      aria-label={isPlaying ? `Pause ${song.title}` : `Play preview of ${song.title}`}
                    >
                      {song.thumbnail ? (
                        <img src={song.thumbnail} alt={song.title} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <Music className="w-5 h-5 text-slate-500 m-auto" />
                      )}
                      <div
                        className={`absolute inset-0 flex items-center justify-center transition ${
                          isPlaying || isLoadingPreview ? 'bg-black/60' : 'bg-black/25 hover:bg-black/50'
                        }`}
                      >
                        {isLoadingPreview ? (
                          <Loader2 className="w-4.5 h-4.5 text-cyan-400 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="w-4.5 h-4.5 text-cyan-300 fill-current" />
                        ) : isUnavailable ? (
                          <VolumeX className="w-4.5 h-4.5 text-slate-300" />
                        ) : (
                          <Play className="w-4.5 h-4.5 text-white fill-current ml-0.5" />
                        )}
                      </div>
                    </button>

                    {/* Title (opens YouTube), Artist, Flags */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <a
                          href={getSongYoutubeUrl(song)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-sm font-bold text-white hover:text-cyan-300 active:text-cyan-300 truncate inline-flex items-center gap-1 transition-colors"
                          title="Open on YouTube"
                        >
                          <span className="truncate">{song.title}</span>
                          <ExternalLink className="w-3 h-3 text-slate-500 shrink-0" />
                        </a>
                        {breakout && <SongBreakoutBadge compact />}
                      </div>

                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {song.artists.join(', ') || 'Unknown Artist'} · {song.periods_on_chart}d
                      </div>

                      <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                        {flags.slice(0, 4).map((f) => {
                          const isHist = f.is_active === false;
                          return (
                            <span
                              key={f.code}
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[9.5px] font-mono leading-none ${
                                isHist
                                  ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-65'
                                  : 'bg-slate-900/90 border-slate-800'
                              }`}
                            >
                              <CountryFlag code={f.code} className="w-3 h-2" />
                              <span className={isHist ? 'text-slate-500' : 'text-amber-400 font-semibold'}>
                                #{isHist ? f.peak_rank || f.rank : f.rank}
                              </span>
                            </span>
                          );
                        })}
                        {flags.length > 4 && (
                          <span className="text-[10px] font-mono text-slate-500 pl-0.5">+{flags.length - 4}</span>
                        )}
                      </div>
                    </div>

                    {/* Expand / Collapse Chevron */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpandSong(song.id);
                      }}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                        isExpanded
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                          : 'bg-slate-900/70 hover:bg-slate-800 text-slate-400 border border-slate-800/80'
                      }`}
                      aria-label={isExpanded ? 'Collapse details' : 'Expand trajectory and country rankings'}
                      aria-expanded={isExpanded}
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {/* Expanded Accordion Details (Trajectory + Country Rankings) */}
                  {isExpanded && (
                    <ExpandedSongPanel
                      song={song}
                      selectedCountry={selectedCountry}
                      trajectoryCountry={trajectoryBySong[song.id] ?? null}
                      onSelectTrajectoryCountry={(code) =>
                        setTrajectoryBySong((prev) => ({ ...prev, [song.id]: code }))
                      }
                      copiedId={copiedId}
                      onCopyInfo={handleCopyInfo}
                    />
                  )}
                </article>
              );
            })
          )}
        </div>
      </main>

      {/* Mobile-Friendly Sort Bottom Sheet */}
      {showSortSheet && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowSortSheet(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[#0d1117] border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-700 mx-auto mb-1 sm:hidden" />
            <div className="flex items-center justify-between pb-1">
              <span className="text-sm font-bold text-white">Sort Songs By</span>
              <button
                type="button"
                onClick={() => setShowSortSheet(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Close sort menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sortBy === opt.by && sortOrder === opt.order;
                return (
                  <button
                    key={`${opt.by}-${opt.order}`}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.by);
                      setSortOrder(opt.order);
                      setShowSortSheet(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-950/50 border-cyan-500/60 text-white'
                        : 'bg-slate-900/70 hover:bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {opt.icon === 'trophy' ? (
                          <Trophy className="w-4 h-4" />
                        ) : opt.icon === 'up' ? (
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                        ) : opt.icon === 'down' ? (
                          <TrendingDown className="w-4 h-4 text-rose-400" />
                        ) : (
                          <Calendar className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{opt.label}</div>
                        <div className="text-[11px] text-slate-400 truncate">{opt.description}</div>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Audio Player */}
      {currentPlayingSong && (
        <div className="border-t border-slate-800 bg-[#101520]/95 backdrop-blur-md px-3.5 py-2.5 shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleTogglePreview(currentPlayingSong)}
              className="w-9 h-9 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isAudioPaused ? <Play className="w-4 h-4 fill-current ml-0.5" /> : <Pause className="w-4 h-4 fill-current" />}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">{currentPlayingSong.title}</span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {Math.floor(currentTime)}s / {Math.floor(duration || 30)}s
                </span>
              </div>
              <input
                type="range"
                min="0"
                max={duration || 30}
                step="0.1"
                value={currentTime}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = v;
                  setCurrentTime(v);
                }}
                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400 mt-1"
              />
            </div>

            <button
              type="button"
              onClick={handleStopAudio}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Close player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
