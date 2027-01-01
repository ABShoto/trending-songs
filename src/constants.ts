import type { DailyRankPoint, SongPreview, TrendingInItem, TrendingSong } from './types';

export interface CountryItem {
  id: string;
  label: string;
  flag: string;
  rpmTier: 1 | 2 | 3;
}

export const ALL_TRENDING_COUNTRIES: CountryItem[] = [
  { id: 'us', label: 'United States', flag: '🇺🇸', rpmTier: 1 },
  { id: 'au', label: 'Australia', flag: '🇦🇺', rpmTier: 1 },
  { id: 'ca', label: 'Canada', flag: '🇨🇦', rpmTier: 1 },
  { id: 'gb', label: 'United Kingdom', flag: '🇬🇧', rpmTier: 1 },
  { id: 'de', label: 'Germany', flag: '🇩🇪', rpmTier: 1 },
  { id: 'fr', label: 'France', flag: '🇫🇷', rpmTier: 1 },
  { id: 'ae', label: 'United Arab Emirates', flag: '🇦🇪', rpmTier: 1 },
  { id: 'sa', label: 'Saudi Arabia', flag: '🇸🇦', rpmTier: 1 },
  { id: 'jp', label: 'Japan', flag: '🇯🇵', rpmTier: 1 },
  { id: 'kr', label: 'South Korea', flag: '🇰🇷', rpmTier: 1 },
  { id: 'global', label: 'Global', flag: '🌐', rpmTier: 2 },
  { id: 'mx', label: 'Mexico', flag: '🇲🇽', rpmTier: 2 },
  { id: 'br', label: 'Brazil', flag: '🇧🇷', rpmTier: 2 },
  { id: 'ar', label: 'Argentina', flag: '🇦🇷', rpmTier: 2 },
  { id: 'co', label: 'Colombia', flag: '🇨🇴', rpmTier: 2 },
  { id: 'tr', label: 'Turkey', flag: '🇹🇷', rpmTier: 2 },
  { id: 'th', label: 'Thailand', flag: '🇹🇭', rpmTier: 2 },
  { id: 'vn', label: 'Vietnam', flag: '🇻🇳', rpmTier: 2 },
  { id: 'id', label: 'Indonesia', flag: '🇮🇩', rpmTier: 2 },
  { id: 'ph', label: 'Philippines', flag: '🇵🇭', rpmTier: 2 },
  { id: 'eg', label: 'Egypt', flag: '🇪🇬', rpmTier: 3 },
  { id: 'in', label: 'India', flag: '🇮🇳', rpmTier: 3 },
  { id: 'ng', label: 'Nigeria', flag: '🇳🇬', rpmTier: 3 },
];

export const ALL_COUNTRY_CODES = ALL_TRENDING_COUNTRIES.map((c) => c.id);
export const TOP_4_COUNTRY_CODES = ['us', 'au', 'ca', 'gb'];

export const COUNTRY_RPM_PRIORITY: Record<string, number> = {
  us: 1,
  au: 2,
  ca: 3,
  gb: 4,
  de: 5,
  fr: 6,
  ae: 7,
  sa: 8,
  jp: 9,
  kr: 10,
  global: 11,
  mx: 12,
  br: 13,
  ar: 14,
  co: 15,
  tr: 16,
  th: 17,
  vn: 18,
  id: 19,
  ph: 20,
  eg: 21,
  in: 22,
  ng: 23,
};

export function getCountryRpmRank(code: string): number {
  return COUNTRY_RPM_PRIORITY[(code || '').toLowerCase()] ?? 99;
}

export function formatTimeAgo(timestamp: number | null): string {
  if (!timestamp) return 'Never';
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function isSongBreakout(song: TrendingSong, countryCode: string): boolean {
  const countryEntry =
    countryCode !== 'all'
      ? song.trending_in?.find((t) => t.code.toLowerCase() === countryCode.toLowerCase())
      : null;
  const change = countryEntry?.rank_change || song.rank_change;
  const diff = (countryEntry?.change_diff ?? song.change_diff) || 0;
  const days = song.periods_on_chart || 0;
  return change === 'NEW' || (change === 'UP' && diff >= 3) || days <= 7;
}

export function getSongYoutubeUrl(song: TrendingSong): string {
  return (
    song.youtube_url ||
    `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${song.title} ${song.artists?.[0] || ''}`.trim()
    )}`
  );
}

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const vParam = parsed.searchParams.get('v');
    if (vParam) return vParam;
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id) return id;
    }
    const pathMatch = parsed.pathname.match(/\/(?:shorts|embed|v|source)\/([^/?#]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
  } catch {
    const match = url.match(/[?&]v=([^&#]+)/);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function formatChartDate(dateStr: string): string {
  if (!dateStr) return '';
  const todayStr = new Date().toISOString().slice(0, 10);
  if (dateStr === todayStr) return 'Today';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    return `${months[m] || parts[1]} ${d}`;
  }
  return dateStr;
}

export function getSongRankHistory(song: TrendingSong, countryCode: string): DailyRankPoint[] {
  const code = (countryCode === 'all' || !countryCode ? 'us' : countryCode).toLowerCase();
  const recorded =
    song.rank_history?.[code] ||
    song.rank_history?.[countryCode] ||
    song.rank_history?.[countryCode?.toLowerCase?.()] ||
    song.rank_history?.['global'] ||
    [];
  if (recorded.length >= 2) {
    return recorded;
  }

  const countryEntry = song.trending_in?.find((t) => t.code.toLowerCase() === code);
  const currentRank = countryEntry?.rank || song.rank;
  const change = countryEntry?.rank_change || song.rank_change;
  const diff = (countryEntry?.change_diff ?? song.change_diff) || 0;

  let prevRank: number | null = null;
  if (countryEntry) {
    if (change === 'UP' && diff > 0) prevRank = currentRank + diff;
    else if (change === 'DOWN' && diff > 0) prevRank = currentRank - diff;
    else if (change === 'SAME') prevRank = currentRank;
  } else {
    prevRank = song.previous_rank ?? null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  if (recorded.length === 1) {
    if (prevRank && prevRank > 0 && recorded[0].date === today) {
      return [{ date: yesterday, rank: prevRank }, recorded[0]];
    }
    return recorded;
  }

  if (prevRank && prevRank > 0) {
    return [
      { date: yesterday, rank: prevRank },
      { date: today, rank: currentRank },
    ];
  }

  return [{ date: today, rank: currentRank }];
}

export function getSongAllCountryItems(song: TrendingSong): TrendingInItem[] {
  const byCode = new Map<string, TrendingInItem>();
  for (const item of song.trending_in || []) {
    const key = (item.code || '').toLowerCase();
    if (!key) continue;
    const existing = byCode.get(key);
    if (!existing) {
      byCode.set(key, item);
      continue;
    }
    const existingActive = existing.is_active !== false;
    const itemActive = item.is_active !== false;
    const itemBetter =
      existingActive !== itemActive
        ? itemActive
        : item.rank > 0 && (existing.rank <= 0 || item.rank < existing.rank);

    const winner = itemBetter ? item : existing;
    const mergedPeriods = Math.max(existing.periods_on_chart || 0, item.periods_on_chart || 0);
    const peaks = [existing.peak_rank, item.peak_rank].filter((p): p is number => typeof p === 'number' && p > 0);
    byCode.set(key, {
      ...winner,
      periods_on_chart: mergedPeriods,
      ...(peaks.length > 0 ? { peak_rank: Math.min(...peaks) } : {}),
    });
  }

  if (song.rank_history) {
    for (const [code, pts] of Object.entries(song.rank_history)) {
      if (!byCode.has(code.toLowerCase()) && pts.length > 0) {
        const meta = ALL_TRENDING_COUNTRIES.find((c) => c.id === code.toLowerCase());
        const minRank = Math.min(...pts.map((p) => p.rank));
        const lastP = pts[pts.length - 1];
        const histItem: TrendingInItem = {
          code,
          name: meta?.label || code.toUpperCase(),
          flag: meta?.flag || '🌐',
          rank: lastP?.rank || minRank,
          rank_change: 'OFF',
          change_diff: 0,
          periods_on_chart: pts.length,
          is_active: false,
          peak_rank: minRank,
          last_rank: lastP?.rank,
          last_date: lastP?.date,
        };
        byCode.set(code.toLowerCase(), histItem);
      }
    }
  }

  return Array.from(byCode.values()).sort((a, b) => {
    const aActive = a.is_active !== false;
    const bActive = b.is_active !== false;
    if (aActive !== bActive) return aActive ? -1 : 1;
    const pA = getCountryRpmRank(a.code);
    const pB = getCountryRpmRank(b.code);
    if (pA !== pB) return pA - pB;
    return (a.rank || 999) - (b.rank || 999);
  });
}

export function sanitizeSongTitle(title: string): string {
  return title
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const previewCache = new Map<string, SongPreview | null>();

async function queryItunes(url: string): Promise<SongPreview | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.results?.[0];
    if (!item?.previewUrl) return null;
    return {
      preview_url: item.previewUrl,
      track_name: item.trackName ?? null,
      artist_name: item.artistName ?? null,
      artwork_url: item.artworkUrl100 ?? item.artworkUrl60 ?? null,
    };
  } catch {
    return null;
  }
}

export async function fetchItunesPreview(
  title: string,
  artist: string = '',
  country: string = ''
): Promise<SongPreview | null> {
  const cleanTitle = sanitizeSongTitle(title);
  if (
    !cleanTitle ||
    cleanTitle.toLowerCase() === 'original audio' ||
    cleanTitle.toLowerCase() === 'original sound'
  ) {
    return null;
  }

  const cleanArtist = artist.trim();
  const query = cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle;
  const cacheKey = `${query.toLowerCase()}:::${cleanTitle.toLowerCase()}_${country.toLowerCase()}`;

  if (previewCache.has(cacheKey)) {
    return previewCache.get(cacheKey) ?? null;
  }

  const encoded = encodeURIComponent(query);
  let found = await queryItunes(
    `https://itunes.apple.com/search?term=${encoded}&media=music&entity=song&limit=1`
  );

  const cleanCountry = country.toLowerCase();
  if (!found && cleanCountry && cleanCountry !== 'global' && cleanCountry !== 'us') {
    found = await queryItunes(
      `https://itunes.apple.com/search?term=${encoded}&country=${encodeURIComponent(cleanCountry)}&media=music&entity=song&limit=1`
    );
  }

  if (!found && cleanArtist) {
    found = await queryItunes(
      `https://itunes.apple.com/search?term=${encodeURIComponent(cleanTitle)}&media=music&entity=song&limit=1`
    );
  }

  previewCache.set(cacheKey, found);
  return found;
}
