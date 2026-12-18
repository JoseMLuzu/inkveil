export type RelicPoint = [number, number];
export type RelicPoints = {
  player: RelicPoint;
  target: RelicPoint;
  origin: RelicPoint;
  links: RelicPoint[];
  axis: number;
};

export function paint(
  ctx: CanvasRenderingContext2D,
  art: Record<string, CanvasImageSource>,
  id: number,
  seconds: number,
  points: RelicPoints,
  power?: number,
): void;
