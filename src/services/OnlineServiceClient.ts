export type OnlineErrorCode =
  | 'NONE'
  | 'UNCONFIGURED'
  | 'INSECURE_ENDPOINT'
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'INVALID_RESPONSE'
  | 'NETWORK_ERROR'
  | 'DUPLICATE_SUBMISSION';

export interface OnlineDiagnosticRecord {
  readonly code: OnlineErrorCode;
  readonly status?: number;
  readonly timestampMs: number;
}

export interface RemoteLeaderboardRow {
  readonly playerId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly distanceMeters: number;
  readonly score: number;
  readonly timestampMs: number;
  readonly skinId: string;
  readonly integrityStatus: 'VALID' | 'SUSPECT';
}

export interface RemoteRunSubmission {
  readonly runId: string;
  readonly seasonKey: string;
  readonly playerName: string;
  readonly distanceMeters: number;
  readonly score: number;
  readonly durationSeconds: number;
  readonly timestampMs: number;
  readonly skinId: string;
  readonly integrityStatus: 'VALID';
  readonly gameVersion: string;
}

export interface OnlineFetchResult<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly errorCode: OnlineErrorCode;
  readonly status?: number;
}

export interface OnlineServiceOptions {
  readonly baseUrl?: string | null;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly isDevMode?: boolean;
  readonly isOnline?: () => boolean;
}

const DEFAULT_TIMEOUT_MS = 3500;
const MAX_PENDING_SUBMISSIONS = 20;
const MAX_DIAGNOSTIC_LOG = 25;

/**
 * Valida URL de endpoint externo:
 * - Exige HTTPS em produção para impedir tráfego em texto plano.
 * - Permite HTTP apenas para localhost / 127.0.0.1 em desenvolvimento local.
 */
export function validateOnlineEndpointUrl(
  rawUrl: string | null | undefined,
  isDevMode = false,
): { readonly url: string | null; readonly errorCode: OnlineErrorCode } {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return { url: null, errorCode: 'UNCONFIGURED' };
  }
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      isDevMode &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');

    if (!isHttps && !isLocalHttp) {
      return { url: null, errorCode: 'INSECURE_ENDPOINT' };
    }
    return {
      url: trimmed.replace(/\/+$/, ''),
      errorCode: 'NONE',
    };
  } catch (err) {
    console.warn('[OnlineServiceClient] Invalid online endpoint URL rejected.', err);
    return { url: null, errorCode: 'INSECURE_ENDPOINT' };
  }
}

/**
 * Camada desacoplada de comunicação online preparada para futura integração com backend real.
 * Não simula servidor nem gera rankings falsos quando nenhum endpoint autorizado está configurado.
 * Características de segurança e resiliência:
 * - Exige HTTPS em produção;
 * - Timeout estrito via AbortController em todas as requisições;
 * - Deduplicação idempotente de submissões por runId (X-Idempotency-Key);
 * - Fila segura para reconexão sem jamais perder dados locais;
 * - Diagnóstico estruturado livre de dados pessoais (sem PII).
 */
export class OnlineServiceClient {
  private readonly baseUrl: string | null;
  private readonly configError: OnlineErrorCode;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch | null;
  private readonly isOnlineFn: () => boolean;
  private readonly submittedRunIds = new Set<string>();
  private readonly inFlightRunIds = new Set<string>();
  private readonly pendingQueue: RemoteRunSubmission[] = [];
  private readonly diagnostics: OnlineDiagnosticRecord[] = [];

  constructor(options: OnlineServiceOptions = {}) {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> })
      .env;
    const isDevMode = options.isDevMode ?? Boolean(metaEnv?.DEV);
    const rawEnvUrl =
      options.baseUrl !== undefined
        ? options.baseUrl
        : typeof metaEnv?.VITE_RANKING_API_URL === 'string'
          ? metaEnv.VITE_RANKING_API_URL
          : null;

    const validated = validateOnlineEndpointUrl(rawEnvUrl, isDevMode);
    this.baseUrl = validated.url;
    this.configError = validated.errorCode;
    this.timeoutMs = Math.max(200, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    this.fetchImpl =
      options.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.isOnlineFn =
      options.isOnline ??
      (() => (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true));
  }

  isConfigured(): boolean {
    return this.baseUrl !== null;
  }

  getBaseUrl(): string | null {
    return this.baseUrl;
  }

  getPendingCount(): number {
    return this.pendingQueue.length;
  }

  getDiagnostics(): readonly OnlineDiagnosticRecord[] {
    return this.diagnostics;
  }

  getLastErrorCode(): OnlineErrorCode {
    if (this.diagnostics.length === 0) {
      return this.configError;
    }
    return this.diagnostics[this.diagnostics.length - 1].code;
  }

  private recordDiagnostic(code: OnlineErrorCode, status?: number): void {
    this.diagnostics.push({
      code,
      status,
      timestampMs: Date.now(),
    });
    if (this.diagnostics.length > MAX_DIAGNOSTIC_LOG) {
      this.diagnostics.shift();
    }
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
  ): Promise<{ readonly response: Response | null; readonly errorCode: OnlineErrorCode }> {
    if (!this.fetchImpl) {
      this.recordDiagnostic('NETWORK_ERROR');
      return { response: null, errorCode: 'NETWORK_ERROR' };
    }
    if (!this.isOnlineFn()) {
      this.recordDiagnostic('OFFLINE');
      return { response: null, errorCode: 'OFFLINE' };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    const timer = controller
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, this.timeoutMs)
      : null;

    try {
      const response = await this.fetchImpl(url, {
        ...init,
        signal: controller?.signal,
      });
      if (!response.ok) {
        this.recordDiagnostic('HTTP_ERROR', response.status);
        return { response, errorCode: 'HTTP_ERROR' };
      }
      return { response, errorCode: 'NONE' };
    } catch (err) {
      const isAbort =
        timedOut ||
        (typeof err === 'object' &&
          err !== null &&
          'name' in err &&
          (err as { name?: string }).name === 'AbortError');
      const code: OnlineErrorCode = isAbort ? 'TIMEOUT' : 'NETWORK_ERROR';
      this.recordDiagnostic(code);
      return { response: null, errorCode: code };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async fetchLeaderboard(
    seasonKey: string,
    metric: 'DISTANCE' | 'SCORE',
  ): Promise<OnlineFetchResult<readonly RemoteLeaderboardRow[]>> {
    if (!this.baseUrl) {
      return { ok: false, data: null, errorCode: this.configError };
    }

    const url = `${this.baseUrl}/leaderboard?season=${encodeURIComponent(
      seasonKey,
    )}&metric=${encodeURIComponent(metric)}`;
    const { response, errorCode } = await this.fetchWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!response || errorCode !== 'NONE') {
      return {
        ok: false,
        data: null,
        errorCode,
        status: response?.status,
      };
    }

    try {
      const body = (await response.json()) as { entries?: unknown };
      if (!body || typeof body !== 'object' || !Array.isArray(body.entries)) {
        this.recordDiagnostic('INVALID_RESPONSE');
        return { ok: false, data: null, errorCode: 'INVALID_RESPONSE' };
      }

      const rows: RemoteLeaderboardRow[] = [];
      for (const raw of body.entries) {
        if (typeof raw !== 'object' || raw === null) continue;
        const row = raw as Record<string, unknown>;
        if (
          typeof row.playerId !== 'string' ||
          !row.playerId.trim() ||
          typeof row.displayName !== 'string' ||
          !row.displayName.trim() ||
          typeof row.distanceMeters !== 'number' ||
          !Number.isFinite(row.distanceMeters) ||
          row.distanceMeters < 0 ||
          typeof row.score !== 'number' ||
          !Number.isFinite(row.score) ||
          row.score < 0
        ) {
          continue;
        }
        const safeAvatar =
          typeof row.avatarUrl === 'string' && row.avatarUrl.startsWith('https://')
            ? row.avatarUrl
            : undefined;
        rows.push({
          playerId: row.playerId.slice(0, 64),
          displayName: row.displayName.trim().slice(0, 32),
          avatarUrl: safeAvatar,
          distanceMeters: Math.round(row.distanceMeters),
          score: Math.round(row.score),
          timestampMs:
            typeof row.timestampMs === 'number' && Number.isFinite(row.timestampMs)
              ? row.timestampMs
              : Date.now(),
          skinId: typeof row.skinId === 'string' ? row.skinId.slice(0, 32) : 'emerald',
          integrityStatus: row.integrityStatus === 'SUSPECT' ? 'SUSPECT' : 'VALID',
        });
        if (rows.length >= 100) break;
      }

      return { ok: true, data: rows, errorCode: 'NONE', status: response.status };
    } catch (err) {
      console.warn('[OnlineServiceClient] Failed to parse leaderboard JSON response.', err);
      this.recordDiagnostic('INVALID_RESPONSE');
      return { ok: false, data: null, errorCode: 'INVALID_RESPONSE' };
    }
  }

  async submitRunScore(
    submission: RemoteRunSubmission,
  ): Promise<OnlineFetchResult<{ readonly accepted: boolean }>> {
    if (!this.baseUrl) {
      return { ok: false, data: null, errorCode: this.configError };
    }

    const safeRunId = submission.runId.trim();
    if (!safeRunId) {
      this.recordDiagnostic('INVALID_RESPONSE');
      return { ok: false, data: null, errorCode: 'INVALID_RESPONSE' };
    }

    if (this.submittedRunIds.has(safeRunId) || this.inFlightRunIds.has(safeRunId)) {
      this.recordDiagnostic('DUPLICATE_SUBMISSION');
      return { ok: false, data: null, errorCode: 'DUPLICATE_SUBMISSION' };
    }

    this.inFlightRunIds.add(safeRunId);
    try {
      const { response, errorCode } = await this.fetchWithTimeout(
        `${this.baseUrl}/leaderboard/submit`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Idempotency-Key': safeRunId,
          },
          body: JSON.stringify({
            runId: safeRunId,
            seasonKey: submission.seasonKey,
            playerName: submission.playerName.trim().slice(0, 32),
            distanceMeters: Math.max(0, Math.round(submission.distanceMeters)),
            score: Math.max(0, Math.round(submission.score)),
            durationSeconds: Math.max(0, Math.round(submission.durationSeconds * 100) / 100),
            timestampMs: submission.timestampMs,
            skinId: submission.skinId.slice(0, 32),
            gameVersion: submission.gameVersion.slice(0, 24),
          }),
        },
      );

      if (!response || errorCode !== 'NONE') {
        if (
          errorCode === 'OFFLINE' ||
          errorCode === 'TIMEOUT' ||
          errorCode === 'NETWORK_ERROR' ||
          (response && response.status >= 500)
        ) {
          this.enqueuePending(submission);
        }
        return { ok: false, data: null, errorCode, status: response?.status };
      }

      this.submittedRunIds.add(safeRunId);
      return { ok: true, data: { accepted: true }, errorCode: 'NONE', status: response.status };
    } finally {
      this.inFlightRunIds.delete(safeRunId);
    }
  }

  private enqueuePending(submission: RemoteRunSubmission): void {
    if (this.pendingQueue.some((item) => item.runId === submission.runId)) {
      return;
    }
    this.pendingQueue.push(submission);
    if (this.pendingQueue.length > MAX_PENDING_SUBMISSIONS) {
      this.pendingQueue.shift();
    }
  }

  async flushPendingSubmissions(): Promise<{ readonly flushed: number; readonly remaining: number }> {
    if (!this.baseUrl || this.pendingQueue.length === 0 || !this.isOnlineFn()) {
      return { flushed: 0, remaining: this.pendingQueue.length };
    }

    const batch = this.pendingQueue.splice(0, this.pendingQueue.length);
    let flushed = 0;
    for (const item of batch) {
      const res = await this.submitRunScore(item);
      if (res.ok || res.errorCode === 'DUPLICATE_SUBMISSION') {
        flushed += 1;
      }
    }
    return { flushed, remaining: this.pendingQueue.length };
  }
}
