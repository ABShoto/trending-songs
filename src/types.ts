export interface TrendingInItem {
  code: string;
  name: string;
  flag: string;
  rank: number;
  rank_change: string;
  change_diff: number;
  periods_on_chart: number;
  is_active?: boolean;
  peak_rank?: number | null;
  last_rank?: number | null;
  last_date?: string | null;
}

export interface DailyRankPoint {
  date: string;
  rank: number;
}

export interface TrendingSong {
  id: string;
  title: string;
  artists: string[];
  youtube_url?: string | null;
  thumbnail?: string | null;
  periods_on_chart: number;
  rank: number;
  previous_rank?: number | null;
  rank_change: string;
  change_diff: number;
  best_rank: number;
  global_rank?: number | null;
  trending_in: TrendingInItem[];
  rank_history?: Record<string, DailyRankPoint[]>;
}

export interface CountryChartData {
  timestamp: number;
  songs: TrendingSong[];
}

export interface TrendingResponse {
  aggregated_songs: TrendingSong[];
  charts_by_region: Record<string, CountryChartData>;
  last_updated: number;
  cached?: boolean;
}

export interface SongPreview {
  preview_url: string;
  track_name?: string | null;
  artist_name?: string | null;
  artwork_url?: string | null;
}

export type SortBy = 'rank' | 'days' | 'gainers';
export type SortOrder = 'high' | 'low';
