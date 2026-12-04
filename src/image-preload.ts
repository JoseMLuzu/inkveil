const decoded = new Map<string, Promise<HTMLImageElement>>();

export function preloadImage(url: string) {
  const existing = decoded.get(url);
  if (existing) return existing;
  const image = new Image();
  image.src = url;
  let timeout: number | undefined;
  const pending = Promise.race([
    image.decode(),
    new Promise<never>((_, reject) => {
      timeout = window.setTimeout(() => reject(new Error("La imagen tardó demasiado en cargar.")), 8000);
    }),
  ]).then(() => image).catch((error) => {
    decoded.delete(url);
    throw error;
  }).finally(() => window.clearTimeout(timeout));
  decoded.set(url, pending);
  return pending;
}
