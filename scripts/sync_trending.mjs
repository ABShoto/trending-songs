import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const outFile = path.join(projectRoot, 'public', 'data', 'trending.json');
const distDataFile = path.join(projectRoot, 'dist', 'data', 'trending.json');

const cachePath =
  process.env.TRENDING_CACHE_PATH ||
  path.join(os.tmpdir(), 'acm_trending_songs_cache.json');

function slimRegionSong(song) {
  return {
    id: song.id,
    title: song.title,
    artists: song.artists || [],
    youtube_url: song.youtube_url ?? null,
    thumbnail: song.thumbnail ?? null,
    periods_on_chart: song.periods_on_chart || 1,
    rank: song.rank,
    previous_rank: song.previous_rank ?? null,
    rank_change: song.rank_change || 'SAME',
    change_diff: song.change_diff || 0,
    best_rank: song.best_rank || song.rank,
    global_rank: song.global_rank ?? null,
    trending_in: [],
  };
}

function loadSourcePayload() {
  if (!fs.existsSync(cachePath)) {
    throw new Error(`Chart cache not found at ${cachePath}`);
  }
  const raw = fs.readFileSync(cachePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed?.aggregated_songs) || parsed.aggregated_songs.length === 0) {
    throw new Error('Local chart cache is empty.');
  }
  return parsed;
}

function main() {
  const source = loadSourcePayload();

  const compactChartsByRegion = {};
  for (const [code, region] of Object.entries(source.charts_by_region || {})) {
    compactChartsByRegion[code] = {
      timestamp: region.timestamp || source.last_updated || Date.now(),
      songs: Array.isArray(region.songs) ? region.songs.map(slimRegionSong) : [],
    };
  }

  const output = {
    aggregated_songs: source.aggregated_songs || [],
    charts_by_region: compactChartsByRegion,
    last_updated: source.last_updated || Date.now(),
  };

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const jsonText = JSON.stringify(output);
  fs.writeFileSync(outFile, jsonText, 'utf8');

  if (fs.existsSync(path.dirname(distDataFile))) {
    fs.writeFileSync(distDataFile, jsonText, 'utf8');
  }

  const sizeMb = (Buffer.byteLength(jsonText, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(
    `[sync] Wrote ${output.aggregated_songs.length} songs across ${Object.keys(compactChartsByRegion).length} regions (${sizeMb} MB)`
  );
}

try {
  main();
} catch (err) {
  console.error('[sync] Error:', err.message || err);
  process.exit(1);
}
