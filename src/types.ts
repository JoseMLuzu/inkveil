import type { InkEnemyState } from "./ink-status";

export type State = "title" | "playing" | "paused" | "cards" | "fusion" | "fusion-reveal" | "lost" | "won";
export interface EnemyAttack {
  age: number;
  fired: boolean;
  hit: boolean;
  x: number;
  z: number;
  dx: number;
  dz: number;
  targetX: number;
  targetZ: number;
  slowImmune?: boolean;
}
export interface InkHazard {
  ownerId?: number;
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  lands: number;
}
export interface MovingPoint {
  x: number;
  z: number;
  previousX?: number;
  previousZ?: number;
}
export interface Enemy extends MovingPoint {
  id: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  kind: number;
  timer: number;
  phase: number;
  dx: number;
  dz: number;
  flash: number;
  contact: number;
  walk: number;
  facing: number;
  attack?: EnemyAttack;
  ink?: InkEnemyState;
  inkSlow: number;
  page?: boolean;
  spent?: boolean;
  ultimateKill?: boolean;
  slowImmune?: boolean;
}
export interface Shot extends MovingPoint {
  vx: number;
  vz: number;
  life: number;
  damage: number;
  hostile: boolean;
  hits: number[];
  bounces: number;
  ink?: "black" | "white";
  width?: number;
  criticalChance?: number;
  ownerId?: number;
  age?: number;
  style?: "thorn" | "errata" | "ember-chain" | "ivory" | "crimson" | "blot";
}
export interface Pickup extends MovingPoint {
  kind: "xp" | "coin" | "manuscript";
  value: number;
}
export interface Effect {
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  kind: "hit" | "cone" | "trail" | "chain" | "ember-link" | "paper-wave";
  angle: number;
}
