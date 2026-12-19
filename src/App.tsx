import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { audioEngine } from './game/AudioEngine';
import { BattleScreen } from './screens/BattleScreen';
import { CampaignScreen } from './screens/CampaignScreen';
import { ChallengeScreen } from './screens/ChallengeScreen';
import { DailyRiftScreen } from './screens/DailyRiftScreen';
import { ForgeScreen } from './screens/ForgeScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { MyFightersScreen } from './screens/MyFightersScreen';
import { QuickFightScreen } from './screens/QuickFightScreen';
import { ResultsScreen, CampaignResultInfo } from './screens/ResultsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { FirstRunGuide } from './components/FirstRunGuide';
import {
  CAMPAIGN_ENCOUNTERS,
  CampaignEncounter,
  getCampaignEncounter,
  getCampaignEncounterByIndex,
} from './data/campaign';
import { STARTER_PRESETS } from './data/presets';
import { ROLES } from './data/roles';
import { WEAPONS } from './data/weapons';
import { generateRandomFighter } from './utils/randomizer';
import {
  ArenaId,
  DailyRiftRecord,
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
  cgGameplayStart,
  cgGameplayStop,
  cgHappytime,
  cgLoadingStop,
  onCrazyGamesMuteChange,
} from './utils/crazyGames';
import {
  advanceCampaignProgress,
  clearAllLocalData,
  decodeDailyLeaderboard,
  deleteSavedFighter,
  hasSeenOnboarding,
  loadActiveFighter,
  loadCampaignProgress,
  loadSavedFighters,
  loadSettings,
  loadWinStreak,
  markOnboardingSeen,
  recordDailyResult,
  recordMatchStreak,
  saveActiveFighter,
  saveFightersList,
  saveSettings,
  upsertSavedFighter,
} from './utils/storage';

interface ActiveMatchConfig {
  mode: 'quick' | 'daily' | 'challenge' | 'campaign';
  arenaId: ArenaId;
  difficulty: Difficulty;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  dailyDate?: string;
  campaignEncounterId?: string;
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedFighters, setSavedFighters] = useState<FighterBuild[]>(() => loadSavedFighters());
  const [activeFighter, setActiveFighter] = useState<FighterBuild>(() => loadActiveFighter());

  const [incomingChallenger, setIncomingChallenger] = useState<FighterBuild | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [sharedDailyRecord, setSharedDailyRecord] = useState<DailyRiftRecord | null>(null);
  const [screen, setScreen] = useState<ScreenId>(() => {
    const token = readChallengeTokenFromUrl();
    if (token) return 'challenge';
    const dr = new URLSearchParams(window.location.search).get('dr');
    return dr ? 'daily_rift' : 'menu';
  });

  const [matchConfig, setMatchConfig] = useState<ActiveMatchConfig | null>(null);
  const [lastSummary, setLastSummary] = useState<MatchSummary | null>(null);
  const [winStreak, setWinStreak] = useState<number>(() => loadWinStreak());
  const [cgMuted, setCgMuted] = useState(false);

  const isVercelHost =
    typeof window !== 'undefined' && window.location.hostname.endsWith('vercel.app');

  // Campaign: locally persisted ladder progress (selection lives in matchConfig)
  const [campaignProgress, setCampaignProgress] = useState<number>(
    () => loadCampaignProgress().completedCount
  );

  // First-run guide: only for brand-new players (challenge/daily links jump straight into the flow)
  const [showGuide, setShowGuide] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return !readChallengeTokenFromUrl() && !params.get('dr') && !hasSeenOnboarding();
  });

  // Decode incoming ?c= challenge or ?dr= daily record URL parameter once on mount
  useEffect(() => {
    const token = readChallengeTokenFromUrl();
    if (token) {
      const decoded = decodeFighterBuild(token);
      if (decoded.ok) {
        setIncomingChallenger(decoded.fighter);
        setChallengeError(null);
      } else {
        setIncomingChallenger(null);
        setChallengeError(decoded.error);
      }
      setScreen('challenge');
      return;
    }
    const dr = new URLSearchParams(window.location.search).get('dr');
    if (dr) {
      const rec = decodeDailyLeaderboard(dr);
      if (rec) {
        setSharedDailyRecord(rec);
        setScreen('daily_rift');
      }
    }
  }, []);

  // Sync audio configuration (honors CrazyGames platform muteAudio setting)
  useEffect(() => {
    audioEngine.configure(settings.soundEnabled && !cgMuted, settings.volume);
  }, [settings.soundEnabled, settings.volume, cgMuted]);

  // CrazyGames QA: signal loading complete on mount, sync platform mute,
  // and prevent Space/Arrow keys from scrolling the host page anywhere in the app.
  useEffect(() => {
    cgLoadingStop();
    onCrazyGamesMuteChange((muted) => setCgMuted(muted));
    const preventPageScroll = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', preventPageScroll, { passive: false });
    return () => window.removeEventListener('keydown', preventPageScroll);
  }, []);

  // CrazyGames gameplay lifecycle: active only during real combat
  // (Arena / Daily Rift / Challenge / Campaign matches and the Training Dojo)
  useEffect(() => {
    if (screen === 'battle' || screen === 'tutorial') cgGameplayStart();
    else cgGameplayStop();
  }, [screen]);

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
    markOnboardingSeen();
    setMatchConfig(cfg);
    setScreen('battle');
  }, []);

  const startInstantQuickFight = useCallback(() => {
    const rival =
      STARTER_PRESETS.find((p) => p.id !== activeFighter.id) ?? generateRandomFighter();
    startMatch({
      mode: 'quick',
      arenaId: 'cyber_rooftop',
      difficulty: settings.defaultDifficulty,
      p1Build: activeFighter,
      p2Build: rival,
    });
  }, [activeFighter, settings.defaultDifficulty, startMatch]);

  const startNextChallengerMatch = useCallback(() => {
    const p1 = matchConfig?.p1Build ?? activeFighter;
    const arenas: ArenaId[] = ['cyber_rooftop', 'mythic_temple', 'shattered_spire'];
    const currentArena = matchConfig?.arenaId ?? 'cyber_rooftop';
    const nextArena =
      arenas[(arenas.indexOf(currentArena) + 1) % arenas.length] ?? 'cyber_rooftop';
    startMatch({
      mode: 'quick',
      arenaId: nextArena,
      difficulty: matchConfig?.difficulty ?? settings.defaultDifficulty,
      p1Build: p1,
      p2Build: generateRandomFighter(),
    });
  }, [activeFighter, matchConfig, settings.defaultDifficulty, startMatch]);

  const startCampaignMatch = useCallback(
    (encounter: CampaignEncounter) => {
      startMatch({
        mode: 'campaign',
        arenaId: encounter.arenaId,
        difficulty: encounter.difficulty,
        p1Build: activeFighter,
        p2Build: encounter.opponent,
        campaignEncounterId: encounter.id,
      });
    },
    [activeFighter, startMatch]
  );

  const handleMatchEnd = useCallback(
    (summary: MatchSummary) => {
      let finalSummary = summary;
      if (summary.mode === 'daily' && summary.dailyDate) {
        const res = recordDailyResult(
          summary.dailyDate,
          summary.winnerSide === 'p1',
          summary.durationSeconds
        );
        finalSummary = { ...summary, isNewBest: res.isNewBest };
      }
      // Advance campaign only on a confirmed victory (idempotent, monotonic)
      if (summary.mode === 'campaign' && summary.winnerSide === 'p1' && matchConfig?.campaignEncounterId) {
        const enc = getCampaignEncounter(matchConfig.campaignEncounterId);
        if (enc) {
          const save = advanceCampaignProgress(enc.index);
          setCampaignProgress(save.completedCount);
          if (enc.index === CAMPAIGN_ENCOUNTERS.length - 1) {
            cgHappytime();
          }
        }
      }
      const nextStreak = recordMatchStreak(summary.winnerSide);
      setWinStreak(nextStreak);
      setLastSummary(finalSummary);
      setScreen('results');
    },
    [matchConfig]
  );

  // Battle engine rules — memoized so the engine isn't recreated every render
  const battleCampaignEncounter = useMemo(
    () =>
      matchConfig?.mode === 'campaign' && matchConfig.campaignEncounterId
        ? getCampaignEncounter(matchConfig.campaignEncounterId)
        : undefined,
    [matchConfig]
  );
  const campaignRules = useMemo(
    () =>
      battleCampaignEncounter
        ? {
            encounterId: battleCampaignEncounter.id,
            aiTuning: battleCampaignEncounter.aiTuning,
            boss: battleCampaignEncounter.boss,
          }
        : undefined,
    [battleCampaignEncounter]
  );

  // Results screen campaign context
  const campaignResultInfo: CampaignResultInfo | undefined = useMemo(() => {
    if (lastSummary?.mode !== 'campaign' || !matchConfig?.campaignEncounterId) return undefined;
    const enc = getCampaignEncounter(matchConfig.campaignEncounterId);
    if (!enc) return undefined;
    const won = lastSummary.winnerSide === 'p1';
    const next = won ? getCampaignEncounterByIndex(enc.index + 1) : undefined;
    return {
      stageIndex: enc.index,
      stageName: enc.name,
      isFinalVictory: won && enc.index === CAMPAIGN_ENCOUNTERS.length - 1,
      nextStage: next
        ? {
            index: next.index,
            name: next.name,
            opponentName: next.opponent.name,
            opponentRoleLabel: ROLES[next.opponent.role].name,
            opponentWeaponLabel: WEAPONS[next.opponent.weapon].name,
          }
        : undefined,
    };
  }, [lastSummary, matchConfig]);

  return (
    <div className="cf-app">
      {isVercelHost && <Analytics />}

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
          winStreak={winStreak}
          onToggleSound={() =>
            handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
          }
          onInstantQuickFight={startInstantQuickFight}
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
          sharedRecord={sharedDailyRecord}
          onDismissShared={() => {
            setSharedDailyRecord(null);
            const url = new URL(window.location.href);
            if (url.searchParams.has('dr')) {
              url.searchParams.delete('dr');
              window.history.replaceState({}, '', url.toString());
            }
          }}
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
            setCampaignProgress(loadCampaignProgress().completedCount);
            setWinStreak(0);
            setShowGuide(true); // wiped onboarding flag -> show the guide again
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'campaign' && (
        <CampaignScreen
          completedCount={campaignProgress}
          onStartEncounter={startCampaignMatch}
          onBack={() => setScreen('menu')}
          onReturnForge={() => setScreen('forge')}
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
          campaignRules={campaignRules}
          campaignHint={
            battleCampaignEncounter
              ? battleCampaignEncounter.controlHint ?? battleCampaignEncounter.hint
              : undefined
          }
          settings={settings}
          onMatchEnd={handleMatchEnd}
          onQuit={() => setScreen('menu')}
        />
      )}

      {screen === 'results' && lastSummary && (
        <ResultsScreen
          summary={lastSummary}
          winStreak={winStreak}
          campaign={campaignResultInfo}
          onRematch={() => {
            if (matchConfig) startMatch({ ...matchConfig });
          }}
          onNextChallenger={startNextChallengerMatch}
          onReturnForge={() => setScreen('forge')}
          onChallengeFriend={() => {
            setIncomingChallenger(null);
            setChallengeError(null);
            setScreen('challenge');
          }}
          onMainMenu={() => setScreen('menu')}
          onCampaignRetry={() => {
            if (matchConfig) startMatch({ ...matchConfig });
          }}
          onCampaignContinue={() => {
            if (!matchConfig?.campaignEncounterId) return;
            const current = getCampaignEncounter(matchConfig.campaignEncounterId);
            const next = current ? getCampaignEncounterByIndex(current.index + 1) : undefined;
            if (next) startCampaignMatch(next);
          }}
          onCampaignLadder={() => setScreen('campaign')}
        />
      )}
    </div>
  );
};

export default App;
