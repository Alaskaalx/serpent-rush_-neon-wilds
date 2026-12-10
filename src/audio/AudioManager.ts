import { EAGLE_EVENT_BALANCE } from '../config/balanceConfig';
import { clamp } from '../utils/math';

export const RUN_MUSIC_TRACK_URL = './audio/trilha-corrida-1.ogg';
export const RUN_MUSIC_FALLBACK_URL = './audio/trilha-corrida-1.m4a';
export const EAGLE_MUSIC_TRACK_URL = './audio/trilha-aparicao-aguia.ogg';
export const EAGLE_MUSIC_FALLBACK_URL = './audio/trilha-aparicao-aguia.m4a';

export type AudioFormatId = 'ogg' | 'm4a';
export type MusicTrackKind = 'RUN' | 'EAGLE';
export type TrackLoadState = 'IDLE' | 'LOADING' | 'READY' | 'FAILED';

export function detectPreferredAudioFormat(): AudioFormatId {
  if (typeof document === 'undefined') return 'ogg';
  try {
    const probe = document.createElement('audio');
    if (typeof probe.canPlayType !== 'function') return 'ogg';
    const canOpusOgg = probe.canPlayType('audio/ogg; codecs="opus"');
    if (canOpusOgg === 'probably' || canOpusOgg === 'maybe') {
      return 'ogg';
    }
    const canAacM4a = probe.canPlayType('audio/mp4; codecs="mp4a.40.2"');
    if (canAacM4a === 'probably' || canAacM4a === 'maybe') {
      return 'm4a';
    }
  } catch (err) {
    console.warn('[AudioManager] Audio format probe failed; defaulting to Ogg Opus.', err);
  }
  return 'ogg';
}

export function getTrackUrlsForFormat(
  kind: MusicTrackKind,
  preferredFormat: AudioFormatId = detectPreferredAudioFormat(),
): readonly [string, string] {
  if (kind === 'RUN') {
    return preferredFormat === 'm4a'
      ? [RUN_MUSIC_FALLBACK_URL, RUN_MUSIC_TRACK_URL]
      : [RUN_MUSIC_TRACK_URL, RUN_MUSIC_FALLBACK_URL];
  }
  return preferredFormat === 'm4a'
    ? [EAGLE_MUSIC_FALLBACK_URL, EAGLE_MUSIC_TRACK_URL]
    : [EAGLE_MUSIC_TRACK_URL, EAGLE_MUSIC_FALLBACK_URL];
}

export const DEFAULT_AUDIO_VOLUMES = {
  master: 0.7,
  music: 0.7,
  sfx: 0.8,
} as const;

export type AudioStatusState = 'ACTIVE' | 'REDUCED' | 'MUTED';

export type MusicPlaybackState =
  | 'RACE_MUSIC'
  | 'BATTLE_TRANSITION_IN'
  | 'BATTLE_MUSIC'
  | 'BATTLE_TRANSITION_OUT'
  | 'MUSIC_PAUSED'
  | 'MUSIC_MUTED';

export interface MusicMixSnapshot {
  readonly state: MusicPlaybackState;
  readonly runTrackGain: number;
  readonly battleTrackGain: number;
  readonly runSourceCount: number;
  readonly battleSourceCount: number;
  readonly savedRunOffsetSeconds: number;
  readonly crossfadeDurationSeconds: number;
}

export class AudioManager {
  private muted: boolean;
  private adMuted = false;
  private platformMuted = false;
  private visibilitySuspended = false;
  private musicEnabled: boolean;
  private masterVolume: number;
  private musicVolume: number;
  private sfxVolume: number;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private runTrackGain: GainNode | null = null;
  private eagleTrackGain: GainNode | null = null;

  private readonly preferredAudioFormat: AudioFormatId;
  private runRawArrayBuffer: ArrayBuffer | null = null;
  private eagleRawArrayBuffer: ArrayBuffer | null = null;
  private runBuffer: AudioBuffer | null = null;
  private eagleBuffer: AudioBuffer | null = null;
  private runFetchPromise: Promise<ArrayBuffer | null> | null = null;
  private eagleFetchPromise: Promise<ArrayBuffer | null> | null = null;
  private runLoadPromise: Promise<AudioBuffer | null> | null = null;
  private eagleLoadPromise: Promise<AudioBuffer | null> | null = null;
  private runLoadState: TrackLoadState = 'IDLE';
  private eagleLoadState: TrackLoadState = 'IDLE';
  private runLastFailedAtMs = 0;
  private eagleLastFailedAtMs = 0;
  private static readonly FAILED_RETRY_COOLDOWN_MS = 3000;

  private runSource: AudioBufferSourceNode | null = null;
  private eagleSource: AudioBufferSourceNode | null = null;
  private runSessionToken = 0;
  private eagleSessionToken = 0;
  private activeRunInstances = 0;
  private activeBattleInstances = 0;

  private runMusicDesired = false;
  private runMusicOffsetSeconds = 0;
  private runStartedAtCtxTime = 0;
  private eagleMusicOffsetSeconds = 0;
  private eagleStartedAtCtxTime = 0;
  private eagleMusicActive = false;
  private musicRootHz = 110;

  // Máquina de estados de crossfade imperceptível entre trilha normal e batalha
  private musicState: MusicPlaybackState = 'MUSIC_PAUSED';
  private suspendedTargetState: 'RACE_MUSIC' | 'BATTLE_TRANSITION_IN' | 'BATTLE_MUSIC' | 'BATTLE_TRANSITION_OUT' =
    'RACE_MUSIC';
  private crossfadeDurationSeconds: number = EAGLE_EVENT_BALANCE.musicCrossfadeDurationSeconds;
  private runTrackMixGain = 1;
  private battleTrackMixGain = 0;
  private transitionFromRunGain = 1;
  private transitionFromBattleGain = 0;
  private transitionElapsedSeconds = 0;
  private transitionTotalSeconds: number = EAGLE_EVENT_BALANCE.musicCrossfadeDurationSeconds;
  private musicPausedByGame = false;

  constructor(
    initialMuted = false,
    initialMusic = true,
    initialMasterVolume: number = DEFAULT_AUDIO_VOLUMES.master,
    initialMusicVolume: number = DEFAULT_AUDIO_VOLUMES.music,
    initialSfxVolume: number = DEFAULT_AUDIO_VOLUMES.sfx,
  ) {
    this.preferredAudioFormat = detectPreferredAudioFormat();
    this.muted = initialMuted;
    this.musicEnabled = initialMusic;
    this.masterVolume = clamp(initialMasterVolume, 0, 1);
    this.musicVolume = clamp(initialMusicVolume, 0, 1);
    this.sfxVolume = clamp(initialSfxVolume, 0, 1);
    if (this.muted || !this.musicEnabled) {
      this.musicState = 'MUSIC_MUTED';
    }
  }

  getSelectedAudioFormat(): AudioFormatId {
    return this.preferredAudioFormat;
  }

  getTrackLoadState(kind: MusicTrackKind): TrackLoadState {
    return kind === 'RUN' ? this.runLoadState : this.eagleLoadState;
  }

  isTrackLoaded(kind: MusicTrackKind): boolean {
    if (kind === 'RUN') {
      return this.runBuffer !== null || this.runRawArrayBuffer !== null;
    }
    return this.eagleBuffer !== null || this.eagleRawArrayBuffer !== null;
  }

  async ensureTrackLoaded(kind: MusicTrackKind): Promise<boolean> {
    if (kind === 'RUN' && this.runBuffer) return true;
    if (kind === 'EAGLE' && this.eagleBuffer) return true;
    const raw = await this.fetchTrackRawBuffer(kind);
    if (!raw) return false;
    if (this.ctx && this.ctx.state !== 'closed') {
      const decoded = await this.loadTrackBuffer(kind);
      return decoded !== null;
    }
    return true;
  }

  getMusicState(): MusicPlaybackState {
    return this.musicState;
  }

  getMusicMixSnapshot(): MusicMixSnapshot {
    return {
      state: this.musicState,
      runTrackGain: Math.round(this.runTrackMixGain * 1000) / 1000,
      battleTrackGain: Math.round(this.battleTrackMixGain * 1000) / 1000,
      runSourceCount: this.activeRunInstances,
      battleSourceCount: this.activeBattleInstances,
      savedRunOffsetSeconds: Math.round(this.runMusicOffsetSeconds * 1000) / 1000,
      crossfadeDurationSeconds: this.crossfadeDurationSeconds,
    };
  }

  setCrossfadeDurationSeconds(seconds: number): void {
    if (Number.isFinite(seconds)) {
      this.crossfadeDurationSeconds = clamp(seconds, 0.25, 4.0);
    }
  }

  getCrossfadeDurationSeconds(): number {
    return this.crossfadeDurationSeconds;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  getVolume(): number {
    return this.masterVolume;
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  getAudioStatus(): AudioStatusState {
    if (
      this.isEffectivelyMuted() ||
      this.masterVolume <= 0.001 ||
      (this.musicVolume <= 0.001 && this.sfxVolume <= 0.001)
    ) {
      return 'MUTED';
    }
    const effectiveMusic = this.musicEnabled ? this.musicVolume * this.masterVolume : 0;
    const effectiveSfx = this.sfxVolume * this.masterVolume;
    if (
      this.masterVolume <= 0.35 ||
      (this.musicEnabled && effectiveMusic <= 0.25) ||
      effectiveSfx <= 0.25
    ) {
      return 'REDUCED';
    }
    return 'ACTIVE';
  }

  isMusicDesired(): boolean {
    return this.runMusicDesired;
  }

  isMusicPlaying(): boolean {
    return this.runSource !== null || this.eagleSource !== null;
  }

  isEagleMusicActive(): boolean {
    return this.eagleMusicActive;
  }

  getPausedOffsetSeconds(): number {
    if (this.runSource && this.ctx && this.runBuffer && this.runBuffer.duration > 0) {
      return Math.max(0, (this.ctx.currentTime - this.runStartedAtCtxTime) % this.runBuffer.duration);
    }
    return this.runMusicOffsetSeconds;
  }

  setMusicRootHz(hz: number): void {
    if (Number.isFinite(hz) && hz >= 65 && hz <= 260) {
      this.musicRootHz = hz;
    }
  }

  getMusicRootHz(): number {
    return this.musicRootHz;
  }

  isAdMuted(): boolean {
    return this.adMuted;
  }

  isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  isVisibilitySuspended(): boolean {
    return this.visibilitySuspended;
  }

  isEffectivelyMuted(): boolean {
    return this.muted || this.adMuted || this.platformMuted || this.visibilitySuspended;
  }

  /**
   * Pré-carrega sob demanda apenas a música de corrida (quando solicitado explicitamente).
   * A música da águia NUNCA é baixada na inicialização — somente quando o evento da águia é ativado.
   */
  async preloadMusicAssets(
    onProgress?: (progress01: number, loadedBytes: number, totalBytes: number) => void,
  ): Promise<void> {
    if (typeof fetch !== 'function') {
      onProgress?.(1, 0, 0);
      return;
    }

    if (!this.runRawArrayBuffer && !this.runBuffer) {
      await this.fetchTrackRawBuffer('RUN', onProgress);
    } else {
      onProgress?.(1, 1, 1);
    }
  }

  private async fetchUrlWithProgress(
    url: string,
    onProgress?: (progress01: number, loadedBytes: number, totalBytes: number) => void,
  ): Promise<ArrayBuffer | null> {
    if (typeof fetch !== 'function') {
      onProgress?.(1, 0, 0);
      return null;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const totalHeader = Number(res.headers.get('content-length') || 0);
      if (!res.body || !totalHeader || !Number.isFinite(totalHeader)) {
        const buf = await res.arrayBuffer();
        onProgress?.(1, buf.byteLength, buf.byteLength);
        return buf;
      }
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          const frac = clamp(received / totalHeader, 0, 1);
          onProgress?.(frac, received, totalHeader);
        }
      }
      const merged = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      return merged.buffer;
    } catch (err) {
      console.warn(`[AudioManager] Failed to fetch audio asset "${url}".`, err);
      onProgress?.(1, 0, 0);
      return null;
    }
  }

  /**
   * Baixa e armazena em cache de memória o ArrayBuffer da trilha sob demanda,
   * com deduplicação estrita de requisições concorrentes e compatibilidade com autoplay/mobile.
   */
  private async fetchTrackRawBuffer(
    kind: MusicTrackKind,
    onProgress?: (progress01: number, loadedBytes: number, totalBytes: number) => void,
  ): Promise<ArrayBuffer | null> {
    if (kind === 'RUN') {
      if (this.runBuffer) {
        onProgress?.(1, 1, 1);
        return this.runRawArrayBuffer;
      }
      if (this.runRawArrayBuffer) {
        onProgress?.(1, this.runRawArrayBuffer.byteLength, this.runRawArrayBuffer.byteLength);
        return this.runRawArrayBuffer;
      }
      if (this.runFetchPromise) return this.runFetchPromise;
      if (
        this.runLoadState === 'FAILED' &&
        Date.now() - this.runLastFailedAtMs < AudioManager.FAILED_RETRY_COOLDOWN_MS
      ) {
        return null;
      }
      this.runLoadState = 'LOADING';
    } else {
      if (this.eagleBuffer) {
        onProgress?.(1, 1, 1);
        return this.eagleRawArrayBuffer;
      }
      if (this.eagleRawArrayBuffer) {
        onProgress?.(1, this.eagleRawArrayBuffer.byteLength, this.eagleRawArrayBuffer.byteLength);
        return this.eagleRawArrayBuffer;
      }
      if (this.eagleFetchPromise) return this.eagleFetchPromise;
      if (
        this.eagleLoadState === 'FAILED' &&
        Date.now() - this.eagleLastFailedAtMs < AudioManager.FAILED_RETRY_COOLDOWN_MS
      ) {
        return null;
      }
      this.eagleLoadState = 'LOADING';
    }

    const [primaryUrl, fallbackUrl] = getTrackUrlsForFormat(kind, this.preferredAudioFormat);
    const promise = (async (): Promise<ArrayBuffer | null> => {
      try {
        let buf = await this.fetchUrlWithProgress(primaryUrl, onProgress);
        if (!buf && fallbackUrl !== primaryUrl) {
          buf = await this.fetchUrlWithProgress(fallbackUrl, onProgress);
        }
        if (buf && buf.byteLength > 0) {
          if (kind === 'RUN') {
            this.runRawArrayBuffer = buf;
            this.runLoadState = 'READY';
          } else {
            this.eagleRawArrayBuffer = buf;
            this.eagleLoadState = 'READY';
          }
          return buf;
        }
        if (kind === 'RUN') {
          this.runLoadState = 'FAILED';
          this.runLastFailedAtMs = Date.now();
        } else {
          this.eagleLoadState = 'FAILED';
          this.eagleLastFailedAtMs = Date.now();
        }
        return null;
      } catch (err) {
        console.warn(`[AudioManager] Unexpected error while loading ${kind} music track.`, err);
        if (kind === 'RUN') {
          this.runLoadState = 'FAILED';
          this.runLastFailedAtMs = Date.now();
        } else {
          this.eagleLoadState = 'FAILED';
          this.eagleLastFailedAtMs = Date.now();
        }
        return null;
      } finally {
        if (kind === 'RUN') {
          this.runFetchPromise = null;
        } else {
          this.eagleFetchPromise = null;
        }
      }
    })();

    if (kind === 'RUN') {
      this.runFetchPromise = promise;
    } else {
      this.eagleFetchPromise = promise;
    }
    return promise;
  }

  /**
   * Atualiza o crossfade imperceptível quadro a quadro (chamado em Game.tick e testável de forma determinística).
   * Curva equal-power (cos/sin com suavização cossenoidal) evita picos de volume ou silêncios bruscos.
   */
  update(dt: number): void {
    if (dt <= 0) return;
    if (this.musicState === 'MUSIC_PAUSED' || this.musicState === 'MUSIC_MUTED') {
      return;
    }

    if (this.musicState === 'BATTLE_TRANSITION_IN') {
      this.transitionElapsedSeconds += dt;
      const u = clamp(
        this.transitionElapsedSeconds / Math.max(0.05, this.transitionTotalSeconds),
        0,
        1,
      );
      const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const runFadeOut = Math.cos(ease * Math.PI * 0.5);
      const battleFadeIn = Math.sin(ease * Math.PI * 0.5);

      this.runTrackMixGain = clamp(this.transitionFromRunGain * runFadeOut, 0, 1);
      this.battleTrackMixGain = clamp(
        this.transitionFromBattleGain + (1 - this.transitionFromBattleGain) * battleFadeIn,
        0,
        1,
      );

      if (u >= 0.999999) {
        this.musicState = 'BATTLE_MUSIC';
        this.suspendedTargetState = 'BATTLE_MUSIC';
        this.runTrackMixGain = 0;
        this.battleTrackMixGain = 1;
        // Encerra o source da música normal salvando exatamente seu offset de reprodução
        this.stopRunSource(false);
      }
      this.syncTrackMixGains(0.03);
    } else if (this.musicState === 'BATTLE_TRANSITION_OUT') {
      this.transitionElapsedSeconds += dt;
      const u = clamp(
        this.transitionElapsedSeconds / Math.max(0.05, this.transitionTotalSeconds),
        0,
        1,
      );
      const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const battleFadeOut = Math.cos(ease * Math.PI * 0.5);
      const runFadeIn = Math.sin(ease * Math.PI * 0.5);

      this.battleTrackMixGain = clamp(this.transitionFromBattleGain * battleFadeOut, 0, 1);
      this.runTrackMixGain = clamp(
        this.transitionFromRunGain + (1 - this.transitionFromRunGain) * runFadeIn,
        0,
        1,
      );

      if (u >= 0.999999) {
        this.musicState = 'RACE_MUSIC';
        this.suspendedTargetState = 'RACE_MUSIC';
        this.runTrackMixGain = 1;
        this.battleTrackMixGain = 0;
        // Encerra o source da música de batalha ao completar o fade-out
        this.stopEagleSource(true);
      }
      this.syncTrackMixGains(0.03);
    }
  }

  private isAudioPlaybackAllowed(): boolean {
    return !this.isEffectivelyMuted() && this.musicEnabled && this.runMusicDesired && !this.musicPausedByGame;
  }

  private rememberActiveState(): void {
    if (
      this.musicState === 'RACE_MUSIC' ||
      this.musicState === 'BATTLE_TRANSITION_IN' ||
      this.musicState === 'BATTLE_MUSIC' ||
      this.musicState === 'BATTLE_TRANSITION_OUT'
    ) {
      this.suspendedTargetState = this.musicState;
    }
  }

  private restoreSuspendedPlayback(): void {
    if (this.isEffectivelyMuted() || !this.musicEnabled) {
      this.musicState = 'MUSIC_MUTED';
      this.syncAllGains();
      return;
    }
    if (!this.runMusicDesired || this.musicPausedByGame) {
      this.musicState = 'MUSIC_PAUSED';
      this.syncAllGains();
      return;
    }

    if (this.eagleMusicActive) {
      if (this.suspendedTargetState === 'BATTLE_MUSIC' || this.battleTrackMixGain >= 0.99) {
        this.musicState = 'BATTLE_MUSIC';
        this.runTrackMixGain = 0;
        this.battleTrackMixGain = 1;
        void this.beginEagleTrackPlayback();
      } else {
        this.beginTransitionToBattle();
      }
    } else {
      if (this.suspendedTargetState === 'RACE_MUSIC' || this.runTrackMixGain >= 0.99) {
        this.musicState = 'RACE_MUSIC';
        this.runTrackMixGain = 1;
        this.battleTrackMixGain = 0;
        void this.beginRunTrackPlayback();
      } else {
        this.beginTransitionToRace();
      }
    }
    this.syncAllGains();
  }

  private beginTransitionToBattle(): void {
    this.transitionFromRunGain = this.runTrackMixGain;
    this.transitionFromBattleGain = this.battleTrackMixGain;
    const remainingFraction = clamp(1 - this.battleTrackMixGain, 0.15, 1);
    this.transitionTotalSeconds = Math.max(0.2, this.crossfadeDurationSeconds * remainingFraction);
    this.transitionElapsedSeconds = 0;
    this.musicState = 'BATTLE_TRANSITION_IN';
    this.suspendedTargetState = 'BATTLE_TRANSITION_IN';

    if (this.isAudioPlaybackAllowed()) {
      void this.beginEagleTrackPlayback();
      this.syncTrackMixGains(0.03);
    }
  }

  private beginTransitionToRace(): void {
    this.transitionFromRunGain = this.runTrackMixGain;
    this.transitionFromBattleGain = this.battleTrackMixGain;
    const remainingFraction = clamp(1 - this.runTrackMixGain, 0.15, 1);
    this.transitionTotalSeconds = Math.max(0.2, this.crossfadeDurationSeconds * remainingFraction);
    this.transitionElapsedSeconds = 0;
    this.musicState = 'BATTLE_TRANSITION_OUT';
    this.suspendedTargetState = 'BATTLE_TRANSITION_OUT';

    if (this.isAudioPlaybackAllowed()) {
      // Retoma a trilha normal exatamente do ponto salvo antes do evento
      void this.beginRunTrackPlayback();
      this.syncTrackMixGains(0.03);
    }
  }

  setAdMuted(muted: boolean): void {
    if (this.adMuted === muted) return;
    this.adMuted = muted;
    if (muted) {
      this.rememberActiveState();
      this.musicState = 'MUSIC_MUTED';
      this.stopRunSource(false);
      this.stopEagleSource(false);
      this.syncAllGains();
    } else {
      this.restoreSuspendedPlayback();
    }
  }

  /**
   * Controle oficial de mute da plataforma (ex.: CrazyGames SDK.game.settings.muteAudio).
   * Possui prioridade absoluta sobre os controles internos de volume/música/SFX do jogo.
   */
  setPlatformMuted(muted: boolean): void {
    if (this.platformMuted === muted) return;
    this.platformMuted = muted;
    if (muted) {
      this.rememberActiveState();
      this.musicState = 'MUSIC_MUTED';
      this.stopRunSource(false);
      this.stopEagleSource(false);
      this.syncAllGains();
    } else {
      this.restoreSuspendedPlayback();
    }
  }

  /**
   * Temporarily suspends audio playback while the browser tab is hidden without altering
   * saved player audio preferences or pausing gameplay state.
   */
  setVisibilitySuspended(suspended: boolean): void {
    if (this.visibilitySuspended === suspended) return;
    this.visibilitySuspended = suspended;
    if (suspended) {
      this.rememberActiveState();
      this.musicState = 'MUSIC_MUTED';
      this.stopRunSource(false);
      this.stopEagleSource(false);
      this.syncAllGains();
      if (this.ctx && this.ctx.state === 'running') {
        void Promise.resolve(this.ctx.suspend()).catch((err) => {
          console.warn('[AudioManager] AudioContext suspend skipped on tab hide.', err);
        });
      }
    } else {
      this.restoreSuspendedPlayback();
      this.recoverFromInterruption();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.isEffectivelyMuted()) {
      this.rememberActiveState();
      this.musicState = 'MUSIC_MUTED';
      this.stopRunSource(false);
      this.stopEagleSource(false);
      this.syncAllGains();
    } else {
      this.restoreSuspendedPlayback();
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.rememberActiveState();
      this.musicState = 'MUSIC_MUTED';
      this.stopRunSource(false);
      this.stopEagleSource(false);
      this.syncAllGains();
    } else {
      this.restoreSuspendedPlayback();
    }
  }

  toggleMusic(): boolean {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  setVolume(vol: number): void {
    this.setMasterVolume(vol);
  }

  setMasterVolume(vol: number): void {
    this.masterVolume = clamp(vol, 0, 1);
    if (this.masterVolume > 0.001 && this.muted) {
      this.muted = false;
      this.restoreSuspendedPlayback();
      return;
    }
    this.syncAllGains();
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = clamp(vol, 0, 1);
    if (this.musicVolume > 0.001 && !this.musicEnabled) {
      this.musicEnabled = true;
      this.restoreSuspendedPlayback();
      return;
    }
    this.syncAllGains();
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = clamp(vol, 0, 1);
    this.syncAllGains();
  }

  restoreDefaultVolumes(): void {
    this.muted = false;
    this.musicEnabled = true;
    this.masterVolume = DEFAULT_AUDIO_VOLUMES.master;
    this.musicVolume = DEFAULT_AUDIO_VOLUMES.music;
    this.sfxVolume = DEFAULT_AUDIO_VOLUMES.sfx;
    this.restoreSuspendedPlayback();
  }

  unlockFromUserGesture(): boolean {
    const ctx = this.ensureContext(true);
    if (!ctx) return false;
    this.recoverFromInterruption();
    return true;
  }

  /**
   * Recovers Web Audio playback on iOS Safari / WKWebView and mobile browsers when the
   * AudioContext transitions into `'interrupted'` or `'suspended'` (after calls, app switches,
   * tab backgrounding, or OS audio interruptions), while strictly honoring `platformMuted`.
   */
  recoverFromInterruption(): void {
    const ctx = this.ctx;
    if (ctx && ctx.state !== 'closed') {
      const rawState = ctx.state as string;
      if (rawState === 'suspended' || rawState === 'interrupted') {
        void Promise.resolve(ctx.resume()).catch((err) => {
          console.warn('[AudioManager] AudioContext resume deferred until next user gesture.', err);
        });
      }
      this.syncAllGains();
    }

    if (this.isAudioPlaybackAllowed()) {
      if (
        (this.musicState === 'RACE_MUSIC' ||
          this.musicState === 'BATTLE_TRANSITION_IN' ||
          this.musicState === 'BATTLE_TRANSITION_OUT') &&
        this.runTrackMixGain > 0.001 &&
        !this.runSource
      ) {
        void this.beginRunTrackPlayback();
      }
      if (
        (this.musicState === 'BATTLE_MUSIC' ||
          this.musicState === 'BATTLE_TRANSITION_IN' ||
          this.musicState === 'BATTLE_TRANSITION_OUT') &&
        this.battleTrackMixGain > 0.001 &&
        !this.eagleSource
      ) {
        void this.beginEagleTrackPlayback();
      }
    }
  }

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (
      !fromUserGesture &&
      typeof navigator !== 'undefined' &&
      'userActivation' in navigator &&
      !(navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation
        ?.hasBeenActive
    ) {
      return null;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.runTrackGain = this.ctx.createGain();
        this.eagleTrackGain = this.ctx.createGain();

        this.runTrackGain.gain.value = this.runTrackMixGain;
        this.eagleTrackGain.gain.value = this.battleTrackMixGain;

        this.runTrackGain.connect(this.musicGain);
        this.eagleTrackGain.connect(this.musicGain);
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.ctx.onstatechange = () => {
          if (!this.ctx) return;
          if (this.ctx.state === 'running') {
            this.syncAllGains();
          }
        };
        this.syncAllGains();
      }
      const rawState = this.ctx.state as string;
      if (rawState === 'suspended' || rawState === 'interrupted') {
        void Promise.resolve(this.ctx.resume()).catch((err) => {
          console.warn('[AudioManager] AudioContext resume deferred.', err);
        });
      }
      return this.ctx;
    } catch (err) {
      console.warn('[AudioManager] Web AudioContext initialization failed.', err);
      return null;
    }
  }

  private syncTrackMixGains(timeConstant = 0.03): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.runTrackGain) {
      this.runTrackGain.gain.cancelScheduledValues(now);
      this.runTrackGain.gain.setTargetAtTime(this.runTrackMixGain, now, timeConstant);
    }
    if (this.eagleTrackGain) {
      this.eagleTrackGain.gain.cancelScheduledValues(now);
      this.eagleTrackGain.gain.setTargetAtTime(this.battleTrackMixGain, now, timeConstant);
    }
  }

  private syncAllGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const effMuted = this.isEffectivelyMuted();
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(effMuted ? 0 : this.masterVolume, now, 0.02);
    }
    if (this.musicGain) {
      const targetMusic =
        !effMuted && this.musicEnabled && !this.musicPausedByGame ? this.musicVolume : 0;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.03);
    }
    if (this.sfxGain) {
      const targetSfx = effMuted ? 0 : this.sfxVolume;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.02);
    }
    this.syncTrackMixGains(0.03);
  }

  private async loadTrackBuffer(kind: MusicTrackKind): Promise<AudioBuffer | null> {
    if (kind === 'RUN' && this.runBuffer) return this.runBuffer;
    if (kind === 'EAGLE' && this.eagleBuffer) return this.eagleBuffer;

    const existingPromise = kind === 'RUN' ? this.runLoadPromise : this.eagleLoadPromise;
    if (existingPromise) return existingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const [, fallbackUrl] = getTrackUrlsForFormat(kind, this.preferredAudioFormat);
    const promise = (async () => {
      try {
        let arr: ArrayBuffer | null =
          kind === 'RUN' ? this.runRawArrayBuffer : this.eagleRawArrayBuffer;
        if (!arr) {
          arr = await this.fetchTrackRawBuffer(kind);
        }
        if (!arr) return null;

        const activeCtx = this.ctx;
        if (!activeCtx || activeCtx.state === 'closed') return null;

        let decoded: AudioBuffer | null = null;
        try {
          // Clona o ArrayBuffer pois decodeAudioData pode transferir/desanexar o buffer original
          decoded = await activeCtx.decodeAudioData(arr.slice(0));
        } catch (decodeErr) {
          console.warn(
            `[AudioManager] Primary decode failed for ${kind} track; trying fallback "${fallbackUrl}".`,
            decodeErr,
          );
          // Fallback automático para formato secundário (ex.: M4A AAC em WebKit/Safari legado)
          const fallbackArr = await this.fetchUrlWithProgress(fallbackUrl);
          if (fallbackArr && this.ctx && this.ctx.state !== 'closed') {
            decoded = await this.ctx.decodeAudioData(fallbackArr.slice(0));
          }
        }

        if (!decoded) {
          if (kind === 'RUN') {
            this.runLoadState = 'FAILED';
            this.runLastFailedAtMs = Date.now();
          } else {
            this.eagleLoadState = 'FAILED';
            this.eagleLastFailedAtMs = Date.now();
          }
          return null;
        }

        if (kind === 'RUN') {
          this.runBuffer = decoded;
          this.runRawArrayBuffer = null;
          this.runLoadState = 'READY';
        } else {
          this.eagleBuffer = decoded;
          this.eagleRawArrayBuffer = null;
          this.eagleLoadState = 'READY';
        }
        return decoded;
      } catch (err) {
        console.warn(`[AudioManager] Failed to decode ${kind} audio buffer.`, err);
        if (kind === 'RUN') {
          this.runLoadState = 'FAILED';
          this.runLastFailedAtMs = Date.now();
        } else {
          this.eagleLoadState = 'FAILED';
          this.eagleLastFailedAtMs = Date.now();
        }
        return null;
      } finally {
        if (kind === 'RUN') {
          this.runLoadPromise = null;
        } else {
          this.eagleLoadPromise = null;
        }
      }
    })();

    if (kind === 'RUN') {
      this.runLoadPromise = promise;
    } else {
      this.eagleLoadPromise = promise;
    }
    return promise;
  }

  private async beginRunTrackPlayback(): Promise<void> {
    if (
      !this.isAudioPlaybackAllowed() ||
      this.musicState === 'BATTLE_MUSIC' ||
      this.runSource !== null
    ) {
      return;
    }
    const token = ++this.runSessionToken;
    const ctx = this.ensureContext();
    if (!ctx || !this.runTrackGain) {
      // Compatibilidade com autoplay/mobile: inicia download em cache mesmo antes do gesto do usuário
      void this.fetchTrackRawBuffer('RUN');
      return;
    }

    const buffer = await this.loadTrackBuffer('RUN');
    if (
      !buffer ||
      !this.isAudioPlaybackAllowed() ||
      this.getMusicState() === 'BATTLE_MUSIC' ||
      token !== this.runSessionToken ||
      this.runSource !== null
    ) {
      return;
    }

    const activeCtx = this.ensureContext();
    if (!activeCtx || !this.runTrackGain) return;

    try {
      const source = activeCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const offset =
        buffer.duration > 0 ? this.runMusicOffsetSeconds % buffer.duration : 0;
      source.connect(this.runTrackGain);
      source.onended = () => {
        if (this.runSource === source) {
          this.runSource = null;
          this.activeRunInstances = Math.max(0, this.activeRunInstances - 1);
        }
      };
      this.runTrackGain.gain.cancelScheduledValues(activeCtx.currentTime);
      this.runTrackGain.gain.setValueAtTime(this.runTrackMixGain, activeCtx.currentTime);
      source.start(0, offset);
      this.runStartedAtCtxTime = activeCtx.currentTime - offset;
      this.runSource = source;
      this.activeRunInstances = 1;
      this.syncAllGains();
    } catch (err) {
      console.warn('[AudioManager] Failed to start run music source.', err);
    }
  }

  private async beginEagleTrackPlayback(): Promise<void> {
    if (
      !this.isAudioPlaybackAllowed() ||
      !this.eagleMusicActive ||
      this.eagleSource !== null
    ) {
      return;
    }
    const token = ++this.eagleSessionToken;
    const ctx = this.ensureContext();
    if (!ctx || !this.eagleTrackGain) {
      // Compatibilidade com autoplay/mobile: carrega trilha da águia sob demanda mesmo antes do gesto
      void this.fetchTrackRawBuffer('EAGLE');
      return;
    }

    const buffer = await this.loadTrackBuffer('EAGLE');
    if (
      !buffer ||
      !this.isAudioPlaybackAllowed() ||
      !this.eagleMusicActive ||
      token !== this.eagleSessionToken ||
      this.eagleSource !== null
    ) {
      return;
    }

    const activeCtx = this.ensureContext();
    if (!activeCtx || !this.eagleTrackGain) return;

    try {
      const source = activeCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const offset =
        buffer.duration > 0 ? this.eagleMusicOffsetSeconds % buffer.duration : 0;
      source.connect(this.eagleTrackGain);
      source.onended = () => {
        if (this.eagleSource === source) {
          this.eagleSource = null;
          this.activeBattleInstances = Math.max(0, this.activeBattleInstances - 1);
        }
      };
      this.eagleTrackGain.gain.cancelScheduledValues(activeCtx.currentTime);
      this.eagleTrackGain.gain.setValueAtTime(this.battleTrackMixGain, activeCtx.currentTime);
      source.start(0, offset);
      this.eagleStartedAtCtxTime = activeCtx.currentTime - offset;
      this.eagleSource = source;
      this.activeBattleInstances = 1;
      this.syncAllGains();
    } catch (err) {
      console.warn('[AudioManager] Failed to start battle music source.', err);
    }
  }

  private stopRunSource(resetOffset: boolean): void {
    ++this.runSessionToken;
    if (resetOffset) {
      this.runMusicOffsetSeconds = 0;
    } else if (this.runSource && this.ctx && this.runBuffer && this.runBuffer.duration > 0) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.runStartedAtCtxTime);
      this.runMusicOffsetSeconds = elapsed % this.runBuffer.duration;
    }

    const src = this.runSource;
    this.runSource = null;
    this.activeRunInstances = 0;
    if (src) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch (err) {
        console.warn('[AudioManager] Run source stop skipped (already stopped).', err);
      }
    }
  }

  private stopEagleSource(resetOffset: boolean): void {
    ++this.eagleSessionToken;
    if (resetOffset) {
      this.eagleMusicOffsetSeconds = 0;
    } else if (this.eagleSource && this.ctx && this.eagleBuffer && this.eagleBuffer.duration > 0) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.eagleStartedAtCtxTime);
      this.eagleMusicOffsetSeconds = elapsed % this.eagleBuffer.duration;
    }

    const src = this.eagleSource;
    this.eagleSource = null;
    this.activeBattleInstances = 0;
    if (src) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch (err) {
        console.warn('[AudioManager] Battle source stop skipped (already stopped).', err);
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
  ): void {
    if (this.isEffectivelyMuted() || this.masterVolume <= 0.001 || this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    const targetNode = this.sfxGain ?? this.masterGain;
    if (!ctx || !targetNode) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(targetNode);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (err) {
      console.warn('[AudioManager] SFX oscillator playback failed.', err);
    }
  }

  playUiConfirm(): void {
    this.playTone(520, 780, 0.11, 'triangle', 0.12);
  }

  playLaneSwitch(): void {
    this.playTone(280, 420, 0.08, 'sine', 0.09);
  }

  playJump(): void {
    this.playTone(220, 560, 0.16, 'triangle', 0.14);
  }

  playSlide(): void {
    this.playTone(340, 130, 0.18, 'sawtooth', 0.08);
  }

  playCrystalCollect(comboStep = 0, isRare = false): void {
    const pitchBoost = Math.min(comboStep, 10) * 35;
    if (isRare) {
      this.playTone(740 + pitchBoost, 1180 + pitchBoost, 0.2, 'triangle', 0.16);
      setTimeout(() => {
        this.playTone(980 + pitchBoost, 1480 + pitchBoost, 0.18, 'sine', 0.12);
      }, 60);
    } else {
      this.playTone(620 + pitchBoost, 930 + pitchBoost, 0.12, 'sine', 0.12);
    }
  }

  playDodgeBonus(): void {
    this.playTone(440, 660, 0.09, 'sine', 0.07);
  }

  playPowerUpActivate(): void {
    this.playTone(440, 880, 0.16, 'triangle', 0.15);
    setTimeout(() => this.playTone(660, 1120, 0.16, 'sine', 0.12), 70);
  }

  playShieldBreak(): void {
    this.playTone(520, 190, 0.24, 'sawtooth', 0.16);
  }

  playMissionComplete(): void {
    this.playTone(587.33, 880, 0.16, 'triangle', 0.14);
    setTimeout(() => this.playTone(880, 1174.66, 0.22, 'sine', 0.14), 90);
  }

  playLevelUp(): void {
    this.playTone(523.25, 659.25, 0.14, 'triangle', 0.16);
    setTimeout(() => this.playTone(659.25, 783.99, 0.14, 'triangle', 0.15), 90);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.24, 'sine', 0.16), 180);
  }

  playChaserAlert(): void {
    this.playTone(180, 260, 0.22, 'sawtooth', 0.14);
    setTimeout(() => this.playTone(220, 140, 0.26, 'sawtooth', 0.14), 140);
  }

  playChaserClue(): void {
    this.playTone(92, 130, 0.26, 'triangle', 0.08);
    setTimeout(() => this.playTone(124, 96, 0.22, 'sine', 0.06), 140);
  }

  playChaserApproach(): void {
    this.playTone(110, 195, 0.28, 'triangle', 0.12);
    setTimeout(() => this.playTone(145, 240, 0.24, 'sawtooth', 0.11), 150);
  }

  playChaserStep(urgency = 0.5): void {
    const vol = 0.04 + clamp(urgency, 0, 1) * 0.08;
    const freq = 95 + clamp(urgency, 0, 1) * 45;
    this.playTone(freq, 48, 0.09, 'triangle', vol);
  }

  playChaserRoar(): void {
    this.playTone(165, 72, 0.34, 'sawtooth', 0.15);
    setTimeout(() => this.playTone(220, 88, 0.24, 'triangle', 0.11), 110);
  }

  playEagleWingbeat(urgency = 0.4): void {
    const vol = 0.045 + clamp(urgency, 0, 1) * 0.065;
    this.playTone(145, 76, 0.14, 'triangle', vol);
    setTimeout(() => this.playTone(110, 62, 0.1, 'sine', vol * 0.7), 60);
  }

  playEagleScreech(isDive = false): void {
    if (isDive) {
      this.playTone(1380, 740, 0.28, 'sawtooth', 0.14);
      setTimeout(() => this.playTone(1040, 620, 0.22, 'triangle', 0.1), 100);
    } else {
      this.playTone(1180, 880, 0.24, 'triangle', 0.12);
      setTimeout(() => this.playTone(960, 720, 0.18, 'sine', 0.09), 95);
    }
  }

  playFrontalSight(): void {
    this.playTone(240, 360, 0.16, 'triangle', 0.1);
  }

  playFrontalHesitate(): void {
    this.playTone(310, 210, 0.18, 'sawtooth', 0.11);
    setTimeout(() => this.playTone(210, 390, 0.14, 'triangle', 0.11), 110);
  }

  playFrontalCharge(): void {
    this.playTone(280, 520, 0.22, 'sawtooth', 0.15);
  }

  playFrontalDodged(): void {
    this.playTone(540, 810, 0.12, 'triangle', 0.11);
  }

  playRareUnlock(): void {
    this.playTone(523.25, 783.99, 0.18, 'triangle', 0.16);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.2, 'sine', 0.15), 110);
    setTimeout(() => this.playTone(1046.5, 1318.51, 0.26, 'triangle', 0.16), 220);
  }

  playCollision(): void {
    this.playTone(170, 52, 0.28, 'sawtooth', 0.22);
  }

  playGameOver(): void {
    this.playTone(320, 95, 0.45, 'triangle', 0.18);
  }

  startMusic(): void {
    this.runMusicDesired = true;
    this.musicPausedByGame = false;
    if (this.isEffectivelyMuted() || !this.musicEnabled) {
      this.musicState = 'MUSIC_MUTED';
      return;
    }
    if (this.eagleMusicActive) {
      if (this.musicState !== 'BATTLE_MUSIC' && this.musicState !== 'BATTLE_TRANSITION_IN') {
        this.beginTransitionToBattle();
      }
      return;
    }
    this.musicState = 'RACE_MUSIC';
    this.suspendedTargetState = 'RACE_MUSIC';
    this.runTrackMixGain = 1;
    this.battleTrackMixGain = 0;
    this.syncAllGains();
    if (this.runSource !== null) return; // Mantém continuidade entre biomas sem reiniciar
    void this.beginRunTrackPlayback();
  }

  pauseMusic(clearDesired = true): void {
    this.rememberActiveState();
    if (clearDesired) {
      this.runMusicDesired = false;
    }
    this.musicPausedByGame = true;
    this.musicState = this.isEffectivelyMuted() || !this.musicEnabled ? 'MUSIC_MUTED' : 'MUSIC_PAUSED';
    this.stopRunSource(false);
    this.stopEagleSource(false);
    this.syncAllGains();
  }

  resumeMusic(): void {
    this.runMusicDesired = true;
    this.musicPausedByGame = false;
    this.restoreSuspendedPlayback();
  }

  stopMusic(): void {
    this.runMusicDesired = false;
    this.musicPausedByGame = false;
    this.eagleMusicActive = false;
    this.runTrackMixGain = 1;
    this.battleTrackMixGain = 0;
    this.musicState = this.isEffectivelyMuted() || !this.musicEnabled ? 'MUSIC_MUTED' : 'MUSIC_PAUSED';
    this.suspendedTargetState = 'RACE_MUSIC';
    this.stopRunSource(true);
    this.stopEagleSource(true);
    this.syncAllGains();
  }

  setEagleMusicActive(active: boolean): void {
    if (active === this.eagleMusicActive) return;
    this.eagleMusicActive = active;

    if (active) {
      // Nunca reinicia a batalha se já estiver ativa; prepara offset limpo para novo evento
      this.eagleMusicOffsetSeconds = 0;
      if (this.isEffectivelyMuted() || !this.musicEnabled) {
        this.suspendedTargetState = 'BATTLE_TRANSITION_IN';
        this.musicState = 'MUSIC_MUTED';
        return;
      }
      if (!this.runMusicDesired || this.musicPausedByGame) {
        this.suspendedTargetState = 'BATTLE_TRANSITION_IN';
        this.musicState = 'MUSIC_PAUSED';
        return;
      }
      this.beginTransitionToBattle();
    } else {
      if (this.isEffectivelyMuted() || !this.musicEnabled) {
        this.suspendedTargetState = 'RACE_MUSIC';
        this.runTrackMixGain = 1;
        this.battleTrackMixGain = 0;
        this.stopEagleSource(true);
        this.musicState = 'MUSIC_MUTED';
        return;
      }
      if (!this.runMusicDesired || this.musicPausedByGame) {
        this.suspendedTargetState = 'RACE_MUSIC';
        this.runTrackMixGain = 1;
        this.battleTrackMixGain = 0;
        this.stopEagleSource(true);
        this.musicState = 'MUSIC_PAUSED';
        return;
      }
      this.beginTransitionToRace();
    }
  }

  dispose(): void {
    this.stopMusic();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.runTrackGain = null;
      this.eagleTrackGain = null;
    }
  }
}
