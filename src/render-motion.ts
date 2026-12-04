import { C, clamp } from "./config";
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
}
