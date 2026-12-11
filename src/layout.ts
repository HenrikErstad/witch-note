// Content is capped to roughly a tablet's portrait width and centred, so the
// app doesn't stretch awkwardly wide on tablets / large screens.
export const MAX_CONTENT_WIDTH = 768;

// Tighter cap (≈ a phone in portrait) for the menu buttons and the
// staff / note display, so they stay compact even on wide screens.
export const PHONE_CONTENT_WIDTH = 430;

// Piano key height: about a third of the window, within sensible bounds.
export function pianoKeyHeight(height: number): number {
  return Math.max(96, Math.min(180, Math.round(height * 0.32)));
}

// Staff line spacing. Portrait gets the full size. In landscape the staff
// only shrinks as far as the window height requires, so a phone on its side
// gets the compact staff while a desktop or tablet window keeps the full one.
const FULL_LINE_GAP = 14;
const MIN_LINE_GAP = 9;
// Rough height of everything on a game screen besides the staff and keys:
// header, clef label, card padding, prompt, buttons, score row and margins.
const NON_STAFF_HEIGHT = 283;

export function staffLineGap(width: number, height: number): number {
  if (width <= height) return FULL_LINE_GAP;
  // The staff is 15 line gaps tall.
  const fit = Math.floor((height - NON_STAFF_HEIGHT - pianoKeyHeight(height)) / 15);
  return Math.max(MIN_LINE_GAP, Math.min(FULL_LINE_GAP, fit));
}
