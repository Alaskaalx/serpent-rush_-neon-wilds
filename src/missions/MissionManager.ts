import { AbilityId } from '../config/abilityConfig';
import type { PersistedMissionEntry } from '../storage/LocalStorageAdapter';
import {
  MISSION_DEFINITIONS,
  type MissionCategory,
  type MissionCycle,
  type MissionDefinition,
  type MissionMetricKey,
} from './MissionDefinitions';

export type MissionStatus = 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';

export const MAX_ACTIVE_RUN_MISSIONS = 3;

export interface MissionSnapshotItem {
  readonly definition: MissionDefinition;
  readonly progress: number;
  readonly status: MissionStatus;
  readonly completed: boolean;
  readonly activeInRun: boolean;
  readonly subProgress?: readonly { label: string; current: number; target: number; done: boolean }[];
}

export interface MissionRewardEvent {
  readonly missionId: string;
  readonly missionName: string;
  readonly rewardCrystals: number;
  readonly rewardXp: number;
}

export function getLocalDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalWeekKey(date = new Date()): string {
  const copy = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((copy.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${copy.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export class MissionManager {
  private readonly states = new Map<string, PersistedMissionEntry>();
  private readonly compoundValues = new Map<string, Record<string, number>>();
  private activeRunMissionIds: string[] = [];
  private recentMissionIds: string[] = [];
  private dailyCycleKey: string;
  private weeklyCycleKey: string;
  private playerLevel = 1;

  constructor(
    initial?: Record<string, PersistedMissionEntry>,
    initialActiveRunIds?: readonly string[],
    options?: {
      recentMissionIds?: readonly string[];
      dailyCycleKey?: string;
      weeklyCycleKey?: string;
      playerLevel?: number;
      now?: Date;
    },
  ) {
    const now = options?.now ?? new Date();
    const todayKey = getLocalDayKey(now);
    const thisWeekKey = getLocalWeekKey(now);
    this.dailyCycleKey = options?.dailyCycleKey || todayKey;
    this.weeklyCycleKey = options?.weeklyCycleKey || thisWeekKey;
    this.playerLevel = Math.max(1, options?.playerLevel ?? 1);
    this.recentMissionIds = Array.isArray(options?.recentMissionIds)
      ? [...options.recentMissionIds].slice(0, 12)
      : [];

    for (const def of MISSION_DEFINITIONS) {
      const saved = initial?.[def.id];
      this.states.set(def.id, {
        progress: saved ? saved.progress : 0,
        completed: saved ? saved.completed : false,
        claimed: saved ? saved.claimed : false,
      });
    }

    // Rotação automática de missões Diárias e Semanais quando muda o dia/semana
    if (this.dailyCycleKey !== todayKey) {
      this.resetCycleMissions('DAILY');
      this.dailyCycleKey = todayKey;
    }
    if (this.weeklyCycleKey !== thisWeekKey) {
      this.resetCycleMissions('WEEKLY');
      this.weeklyCycleKey = thisWeekKey;
    }

    if (Array.isArray(initialActiveRunIds) && initialActiveRunIds.length > 0) {
      this.activeRunMissionIds = initialActiveRunIds
        .filter((id) => MISSION_DEFINITIONS.some((m) => m.id === id))
        .slice(0, MAX_ACTIVE_RUN_MISSIONS);
    }
    if (this.activeRunMissionIds.length === 0) {
      this.selectRunMissions(AbilityId.SHIELD, false);
    }
  }

  setPlayerLevel(level: number): void {
    this.playerLevel = Math.max(1, Math.floor(level));
  }

  getDailyCycleKey(): string {
    return this.dailyCycleKey;
  }

  getWeeklyCycleKey(): string {
    return this.weeklyCycleKey;
  }

  getRecentMissionIds(): readonly string[] {
    return this.recentMissionIds;
  }

  private resetCycleMissions(cycle: MissionCycle): void {
    for (const def of MISSION_DEFINITIONS) {
      if (def.cycle === cycle) {
        this.states.set(def.id, { progress: 0, completed: false, claimed: false });
        this.compoundValues.delete(def.id);
      }
    }
  }

  /**
   * Seleciona no máximo 3 missões variadas e compatíveis para a partida atual:
   * - Evita repetição imediata usando histórico recente (`recentMissionIds`)
   * - Adapta dificuldade ao nível do jogador
   * - Diversifica categorias e ciclos (Por Partida, Diária, Semanal, Evento)
   */
  selectRunMissions(equippedAbilityId: AbilityId, resetSingleRun = true): string[] {
    if (resetSingleRun) {
      for (const def of MISSION_DEFINITIONS) {
        if (def.singleRunOnly) {
          const entry = this.states.get(def.id);
          if (entry && !entry.completed) {
            this.states.set(def.id, { progress: 0, completed: false, claimed: false });
            this.compoundValues.delete(def.id);
          }
        }
      }
      // Registra missões da partida anterior para evitar repetição consecutiva
      for (const oldId of this.activeRunMissionIds) {
        if (!this.recentMissionIds.includes(oldId)) {
          this.recentMissionIds.unshift(oldId);
        }
      }
      this.recentMissionIds = this.recentMissionIds.slice(0, 9);
    }

    const eligible = MISSION_DEFINITIONS.filter((def) => {
      if (def.requiredAbility && def.requiredAbility !== equippedAbilityId) return false;
      if (def.incompatibleWithAbility && def.incompatibleWithAbility === equippedAbilityId) return false;
      if (def.minPlayerLevel && this.playerLevel < def.minPlayerLevel) return false;
      return true;
    });

    const incomplete = eligible.filter((def) => !this.states.get(def.id)?.completed);
    const pool = incomplete.length >= MAX_ACTIVE_RUN_MISSIONS ? incomplete : eligible;
    const recentSet = new Set(this.recentMissionIds);

    const scoreCandidate = (def: MissionDefinition): number => {
      const st = this.states.get(def.id);
      const partialRatio = st ? st.progress / Math.max(1, def.target) : 0;
      const donePenalty = st?.completed ? -5 : 0;
      const repeatPenalty = recentSet.has(def.id) ? -1.8 : 0;
      const cycleBoost = def.cycle === 'DAILY' ? 0.65 : def.cycle === 'WEEKLY' ? 0.45 : def.cycle === 'EVENT' ? 0.35 : 0.2;
      return partialRatio * 2.2 + cycleBoost + donePenalty + repeatPenalty;
    };

    const sorted = [...pool].sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

    const chosen: MissionDefinition[] = [];
    const usedCategories = new Set<MissionCategory>();
    const usedMetrics = new Set<MissionMetricKey>();

    for (const def of sorted) {
      if (chosen.length >= MAX_ACTIVE_RUN_MISSIONS) break;
      if (usedCategories.has(def.category) || usedMetrics.has(def.metric)) continue;
      if (def.metric === 'distanceWithoutAbility' && chosen.some((c) => c.requiredAbility !== undefined)) {
        continue;
      }
      if (def.requiredAbility && chosen.some((c) => c.metric === 'distanceWithoutAbility')) {
        continue;
      }
      chosen.push(def);
      usedCategories.add(def.category);
      usedMetrics.add(def.metric);
    }

    for (const def of sorted) {
      if (chosen.length >= MAX_ACTIVE_RUN_MISSIONS) break;
      if (chosen.some((c) => c.id === def.id) || usedMetrics.has(def.metric)) continue;
      chosen.push(def);
      usedMetrics.add(def.metric);
    }

    this.activeRunMissionIds = chosen.slice(0, MAX_ACTIVE_RUN_MISSIONS).map((m) => m.id);
    return [...this.activeRunMissionIds];
  }

  startNewRun(equippedAbilityId: AbilityId = AbilityId.SHIELD): void {
    this.selectRunMissions(equippedAbilityId, true);
  }

  getActiveRunMissionIds(): readonly string[] {
    return this.activeRunMissionIds;
  }

  private buildItemSnapshot(def: MissionDefinition, activeSet: Set<string>): MissionSnapshotItem {
    const entry = this.states.get(def.id) ?? { progress: 0, completed: false, claimed: false };
    const status: MissionStatus = entry.completed
      ? 'COMPLETED'
      : entry.progress > 0
        ? 'IN_PROGRESS'
        : 'AVAILABLE';
    const cmp = this.compoundValues.get(def.id);
    const subProgress = def.compoundConditions
      ? def.compoundConditions.map((sub) => {
          const val = entry.completed ? sub.target : Math.min(sub.target, cmp?.[sub.metric] ?? 0);
          return {
            label: sub.label,
            current: Math.floor(val),
            target: sub.target,
            done: val >= sub.target,
          };
        })
      : undefined;

    return {
      definition: def,
      progress: Math.floor(entry.progress * 10) / 10,
      status,
      completed: entry.completed,
      activeInRun: activeSet.has(def.id),
      subProgress,
    };
  }

  getActiveRunMissions(): MissionSnapshotItem[] {
    const activeSet = new Set(this.activeRunMissionIds);
    const out: MissionSnapshotItem[] = [];
    for (const id of this.activeRunMissionIds) {
      const def = MISSION_DEFINITIONS.find((m) => m.id === id);
      if (def) out.push(this.buildItemSnapshot(def, activeSet));
    }
    return out;
  }

  private updateCompoundMission(
    def: MissionDefinition,
    metric: MissionMetricKey,
    value: number,
    isAdditive: boolean,
  ): MissionRewardEvent | null {
    if (!def.compoundConditions) return null;
    const cur = this.states.get(def.id);
    if (!cur || cur.completed) return null;

    const rec = this.compoundValues.get(def.id) ?? {};
    let touched = false;
    for (const sub of def.compoundConditions) {
      if (sub.metric === metric) {
        const prev = rec[metric] ?? 0;
        rec[metric] = Math.min(sub.target, isAdditive ? prev + value : Math.max(prev, value));
        touched = true;
      }
    }
    if (!touched) return null;
    this.compoundValues.set(def.id, rec);

    let sumPct = 0;
    let allDone = true;
    for (const sub of def.compoundConditions) {
      const val = rec[sub.metric] ?? 0;
      sumPct += Math.min(1, val / Math.max(1, sub.target));
      if (val < sub.target) allDone = false;
    }

    const totalPct = Math.round((sumPct / def.compoundConditions.length) * 100);
    this.states.set(def.id, {
      progress: allDone ? 100 : Math.min(99, totalPct),
      completed: allDone,
      claimed: allDone,
    });

    if (allDone) {
      return {
        missionId: def.id,
        missionName: def.name,
        rewardCrystals: def.rewardCrystals,
        rewardXp: def.rewardXp,
      };
    }
    return null;
  }

  addProgress(metric: MissionMetricKey, delta: number): MissionRewardEvent[] {
    if (!Number.isFinite(delta) || delta <= 0) return [];
    const rewards: MissionRewardEvent[] = [];
    const activeSet = new Set(this.activeRunMissionIds);

    for (const def of MISSION_DEFINITIONS) {
      if (!activeSet.has(def.id)) continue;

      if (def.compoundConditions) {
        const cmpEv = this.updateCompoundMission(def, metric, delta, true);
        if (cmpEv) rewards.push(cmpEv);
        continue;
      }

      if (def.metric !== metric) continue;
      const cur = this.states.get(def.id);
      if (!cur || cur.completed) continue;

      const nextProgress = Math.min(def.target, cur.progress + delta);
      const completed = nextProgress >= def.target;
      this.states.set(def.id, {
        progress: nextProgress,
        completed,
        claimed: completed,
      });
      if (completed) {
        rewards.push({
          missionId: def.id,
          missionName: def.name,
          rewardCrystals: def.rewardCrystals,
          rewardXp: def.rewardXp,
        });
      }
    }
    return rewards;
  }

  setRunMax(metric: MissionMetricKey, value: number): MissionRewardEvent[] {
    if (!Number.isFinite(value) || value < 0) return [];
    const rewards: MissionRewardEvent[] = [];
    const activeSet = new Set(this.activeRunMissionIds);

    for (const def of MISSION_DEFINITIONS) {
      if (!activeSet.has(def.id)) continue;

      if (def.compoundConditions) {
        const cmpEv = this.updateCompoundMission(def, metric, value, false);
        if (cmpEv) rewards.push(cmpEv);
        continue;
      }

      if (def.metric !== metric) continue;
      const cur = this.states.get(def.id);
      if (!cur || cur.completed) continue;

      const nextProgress = Math.min(def.target, Math.max(cur.progress, value));
      const completed = nextProgress >= def.target;
      this.states.set(def.id, {
        progress: nextProgress,
        completed,
        claimed: completed,
      });
      if (completed) {
        rewards.push({
          missionId: def.id,
          missionName: def.name,
          rewardCrystals: def.rewardCrystals,
          rewardXp: def.rewardXp,
        });
      }
    }
    return rewards;
  }

  resetSingleRunMetric(metric: MissionMetricKey): void {
    const activeSet = new Set(this.activeRunMissionIds);
    for (const def of MISSION_DEFINITIONS) {
      if (!def.singleRunOnly || !activeSet.has(def.id)) continue;
      if (def.compoundConditions && def.compoundConditions.some((c) => c.metric === metric)) {
        const cur = this.states.get(def.id);
        if (cur && !cur.completed) {
          const rec = this.compoundValues.get(def.id);
          if (rec) rec[metric] = 0;
        }
        continue;
      }
      if (def.metric !== metric) continue;
      const cur = this.states.get(def.id);
      if (cur && !cur.completed) {
        this.states.set(def.id, { progress: 0, completed: false, claimed: false });
      }
    }
  }

  getAllMissions(
    categoryFilter?: MissionCategory,
    cycleFilter?: MissionCycle,
  ): MissionSnapshotItem[] {
    const activeSet = new Set(this.activeRunMissionIds);
    const list: MissionSnapshotItem[] = [];
    for (const def of MISSION_DEFINITIONS) {
      if (categoryFilter && def.category !== categoryFilter) continue;
      if (cycleFilter && def.cycle !== cycleFilter) continue;
      list.push(this.buildItemSnapshot(def, activeSet));
    }
    return list;
  }

  getPrimaryHudMission(): MissionSnapshotItem {
    const active = this.getActiveRunMissions();
    return active.find((m) => !m.completed) ?? active[0] ?? this.getAllMissions()[0];
  }

  getCompletedCount(): number {
    let count = 0;
    for (const entry of this.states.values()) {
      if (entry.completed) count += 1;
    }
    return count;
  }

  serialize(): Record<string, PersistedMissionEntry> {
    const out: Record<string, PersistedMissionEntry> = {};
    for (const [id, entry] of this.states.entries()) {
      out[id] = { ...entry };
    }
    return out;
  }
}
