/**
 * Canonical finite-state machine states shared by enemy systems
 * (frontal lane adversaries and the aerial Eagle encounter).
 *
 * Every enemy encounter follows an explicit, non-instant progression:
 * IDLE -> DETECT_PLAYER -> APPROACH -> OBSERVE -> (REPOSITION?) ->
 * PREPARE_ATTACK -> ATTACK -> RECOVER -> RETREAT -> EVENT_COMPLETE
 * (or DEFEATED when neutralized / outrun decisively).
 */
export type EnemyBehaviorState =
  | 'IDLE'
  | 'DETECT_PLAYER'
  | 'APPROACH'
  | 'OBSERVE'
  | 'PREPARE_ATTACK'
  | 'ATTACK'
  | 'RECOVER'
  | 'REPOSITION'
  | 'PURSUE'
  | 'RETREAT'
  | 'DEFEATED'
  | 'EVENT_COMPLETE';

/**
 * States where the enemy is actively telegraphing an upcoming strike.
 */
export function isTelegraphingState(state: EnemyBehaviorState): boolean {
  return state === 'PREPARE_ATTACK';
}

/**
 * States where the enemy is actively executing an attack hitbox window.
 */
export function isAttackingState(state: EnemyBehaviorState): boolean {
  return state === 'ATTACK';
}

/**
 * States where the enemy is still live on stage (not idle/finished).
 */
export function isActiveEnemyBehaviorState(state: EnemyBehaviorState): boolean {
  return state !== 'IDLE' && state !== 'EVENT_COMPLETE' && state !== 'DEFEATED';
}
