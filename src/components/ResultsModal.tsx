import { useState } from 'react';
import { Check, Copy, Home, RotateCcw } from 'lucide-react';
import {
  buildShareText,
  DailyStats,
  formatMetricValue,
  getRunRank,
  PlayMode,
  RoundResult,
} from '../game/engine';

interface ResultsModalProps {
  dateKey: string;
  mode: PlayMode;
  rounds: RoundResult[];
  totalScore: number;
  stats: DailyStats;
  onPlayPractice: () => void;
  onBackToTitle: () => void;
}

export function ResultsModal({
  dateKey,
  mode,
  rounds,
  totalScore,
  stats,
  onPlayPractice,
  onBackToTitle,
}: ResultsModalProps) {
  const [copied, setCopied] = useState(false);
  const blownCount = rounds.filter((r) => r.status === 'blown').length;
  const rank = getRunRank(totalScore, blownCount);

  const handleCopy = async () => {
    const text = buildShareText(dateKey, mode, rounds, totalScore);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy if clipboard blocked
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const tierTextClass =
    rank.tier === 'gold'
      ? 'text-amber-400'
      : rank.tier === 'emerald'
        ? 'text-emerald-400'
        : rank.tier === 'amber'
          ? 'text-orange-400'
          : 'text-slate-300';

  return (
    <main className="min-h-screen w-full flex items-center justify-center px-4 py-8">
      <section className="pixel-panel w-full max-w-2xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2b354f] pb-5">
          <div>
            <p className="text-xs text-slate-400 font-mono-num">
              {mode === 'daily' ? `Daily Run · ${dateKey}` : 'Practice Run'}
            </p>
            <h1 className={`font-pixel text-xl sm:text-2xl mt-1 ${tierTextClass}`}>
              {rank.title}
            </h1>
            <p className="text-sm text-slate-300 mt-1">{rank.subtitle}</p>
          </div>
          <div className="sm:text-right">
            <div className="text-xs text-slate-400 font-pixel">Final Score</div>
            <div
              data-testid="final-score"
              className="font-mono-num text-3xl sm:text-4xl font-bold text-amber-400"
            >
              {totalScore.toLocaleString('en-US')}
            </div>
          </div>
        </div>

        {/* 3 Summary Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3 text-center">
            <div className="font-mono-num text-xl font-bold text-white">
              {rounds.length - blownCount}/{rounds.length}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Safe Rounds</div>
          </div>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3 text-center">
            <div className="font-mono-num text-xl font-bold text-emerald-400">
              {stats.currentStreak}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Daily Streak</div>
          </div>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3 text-center">
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {stats.bestScore.toLocaleString('en-US')}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">All-Time Best</div>
          </div>
        </div>

        {/* 5-Round Breakdown */}
        <div className="flex flex-col gap-2.5">
          <h2 className="font-pixel text-xs text-slate-400">Round Breakdown</h2>
          {rounds.map((r, idx) => {
            const pct = Math.round(r.bestProgress * 100);
            const barWidth = r.status === 'blown' ? 100 : Math.min(100, Math.max(4, pct));
            const barColor =
              r.status === 'blown'
                ? 'bg-rose-500'
                : r.status === 'bullseye'
                  ? 'bg-emerald-400'
                  : pct >= 88
                    ? 'bg-orange-400'
                    : 'bg-amber-400';

            return (
              <div
                key={idx}
                className="bg-[#121725] border-2 border-[#2b354f] p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-pixel text-slate-400 shrink-0">R{idx + 1}</span>
                    <span className="font-semibold text-white truncate">
                      {r.categoryTitle}
                    </span>
                  </div>
                  <div className="font-mono-num font-bold shrink-0">
                    {r.status === 'blown' ? (
                      <span className="text-rose-400">BLOWN · 0 PTS</span>
                    ) : r.status === 'bullseye' ? (
                      <span className="text-emerald-400">
                        BULLSEYE · +{r.score.toLocaleString('en-US')}
                      </span>
                    ) : (
                      <span className="text-amber-400">
                        {pct}% · +{r.score.toLocaleString('en-US')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-2.5 w-full bg-[#0c101b] border border-[#2b354f] overflow-hidden">
                  <div className={`h-full ${barColor}`} style={{ width: `${barWidth}%` }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {r.bestSafeItem
                      ? `Your Best: ${r.bestSafeItem.name} (${formatMetricValue(
                          r.bestSafeItem.value,
                          r.unit,
                          r.unitPosition,
                          r.noComma
                        )})`
                      : 'Your Best: None'}
                  </span>
                  <span>
                    Redline: {formatMetricValue(r.redline, r.unit, r.unitPosition, r.noComma)} · Closest:{' '}
                    {r.bestPossibleItem.name} (
                    {formatMetricValue(
                      r.bestPossibleItem.value,
                      r.unit,
                      r.unitPosition,
                      r.noComma
                    )})
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Footer */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="pixel-btn py-3 px-5 bg-emerald-400 hover:bg-emerald-300 text-[#0e111b] font-pixel text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Results!' : 'Copy Share Grid'}</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayPractice}
              className="pixel-btn flex-1 sm:flex-none py-3 px-5 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Unlimited</span>
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              aria-label="Back to title screen"
              className="pixel-btn py-3 px-4 bg-[#222a3f] hover:bg-[#2d3752] text-white font-pixel text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>Title</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
