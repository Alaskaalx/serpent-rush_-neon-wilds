import { RANKING_CONFIG } from '../config/balanceConfig';

export interface RunTelemetryPayload {
  readonly runId: string;
  readonly distanceMeters: number;
  readonly score: number;
  readonly durationSeconds: number;
  readonly collectedCrystals: number;
  readonly gameVersion?: string;
}

export type RunIntegrityStatus = 'VALID' | 'SUSPECT';

export interface RunIntegrityReport {
  readonly valid: boolean;
  readonly status: RunIntegrityStatus;
  readonly reasons: readonly string[];
  readonly gameVersion: string;
  readonly averageSpeed: number;
}

export class RunIntegrityValidator {
  private readonly submittedRunIds = new Set<string>();

  constructor(existingRunIds: readonly string[] = []) {
    for (const id of existingRunIds) {
      if (id) this.submittedRunIds.add(id);
    }
  }

  validate(payload: RunTelemetryPayload, recordSubmission = true): RunIntegrityReport {
    const reasons: string[] = [];
    const gameVersion = payload.gameVersion ?? RANKING_CONFIG.gameVersion;

    if (!payload.runId || typeof payload.runId !== 'string') {
      reasons.push('Identificador de corrida ausente.');
    } else if (this.submittedRunIds.has(payload.runId)) {
      reasons.push('Submissão duplicada para o mesmo runId.');
    }

    if (
      !Number.isFinite(payload.distanceMeters) ||
      !Number.isFinite(payload.score) ||
      !Number.isFinite(payload.durationSeconds) ||
      !Number.isFinite(payload.collectedCrystals) ||
      payload.distanceMeters < 0 ||
      payload.score < 0 ||
      payload.durationSeconds < 0 ||
      payload.collectedCrystals < 0
    ) {
      reasons.push('Métricas numéricas inválidas ou negativas.');
    }

    if (gameVersion !== RANKING_CONFIG.gameVersion) {
      reasons.push('Versão do cliente incompatível com o ranking atual.');
    }

    if (payload.distanceMeters > 0 && payload.durationSeconds < RANKING_CONFIG.minRunDurationForRecordSeconds) {
      reasons.push('Duração insuficiente para distância registrada.');
    }

    const effectiveDuration = Math.max(0.5, payload.durationSeconds);
    const averageSpeed = payload.distanceMeters / effectiveDuration;
    if (averageSpeed > RANKING_CONFIG.maxPlausibleSpeedUnitsPerSec) {
      reasons.push(
        `Velocidade média implausível (${averageSpeed.toFixed(1)} m/s acima do limite).`,
      );
    }

    const maxPlausibleScore = Math.max(
      300,
      payload.distanceMeters * RANKING_CONFIG.maxScorePerMeter + 2500,
    );
    if (payload.score > maxPlausibleScore) {
      reasons.push('Pontuação incompatível com a distância percorrida.');
    }

    const maxPlausibleCrystals = Math.max(
      20,
      payload.distanceMeters * RANKING_CONFIG.maxCrystalsPerMeter + 12,
    );
    if (payload.collectedCrystals > maxPlausibleCrystals) {
      reasons.push('Quantidade de cristais incompatível com o percurso.');
    }

    const valid = reasons.length === 0;
    const status: RunIntegrityStatus = valid ? 'VALID' : 'SUSPECT';

    if (valid && recordSubmission && payload.runId) {
      this.submittedRunIds.add(payload.runId);
    }

    return {
      valid,
      status,
      reasons,
      gameVersion,
      averageSpeed: Math.round(averageSpeed * 100) / 100,
    };
  }
}
