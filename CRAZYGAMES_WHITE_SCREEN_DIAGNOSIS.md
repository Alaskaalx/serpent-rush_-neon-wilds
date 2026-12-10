# Serpent Rush: Neon Wilds — CrazyGames White Screen Diagnosis & Fix Report

**Date:** 2026-11-20  
**Scope:** Urgent production build audit and white-screen remediation for CrazyGames HTML5 SDK v3 (**Basic Launch** stage), subdirectory/iframe deployment, and cross-browser resilience.  
**Constraint respected:** Zero project recreation; all 3D models, gameplay mechanics, animations, audio tracks, and visual identity preserved intact.

---

## 1. Exact Root Causes Identified

Forensic inspection of the production build (`dist/`), Vite configuration, initialization pipeline, storage layer, Three.js renderer, and CrazyGames SDK v3 integration uncovered **five concrete causes** that trigger a white screen or infinite startup stall in CrazyGames production/iframe environments:

### Root Cause A — Uncaught `DOMException: SecurityError` on `window.localStorage` in Cross-Origin Iframes
- **Location:** `src/storage/LocalStorageAdapter.ts` (previous lines 440–441)
- **Mechanism:** The constructor evaluated `typeof window !== 'undefined' && window.localStorage` **outside any `try/catch`**. Inside cross-origin or privacy-hardened iframes (CrazyGames embeds games inside cross-origin iframes; Safari ITP, Firefox ETP, Brave, Chrome third-party cookie blocking, and sandboxed WebViews block storage), simply reading the `window.localStorage` property throws `DOMException: SecurityError`.
- **Impact:** `new Game()` failed synchronously during React mount in `App.tsx`, leaving the game unmounted and unresponsive.

### Root Cause B — Missing React ErrorBoundary, Unguarded `Game.mount()` & White Default HTML Background
- **Location:** `index.html`, `src/main.tsx`, `src/App.tsx`
- **Mechanism:**
  1. `index.html` had no inline dark background on `html`/`body` (default browser canvas is `#ffffff` white) and no pre-boot `error` / `unhandledrejection` fallback overlay. Any failed script/CSS asset load or parse error rendered a solid white screen.
  2. `src/main.tsx` mounted `<App />` with **no React `ErrorBoundary`**.
  3. `src/App.tsx` called `new Game()` and `game.mount(mountEl, autostart)` inside `useEffect` with **no `try/catch`** and mounted lazy modal chunks (`React.lazy()`) without an ErrorBoundary. Any synchronous WebGL2 error or failed dynamic chunk import unmounted `#root` into a white screen.

### Root Cause C — Production Build Compiled Development React (`NODE_ENV=development`) & ES2022 Target
- **Location:** `package.json`, `vite.config.ts`
- **Mechanism:**
  1. `"build": "vite build"` inherited `NODE_ENV=development` from the build environment, bundling `react-dom.development.js` (`425.68 kB` instead of `218.90 kB`), `jsxDEV`, and absolute filesystem paths (`/app/applet/src/App.tsx`) inside production chunks.
  2. `build.target: 'es2022'` risked `SyntaxError` on older iOS Safari / CrazyGames mobile app WebViews before JavaScript could execute (instant white screen).

### Root Cause D — Blocking CrazyGames SDK v3 Calls Without Timeouts & Active Ad Calls During Basic Launch
- **Location:** `src/platform/CrazyGamesAdapter.ts`, `src/core/Game.ts`
- **Mechanism:**
  1. `await sdk.init()`, `await this.hasAdblock()`, and `await userMod.getUser()` had **no timeouts**. If the CrazyGames iframe bridge stalled or failed to resolve in Basic Launch / QA / proxy environments, `runRealAssetBootstrap()` hung indefinitely before reaching `GamePhase.READY`.
  2. `CrazyGamesAdapter` invoked `SDK.ad.hasAdblock()` during `init()` and `Game.ts` could trigger `SDK.ad.requestAd('midgame', ...)` / rewarded ads, which must remain disabled during the **Basic Launch** stage.
  3. Consecutive `gameplayStop()` calls (e.g., `PAUSED -> returnToMenu()` or `GAME_OVER -> returnToMenu()`) were not deduplicated.

### Root Cause E — Unguarded Three.js WebGL2 / `PMREMGenerator` / Secondary Preview Initialization & Silent `catch {}` Blocks
- **Location:** `src/graphics/SceneManager.ts`, `src/graphics/Lighting.ts`, `src/ui/SnakePreview3D.tsx`, plus multiple empty `catch {}` blocks across `src/`.
- **Mechanism:**
  1. `new THREE.WebGLRenderer(...)` had no conservative iframe fallback (`antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false`) and no error boundary surfacing.
  2. `PMREMGenerator` + `RoomEnvironment` in `Lighting.ts` and `renderer.compile()` in `SceneManager.ts` were unguarded on GPUs/WebViews lacking float render targets.
  3. Opening the Customization modal initialized a second `THREE.WebGLRenderer` in `SnakePreview3D.tsx` without guarding against WebGL context limits.
  4. Multiple silent `catch {}` blocks hid real diagnostics during troubleshooting.

---

## 2. Files Modified

| File | Summary of Changes |
| --- | --- |
| `package.json` | Updated `"build"` script to `"NODE_ENV=production vite build"` so production builds always emit true production React bundles (`vendor-react` reduced from `425.68 kB` to `218.90 kB`, zero `/app/applet` paths). |
| `vite.config.ts` | Kept `base: './'` for subdirectory/iframe compatibility; lowered `build.target` to `'es2020'` for broader Safari/WebView compatibility. |
| `index.html` | Added inline dark `#0b1215` critical styling on `html, body, #root`, `<noscript>` fallback, and a lightweight pre-boot `error`/`unhandledrejection` rescue panel (while tolerating optional external failures like `sdk.crazygames.com` or Google Fonts). |
| `src/ui/AppErrorBoundary.tsx` | **New.** React `ErrorBoundary` for root app and lazy modal scopes that logs diagnostics via `console.error` and renders a styled recovery UI instead of a white screen. |
| `src/main.tsx` | Wrapped `<App />` in `<AppErrorBoundary>`, guarded `#root` lookup, marked `window.__SERPENT_RUSH_BOOTED__ = true`, and routed mount failures to the pre-boot error panel. |
| `src/App.tsx` | Wrapped `new Game()` / `game.mount()` in `try/catch` with a dedicated `bootError` fallback screen (`Reload Game`) and wrapped lazy `<Suspense>` modal groups in `<AppErrorBoundary>`. |
| `src/storage/LocalStorageAdapter.ts` | Replaced unguarded `window.localStorage` access with `resolveBrowserStorage()` (`try/catch` + read/write probe + automatic in-memory fallback with `console.warn`). Replaced all empty `catch {}` blocks with logged warnings. |
| `src/storage/SaveManager.ts` | Replaced empty `catch {}` blocks with diagnostic `console.warn` calls. |
| `src/platform/PlatformAdapter.ts` | Added `'ADS_DISABLED'` to `AdFailureReason`, added `isMidgameAdAvailable?(): boolean`, and logged catch diagnostics. |
| `src/platform/CrazyGamesAdapter.ts` | Added strict timeouts (`scriptWaitTimeoutMs`, `initTimeoutMs`, `userTimeoutMs`) so SDK initialization never blocks startup; disabled ads by default (`adsEnabled = false`) for Basic Launch (zero `hasAdblock`/`requestAd` calls); enforced idempotent pairing for `loadingStart`/`loadingStop` and `gameplayStart`/`gameplayStop`; replaced all empty `catch {}` blocks with `console.warn`. |
| `src/core/Game.ts` | Gated `canShowMidgame` on `this.platform.isMidgameAdAvailable?.()`, wrapped `runRealAssetBootstrap()` with guaranteed recovery to `loadingStop()` + `GamePhase.READY`, and replaced empty `catch {}` blocks with `console.warn`/`console.error`. |
| `src/graphics/SceneManager.ts` | Added `createResilientRenderer()` with conservative iframe fallback, safe non-zero fallback dimensions (`1280×720`) + deferred `requestAnimationFrame` resize sync for `0×0` iframes, and guarded `renderer.compile()`. |
| `src/graphics/Lighting.ts` | Guarded `PMREMGenerator` / `RoomEnvironment` with logged fallback to the 3-point lighting rig. |
| `src/graphics/QualityManager.ts` | Logged WebGL probe warnings instead of empty `catch {}`. |
| `src/ui/SnakePreview3D.tsx` | Guarded secondary `WebGLRenderer` creation with visual fallback inside the preview panel and logged pointer-capture warning. |
| `src/audio/AudioManager.ts` | Replaced all empty `catch {}` blocks with structured `console.warn` diagnostics while preserving safe audio fallbacks. |
| `src/ui/StartupSequence.tsx` | Replaced empty `catch {}` blocks on `sessionStorage` and video autoplay handlers with `console.warn`. |
| `src/i18n/index.ts` | Replaced empty `catch {}` blocks with `console.warn`. |
| `src/services/OnlineServiceClient.ts` | Replaced empty `catch {}` blocks with `console.warn`. |
| `tests/CrazyGamesFinalAudit.test.ts` | Added assertions for Basic Launch default (`adsEnabled: false`) and idempotent lifecycle calls alongside explicit `{ adsEnabled: true }` regression checks. |
| `tests/Prompt13Requirements.test.ts` | Aligned Basic Launch default check (`ADS_DISABLED`) and passed `{ adsEnabled: true }` for ad callback regression checks. |
| `tests/CrazyGamesWhiteScreenFix.test.ts` | **New.** Automated regression tests for cross-origin `localStorage` `SecurityError` fallback, non-blocking `SDK.init()` timeout, Basic Launch ad disablement, and zero empty `catch {}` blocks in `src/`. |

---

## 3. CrazyGames HTML5 SDK v3 (Basic Launch) Compliance

- **Build root & relative paths:** `dist/index.html` is at the exact root of `dist/`. All JS, CSS, dynamic modal chunks (`./assets/...`), audio (`./audio/...`), video/logo (`./assets/aistudio/...`), favicon (`./favicon.svg`), manifest (`./manifest.webmanifest`), and legal documents (`./legal/...`) use relative `./` paths via Vite `base: './'`.
- **Non-blocking SDK initialization:** `<script data-crazygames-sdk="v3" src="https://sdk.crazygames.com/crazygames-sdk-v3.js" async></script>` paired with bounded wait/init/user timeouts guarantees the game opens cleanly with or without the CrazyGames SDK.
- **Loading & Gameplay events:**
  - `SDK.game.loadingStart()` is called after `SDK.init()` completes and `SDK.game.loadingStop()` is called when assets are ready.
  - `SDK.game.gameplayStart()` is emitted **only** when transitioning into `GamePhase.PLAYING` (actual active play — never during loading, intro, or title menu).
  - `SDK.game.gameplayStop()` is emitted cleanly on pause, game over, or return to menu, with idempotency guards preventing duplicate consecutive calls.
- **Ads disabled for Basic Launch:** `CrazyGamesAdapter` defaults to `adsEnabled: false`. Neither `SDK.ad.hasAdblock()` nor `SDK.ad.requestAd()` (`midgame` or `rewarded`) is invoked during Basic Launch.

---

## 4. Verification & Test Results

All checks below were executed directly against the rebuilt production bundle (`dist/`):

| Test | Method | Result |
| --- | --- | --- |
| TypeScript static check (`npm run lint`) | `tsc --noEmit` | **PASS** (0 errors) |
| Unit & Regression Suite (`npm test`) | `tsx --test tests/*.test.ts` | **PASS — 104/104 tests passing** |
| Production Build (`npm run build`) | `NODE_ENV=production vite build` | **PASS** (`dist/index.html` at root; `vendor-react` `218.90 kB` / `68.28 kB` gzip; `0` `/app/applet` paths; `0` empty `catch {}` in `src/`) |
| Static & Media Path Audit (Root & Subdirectory) | HTTP 200 verification on `http://127.0.0.1:4173/` and `http://127.0.0.1:4174/games/serpent-rush/` across all 14 static/audio/video/legal paths | **PASS — 14/14 HTTP 200 at root & 14/14 HTTP 200 in subdirectory** |
| Production Preview (`npm run preview`) — Menu, Lazy Modal & Match Start | Headless Chromium (`playwright-cli`) at `1280×720` | **PASS** — Menu opens cleanly, lazy Shop chunk loads, Play button starts active 3D WebGL match (`1280×720` canvas, HUD active, 0 page errors) |
| Subdirectory + `<iframe>` Test (`/games/serpent-rush/index.html`) | Outer host embedding `<iframe src="./games/serpent-rush/index.html">` | **PASS** — Menu renders inside iframe, clicking Play starts active match, 0 HTTP 404s, 0 page errors |
| CrazyGames SDK Blocked / Offline Test | Aborted `**/sdk.crazygames.com/**` in Chromium | **PASS** — Graceful degradation after timeout, menu opens and game runs normally without white screen |
| Sandboxed Opaque-Origin `<iframe>` (`sandbox="allow-scripts"`) | Real browser `DOMException: SecurityError` on `localStorage`/`sessionStorage` (with CORS headers matching CrazyGames CDN) | **PASS** — Full 3D world + neon serpent + menu rendered cleanly using in-memory storage fallback, 0 page errors |
| Pre-Boot Asset Failure Fallback Test | Blocked JS/CSS module loading via CORS mismatch | **PASS** — Dark styled *"Unable to Start Serpent Rush"* recovery card displayed with exact failing asset URL and Reload button (no white screen) |
