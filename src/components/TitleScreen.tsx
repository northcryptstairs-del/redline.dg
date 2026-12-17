import { BarChart3, HelpCircle, Play, Volume2, VolumeX } from 'lucide-react';
import { DailyStats, InputMode, PlayMode } from '../game/engine';
import { PixelEngineCanvas } from './PixelEngineCanvas';

interface TitleScreenProps {
  todayKey: string;
  playMode: PlayMode;
  inputMode: InputMode;
  onChangePlayMode: (mode: PlayMode) => void;
  onChangeInputMode: (mode: InputMode) => void;
  onStart: () => void;
  onOpenHelp: () => void;
  onOpenStats: () => void;
  muted: boolean;
  onToggleMute: () => void;
  stats: DailyStats;
  dailyCompleted: boolean;
}

export function TitleScreen({
  todayKey,
  playMode,
  inputMode,
  onChangePlayMode,
  onChangeInputMode,
  onStart,
  onOpenHelp,
  onOpenStats,
  muted,
  onToggleMute,
  stats,
  dailyCompleted,
}: TitleScreenProps) {
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-2xl flex flex-col gap-5">
        {/* Compact Game Utility Strip */}
        <div className="flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2 font-mono-num">
            <span>{todayKey}</span>
            <span aria-hidden="true">·</span>
            <span>Streak {stats.currentStreak}</span>
            <span aria-hidden="true">·</span>
            <span>Best {stats.bestScore.toLocaleString('en-US')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenStats}
              aria-label="View player statistics"
              className="pixel-btn h-10 w-10 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="How to play"
              className="pixel-btn h-10 w-10 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="pixel-btn h-10 w-10 flex items-center justify-center bg-[#181e2e] text-slate-200 hover:bg-[#222a3f]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Main Pixel Cabinet Card */}
        <section className="pixel-panel p-5 sm:p-8 flex flex-col gap-6">
          {/* Custom SVG Pixel Emblem Lockup */}
          <div className="flex flex-col items-center text-center gap-3">
            <svg
              viewBox="0 0 280 54"
              className="w-64 sm:w-80 h-auto"
              role="img"
              aria-label="REDLINE"
            >
              {/* Stepped pixel plaque */}
              <rect x="4" y="4" width="272" height="46" fill="#0c101b" />
              <rect x="0" y="8" width="280" height="38" fill="#0c101b" />
              <rect x="6" y="6" width="268" height="42" fill="#141a29" stroke="#f59e0b" strokeWidth="2" />
              {/* Decorative gauge ticks */}
              <rect x="14" y="14" width="6" height="26" fill="#34d399" />
              <rect x="23" y="14" width="6" height="26" fill="#fbbf24" />
              <rect x="32" y="14" width="6" height="26" fill="#ef4444" />
              <text
                x="148"
                y="34"
                textAnchor="middle"
                fill="#f4f1ea"
                fontFamily="Silkscreen, monospace"
                fontWeight="400"
                fontSize="24"
                letterSpacing="4"
              >
                REDLINE
              </text>
              <rect x="252" y="12" width="14" height="6" fill="#ef4444" />
              <rect x="252" y="22" width="14" height="6" fill="#fbbf24" />
              <rect x="252" y="32" width="14" height="6" fill="#34d399" />
            </svg>

            <p className="text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
              Push-your-luck daily trivia. Guess as close to the ceiling as you dare — bank your points before you blow the engine.
            </p>
          </div>

          {/* Live Idle Pixel Workshop */}
          <PixelEngineCanvas
            progress={0.68}
            mood="idle"
            redlineLabel="100%"
            currentLabel="READY"
          />

          {/* 3-Step Visual Rule Strip (unboxed, clean dividers) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y-2 border-[#2b354f] text-sm">
            <div>
              <p className="font-pixel text-xs text-amber-400 mb-1">1. Stay Under</p>
              <p className="text-slate-300 text-xs leading-relaxed">
                Each round sets a numeric ceiling. Name an answer at or below it.
              </p>
            </div>
            <div>
              <p className="font-pixel text-xs text-emerald-400 mb-1">2. Bank or Push</p>
              <p className="text-slate-300 text-xs leading-relaxed">
                You get 3 shots. Lock in your pot safely or push closer to 100%.
              </p>
            </div>
            <div>
              <p className="font-pixel text-xs text-rose-400 mb-1">3. Don’t Blow</p>
              <p className="text-slate-300 text-xs leading-relaxed">
                Go even 1 point over the Redline and the round drops to zero.
              </p>
            </div>
          </div>

          {/* Mode & Input Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-pixel text-slate-400">Run Format</span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#0c101b] border-2 border-[#2b354f]">
                <button
                  type="button"
                  onClick={() => onChangePlayMode('daily')}
                  className={`py-2.5 px-3 text-xs font-pixel whitespace-nowrap transition-colors ${
                    playMode === 'daily'
                      ? 'bg-amber-400 text-[#0e111b]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Daily (5)
                </button>
                <button
                  type="button"
                  onClick={() => onChangePlayMode('unlimited')}
                  className={`py-2.5 px-3 text-xs font-pixel whitespace-nowrap transition-colors ${
                    playMode === 'unlimited'
                      ? 'bg-amber-400 text-[#0e111b]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Practice
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-pixel text-slate-400">Input Style</span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#0c101b] border-2 border-[#2b354f]">
                <button
                  type="button"
                  onClick={() => onChangeInputMode('type')}
                  className={`py-2.5 px-3 text-xs font-pixel whitespace-nowrap transition-colors ${
                    inputMode === 'type'
                      ? 'bg-emerald-400 text-[#0e111b]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Type Guess
                </button>
                <button
                  type="button"
                  onClick={() => onChangeInputMode('arcade')}
                  className={`py-2.5 px-3 text-xs font-pixel whitespace-nowrap transition-colors ${
                    inputMode === 'arcade'
                      ? 'bg-emerald-400 text-[#0e111b]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  12 Cards
                </button>
              </div>
            </div>
          </div>

          {/* Primary Start CTA */}
          <div className="flex flex-col items-center gap-2 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="pixel-btn w-full sm:w-auto min-w-[260px] py-3.5 px-8 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-sm sm:text-base flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {playMode === 'daily'
                  ? dailyCompleted
                    ? 'View Today’s Run'
                    : 'Start Daily Run'
                  : 'Start Practice Run'}
              </span>
            </button>
            <p className="text-xs text-slate-500">
              Press Enter or Space to start · Toggle Type or 12-Card mode anytime
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
