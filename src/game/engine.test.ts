import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareText,
  computeProgress,
  computeRoundScore,
  evaluateShot,
  findMatchingItem,
  generateRun,
  getRunRank,
  ROUNDS_PER_RUN,
  searchCandidates,
} from './engine';
import { TRIVIA_CATEGORIES } from '../data/categories';

test('generateRun is deterministic for the same daily date seed', () => {
  const runA = generateRun('daily-2026-12-17', true);
  const runB = generateRun('daily-2026-12-17', true);
  assert.equal(runA.length, ROUNDS_PER_RUN);
  assert.deepEqual(
    runA.map((r) => [r.category.id, r.redline, r.bestPossibleItem.name]),
    runB.map((r) => [r.category.id, r.redline, r.bestPossibleItem.name])
  );
});

test('every generated round has a valid bestPossibleItem <= redline and 12-card arcade deck', () => {
  const run = generateRun('daily-2026-12-17', true);
  for (const round of run) {
    assert.ok(round.bestPossibleItem.value <= round.redline);
    assert.equal(round.arcadeDeck.length, 12);
    const hasSafe = round.arcadeDeck.some((i) => i.value <= round.redline);
    const hasOver = round.arcadeDeck.some((i) => i.value > round.redline);
    assert.ok(hasSafe, `${round.category.id} arcade deck should have safe options`);
    assert.ok(hasOver, `${round.category.id} arcade deck should have trap options`);
  }
});

test('evaluateShot handles safe, redzone, bullseye, under_best, and blown states accurately', () => {
  const elements = TRIVIA_CATEGORIES.find((c) => c.id === 'elements')!;
  const copper = findMatchingItem(elements, 'Copper')!; // 29
  const neon = findMatchingItem(elements, 'Neon')!; // 10
  const palladium = findMatchingItem(elements, 'Palladium')!; // 46
  const silver = findMatchingItem(elements, 'Silver')!; // 47
  const gold = findMatchingItem(elements, 'Gold')!; // 79

  const shot1 = evaluateShot(copper, 0, 47, null);
  assert.equal(shot1.outcome, 'safe');

  const shotUnder = evaluateShot(neon, 0, 47, 29);
  assert.equal(shotUnder.outcome, 'under_best');

  const shotRedZone = evaluateShot(palladium, 0, 47, 29);
  assert.equal(shotRedZone.outcome, 'redzone');

  const shotBullseye = evaluateShot(silver, 0, 47, 46);
  assert.equal(shotBullseye.outcome, 'bullseye');
  assert.equal(shotBullseye.progress, 1);

  const shotBlown = evaluateShot(gold, 0, 47, 46);
  assert.equal(shotBlown.outcome, 'blown');
  assert.ok(shotBlown.progress > 1);
});

test('computeRoundScore awards 0 on blowout and bonuses on bullseye/redzone', () => {
  assert.deepEqual(computeRoundScore(0.95, 2, 'blown'), { score: 0, bonusLabel: null });

  const bullseye = computeRoundScore(1, 2, 'bullseye');
  assert.equal(bullseye.score, 1400);
  assert.ok(bullseye.bonusLabel?.includes('BULLSEYE'));

  const oneShotRed = computeRoundScore(0.9, 1, 'banked');
  assert.equal(oneShotRed.score, 1150);

  const safeBank = computeRoundScore(0.5, 2, 'banked');
  assert.equal(safeBank.score, 500);
});

test('computeProgress respects floor offsets for chronological categories', () => {
  const progress = computeProgress(1995, 1988, 2010);
  assert.ok(Math.abs(progress - 7 / 22) < 1e-6);
});

test('findMatchingItem and searchCandidates resolve aliases and exclude already-guessed items', () => {
  const games = TRIVIA_CATEGORIES.find((c) => c.id === 'video-games')!;
  const wow = findMatchingItem(games, 'wow');
  assert.equal(wow?.name, 'World of Warcraft');

  const excluded = new Set(['World of Warcraft']);
  const results = searchCandidates(games, 'world', excluded);
  assert.equal(results.some((r) => r.name === 'World of Warcraft'), false);
});

test('getRunRank and buildShareText return crisp formatted summary', () => {
  assert.equal(getRunRank(5400, 0).title, 'REDLINE LEGEND');
  assert.equal(getRunRank(1200, 3).title, 'SMOKE TESTER');

  const text = buildShareText(
    '2026-12-17',
    'daily',
    [
      {
        roundIndex: 0,
        categoryTitle: 'Periodic Elements',
        redline: 47,
        floor: 0,
        unit: '#',
        unitPosition: 'prefix',
        shots: [],
        bestSafeValue: 47,
        bestSafeItem: null,
        bestProgress: 1,
        score: 1400,
        bonusLabel: 'DEAD-ON BULLSEYE (+400)',
        status: 'bullseye',
        bestPossibleItem: { name: 'Silver', value: 47 },
      },
    ],
    1400
  );
  assert.ok(text.includes('REDLINE 2026-12-17'));
  assert.ok(text.includes('1,400 PTS'));
  assert.ok(text.includes('🎯'));
});
