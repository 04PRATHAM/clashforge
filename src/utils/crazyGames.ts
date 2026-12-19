/**
 * CrazyGames HTML5 SDK v3 — environment-aware, fail-safe wrapper.
 *
 * The SDK script loads async from index.html on every domain. Only inside
 * CrazyGames ('crazygames' / 'local') do game lifecycle calls and the
 * outbound-link guard activate; on Vercel, itch.io (environment 'disabled')
 * or when the SDK is absent every helper is a silent no-op that never throws.
 */

interface CrazyGamesGameModule {
  sdkGameLoadingStart?: () => void;
  sdkGameLoadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
  settings?: { muteAudio?: boolean };
  addSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean }) => void) => void;
}

interface CrazyGamesSdk {
  init(): Promise<void>;
  environment?: string;
  game?: CrazyGamesGameModule;
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdk };
  }
}

let sdkReady = false;
let gameplayActive = false;
let loadingStarted = false;
let loadingStopped = false;
let pendingGameplay: 'start' | 'stop' | null = null;
let initPromise: Promise<void> | null = null;
let muteChangeCb: ((muted: boolean) => void) | null = null;
const LINK_GUARD_STYLE_ID = 'cg-hide-outbound-links';

export function isCrazyGamesEnv(): boolean {
  try {
    const env = window.CrazyGames?.SDK?.environment;
    return env === 'crazygames' || env === 'local';
  } catch {
    return false;
  }
}

export function onCrazyGamesMuteChange(cb: (muted: boolean) => void): void {
  muteChangeCb = cb;
  try {
    if (sdkReady && isCrazyGamesEnv()) {
      const muted = window.CrazyGames?.SDK?.game?.settings?.muteAudio;
      if (typeof muted === 'boolean') cb(muted);
    }
  } catch {
    // never throw
  }
}

export function initCrazyGames(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const sdk = await waitForSdk();
        if (!sdk) return;
        await sdk.init();
        sdkReady = true;
        if (!isCrazyGamesEnv()) return;

        if (!loadingStarted) {
          loadingStarted = true;
          sdk.game?.sdkGameLoadingStart?.();
        }
        if (loadingStopped) {
          sdk.game?.sdkGameLoadingStop?.();
        }

        if (typeof sdk.game?.settings?.muteAudio === 'boolean') {
          muteChangeCb?.(sdk.game.settings.muteAudio);
        }
        sdk.game?.addSettingsChangeListener?.((s) => {
          if (typeof s?.muteAudio === 'boolean') {
            muteChangeCb?.(s.muteAudio);
          }
        });

        const pending = pendingGameplay;
        pendingGameplay = null;
        if (pending === 'start') cgGameplayStart();
        else if (pending === 'stop') cgGameplayStop();
        applyOutboundLinkGuard();
      } catch {
        // Vercel / itch.io / blocked CDN: stay fully inert.
      }
    })();
  }
  return initPromise;
}

export function cgLoadingStop(): void {
  loadingStopped = true;
  try {
    if (!sdkReady || !isCrazyGamesEnv()) return;
    if (!loadingStarted) {
      loadingStarted = true;
      window.CrazyGames?.SDK?.game?.sdkGameLoadingStart?.();
    }
    window.CrazyGames?.SDK?.game?.sdkGameLoadingStop?.();
  } catch {
    // never throw
  }
}

export function cgGameplayStart(): void {
  try {
    if (!sdkReady) {
      pendingGameplay = 'start';
      return;
    }
    if (!isCrazyGamesEnv() || gameplayActive) return;
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
    gameplayActive = true;
  } catch {
    // never throw
  }
}

export function cgGameplayStop(): void {
  try {
    if (!sdkReady) {
      pendingGameplay = 'stop';
      return;
    }
    if (!isCrazyGamesEnv() || !gameplayActive) return;
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
    gameplayActive = false;
  } catch {
    // never throw
  }
}

export function cgHappytime(): void {
  try {
    if (!sdkReady || !isCrazyGamesEnv()) return;
    window.CrazyGames?.SDK?.game?.happytime?.();
  } catch {
    // never throw
  }
}

function waitForSdk(): Promise<CrazyGamesSdk | null> {
  try {
    const existing = window.CrazyGames?.SDK;
    if (existing) return Promise.resolve(existing);
    const script = document.querySelector<HTMLScriptElement>('script[src*="crazygames-sdk"]');
    if (!script) return Promise.resolve(null);
    return new Promise((resolve) => {
      let settled = false;
      const done = (sdk: CrazyGamesSdk | null) => {
        if (settled) return;
        settled = true;
        resolve(sdk);
      };
      script.addEventListener('load', () => done(window.CrazyGames?.SDK ?? null), { once: true });
      script.addEventListener('error', () => done(null), { once: true });
      // The script may have finished executing between the check above and
      // the listener attach (load already fired) — catch it on the microtask.
      queueMicrotask(() => {
        if (window.CrazyGames?.SDK) done(window.CrazyGames.SDK);
      });
    });
  } catch {
    return Promise.resolve(null);
  }
}

function applyOutboundLinkGuard(): void {
  try {
    if (!isCrazyGamesEnv()) return;
    if (document.getElementById(LINK_GUARD_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = LINK_GUARD_STYLE_ID;
    // CrazyGames QA: no navigation away from the game. Relative (internal)
    // links are untouched; this also covers links rendered after init.
    style.textContent = 'a[href^="http://"],a[href^="https://"]{display:none !important;}';
    document.head.appendChild(style);
  } catch {
    // never throw
  }
}
