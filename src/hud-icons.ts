import type { CharacterId } from "./character-config";

function emblem(paths: string) {
  return `<svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">${paths}</svg>`;
}

export const tallyIcon = emblem(`<path fill-rule="evenodd" d="M6 22C2-2 47-2 42 22L36 31V37L31 40V34H28V42H25V35H22V42H19V34H16V40L11 37V31ZM11 17Q11 30 21 23L20 20ZM37 17L28 20L27 23Q37 30 37 17ZM24 25L20 31H28Z"/>`);
export const dashIcon = emblem(`<path d="M2 14L21 10 30 24 15 39 6 38 19 25 9 23 18 21 15 16ZM26 8L37 10 46 24 31 38 22 40 36 24Z"/>`);

export const specialIcons: Record<CharacterId, string> = {
  peregrino: emblem(`<path d="M2 29Q19 9 40 7L31 13 46 9Q24 17 12 33L18 23ZM9 39Q20 24 44 19L34 25 42 24 20 34 24 30Z"/><path d="M11 7L15 14 12 17 9 14ZM30 39L34 33 36 40 33 43Z"/><circle cx="5" cy="20" r="2"/>`),
  el_borrado: emblem(`<path d="M3 23L13 19 21 5 26 6 22 17 30 16 37 4 39 10 36 16 47 14 43 19 33 22 26 38 21 44 23 33 27 23 18 25 7 42 11 26 2 28Z"/><path d="M4 35L41 24 39 30 7 38Z"/>`),
  la_cronista: emblem(`<path d="M4 44L14 29Q9 9 45 3L40 14 28 19 37 18 30 26 21 28 26 30 16 32ZM14 31L36 10 18 24Z" fill-rule="evenodd"/><path d="M35 29Q24 43 35 44Q45 43 35 29"/>`),
  el_cartografo: emblem(`<path d="M35 2L30 21 46 35 27 30 13 46 18 27 2 13 21 18ZM32 9L20 24 24 28Z" fill-rule="evenodd"/><circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2"/>`),
};
