// Initial economy. Each rank is shared by the entire roster.
export const economy = {
  chance: 0.55,
  coin: 1,
  bossCoin: 25,
  victory: 50,
  prices: [15, 55, 150, 350, 650],
  upgrades: {
    vitality: { name: "Vida máxima", step: 5, unit: "" },
    damage: { name: "Daño de armas", step: 4, unit: "%" },
    movement: { name: "Velocidad", step: 2, unit: "%" },
    magnet: { name: "Atracción", step: 6, unit: "%" },
    haste: { name: "Cadencia", step: 3, unit: "%" },
    critical: { name: "Crítico", step: 2, unit: "%" },
    range: { name: "Alcance", step: 3, unit: "%" },
    persistence: { name: "Duración de tinta", step: 4, unit: "%" },
    knockback: { name: "Empuje del Peregrino", step: 6, unit: "%" },
    vitalInk: { name: "Vida cada 20 bajas", step: 1, unit: "" },
  },
};
export type Upgrade = keyof typeof economy.upgrades;
export const upgrades = Object.keys(economy.upgrades) as Upgrade[];
const key = "inkveil.legacy.v1";
type Save = Pick<Storage, "getItem" | "setItem">;
function natural(n: unknown) {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

export class Legacy {
  balance = 0;
  levels = Object.fromEntries(upgrades.map(id => [id, 0])) as Record<Upgrade, number>;
  temporary = false;

  constructor(private storage?: Save) {
    this.temporary = !storage;
    if (!storage) return;
    try {
      const save = JSON.parse(storage.getItem(key) ?? "{}");
      this.balance = natural(save?.balance);
      for (const id of upgrades)
        this.levels[id] = Math.min(economy.prices.length, natural(save?.levels?.[id]));
    } catch {
      this.temporary = true;
    }
  }

  private save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(key, JSON.stringify({ balance: this.balance, levels: this.levels }));
      this.temporary = false;
    } catch {
      this.temporary = true;
    }
  }

  credit(amount: number) {
    this.balance = Math.min(Number.MAX_SAFE_INTEGER, this.balance + natural(amount));
    this.save();
  }

  buy(id: Upgrade) {
    const price = economy.prices[this.levels[id]];
    if (price === undefined || price > this.balance) return false;
    this.balance -= price;
    this.levels[id]++;
    this.save();
    return true;
  }

  bonus(id: Upgrade) {
    return this.levels[id] * economy.upgrades[id].step;
  }
}

export function browserLegacy() {
  try {
    return new Legacy(window.localStorage);
  } catch {
    return new Legacy();
  }
}
