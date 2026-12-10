import type { EnvironmentDefinition, TrackSegmentSpec } from './EnvironmentSchema';
import { EnvironmentValidator } from './EnvironmentValidator';

export class EnvironmentRegistry {
  private readonly environments = new Map<string, EnvironmentDefinition>();

  register(env: EnvironmentDefinition): void {
    for (const segment of env.segmentSpecs) {
      const result = EnvironmentValidator.validateSegment(segment);
      if (!result.valid) {
        throw new Error(
          `Falha ao registrar ambiente "${env.id}", segmento "${segment.id}": ${result.errors.join('; ')}`,
        );
      }
    }
    this.environments.set(env.id, env);
  }

  get(id: string): EnvironmentDefinition | undefined {
    return this.environments.get(id);
  }

  getAll(): EnvironmentDefinition[] {
    return Array.from(this.environments.values());
  }

  getSegment(environmentId: string, segmentId: string): TrackSegmentSpec | undefined {
    const env = this.environments.get(environmentId);
    if (!env) return undefined;
    return env.segmentSpecs.find((s) => s.id === segmentId);
  }
}
