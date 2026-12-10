import React, { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { audioEngine } from './game/AudioEngine';
import { BattleScreen } from './screens/BattleScreen';
import { ChallengeScreen } from './screens/ChallengeScreen';
import { DailyRiftScreen } from './screens/DailyRiftScreen';
import { ForgeScreen } from './screens/ForgeScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { MyFightersScreen } from './screens/MyFightersScreen';
import { QuickFightScreen } from './screens/QuickFightScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { FirstRunGuide } from './components/FirstRunGuide';
import {
  ArenaId,
  Difficulty,
  FighterBuild,
  GameSettings,
  MatchSummary,
  ScreenId,
} from './types/game';
import {
  clearChallengeTokenFromUrl,
  decodeFighterBuild,
  readChallengeTokenFromUrl,
} from './utils/buildEncoder';
import {
  clearAllLocalData,
  deleteSavedFighter,
  hasSeenOnboarding,
  loadActiveFighter,
  loadSavedFighters,
  loadSettings,
  markOnboardingSeen,
  recordDailyResult,
  saveActiveFighter,
  saveFightersList,
  saveSettings,
  upsertSavedFighter,
} from './utils/storage';

interface ActiveMatchConfig {
  mode: 'quick' | 'daily' | 'challenge';
  arenaId: ArenaId;
  difficulty: Difficulty;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  dailyDate?: string;
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedFighters, setSavedFighters] = useState<FighterBuild[]>(() => loadSavedFighters());
  const [activeFighter, setActiveFighter] = useState<FighterBuild>(() => loadActiveFighter());

  const [incomingChallenger, setIncomingChallenger] = useState<FighterBuild | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [screen, setScreen] = useState<ScreenId>(() => {
    const token = readChallengeTokenFromUrl();
    return token ? 'challenge' : 'menu';
  });

  const [matchConfig, setMatchConfig] = useState<ActiveMatchConfig | null>(null);
  const [lastSummary, setLastSummary] = useState<MatchSummary | null>(null);

  // First-run guide: only for brand-new players (challenge links jump straight into the flow)
  const [showGuide, setShowGuide] = useState(
    () => !readChallengeTokenFromUrl() && !hasSeenOnboarding()
  );

  // Decode incoming challenge URL parameter once on mount
  useEffect(() => {
    const token = readChallengeTokenFromUrl();
    if (!token) return;
    const decoded = decodeFighterBuild(token);
    if (decoded.ok) {
      setIncomingChallenger(decoded.fighter);
      setChallengeError(null);
    } else {
      setIncomingChallenger(null);
      setChallengeError(decoded.error);
    }
    setScreen('challenge');
  }, []);

  // Sync audio configuration
  useEffect(() => {
    audioEngine.configure(settings.soundEnabled, settings.volume);
  }, [settings.soundEnabled, settings.volume]);

  const handleUpdateActiveFighter = useCallback((next: FighterBuild) => {
    setActiveFighter(next);
    saveActiveFighter(next);
  }, []);

  const handleSaveFighter = useCallback((build: FighterBuild) => {
    const updated = upsertSavedFighter(build);
    setSavedFighters(updated);
    setActiveFighter(build);
    saveActiveFighter(build);
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const startMatch = useCallback((cfg: ActiveMatchConfig) => {
    setMatchConfig(cfg);
    setScreen('battle');
  }, []);

  const handleMatchEnd = useCallback((summary: MatchSummary) => {
    let finalSummary = summary;
    if (summary.mode === 'daily' && summary.dailyDate) {
      const res = recordDailyResult(
        summary.dailyDate,
        summary.winnerSide === 'p1',
        summary.durationSeconds
      );
      finalSummary = { ...summary, isNewBest: res.isNewBest };
    }
    setLastSummary(finalSummary);
    setScreen('results');
  }, []);

  return (
    <div className="cf-app">
      <Analytics />

      {showGuide && (
        <FirstRunGuide
          onFinish={(dest) => {
            // Mark "seen" only once the user actually enters the game flow;
            // skipping keeps the guide re-popping on the next reload.
            if (dest !== 'menu') markOnboardingSeen();
            setShowGuide(false);
            audioEngine.unlock();
            audioEngine.playUiClick();
            if (settings.soundEnabled) audioEngine.startAmbient();
            setScreen(dest);
          }}
        />
      )}

      {screen === 'menu' && (
        <MainMenuScreen
          activeFighter={activeFighter}
          soundEnabled={settings.soundEnabled}
          onToggleSound={() =>
            handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
          }
          onNavigate={(next) => setScreen(next)}
        />
      )}

      {screen === 'forge' && (
        <ForgeScreen
          fighter={activeFighter}
          onChange={handleUpdateActiveFighter}
          onSaveFighter={handleSaveFighter}
          onBack={() => setScreen('menu')}
          onEnterArena={() => setScreen('quick_fight')}
          onChallengeFriend={() => {
            setIncomingChallenger(null);
            setChallengeError(null);
            setScreen('challenge');
          }}
        />
      )}

      {screen === 'quick_fight' && (
        <QuickFightScreen
          activeFighter={activeFighter}
          savedFighters={savedFighters}
          defaultDifficulty={settings.defaultDifficulty}
          onBack={() => setScreen('menu')}
          onStartMatch={({ p1, p2, arena, difficulty }) =>
            startMatch({
              mode: 'quick',
              arenaId: arena,
              difficulty,
              p1Build: p1,
              p2Build: p2,
            })
          }
        />
      )}

      {screen === 'daily_rift' && (
        <DailyRiftScreen
          activeFighter={activeFighter}
          onBack={() => setScreen('menu')}
          onStartDaily={({ p1, p2, arena, difficulty, dailyDate }) =>
            startMatch({
              mode: 'daily',
              arenaId: arena,
              difficulty,
              p1Build: p1,
              p2Build: p2,
              dailyDate,
            })
          }
        />
      )}

      {screen === 'challenge' && (
        <ChallengeScreen
          activeFighter={activeFighter}
          savedFighters={savedFighters}
          incomingChallenger={incomingChallenger}
          challengeError={challengeError}
          defaultDifficulty={settings.defaultDifficulty}
          onClearIncoming={() => {
            clearChallengeTokenFromUrl();
            setIncomingChallenger(null);
            setChallengeError(null);
          }}
          onBack={() => setScreen('menu')}
          onGoQuickFight={() => {
            clearChallengeTokenFromUrl();
            setIncomingChallenger(null);
            setChallengeError(null);
            setScreen('quick_fight');
          }}
          onAcceptChallenge={({ p1, p2, arena, difficulty }) =>
            startMatch({
              mode: 'challenge',
              arenaId: arena,
              difficulty,
              p1Build: p1,
              p2Build: p2,
            })
          }
        />
      )}

      {screen === 'my_fighters' && (
        <MyFightersScreen
          fighters={savedFighters}
          activeFighterId={activeFighter.id}
          onBack={() => setScreen('menu')}
          onSelectActive={(f) => handleUpdateActiveFighter(f)}
          onLoadIntoForge={(f) => {
            handleUpdateActiveFighter(f);
            setScreen('forge');
          }}
          onRename={(id, newName) => {
            const next = savedFighters.map((f) => (f.id === id ? { ...f, name: newName } : f));
            setSavedFighters(next);
            saveFightersList(next);
            if (activeFighter.id === id) {
              handleUpdateActiveFighter({ ...activeFighter, name: newName });
            }
          }}
          onDelete={(id) => {
            const next = deleteSavedFighter(id);
            setSavedFighters(next);
            if (activeFighter.id === id && next[0]) {
              handleUpdateActiveFighter(next[0]);
            }
          }}
          onAddRandom={(f) => handleSaveFighter(f)}
        />
      )}

      {screen === 'tutorial' && (
        <TutorialScreen
          activeFighter={activeFighter}
          settings={settings}
          onBack={() => setScreen('menu')}
          onEnterArena={() => setScreen('quick_fight')}
          onEnterForge={() => setScreen('forge')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onUpdate={handleUpdateSettings}
          onResetAll={() => {
            clearAllLocalData();
            const freshFighters = loadSavedFighters();
            const freshSettings = loadSettings();
            setSavedFighters(freshFighters);
            setActiveFighter(freshFighters[0]);
            setSettings(freshSettings);
            setShowGuide(true); // wiped onboarding flag → show the guide again
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'battle' && matchConfig && (
        <BattleScreen
          mode={matchConfig.mode}
          arenaId={matchConfig.arenaId}
          difficulty={matchConfig.difficulty}
          p1Build={matchConfig.p1Build}
          p2Build={matchConfig.p2Build}
          dailyDate={matchConfig.dailyDate}
          settings={settings}
          onMatchEnd={handleMatchEnd}
          onQuit={() => setScreen('menu')}
        />
      )}

      {screen === 'results' && lastSummary && (
        <ResultsScreen
          summary={lastSummary}
          onRematch={() => {
            if (matchConfig) startMatch({ ...matchConfig });
          }}
          onReturnForge={() => setScreen('forge')}
          onChallengeFriend={() => {
            setIncomingChallenger(null);
            setChallengeError(null);
            setScreen('challenge');
          }}
          onMainMenu={() => setScreen('menu')}
        />
      )}
    </div>
  );
};

export default App;
