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
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  lands: number;
}
export interface Enemy {
  id: number;
  x: number;
  z: number;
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
  ultimateKill?: boolean;
  slowImmune?: boolean;
}
export interface Shot {
  x: number;
  z: number;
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
  age?: number;
  style?: "errata" | "ember-chain";
}
export interface Pickup {
  x: number;
  z: number;
  kind: "xp" | "ember" | "manuscript";
  value: number;
  charge?: number;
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
