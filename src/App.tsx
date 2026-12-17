import { useCallback, useEffect, useState } from 'react';
import { HelpModal, PauseModal, StatsModal } from './components/Modals';
import { PlayView } from './components/PlayView';
import { ResultsModal } from './components/ResultsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  DailyStats,
  generateRun,
  getTodayKey,
  InputMode,
  PlayMode,
  loadDailyStats,
  recordCompletedRun,
  RoundConfig,
  RoundResult,
  ROUNDS_PER_RUN,
} from './game/engine';
import { soundFX } from './utils/sound';

type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export default function App() {
  const todayKey = getTodayKey();
  const [stats, setStats] = useState<DailyStats>(() => loadDailyStats());
  const [playMode, setPlayMode] = useState<PlayMode>('daily');
  const [inputMode, setInputMode] = useState<InputMode>('type');
  const [screen, setScreen] = useState<ScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });

  const [rounds, setRounds] = useState<RoundConfig[]>(() =>
    generateRun(`daily-${todayKey}`, true)
  );
  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [completedRounds, setCompletedRounds] = useState<RoundResult[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [muted, setMuted] = useState(() => soundFX.isMuted());
  const [showHelp, setShowHelp] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const dailyCompleted = stats.dailyCompletedDates.includes(todayKey);

  // Sync game state to document.body.dataset.state
  useEffect(() => {
    const effectiveState = showHelp || showStats ? 'paused' : screen;
    document.body.dataset.state = effectiveState;
  }, [screen, showHelp, showStats]);

  const startRun = useCallback(
    (modeOverride?: PlayMode) => {
      const targetMode = modeOverride ?? playMode;
      soundFX.playClick();

      // If daily already completed today, jump straight to today's summary
      if (
        targetMode === 'daily' &&
        stats.dailyCompletedDates.includes(todayKey) &&
        stats.lastDailyRounds &&
        stats.lastDailyScore !== null
      ) {
        setPlayMode('daily');
        setCompletedRounds(stats.lastDailyRounds);
        setTotalScore(stats.lastDailyScore);
        setScreen('gameover');
        return;
      }

      const seed =
        targetMode === 'daily'
          ? `daily-${todayKey}`
          : `practice-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
      setPlayMode(targetMode);
      setRounds(generateRun(seed, targetMode === 'daily'));
      setCurrentRoundIdx(0);
      setCompletedRounds([]);
      setTotalScore(0);
      setScreen('playing');
    },
    [playMode, stats, todayKey]
  );

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  }, [muted]);

  // Global keyboard shortcuts (Title Enter/Space, Playing Esc/P/M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      const isTyping = activeTag === 'input' || activeTag === 'textarea';

      if (showHelp || showStats) {
        if (e.key === 'Escape') {
          setShowHelp(false);
          setShowStats(false);
        }
        return;
      }

      if (screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          // Avoid double-trigger if button is already focused
          if (activeTag !== 'button') {
            e.preventDefault();
            startRun();
          }
        }
        return;
      }

      if (screen === 'playing') {
        if (e.key === 'Escape' || (!isTyping && (e.key === 'p' || e.key === 'P'))) {
          e.preventDefault();
          setScreen('paused');
        } else if (!isTyping && (e.key === 'm' || e.key === 'M')) {
          e.preventDefault();
          handleToggleMute();
        }
        return;
      }

      if (screen === 'paused') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          setScreen('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showHelp, showStats, startRun, handleToggleMute]);

  const handleRoundComplete = (result: RoundResult) => {
    const nextCompleted = [...completedRounds, result];
    const nextTotal = totalScore + result.score;
    setCompletedRounds(nextCompleted);
    setTotalScore(nextTotal);

    if (currentRoundIdx + 1 >= ROUNDS_PER_RUN) {
      const updatedStats = recordCompletedRun(
        stats,
        playMode,
        todayKey,
        nextTotal,
        nextCompleted
      );
      setStats(updatedStats);
      setScreen('gameover');
    } else {
      setCurrentRoundIdx((idx) => idx + 1);
    }
  };

  return (
    <div className="min-h-screen w-full text-[#f4f1ea]">
      {screen === 'title' && (
        <TitleScreen
          todayKey={todayKey}
          playMode={playMode}
          inputMode={inputMode}
          onChangePlayMode={setPlayMode}
          onChangeInputMode={setInputMode}
          onStart={() => startRun()}
          onOpenHelp={() => setShowHelp(true)}
          onOpenStats={() => setShowStats(true)}
          muted={muted}
          onToggleMute={handleToggleMute}
          stats={stats}
          dailyCompleted={dailyCompleted}
        />
      )}

      {(screen === 'playing' || screen === 'paused') && (
        <PlayView
          key={currentRoundIdx}
          playMode={playMode}
          inputMode={inputMode}
          onToggleInputMode={() =>
            setInputMode((m) => (m === 'type' ? 'arcade' : 'type'))
          }
          rounds={rounds}
          currentRoundIdx={currentRoundIdx}
          completedRounds={completedRounds}
          totalScore={totalScore}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={() => setShowHelp(true)}
          onPause={() => setScreen('paused')}
          onRoundComplete={handleRoundComplete}
        />
      )}

      {screen === 'gameover' && (
        <ResultsModal
          dateKey={todayKey}
          mode={playMode}
          rounds={completedRounds}
          totalScore={totalScore}
          stats={stats}
          onPlayPractice={() => startRun('unlimited')}
          onBackToTitle={() => setScreen('title')}
        />
      )}

      {screen === 'paused' && !showHelp && !showStats && (
        <PauseModal
          onResume={() => setScreen('playing')}
          onRestart={() => startRun(playMode)}
          onQuitToTitle={() => setScreen('title')}
        />
      )}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showStats && <StatsModal stats={stats} onClose={() => setShowStats(false)} />}
    </div>
  );
}
