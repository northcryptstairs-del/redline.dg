import { TRIVIA_CATEGORIES, type TriviaCategory, type TriviaItem } from '../data/categories';

export const ROUNDS_PER_RUN = 5;
export const SHOTS_PER_ROUND = 3;

export type PlayMode = 'daily' | 'unlimited';
export type InputMode = 'type' | 'arcade';

export interface RoundConfig {
  roundIndex: number;
  category: TriviaCategory;
  redline: number;
  floor: number;
  bestPossibleItem: TriviaItem;
  arcadeDeck: TriviaItem[];
}

export type ShotOutcome = 'safe' | 'redzone' | 'bullseye' | 'blown' | 'under_best';

export interface ShotRecord {
  item: TriviaItem;
  value: number;
  progress: number; // 0..1 when <= redline, >1 when blown
  outcome: ShotOutcome;
}

export interface RoundResult {
  roundIndex: number;
  categoryTitle: string;
  redline: number;
  floor: number;
  unit: string;
  unitPosition: 'prefix' | 'suffix';
  noComma?: boolean;
  shots: ShotRecord[];
  bestSafeValue: number | null;
  bestSafeItem: TriviaItem | null;
  bestProgress: number;
  score: number;
  bonusLabel: string | null;
  status: 'banked' | 'bullseye' | 'blown';
  bestPossibleItem: TriviaItem;
}

export interface DailyStats {
  gamesPlayed: number;
  dailyCompletedDates: string[];
  currentStreak: number;
  bestStreak: number;
  bestScore: number;
  lastDailyScore: number | null;
  lastDailyRounds: RoundResult[] | null;
}

// Deterministic mulberry32 PRNG
export function createSeededRng(seedNum: number): () => number {
  let t = seedNum >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMetricValue(
  value: number,
  unit: string,
  unitPosition: 'prefix' | 'suffix',
  noComma: boolean = false
): string {
  const formatted = noComma ? String(value) : value.toLocaleString('en-US');
  if (!unit) return formatted;
  return unitPosition === 'prefix' ? `${unit}${formatted}` : `${formatted} ${unit}`;
}

export function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickDynamicRedline(
  category: TriviaCategory,
  rng: () => number,
  preferDefault: boolean
): { redline: number; bestPossibleItem: TriviaItem } {
  const sorted = [...category.items].sort((a, b) => a.value - b.value);
  if (preferDefault) {
    const safe = sorted.filter((item) => item.value <= category.defaultRedline);
    const best = safe[safe.length - 1] ?? sorted[0];
    return { redline: category.defaultRedline, bestPossibleItem: best };
  }

  // Ensure >= 8 safe items below/equal to redline and >= 4 dangerous items above
  const minIdx = Math.min(8, Math.max(4, Math.floor(sorted.length * 0.55)));
  const maxIdx = Math.max(minIdx, sorted.length - 5);
  const idx = minIdx + Math.floor(rng() * (maxIdx - minIdx + 1));
  const chosen = sorted[idx];
  const nextItem = sorted[idx + 1];

  // Either exact item value or a small clean offset just above it (50% chance exact bullseye exists!)
  let redline = chosen.value;
  if (nextItem && nextItem.value - chosen.value > 2 && rng() > 0.55) {
    const gap = nextItem.value - chosen.value;
    redline = chosen.value + Math.max(1, Math.floor(gap * 0.35));
  }

  const safe = sorted.filter((item) => item.value <= redline);
  return {
    redline,
    bestPossibleItem: safe[safe.length - 1] ?? chosen,
  };
}

export function pickArcadeDeck(
  category: TriviaCategory,
  redline: number,
  rng: () => number,
  deckSize: number = 12
): TriviaItem[] {
  const safe = category.items.filter((i) => i.value <= redline);
  const over = category.items.filter((i) => i.value > redline);

  // Guarantee a thrilling mix: ~7-8 safe items (including 2 high-value redzone candidates) and ~4-5 traps
  const safeSorted = [...safe].sort((a, b) => a.value - b.value);
  const topSafe = safeSorted.slice(-3);
  const otherSafe = shuffleWithRng(safeSorted.slice(0, -3), rng);

  const overSorted = [...over].sort((a, b) => a.value - b.value);
  const nearOver = overSorted.slice(0, 3);
  const farOver = shuffleWithRng(overSorted.slice(3), rng);

  const selected: TriviaItem[] = [];
  const targetSafe = Math.min(safe.length, Math.max(6, deckSize - Math.min(over.length, 4)));

  for (const item of shuffleWithRng(topSafe, rng)) {
    if (selected.length < targetSafe) selected.push(item);
  }
  for (const item of otherSafe) {
    if (selected.length < targetSafe) selected.push(item);
  }

  for (const item of shuffleWithRng(nearOver, rng)) {
    if (selected.length < deckSize) selected.push(item);
  }
  for (const item of farOver) {
    if (selected.length < deckSize) selected.push(item);
  }

  // Fallback fill if any category is tight
  if (selected.length < deckSize) {
    const pickedNames = new Set(selected.map((s) => s.name));
    for (const item of shuffleWithRng(category.items, rng)) {
      if (selected.length >= deckSize) break;
      if (!pickedNames.has(item.name)) {
        selected.push(item);
        pickedNames.add(item.name);
      }
    }
  }

  return shuffleWithRng(selected, rng);
}

export function generateRun(seedStr: string, isDaily: boolean): RoundConfig[] {
  const rng = createSeededRng(hashString(seedStr));
  // Pick 5 distinct categories, aiming for domain variety
  const shuffled = shuffleWithRng(TRIVIA_CATEGORIES, rng);
  const chosen: TriviaCategory[] = [];
  const usedDomains = new Set<string>();

  for (const cat of shuffled) {
    if (chosen.length >= ROUNDS_PER_RUN) break;
    if (!usedDomains.has(cat.domain)) {
      chosen.push(cat);
      usedDomains.add(cat.domain);
    }
  }
  for (const cat of shuffled) {
    if (chosen.length >= ROUNDS_PER_RUN) break;
    if (!chosen.includes(cat)) chosen.push(cat);
  }

  return chosen.map((category, idx) => {
    const preferDefault = isDaily && idx === 0;
    const { redline, bestPossibleItem } = pickDynamicRedline(category, rng, preferDefault);
    const arcadeDeck = pickArcadeDeck(category, redline, rng, 12);
    return {
      roundIndex: idx,
      category,
      redline,
      floor: category.floor,
      bestPossibleItem,
      arcadeDeck,
    };
  });
}

export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function findMatchingItem(category: TriviaCategory, rawInput: string): TriviaItem | null {
  const norm = normalizeQuery(rawInput);
  if (!norm) return null;

  for (const item of category.items) {
    if (normalizeQuery(item.name) === norm) return item;
    if (item.aliases?.some((alias) => normalizeQuery(alias) === norm)) return item;
  }
  return null;
}

export function searchCandidates(
  category: TriviaCategory,
  rawQuery: string,
  excludedNames: Set<string>,
  limit: number = 6
): TriviaItem[] {
  const norm = normalizeQuery(rawQuery);
  if (!norm) return [];

  const scored: { item: TriviaItem; rank: number }[] = [];
  for (const item of category.items) {
    if (excludedNames.has(item.name)) continue;
    const nameNorm = normalizeQuery(item.name);
    const aliasNorms = (item.aliases ?? []).map(normalizeQuery);

    if (nameNorm === norm || aliasNorms.includes(norm)) {
      scored.push({ item, rank: 0 });
    } else if (nameNorm.startsWith(norm) || aliasNorms.some((a) => a.startsWith(norm))) {
      scored.push({ item, rank: 1 });
    } else if (nameNorm.includes(norm) || aliasNorms.some((a) => a.includes(norm))) {
      scored.push({ item, rank: 2 });
    }
  }

  scored.sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name));
  return scored.slice(0, limit).map((s) => s.item);
}

export function computeProgress(value: number, floor: number, redline: number): number {
  const span = Math.max(1, redline - floor);
  const ratio = (value - floor) / span;
  return Math.max(0, ratio);
}

export function evaluateShot(
  item: TriviaItem,
  floor: number,
  redline: number,
  currentBestValue: number | null
): ShotRecord {
  const progress = computeProgress(item.value, floor, redline);

  if (item.value > redline) {
    return {
      item,
      value: item.value,
      progress,
      outcome: 'blown',
    };
  }

  if (item.value === redline) {
    return {
      item,
      value: item.value,
      progress: 1,
      outcome: 'bullseye',
    };
  }

  if (currentBestValue !== null && item.value <= currentBestValue) {
    return {
      item,
      value: item.value,
      progress,
      outcome: 'under_best',
    };
  }

  if (progress >= 0.88) {
    return {
      item,
      value: item.value,
      progress,
      outcome: 'redzone',
    };
  }

  return {
    item,
    value: item.value,
    progress,
    outcome: 'safe',
  };
}

export function computeRoundScore(
  bestProgress: number,
  shotsUsed: number,
  status: 'banked' | 'bullseye' | 'blown'
): { score: number; bonusLabel: string | null } {
  if (status === 'blown') {
    return { score: 0, bonusLabel: null };
  }

  const clamped = Math.min(1, Math.max(0, bestProgress));
  const base = Math.round(clamped * 1000);

  if (status === 'bullseye') {
    return {
      score: base + 400,
      bonusLabel: 'DEAD-ON BULLSEYE (+400)',
    };
  }

  if (clamped >= 0.88) {
    const clutch = shotsUsed === 1 ? 100 : 0;
    return {
      score: base + 150 + clutch,
      bonusLabel: clutch > 0 ? '1-SHOT RED ZONE (+250)' : 'RED ZONE (+150)',
    };
  }

  if (shotsUsed === 1 && clamped >= 0.75) {
    return {
      score: base + 75,
      bonusLabel: 'CLUTCH BANK (+75)',
    };
  }

  return { score: base, bonusLabel: null };
}

export function getRunRank(totalScore: number, blownCount: number): {
  title: string;
  subtitle: string;
  tier: 'gold' | 'emerald' | 'amber' | 'slate';
} {
  if (totalScore >= 5200 && blownCount === 0) {
    return {
      title: 'REDLINE LEGEND',
      subtitle: 'Zero blowouts. Pure mechanical precision.',
      tier: 'gold',
    };
  }
  if (totalScore >= 4000) {
    return {
      title: 'TURBO ACE',
      subtitle: 'You rode the gauge right up to the limit.',
      tier: 'emerald',
    };
  }
  if (totalScore >= 2500) {
    return {
      title: 'PIT MECHANIC',
      subtitle: 'Steady hands and smart banking.',
      tier: 'amber',
    };
  }
  return {
    title: 'SMOKE TESTER',
    subtitle: 'A few blown gaskets, plenty of room to push!',
    tier: 'slate',
  };
}

export function buildShareText(
  dateKey: string,
  mode: PlayMode,
  rounds: RoundResult[],
  totalScore: number
): string {
  const header =
    mode === 'daily'
      ? `REDLINE ${dateKey} · ${totalScore.toLocaleString('en-US')} PTS`
      : `REDLINE PRACTICE · ${totalScore.toLocaleString('en-US')} PTS`;

  const lines = rounds.map((r, i) => {
    if (r.status === 'blown') return `R${i + 1} 💥 BLOWN (0)`;
    if (r.status === 'bullseye') return `R${i + 1} 🎯 100% (+${r.score})`;
    const pct = Math.round(r.bestProgress * 100);
    const bar = pct >= 88 ? '🟥' : pct >= 65 ? '🟨' : '🟩';
    return `R${i + 1} ${bar} ${pct}% (+${r.score})`;
  });

  return `${header}\n${lines.join('\n')}`;
}

const STATS_STORAGE_KEY = 'redline_trivia_stats_v1';

export function loadDailyStats(): DailyStats {
  const empty: DailyStats = {
    gamesPlayed: 0,
    dailyCompletedDates: [],
    currentStreak: 0,
    bestStreak: 0,
    bestScore: 0,
    lastDailyScore: null,
    lastDailyRounds: null,
  };
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyStats>;
    return {
      ...empty,
      ...parsed,
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
        ? parsed.dailyCompletedDates
        : [],
    };
  } catch {
    return empty;
  }
}

export function recordCompletedRun(
  prev: DailyStats,
  mode: PlayMode,
  dateKey: string,
  totalScore: number,
  rounds: RoundResult[]
): DailyStats {
  const nextBest = Math.max(prev.bestScore, totalScore);
  const nextGames = prev.gamesPlayed + 1;

  if (mode !== 'daily') {
    const updated: DailyStats = {
      ...prev,
      gamesPlayed: nextGames,
      bestScore: nextBest,
    };
    saveDailyStats(updated);
    return updated;
  }

  const alreadyDone = prev.dailyCompletedDates.includes(dateKey);
  const completedDates = alreadyDone
    ? prev.dailyCompletedDates
    : [...prev.dailyCompletedDates, dateKey].slice(-60);

  let nextStreak = prev.currentStreak;
  if (!alreadyDone) {
    const yesterday = new Date(`${dateKey}T12:00:00`);
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = getTodayKey(yesterday);
    if (prev.dailyCompletedDates.includes(yKey)) {
      nextStreak = prev.currentStreak + 1;
    } else {
      nextStreak = 1;
    }
  }

  const updated: DailyStats = {
    gamesPlayed: nextGames,
    dailyCompletedDates: completedDates,
    currentStreak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    bestScore: nextBest,
    lastDailyScore: totalScore,
    lastDailyRounds: rounds,
  };
  saveDailyStats(updated);
  return updated;
}

export function saveDailyStats(stats: DailyStats): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}
