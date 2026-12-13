import { C, clamp } from "./config";
import type { MovingPoint } from "./types";
import type { Game } from "./model";
import { angleDifference } from "./pistol-pose";

export type RenderMotion = {
  x: number;
  z: number;
  time: number;
  sickleAngle: number;
};

export function sampleRenderMotion(g: Game, alpha: number, pose: RenderMotion) {
  const blend = g.state === "playing" ? clamp(alpha, 0, 1) : 1;
  const previous = g.previousPlayer;
  pose.x = previous.x + (g.player.x - previous.x) * blend;
  pose.z = previous.z + (g.player.z - previous.z) * blend;
  pose.time = Math.max(0, g.time - C.step * (1 - blend));
  const start = g.previousKusarigamaAngle;
  pose.sickleAngle = start + angleDifference(start, g.kusarigamaAngle) * blend;
  return blend;
}

export function renderX(point: MovingPoint, blend: number) {
  return point.x + ((point.previousX ?? point.x) - point.x) * (1 - blend);
}

export function renderZ(point: MovingPoint, blend: number) {
  return point.z + ((point.previousZ ?? point.z) - point.z) * (1 - blend);
}

// Integrate a spring-free exponential follower along the actual linear step.
// Cap the offset so even a fast dash cannot leave the player behind.
export class CameraFollow {
  x = 0;
  z = 0;
  private lastX = 0;
  private lastZ = 0;
  private time = -1;
  private player?: Game["player"];

  sample(player: Game["player"], pose: RenderMotion, reduced: boolean) {
    const dt = pose.time - this.time;
    if (reduced || player !== this.player || dt < 0 || dt > .15) {
      this.x = pose.x;
      this.z = pose.z;
    } else if (dt > 0) {
      const decay = Math.exp(-dt * 13);
      const lag = (1 - decay) / (dt * 13);
      const dx = (this.x - this.lastX) * decay - (pose.x - this.lastX) * lag;
      const dz = (this.z - this.lastZ) * decay - (pose.z - this.lastZ) * lag;
      const scale = .78 / Math.max(.78, Math.hypot(dx, dz));
      this.x = pose.x + dx * scale;
      this.z = pose.z + dz * scale;
    }
    this.lastX = pose.x;
    this.lastZ = pose.z;
    this.time = pose.time;
    this.player = player;
  }
}
