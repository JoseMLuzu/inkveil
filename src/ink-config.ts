import { rangedInkWeapons } from "./ranged-ink-config";

// Valores iniciales de equilibrio. Distancias en unidades de arena, tiempos en segundos.
export const kusarigama = {
  name: "Kusarigama de tinta",
  // Equilibrio inicial en unidades de la arena, radianes y segundos.
  hitInterval: 0.35,
  bladeWidth: 0.51,
  chainWidth: 0.14,
  sweepSpacing: 0.21,
  cutFrames: 6,
  cutFrameTime: 0.07,
  cutCap: 14,
  art: {
    frameSize: 512,
    // Centro del remache en la base del mango y centro del filo del fotograma 0.
    pivotX: 209,
    pivotY: 389,
    bladeX: 292,
    bladeY: 132,
    scale: 1.95,
  },
  levels: [
    {
      damage: 19,
      radius: 1.85,
      angularSpeed: 1.55,
      blades: 1,
      chainDamage: 0,
      text: "Una hoz gira cerca de ti. Solo el filo hace daño.",
    },
    {
      damage: 23,
      radius: 1.85,
      angularSpeed: 2.1,
      blades: 1,
      chainDamage: 0,
      text: "La hoz gira más rápido.",
    },
    {
      damage: 27,
      radius: 2.9,
      angularSpeed: 2.1,
      blades: 1,
      chainDamage: 0,
      text: "La cadena se alarga y amplía la órbita.",
    },
    {
      damage: 31,
      radius: 2.9,
      angularSpeed: 2.1,
      blades: 2,
      chainDamage: 0,
      text: "Añade una segunda hoz en el extremo opuesto.",
    },
    {
      damage: 36,
      radius: 2.9,
      angularSpeed: 2.1,
      blades: 2,
      chainDamage: 11,
      text: "La cadena se vuelve cortante.",
    },
  ],
} as const;

export const inkWeapons = {
  katana: {
    name: "Katana de tinta",
    range: 3.85,
    fps: 6,
    windup: 0.2,
    interval: 0.14,
    finish: 0.12,
    levels: [
      {
        damage: 24,
        cuts: 1,
        halfAngle: 0.68,
        cooldown: 0.67,
        detonate: false,
        text: "Un corte corto que aplica sangrado.",
      },
      {
        damage: 26,
        cuts: 2,
        halfAngle: 0.68,
        cooldown: 0.67,
        detonate: false,
        text: "Dos cortes consecutivos.",
      },
      {
        damage: 28,
        cuts: 3,
        halfAngle: 0.97,
        cooldown: 0.67,
        detonate: false,
        text: "Tres cortes con un arco más amplio.",
      },
      {
        damage: 30,
        cuts: 4,
        halfAngle: 0.97,
        cooldown: 0.4,
        detonate: false,
        text: "Cuatro cortes y recuperación más rápida.",
      },
      {
        damage: 32,
        cuts: 5,
        halfAngle: 0.97,
        cooldown: 0.4,
        detonate: true,
        text: "Cinco cortes. El último detona el sangrado acumulado.",
      },
    ],
  },
  pistols: {
    name: "Pistolas duales",
    range: 12,
    fps: 12,
    windup: 1 / 12,
    interval: 2 / 12,
    finish: 0.14,
    projectileLife: 1.5,
    bounceRadius: 5,
    bounceMultiplier: 0.7,
    levels: [
      {
        damage: 12,
        volleys: 2,
        simultaneous: false,
        bounces: 0,
        cooldown: 0.87,
        text: "Alternan disparos de tinta negra y blanca.",
      },
      {
        damage: 14,
        volleys: 2,
        simultaneous: false,
        bounces: 0,
        cooldown: 0.62,
        text: "Aumenta la frecuencia de disparo.",
      },
      {
        damage: 16,
        volleys: 1,
        simultaneous: true,
        bounces: 0,
        cooldown: 0.62,
        text: "Disparan los dos cañones simultáneamente.",
      },
      {
        damage: 18,
        volleys: 2,
        simultaneous: true,
        bounces: 0,
        cooldown: 0.68,
        text: "Dos balas por cañón en cada ráfaga.",
      },
      {
        damage: 20,
        volleys: 2,
        simultaneous: true,
        bounces: 2,
        cooldown: 0.68,
        text: "Cada bala rebota hasta dos veces. Cada rebote conserva el 70% del daño.",
      },
    ],
  },
  brush: {
    name: "Brocha del autor",
    range: 6.1,
    fps: 6,
    windup: 0.46,
    finish: 0.38,
    width: 2.75,
    interval: 0.44,
    spread: 0.2,
    cooldown: 2.15,
    crossAngle: 0.44,
    levels: [
      {
        damage: 13,
        widthScale: 1,
        duration: 2,
        crossed: false,
        slow: 0.16,
        text: "Franja de dos segundos que daña y ralentiza.",
      },
      {
        damage: 15,
        widthScale: 1.25,
        duration: 2,
        crossed: false,
        slow: 0.16,
        text: "La franja es un 25% más ancha.",
      },
      {
        damage: 17,
        widthScale: 1.25,
        duration: 3,
        crossed: false,
        slow: 0.16,
        text: "La pintura dura tres segundos.",
      },
      {
        damage: 19,
        widthScale: 1.25,
        duration: 3,
        crossed: true,
        slow: 0.16,
        text: "Dos brochazos cruzados forman una X.",
      },
      {
        damage: 22,
        widthScale: 1.25,
        duration: 3,
        crossed: true,
        slow: 0.35,
        text: "Tinta pegajosa que ralentiza un 35%.",
      },
    ],
  },
  inkwell: {
    name: "Tintero",
    range: 9.1,
    radius: 2.35,
    fps: 6,
    windup: 0.4,
    finish: 0.38,
    cooldown: 2.05,
    interval: 0.15,
    differentGroup: 4.6,
    levels: [
      {
        damage: 27,
        dot: 6,
        spread: 3.1,
        splashes: 1,
        early: false,
        text: "Contagia con una salpicadura. Las muertes propagan la tinta.",
      },
      {
        damage: 30,
        dot: 9,
        spread: 3.1,
        splashes: 1,
        early: false,
        text: "El contagio causa más daño periódico.",
      },
      {
        damage: 33,
        dot: 10,
        spread: 4.5,
        splashes: 1,
        early: false,
        text: "Las gotas contagian desde más lejos.",
      },
      {
        damage: 36,
        dot: 11,
        spread: 4.5,
        splashes: 2,
        early: false,
        text: "Lanza dos salpicaduras si hay grupos separados.",
      },
      {
        damage: 39,
        dot: 12,
        spread: 4.5,
        splashes: 2,
        early: true,
        text: "Los contagiados muy debilitados estallan una vez antes de morir.",
      },
    ],
  },
  seal: {
    name: "Sello de sentencia",
    range: 10,
    fps: 6,
    windup: 0.58,
    interval: 0.56,
    finish: 0.32,
    markTime: 0.92,
    levels: [
      {
        damage: 64,
        radius: 1.9,
        stamps: 1,
        cooldown: 2.7,
        condemn: false,
        text: "Marca al enemigo con más vida y cae sobre él.",
      },
      {
        damage: 73,
        radius: 2.75,
        stamps: 1,
        cooldown: 2.7,
        condemn: false,
        text: "Aumenta el radio del impacto.",
      },
      {
        damage: 82,
        radius: 2.75,
        stamps: 1,
        cooldown: 1.94,
        condemn: false,
        text: "El sello cae con más frecuencia.",
      },
      {
        damage: 91,
        radius: 2.75,
        stamps: 2,
        cooldown: 1.94,
        condemn: false,
        text: "Da dos estampados. Cambia de objetivo si el primero cae.",
      },
      {
        damage: 100,
        radius: 2.75,
        stamps: 2,
        cooldown: 1.94,
        condemn: true,
        text: "Aplica Condena durante 3 s. Reciben un 20% más de daño de armas.",
      },
    ],
  },
  kusarigama,
  ...rangedInkWeapons,
} as const;

export const inkStatus = {
  bleed: {
    cap: 5,
    duration: 3,
    interval: 0.6,
    damagePerStack: 3,
    detonationPerStack: 9,
  },
  infection: {
    duration: 4,
    interval: 0.65,
    threshold: 0.24,
    blastDamage: 32,
    blastRadius: 3.05,
    maxSpread: 5,
    eventsPerStep: 18,
    queueCap: 360,
  },
  condemn: { duration: 3, multiplier: 1.2 },
  paintCap: 12,
};

export const vitalInk = {
  minLevel: 8,
  minTime: 120,
  fraction: 0.02,
  capPerSecond: 2,
};

export type InkWeaponId = keyof typeof inkWeapons;
export const inkWeaponIds = Object.keys(inkWeapons) as InkWeaponId[];
export type CastWeaponId = Exclude<InkWeaponId, "kusarigama" | "bow" | "disc">;
export const castWeaponIds = inkWeaponIds.filter(
  (id): id is CastWeaponId =>
    id !== "kusarigama" && id !== "bow" && id !== "disc",
);
export const isInkWeapon = (id: string): id is InkWeaponId =>
  Object.hasOwn(inkWeapons, id);
export const INK_MAX_LEVEL = 5;
export const CELL_COLUMNS = 3;
export const CELL_ROWS = 2;
export const INK_FRAMES = CELL_COLUMNS * CELL_ROWS;
export const INK_VFX_FPS = 12;
export const INK_VFX_DURATION = INK_FRAMES / INK_VFX_FPS;
