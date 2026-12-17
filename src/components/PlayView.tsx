import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Grid2x2,
  HelpCircle,
  Keyboard,
  Pause,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TriviaItem } from '../data/categories';
import {
  computeRoundScore,
  evaluateShot,
  findMatchingItem,
  formatMetricValue,
  InputMode,
  PlayMode,
  RoundConfig,
  RoundResult,
  ROUNDS_PER_RUN,
  searchCandidates,
  SHOTS_PER_ROUND,
  ShotRecord,
} from '../game/engine';
import { soundFX } from '../utils/sound';
import { EngineMood, PixelEngineCanvas } from './PixelEngineCanvas';

interface PlayViewProps {
  playMode: PlayMode;
  inputMode: InputMode;
  onToggleInputMode: () => void;
  rounds: RoundConfig[];
  currentRoundIdx: number;
  completedRounds: RoundResult[];
  totalScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onPause: () => void;
  onRoundComplete: (result: RoundResult) => void;
}

export function PlayView({
  playMode,
  inputMode,
  onToggleInputMode,
  rounds,
  currentRoundIdx,
  totalScore,
  muted,
  onToggleMute,
  onOpenHelp,
  onPause,
  onRoundComplete,
}: PlayViewProps) {
  const round = rounds[currentRoundIdx];
  const [shots, setShots] = useState<ShotRecord[]>([]);
  const [bestSafeItem, setBestSafeItem] = useState<TriviaItem | null>(null);
  const [bestSafeValue, setBestSafeValue] = useState<number | null>(null);
  const [bestProgress, setBestProgress] = useState<number>(0);
  const [roundOutcome, setRoundOutcome] = useState<RoundResult | null>(null);
  const [query, setQuery] = useState('');
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset per-round state whenever round index changes
  useEffect(() => {
    setShots([]);
    setBestSafeItem(null);
    setBestSafeValue(null);
    setBestProgress(0);
    setRoundOutcome(null);
    setQuery('');
    setActiveSuggestionIdx(0);
    setFeedbackMsg(null);
    setShakeTrigger(false);
    if (inputMode === 'type') {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [currentRoundIdx, round.category.id, inputMode]);

  const guessedNames = useMemo(() => new Set(shots.map((s) => s.item.name)), [shots]);

  const suggestions = useMemo(() => {
    if (roundOutcome || inputMode !== 'type') return [];
    return searchCandidates(round.category, query, guessedNames, 6);
  }, [round.category, query, guessedNames, roundOutcome, inputMode]);

  useEffect(() => {
    setActiveSuggestionIdx(0);
  }, [suggestions.length, query]);

  const finishRound = (
    nextShots: ShotRecord[],
    finalBestItem: TriviaItem | null,
    finalBestValue: number | null,
    finalBestProgress: number,
    status: 'banked' | 'bullseye' | 'blown'
  ) => {
    const { score, bonusLabel } = computeRoundScore(
      finalBestProgress,
      nextShots.length,
      status
    );
    const result: RoundResult = {
      roundIndex: round.roundIndex,
      categoryTitle: round.category.title,
      redline: round.redline,
      floor: round.floor,
      unit: round.category.unit,
      unitPosition: round.category.unitPosition,
      noComma: round.category.noComma,
      shots: nextShots,
      bestSafeValue: finalBestValue,
      bestSafeItem: finalBestItem,
      bestProgress: finalBestProgress,
      score,
      bonusLabel,
      status,
      bestPossibleItem: round.bestPossibleItem,
    };
    setRoundOutcome(result);
  };

  const fireGuess = (item: TriviaItem) => {
    if (roundOutcome) return;
    if (guessedNames.has(item.name)) {
      setFeedbackMsg(`You already tried ${item.name} this round.`);
      return;
    }

    const shot = evaluateShot(item, round.floor, round.redline, bestSafeValue);
    const nextShots = [...shots, shot];
    setShots(nextShots);
    setQuery('');
    setFeedbackMsg(null);

    if (shot.outcome === 'blown') {
      soundFX.playBlown();
      setShakeTrigger(true);
      setTimeout(() => setShakeTrigger(false), 320);
      finishRound(nextShots, bestSafeItem, bestSafeValue, bestProgress, 'blown');
      return;
    }

    const isNewBest = bestSafeValue === null || shot.value > bestSafeValue;
    const nextBestItem = isNewBest ? item : bestSafeItem;
    const nextBestValue = isNewBest ? shot.value : bestSafeValue;
    const nextBestProgress = isNewBest ? shot.progress : bestProgress;

    if (isNewBest) {
      setBestSafeItem(nextBestItem);
      setBestSafeValue(nextBestValue);
      setBestProgress(nextBestProgress);
    }

    if (shot.outcome === 'bullseye') {
      soundFX.playBullseye();
      finishRound(nextShots, nextBestItem, nextBestValue, 1, 'bullseye');
      return;
    }

    if (shot.outcome === 'redzone') {
      soundFX.playRedZone();
    } else {
      soundFX.playSafe(nextBestProgress);
    }

    if (nextShots.length >= SHOTS_PER_ROUND) {
      soundFX.playBank();
      finishRound(nextShots, nextBestItem, nextBestValue, nextBestProgress, 'banked');
    } else if (shot.outcome === 'under_best') {
      setFeedbackMsg(
        `${item.name} (${formatMetricValue(
          item.value,
          round.category.unit,
          round.category.unitPosition,
          round.category.noComma
        )}) is safe, but under your best reading.`
      );
    }
  };

  const handleTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (roundOutcome) return;

    const exact = findMatchingItem(round.category, query);
    if (exact && !guessedNames.has(exact.name)) {
      fireGuess(exact);
      return;
    }

    if (suggestions.length > 0) {
      const picked = suggestions[Math.min(activeSuggestionIdx, suggestions.length - 1)];
      fireGuess(picked);
      return;
    }

    setFeedbackMsg('Pick a valid entry from the suggestions list — no shot spent.');
  };

  const handleBank = () => {
    if (roundOutcome || shots.length === 0 || bestSafeValue === null) return;
    soundFX.playBank();
    finishRound(shots, bestSafeItem, bestSafeValue, bestProgress, 'banked');
  };

  // Determine pixel engine mood & label
  const lastShot = shots[shots.length - 1];
  const engineMood: EngineMood = roundOutcome
    ? roundOutcome.status === 'blown'
      ? 'blown'
      : roundOutcome.status === 'bullseye'
        ? 'bullseye'
        : 'banked'
    : bestProgress >= 0.88
      ? 'redzone'
      : shots.length > 0
        ? 'safe'
        : 'idle';

  const engineProgress =
    roundOutcome?.status === 'blown'
      ? 1.15
      : lastShot?.outcome === 'blown'
        ? 1.15
        : bestProgress;

  const currentGaugeLabel =
    roundOutcome?.status === 'blown'
      ? 'OVERLOAD!'
      : roundOutcome?.status === 'bullseye'
        ? 'BULLSEYE!'
        : bestSafeValue !== null
          ? `${formatMetricValue(
              bestSafeValue,
              round.category.unit,
              round.category.unitPosition,
              round.category.noComma
            )} (${Math.round(bestProgress * 100)}%)`
          : '0%';

  const redlineFormatted = formatMetricValue(
    round.redline,
    round.category.unit,
    round.category.unitPosition,
    round.category.noComma
  );

  const previewScore =
    bestSafeValue !== null
      ? computeRoundScore(bestProgress, Math.max(1, shots.length), 'banked')
      : null;

  return (
    <main className="min-h-screen w-full flex flex-col items-center px-4 py-4 sm:py-6">
      <div className="w-full max-w-2xl flex flex-col gap-4">
        {/* Top Game HUD Strip */}
        <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 bg-[#121725] border-2 border-[#2b354f] px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-[3px_3px_0px_#06080e]">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="font-pixel text-xs sm:text-base text-amber-400 whitespace-nowrap shrink-0">
              REDLINE
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-mono-num text-slate-300 whitespace-nowrap">
              <span data-testid="round-indicator" className="hidden sm:inline">
                Round {currentRoundIdx + 1}/{ROUNDS_PER_RUN}
              </span>
              <span className="sm:hidden">
                R{currentRoundIdx + 1}/{ROUNDS_PER_RUN}
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline text-slate-400">
                {playMode === 'daily' ? 'Daily' : 'Practice'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="px-2 py-1 bg-[#0c101b] border border-[#2b354f] font-mono-num text-xs sm:text-sm font-bold text-amber-400 whitespace-nowrap">
              <span data-testid="total-score">{totalScore.toLocaleString('en-US')}</span> PTS
            </div>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onToggleInputMode();
              }}
              title={inputMode === 'type' ? 'Switch to 12-Card Mode' : 'Switch to Type Mode'}
              aria-label={inputMode === 'type' ? 'Switch to 12-card mode' : 'Switch to type mode'}
              className="pixel-btn h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 bg-[#181e2e] text-slate-200 hover:bg-[#222a3f] text-xs font-pixel"
            >
              {inputMode === 'type' ? (
                <>
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cards</span>
                </>
              ) : (
                <>
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Type</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="pixel-btn h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="How to play"
              className="pixel-btn h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="pixel-btn h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Gameplay Cabinet */}
        <section
          className={`pixel-panel p-4 sm:p-6 flex flex-col gap-4 ${
            shakeTrigger ? 'animate-pixel-shake' : ''
          }`}
        >
          {/* Category Prompt & Target Redline */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b-2 border-[#2b354f]">
            <div className="flex flex-col gap-1">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>{round.category.domain}</span>
                <span aria-hidden="true">·</span>
                <span>{round.category.metricLabel}</span>
                {round.floor > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      Floor{' '}
                      {formatMetricValue(
                        round.floor,
                        round.category.unit,
                        round.category.unitPosition,
                        round.category.noComma
                      )}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-pixel text-lg sm:text-xl text-white">
                {round.category.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">{round.category.prompt}</p>
            </div>

            <div className="bg-[#0c101b] border-2 border-rose-500/80 px-4 py-2.5 sm:text-right shrink-0">
              <div className="font-pixel text-[11px] text-rose-400">Redline Limit</div>
              <div
                data-testid="redline-limit"
                className="font-mono-num text-xl sm:text-2xl font-bold text-white"
              >
                {redlineFormatted}
              </div>
            </div>
          </div>

          {/* Animated Pixel Engine & Gauge */}
          <PixelEngineCanvas
            progress={engineProgress}
            mood={engineMood}
            redlineLabel={redlineFormatted}
            currentLabel={currentGaugeLabel}
            resetKey={`${currentRoundIdx}-${round.category.id}`}
          />

          {/* Fuel Pips & Current Pot Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121725] border-2 border-[#2b354f] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="font-pixel text-xs text-slate-400">Shots</span>
              <div className="flex items-center gap-1.5" aria-label={`${SHOTS_PER_ROUND - shots.length} shots remaining`}>
                {Array.from({ length: SHOTS_PER_ROUND }).map((_, i) => {
                  const shot = shots[i];
                  let pipClass = 'bg-amber-400 border-[#06080e]'; // remaining
                  if (shot) {
                    pipClass =
                      shot.outcome === 'blown'
                        ? 'bg-rose-500 border-[#06080e]'
                        : shot.outcome === 'bullseye'
                          ? 'bg-emerald-400 border-[#06080e]'
                          : 'bg-[#2a344f] border-[#475569]';
                  }
                  return (
                    <span
                      key={i}
                      className={`inline-block w-5 h-3.5 border-2 ${pipClass}`}
                    />
                  );
                })}
              </div>
              <span className="font-mono-num text-xs text-slate-400">
                ({SHOTS_PER_ROUND - shots.length} left)
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono-num text-xs sm:text-sm">
              {roundOutcome?.status === 'blown' ? (
                <span className="text-rose-400 font-bold">Held Pot: 0 PTS (Blown)</span>
              ) : bestSafeItem ? (
                <span className="text-emerald-400 font-bold">
                  Held Pot: {previewScore?.score.toLocaleString('en-US')} PTS
                </span>
              ) : (
                <span className="text-slate-400">Held Pot: 0 PTS</span>
              )}
            </div>
          </div>

          {/* Active Input Area OR Round Reveal */}
          {!roundOutcome ? (
            <div className="flex flex-col gap-3">
              {inputMode === 'type' ? (
                <form onSubmit={handleTypeSubmit} className="relative flex flex-col gap-2">
                  <label htmlFor="guess-input" className="sr-only">
                    Type your trivia guess
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="guess-input"
                      ref={inputRef}
                      type="text"
                      value={query}
                      autoComplete="off"
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setFeedbackMsg(null);
                      }}
                      onKeyDown={(e) => {
                        if (suggestions.length === 0) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setActiveSuggestionIdx((idx) => (idx + 1) % suggestions.length);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setActiveSuggestionIdx(
                            (idx) => (idx - 1 + suggestions.length) % suggestions.length
                          );
                        }
                      }}
                      placeholder="Search or type your guess..."
                      className="flex-1 min-w-0 bg-[#0c101b] border-2 border-[#36415e] focus:border-amber-400 focus:outline-none px-3.5 py-3 text-sm sm:text-base text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      className="pixel-btn px-5 py-3 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-xs sm:text-sm whitespace-nowrap flex items-center gap-1.5"
                    >
                      <Flame className="w-4 h-4" />
                      <span>Fire</span>
                    </button>
                  </div>

                  {/* Suggestions Dropdown */}
                  {suggestions.length > 0 && (
                    <ul
                      role="listbox"
                      aria-label="Matching answers"
                      className="bg-[#0c101b] border-2 border-[#36415e] divide-y divide-[#1e263b] max-h-52 overflow-y-auto"
                    >
                      {suggestions.map((item, idx) => (
                        <li key={item.name}>
                          <button
                            type="button"
                            onClick={() => fireGuess(item)}
                            className={`w-full text-left px-3.5 py-2.5 text-sm flex items-center justify-between transition-colors ${
                              idx === activeSuggestionIdx
                                ? 'bg-[#222a3f] text-amber-300'
                                : 'text-slate-200 hover:bg-[#181e2e]'
                            }`}
                          >
                            <span className="font-medium">{item.name}</span>
                            <span className="text-xs text-slate-500 font-pixel">Select</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </form>
              ) : (
                /* 12-Card Arcade Mode */
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {round.arcadeDeck.map((item) => {
                    const fired = shots.find((s) => s.item.name === item.name);
                    let cardStyle =
                      'bg-[#121725] hover:bg-[#222a3f] border-[#36415e] text-slate-100';
                    if (fired) {
                      cardStyle =
                        fired.outcome === 'blown'
                          ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                          : fired.outcome === 'bullseye'
                            ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                            : 'bg-[#1a2236] border-amber-400/70 text-amber-200';
                    }
                    return (
                      <button
                        key={item.name}
                        type="button"
                        disabled={Boolean(fired)}
                        onClick={() => fireGuess(item)}
                        className={`pixel-btn min-h-[52px] px-3 py-2 text-left flex flex-col justify-center border-2 ${cardStyle}`}
                      >
                        <span className="text-xs sm:text-sm font-semibold leading-snug">
                          {item.name}
                        </span>
                        {fired && (
                          <span className="font-mono-num text-[11px] opacity-90 mt-0.5">
                            {formatMetricValue(
                              fired.value,
                              round.category.unit,
                              round.category.unitPosition,
                              round.category.noComma
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {feedbackMsg && (
                <p className="text-xs text-amber-300 font-medium">{feedbackMsg}</p>
              )}

              {/* Bank Decision Bar (once >= 1 safe shot landed) */}
              {bestSafeItem && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t-2 border-[#2b354f]">
                  <div className="text-xs sm:text-sm text-slate-300">
                    Bank <strong className="text-emerald-400 font-mono-num">{previewScore?.score.toLocaleString('en-US')} PTS</strong> now, or fire another guess to push closer.
                  </div>
                  <button
                    type="button"
                    data-testid="bank-btn"
                    onClick={handleBank}
                    className="pixel-btn py-2.5 px-5 bg-emerald-400 hover:bg-emerald-300 text-[#0e111b] font-pixel text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Bank {previewScore?.score.toLocaleString('en-US')}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Round Complete Reveal Banner */
            <div
              data-testid="round-reveal"
              className="bg-[#121725] border-2 border-[#36415e] p-4 flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span
                    className={`font-pixel text-sm sm:text-base ${
                      roundOutcome.status === 'blown'
                        ? 'text-rose-400'
                        : roundOutcome.status === 'bullseye'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {roundOutcome.status === 'blown'
                      ? 'ENGINE BLOWN! (0 PTS)'
                      : roundOutcome.status === 'bullseye'
                        ? `DEAD-ON BULLSEYE! (+${roundOutcome.score.toLocaleString('en-US')} PTS)`
                        : `BANKED +${roundOutcome.score.toLocaleString('en-US')} PTS`}
                  </span>
                  {roundOutcome.bonusLabel && (
                    <span className="ml-2 font-mono-num text-xs text-emerald-300">
                      {roundOutcome.bonusLabel}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="next-round-btn"
                  onClick={() => {
                    soundFX.playClick();
                    onRoundComplete(roundOutcome);
                  }}
                  className="pixel-btn py-2.5 px-5 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>
                    {currentRoundIdx + 1 >= ROUNDS_PER_RUN ? 'See Results' : 'Next Round'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs sm:text-sm text-slate-300 border-t border-[#2b354f] pt-2.5">
                <span className="text-slate-400">Closest Possible:</span>{' '}
                <strong className="text-white">{round.bestPossibleItem.name}</strong>{' '}
                <span className="font-mono-num text-amber-300">
                  (
                  {formatMetricValue(
                    round.bestPossibleItem.value,
                    round.category.unit,
                    round.category.unitPosition,
                    round.category.noComma
                  )}
                  )
                </span>
                {round.bestPossibleItem.note && (
                  <span className="text-slate-400"> — {round.bestPossibleItem.note}</span>
                )}
              </div>
            </div>
          )}

          {/* Shot Log */}
          {shots.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-1">
              <div className="text-xs font-pixel text-slate-400">Gauge Log</div>
              <div className="flex flex-col gap-1.5">
                {shots.map((shot, idx) => {
                  const pct = Math.round(shot.progress * 100);
                  const badge =
                    shot.outcome === 'blown'
                      ? { label: 'BLOWN', cls: 'text-rose-400' }
                      : shot.outcome === 'bullseye'
                        ? { label: 'BULLSEYE', cls: 'text-emerald-400' }
                        : shot.outcome === 'redzone'
                          ? { label: 'RED ZONE', cls: 'text-orange-400' }
                          : shot.outcome === 'under_best'
                            ? { label: 'UNDER BEST', cls: 'text-slate-400' }
                            : { label: 'SAFE', cls: 'text-emerald-300' };

                  return (
                    <div
                      key={`${shot.item.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 bg-[#0c101b] border border-[#242d45] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-pixel text-slate-500">#{idx + 1}</span>
                        <span className="font-semibold text-white">{shot.item.name}</span>
                        {shot.item.note && (
                          <span className="text-slate-400 hidden sm:inline truncate max-w-[260px]">
                            · {shot.item.note}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 font-mono-num shrink-0">
                        <span className="text-slate-200">
                          {formatMetricValue(
                            shot.value,
                            round.category.unit,
                            round.category.unitPosition,
                            round.category.noComma
                          )}
                        </span>
                        <span className="text-slate-500">{pct}%</span>
                        <span className={`font-pixel text-[11px] ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
