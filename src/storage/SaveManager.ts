import {
  CRAZYGAMES_DATA_MAX_BYTES,
  CRAZYGAMES_DATA_SAFE_BUDGET_BYTES,
} from '../config/platformConfig';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import {
  LocalStorageAdapter,
  type PersistedPlayerData,
} from './LocalStorageAdapter';

export type ActiveStorageBackend = 'crazygames_data' | 'local_storage';
export type SaveSyncStatus = 'idle' | 'saved_cloud' | 'saved_local' | 'fallback_local' | 'error';

/** Historical localStorage keys supported for safe one-time migration into CrazyGames Data Module. */
export const LEGACY_STORAGE_KEYS: readonly string[] = [
  'serpent_rush_save',
  'serpent_rush_v0',
  'serpent_rush_neon_wilds_v0',
];

/** Marker stored in CrazyGames Data Module ONLY after a validated migration write succeeds. */
export const DATA_MIGRATION_MARKER_KEY = 'serpent_rush_cg_migrated_v1';

export interface SaveDiagnosticsSnapshot {
  readonly backend: ActiveStorageBackend;
  readonly status: SaveSyncStatus;
  readonly byteLength: number;
  readonly writeCount: number;
  readonly lastSavedAtMs: number;
  readonly migratedFromLegacy: boolean;
  readonly pendingDeferredWrite: boolean;
}

export function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export interface SerializedSavePayload {
  readonly json: string;
  readonly byteLength: number;
  readonly compacted: boolean;
}

/**
 * Serializes player data and enforces the official CrazyGames Data Module 1 MB per-player limit.
 * If non-essential history arrays push the payload above budget, trims oldest history entries
 * while keeping all core progression, unlocks, inventory, missions, stats, and settings intact.
 */
export function serializeWithinDataLimit(
  data: PersistedPlayerData,
  maxBytes: number = CRAZYGAMES_DATA_MAX_BYTES,
): SerializedSavePayload | null {
  const initialJson = JSON.stringify(data);
  const initialBytes = getUtf8ByteLength(initialJson);
  const budget = Math.min(maxBytes, CRAZYGAMES_DATA_SAFE_BUDGET_BYTES);
  if (initialBytes <= budget) {
    return { json: initialJson, byteLength: initialBytes, compacted: false };
  }

  // Progressive compaction of non-critical history logs only
  const trimSteps: Array<{ purchases: number; runs: number; txIds: number }> = [
    { purchases: 40, runs: 15, txIds: 20 },
    { purchases: 12, runs: 8, txIds: 10 },
    { purchases: 0, runs: 5, txIds: 0 },
    { purchases: 0, runs: 0, txIds: 0 },
  ];

  for (const step of trimSteps) {
    const compactedData: PersistedPlayerData = {
      ...data,
      purchaseHistory: data.purchaseHistory.slice(0, step.purchases),
      processedRewardTxIds: (data.processedRewardTxIds ?? []).slice(-step.txIds),
      rankingState: data.rankingState
        ? {
            ...data.rankingState,
            recentValidRuns: data.rankingState.recentValidRuns.slice(0, step.runs),
          }
        : undefined,
    };
    const json = JSON.stringify(compactedData);
    const byteLength = getUtf8ByteLength(json);
    if (byteLength <= maxBytes) {
      return { json, byteLength, compacted: true };
    }
  }

  return null;
}

/**
 * Serviço centralizado de persistência do jogo.
 * - Quando CrazyGames SDK.data está ativo (após await SDK.init()), usa exclusivamente os métodos oficiais
 *   (`getItem`, `setItem`, `removeItem`, `clear`) sem manter cópia paralela independente em localStorage.
 * - Realiza migração segura de chaves antigas para SDK.data, validando a gravação antes de marcar concluída
 *   e removendo chaves obsoletas de forma controlada via `removeItem`.
 * - Agrupa gravações frequentes de configurações (`saveDeferred`) evitando excesso de escrita no SDK.data.
 * - Valida estritamente o limite oficial de 1 MB por jogador antes de gravar no SDK.data.
 * - Nunca chama `SDK.data.clear()` automaticamente.
 * - Nunca sobrescreve progresso válido em caso de erro de leitura/escrita ou JSON corrompido.
 */
export class SaveManager {
  private readonly adapter: LocalStorageAdapter;
  private platformAdapter: PlatformAdapter | null = null;
  private cachedData: PersistedPlayerData | null = null;
  private lastSerializedByteLength = 0;
  private lastStatus: SaveSyncStatus = 'idle';
  private writeCount = 0;
  private lastSavedAtMs = 0;
  private writing = false;
  private pendingPartial: Partial<PersistedPlayerData> | null = null;
  private deferredPartial: Partial<PersistedPlayerData> | null = null;
  private deferredTimer: ReturnType<typeof setTimeout> | null = null;
  private migratedFromLegacy = false;

  constructor(
    adapter: LocalStorageAdapter = new LocalStorageAdapter(),
    platformAdapter?: PlatformAdapter | null,
  ) {
    this.adapter = adapter;
    this.platformAdapter = platformAdapter ?? null;
  }

  attachPlatform(platformAdapter: PlatformAdapter | null): void {
    this.platformAdapter = platformAdapter;
  }

  private isPlatformDataActive(): boolean {
    return Boolean(this.platformAdapter?.isDataStorageAvailable?.());
  }

  getActiveBackend(): ActiveStorageBackend {
    return this.isPlatformDataActive() ? 'crazygames_data' : 'local_storage';
  }

  getLastSerializedByteLength(): number {
    return this.lastSerializedByteLength;
  }

  getDiagnostics(): SaveDiagnosticsSnapshot {
    return {
      backend: this.getActiveBackend(),
      status: this.lastStatus,
      byteLength: this.lastSerializedByteLength,
      writeCount: this.writeCount,
      lastSavedAtMs: this.lastSavedAtMs,
      migratedFromLegacy: this.migratedFromLegacy,
      pendingDeferredWrite: this.deferredPartial !== null,
    };
  }

  private collectLegacySnapshots(): {
    readonly snapshots: PersistedPlayerData[];
    readonly foundLocalLegacyKeys: string[];
    readonly foundPlatformLegacyKeys: string[];
  } {
    const snapshots: PersistedPlayerData[] = [];
    const foundLocalLegacyKeys: string[] = [];
    const foundPlatformLegacyKeys: string[] = [];

    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      if (legacyKey === this.adapter.getStorageKey()) continue;

      const localRaw = this.adapter.readRawByKey(legacyKey);
      if (localRaw) {
        const parsed = this.adapter.parseSerialized(localRaw);
        if (parsed) {
          snapshots.push(parsed);
        }
        foundLocalLegacyKeys.push(legacyKey);
      }

      if (this.isPlatformDataActive()) {
        const remoteLegacyRaw = this.platformAdapter?.getDataItem?.(legacyKey) ?? null;
        if (remoteLegacyRaw) {
          const parsedRemoteLegacy = this.adapter.parseSerialized(remoteLegacyRaw);
          if (parsedRemoteLegacy) {
            snapshots.push(parsedRemoteLegacy);
          }
          foundPlatformLegacyKeys.push(legacyKey);
        }
      }
    }

    return { snapshots, foundLocalLegacyKeys, foundPlatformLegacyKeys };
  }

  load(): PersistedPlayerData {
    if (this.isPlatformDataActive()) {
      const remoteRaw = this.platformAdapter?.getDataItem?.(this.adapter.getStorageKey());
      const parsedRemote = this.adapter.parseSerialized(remoteRaw);
      if (parsedRemote) {
        this.cachedData = parsedRemote;
        return parsedRemote;
      }
      if (this.cachedData) {
        return this.cachedData;
      }
      const localFallback = this.adapter.load();
      this.cachedData = localFallback;
      return localFallback;
    }

    let local = this.adapter.load();
    const { snapshots: legacySnapshots, foundLocalLegacyKeys } = this.collectLegacySnapshots();
    if (legacySnapshots.length > 0) {
      for (const legacy of legacySnapshots) {
        local = this.adapter.mergeSnapshots(local, legacy);
      }
      local = this.adapter.save(local);
      for (const legacyKey of foundLocalLegacyKeys) {
        this.adapter.removeRawByKey(legacyKey);
      }
      this.migratedFromLegacy = true;
    }

    this.cachedData = local;
    return local;
  }

  /**
   * Sincroniza progresso após `await SDK.init()` ou transição convidado <-> conta CrazyGames.
   * - Nunca chama `SDK.data.clear()` durante inicialização ou migração.
   * - Detecta e mescla chaves legadas e progresso local prévio sem duplicar cristais, cobras ou compras.
   * - Valida a leitura pós-gravação no SDK.data antes de marcar a migração como concluída e limpar chaves legadas via `removeItem`.
   * - Se SDK.data falhar ou retornar JSON corrompido, mantém dados válidos sem sobrescrevê-los.
   */
  syncFromPlatform(): PersistedPlayerData {
    let baseLocal = this.cachedData ?? this.adapter.load();
    if (!this.isPlatformDataActive()) {
      this.cachedData = baseLocal;
      return baseLocal;
    }

    let remoteRaw: string | null = null;
    try {
      remoteRaw = this.platformAdapter?.getDataItem?.(this.adapter.getStorageKey()) ?? null;
    } catch (err) {
      console.warn('[SaveManager] Failed to read platform cloud save; preserving local progress.', err);
      this.cachedData = baseLocal;
      this.lastStatus = 'error';
      return baseLocal;
    }

    const migrationAlreadyDone =
      this.platformAdapter?.getDataItem?.(DATA_MIGRATION_MARKER_KEY) === '1';

    const { snapshots: legacySnapshots, foundLocalLegacyKeys, foundPlatformLegacyKeys } =
      this.collectLegacySnapshots();

    for (const legacy of legacySnapshots) {
      baseLocal = this.adapter.mergeSnapshots(baseLocal, legacy);
    }

    const hadUnmigratedLocal =
      !migrationAlreadyDone && (this.adapter.hasRawData() || legacySnapshots.length > 0);

    let finalSnapshot: PersistedPlayerData;
    if (!remoteRaw) {
      finalSnapshot = baseLocal;
    } else {
      const parsedRemote = this.adapter.parseSerialized(remoteRaw);
      if (!parsedRemote) {
        // Dados remotos inválidos/corrompidos: nunca descartar dados locais válidos
        this.cachedData = baseLocal;
        this.lastStatus = 'fallback_local';
        return baseLocal;
      }
      finalSnapshot = this.adapter.mergeSnapshots(baseLocal, parsedRemote);
    }

    this.cachedData = finalSnapshot;
    const pushed = this.pushToPlatform(finalSnapshot);
    if (!pushed) {
      this.lastStatus = 'fallback_local';
      return finalSnapshot;
    }

    this.lastStatus = 'saved_cloud';

    // Somente marca migração concluída e remove chaves antigas após validar leitura pós-gravação no SDK.data
    if (hadUnmigratedLocal || foundLocalLegacyKeys.length > 0 || foundPlatformLegacyKeys.length > 0) {
      const verifyRaw = this.platformAdapter?.getDataItem?.(this.adapter.getStorageKey()) ?? null;
      const verified = this.adapter.parseSerialized(verifyRaw);
      if (verified) {
        this.platformAdapter?.setDataItem?.(DATA_MIGRATION_MARKER_KEY, '1');
        for (const legacyKey of foundLocalLegacyKeys) {
          this.adapter.removeRawByKey(legacyKey);
        }
        for (const platformLegacyKey of foundPlatformLegacyKeys) {
          this.platformAdapter?.removeDataItem?.(platformLegacyKey);
        }
        this.migratedFromLegacy = true;
      }
    }

    return finalSnapshot;
  }

  /**
   * Agrupa gravações frequentes de configurações (ex.: arrastar slider de volume) para evitar
   * chamadas excessivas a `SDK.data.setItem()`, preservando resposta imediata em memória.
   */
  saveDeferred(partial: Partial<PersistedPlayerData>, delayMs = 350): PersistedPlayerData {
    const base = this.cachedData ?? this.load();
    const preview = this.adapter.applyPartial(base, partial);
    this.cachedData = preview;
    this.deferredPartial = { ...(this.deferredPartial ?? {}), ...partial };

    if (this.deferredTimer !== null) {
      clearTimeout(this.deferredTimer);
    }
    this.deferredTimer = setTimeout(() => {
      this.deferredTimer = null;
      this.flushPendingSave();
    }, Math.max(0, delayMs));

    return preview;
  }

  /**
   * Força gravação imediata de qualquer alteração agrupada em `saveDeferred()`.
   */
  flushPendingSave(): PersistedPlayerData {
    if (this.deferredTimer !== null) {
      clearTimeout(this.deferredTimer);
      this.deferredTimer = null;
    }
    if (!this.deferredPartial) {
      return this.cachedData ?? this.load();
    }
    const toCommit = this.deferredPartial;
    this.deferredPartial = null;
    return this.save(toCommit);
  }

  save(partial: Partial<PersistedPlayerData>): PersistedPlayerData {
    if (this.deferredTimer !== null) {
      clearTimeout(this.deferredTimer);
      this.deferredTimer = null;
    }
    const mergedPartial: Partial<PersistedPlayerData> = this.deferredPartial
      ? { ...this.deferredPartial, ...partial }
      : partial;
    this.deferredPartial = null;

    if (this.writing) {
      this.pendingPartial = { ...(this.pendingPartial ?? {}), ...mergedPartial };
      return this.cachedData ?? this.load();
    }

    this.writing = true;
    try {
      let currentPartial: Partial<PersistedPlayerData> | null = mergedPartial;
      let latestResult: PersistedPlayerData = this.cachedData ?? this.load();

      while (currentPartial !== null) {
        this.pendingPartial = null;
        if (this.isPlatformDataActive()) {
          const base = this.cachedData ?? this.load();
          const next = this.adapter.applyPartial(base, currentPartial);
          this.cachedData = next;
          const wroteCloud = this.pushToPlatform(next);
          if (wroteCloud) {
            this.lastStatus = 'saved_cloud';
          } else {
            this.adapter.save(next);
            this.lastStatus = 'fallback_local';
          }
          latestResult = next;
        } else {
          const saved = this.adapter.save(currentPartial);
          this.cachedData = saved;
          this.lastSerializedByteLength = getUtf8ByteLength(JSON.stringify(saved));
          this.lastStatus = 'saved_local';
          latestResult = saved;
        }
        this.writeCount += 1;
        this.lastSavedAtMs = Date.now();
        currentPartial = this.pendingPartial;
      }

      return latestResult;
    } finally {
      this.writing = false;
    }
  }

  private pushToPlatform(data: PersistedPlayerData): boolean {
    if (!this.isPlatformDataActive()) return false;
    try {
      const payload = serializeWithinDataLimit(data, CRAZYGAMES_DATA_MAX_BYTES);
      if (!payload) {
        console.warn(
          `[SaveManager] Save payload exceeded CrazyGames Data Module 1 MB limit (${CRAZYGAMES_DATA_MAX_BYTES} bytes); keeping local copy without blocking gameplay.`,
        );
        return false;
      }
      this.lastSerializedByteLength = payload.byteLength;
      return Boolean(
        this.platformAdapter?.setDataItem?.(this.adapter.getStorageKey(), payload.json),
      );
    } catch (err) {
      console.warn('[SaveManager] Failed to push save data to platform cloud storage.', err);
      return false;
    }
  }

  /**
   * Controlled removal of a specific obsolete or corrupt key via `removeItem`.
   * Never wipes full player progress.
   */
  removeObsoleteKey(key: string): boolean {
    if (!key || key === this.adapter.getStorageKey()) {
      return false;
    }
    let removed = false;
    if (this.isPlatformDataActive()) {
      removed = Boolean(this.platformAdapter?.removeDataItem?.(key)) || removed;
    }
    removed = this.adapter.removeRawByKey(key) || removed;
    return removed;
  }

  /**
   * Explicit user-requested reset (Legal/Privacy settings only).
   * Uses controlled `removeItem` on the game's primary key instead of `SDK.data.clear()`.
   */
  reset(): PersistedPlayerData {
    if (this.deferredTimer !== null) {
      clearTimeout(this.deferredTimer);
      this.deferredTimer = null;
    }
    this.deferredPartial = null;
    if (this.isPlatformDataActive()) {
      try {
        this.platformAdapter?.removeDataItem?.(this.adapter.getStorageKey());
      } catch (err) {
        console.warn('[SaveManager] Failed to remove platform data item during reset.', err);
      }
    }
    const resetData = this.adapter.reset();
    this.cachedData = resetData;
    this.lastStatus = 'idle';
    return resetData;
  }

  /**
   * Explicit full wipe helper (NEVER called automatically during init, gameplay, migration, or error handling).
   */
  clearAllData(): PersistedPlayerData {
    if (this.deferredTimer !== null) {
      clearTimeout(this.deferredTimer);
      this.deferredTimer = null;
    }
    this.deferredPartial = null;
    if (this.isPlatformDataActive()) {
      try {
        this.platformAdapter?.clearData?.();
      } catch (err) {
        console.warn('[SaveManager] Failed to clear platform data storage.', err);
      }
    }
    const resetData = this.adapter.reset();
    this.cachedData = resetData;
    this.lastStatus = 'idle';
    return resetData;
  }
}
