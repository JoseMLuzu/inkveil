export const defaultMix = { enabled: true, music: 65, effects: 80 };
export type Mix = typeof defaultMix;
const key = "inkveil.audio.v1";

export function readMix(): Mix {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    const mix = { ...defaultMix };
    if (typeof stored.enabled === "boolean") mix.enabled = stored.enabled;
    for (const channel of ["music", "effects"] as const) {
      const value = stored[channel];
      if (Number.isInteger(value) && value >= 0 && value <= 100) mix[channel] = value;
    }
    return mix;
  } catch {
    return { ...defaultMix };
  }
}

export function saveMix(mix: Mix) {
  try { localStorage.setItem(key, JSON.stringify(mix)); }
  catch { /* Private windows can still use the in-memory mix. */ }
}

export function volumeControls(mix: Mix) {
  return (["music", "effects"] as const).map(channel =>
    `<label class="volume-control"><span>${channel === "music" ? "Música" : "Efectos"}</span>
      <input type="range" min="0" max="100" step="1" value="${mix[channel]}" data-volume="${channel}">
      <output aria-hidden="true">${mix[channel]} %</output></label>`
  ).join("");
}
