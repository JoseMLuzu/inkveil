import { fusionIds, fusionRecipes, type FusionId } from "./fusion-config";
import { inkWeaponIds, type InkWeaponId } from "./ink-config";
import { newBuild, weapons, type Build } from "./progression";

type PracticeChoice =
  | { kind: "fusion"; id: FusionId; label: string }
  | { kind: "max"; id: InkWeaponId; label: string };

const groups: { label: string; options: PracticeChoice[] }[] = [
  { label: "Fusiones", options: fusionIds.map((id) => ({ kind: "fusion", id, label: fusionRecipes[id].name })) },
  { label: "Armas de tinta · Nivel 5", options: inkWeaponIds.map((id) => ({ kind: "max", id, label: weapons[id].name })) },
];
const valueOf = (choice: PracticeChoice) => `${choice.kind}:${choice.id}`;
const choices = new Map(groups.flatMap(({ options }) => options.map((choice) => [valueOf(choice), choice] as const)));

export function startingBuild(starter: InkWeaponId, preset: string): Build {
  const choice = choices.get(preset);
  if (!choice) return newBuild(starter);
  if (choice.kind === "fusion")
    return { weapons: {}, passives: {}, evolved: [], fusions: [choice.id] };

  const b = newBuild(choice.id);
  b.weapons[choice.id] = weapons[choice.id].max;
  return b;
}

export function practicePicker(preset: string) {
  return `<label class="starter practice-picker">Arma para probar
    <select data-practice>
      <option value="">Partida normal</option>
      ${groups.map(({ label, options }) => `<optgroup label="${label}">${options.map((choice) => {
        const value = valueOf(choice);
        return `<option value="${value}"${preset === value ? " selected" : ""}>${choice.label}</option>`;
      }).join("")}</optgroup>`).join("")}
    </select>
  </label>`;
}
