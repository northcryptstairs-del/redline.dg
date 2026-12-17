import { X } from 'lucide-react';
import { DailyStats } from '../game/engine';

interface HelpModalProps {
  onClose: () => void;
}

export function HelpModal({ onClose }: HelpModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
    >
      <div className="pixel-panel w-full max-w-lg p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between border-b-2 border-[#2b354f] pb-3">
          <h2 id="help-title" className="font-pixel text-base sm:text-lg text-amber-400">
            How to Play REDLINE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close how to play dialog"
            className="pixel-btn h-9 w-9 flex items-center justify-center bg-[#121725] text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 text-sm text-slate-200 leading-relaxed">
          <p>
            Every run features <strong className="text-white">5 rounds</strong>. Each round reveals a trivia category and a numeric <strong className="text-rose-400">Redline Limit</strong>.
          </p>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-4 flex flex-col gap-2.5 text-xs sm:text-sm">
            <p>
              <strong className="text-emerald-400 font-pixel">Safe Hit:</strong> Answer at or below the Redline to raise your pressure gauge up to 1,000 points.
            </p>
            <p>
              <strong className="text-amber-400 font-pixel">Bank or Push:</strong> You have up to 3 shots per round. After any safe hit, you can <em>Bank</em> your current score or risk another guess to creep closer.
            </p>
            <p>
              <strong className="text-rose-400 font-pixel">Red Zone & Bullseye:</strong> Finishing at 88%–99% adds +150 bonus points. Hitting the Redline dead-on (100%) triggers an instant <strong className="text-emerald-400">+400 Bullseye</strong>.
            </p>
            <p>
              <strong className="text-rose-400 font-pixel">Blowout:</strong> Guess over the Redline and the engine blows — your score for that round drops to 0.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Shortcuts: Press Esc or P to pause · Press M to mute audio.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pixel-btn py-3 px-6 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-xs sm:text-sm self-end"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

interface StatsModalProps {
  stats: DailyStats;
  onClose: () => void;
}

export function StatsModal({ stats, onClose }: StatsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-title"
    >
      <div className="pixel-panel w-full max-w-md p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between border-b-2 border-[#2b354f] pb-3">
          <h2 id="stats-title" className="font-pixel text-base sm:text-lg text-amber-400">
            Player Logbook
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close statistics dialog"
            className="pixel-btn h-9 w-9 flex items-center justify-center bg-[#121725] text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3.5 text-center">
            <div className="font-mono-num text-2xl font-bold text-white">
              {stats.gamesPlayed}
            </div>
            <div className="text-xs text-slate-400 mt-1">Runs Completed</div>
          </div>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3.5 text-center">
            <div className="font-mono-num text-2xl font-bold text-amber-400">
              {stats.bestScore.toLocaleString('en-US')}
            </div>
            <div className="text-xs text-slate-400 mt-1">All-Time Best</div>
          </div>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3.5 text-center">
            <div className="font-mono-num text-2xl font-bold text-emerald-400">
              {stats.currentStreak}
            </div>
            <div className="text-xs text-slate-400 mt-1">Daily Streak</div>
          </div>
          <div className="bg-[#121725] border-2 border-[#2b354f] p-3.5 text-center">
            <div className="font-mono-num text-2xl font-bold text-slate-200">
              {stats.bestStreak}
            </div>
            <div className="text-xs text-slate-400 mt-1">Best Streak</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pixel-btn py-2.5 px-5 bg-[#222a3f] hover:bg-[#2d3752] text-white font-pixel text-xs self-end"
        >
          Close
        </button>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onQuitToTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="pixel-panel w-full max-w-sm p-6 flex flex-col gap-5 text-center">
        <h2 id="pause-title" className="font-pixel text-lg text-amber-400">
          Game Paused
        </h2>
        <p className="text-sm text-slate-300">
          The engine is idling. Ready to get back on the throttle?
        </p>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="pixel-btn py-3 px-5 bg-amber-400 hover:bg-amber-300 text-[#0e111b] font-pixel text-xs sm:text-sm"
          >
            Resume Game
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn py-3 px-5 bg-[#222a3f] hover:bg-[#2c3651] text-white font-pixel text-xs sm:text-sm"
          >
            Restart Run
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="pixel-btn py-3 px-5 bg-[#121725] hover:bg-[#1a2135] text-slate-300 font-pixel text-xs sm:text-sm"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}
