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

// The practice screen shares its height between the staff and the cauldron.
// Heights of what is around them, in pixels:
const HEADER = 52;
const SCREEN_PADDING = 16 + 8; // with some slack for how fonts differ
const PIANO_MARGIN = 24;
const CARD_PADDING = 16;
const CLEF_LABEL = 25;
const BANNER = 40;
const HEAR_BUTTON = 46;
const SCORE_ROW = 31;

const CAULDRON_FULL = 232; // tallest it gets
const CAULDRON_GOOD = 185; // the staff gives up size to allow this much
const CAULDRON_MIN = 88; // smaller than this it is left out
const CAULDRON_GAP = 24;
const MIN_COLUMN = 300; // narrowest staff column to put it beside

export interface PracticeLayout {
  lineGap: number;
  columnWidth: number; // of the staff and what goes with it
  // Where the cauldron goes, or null when there is no room for one.
  cauldron: { place: 'below' | 'beside'; height: number } | null;
}

// `height` is what is left of the window inside the safe area; `aspect` is the
// cauldron's width over its height.
export function practiceLayout(
  width: number,
  height: number,
  keyHeight: number,
  hearButton: boolean,
  aspect: number
): PracticeLayout {
  const columnWidth = Math.min(width, PHONE_CONTENT_WIDTH);
  const area = height - HEADER - SCREEN_PADDING - keyHeight - PIANO_MARGIN;
  const room =
    area - CLEF_LABEL - CARD_PADDING - BANNER - (hearButton ? HEAR_BUTTON : 0);

  // Below the staff, with the scores in its corners.
  const fit = Math.floor((room - CAULDRON_GOOD) / 15);
  const lineGap = Math.max(10, Math.min(FULL_LINE_GAP, fit));
  const below = Math.min(CAULDRON_FULL, room - lineGap * 15);
  if (below >= CAULDRON_MIN) {
    return { lineGap, columnWidth, cauldron: { place: 'below', height: below } };
  }

  // Beside it, on a phone lying down. The scores stay under the staff.
  const beside = Math.min(CAULDRON_FULL, area);
  const column = Math.min(
    PHONE_CONTENT_WIDTH,
    width - beside * aspect - CAULDRON_GAP
  );
  const besideGap = Math.max(
    MIN_LINE_GAP,
    Math.min(FULL_LINE_GAP, Math.floor((room - SCORE_ROW) / 15))
  );
  if (width > height && beside >= CAULDRON_MIN && column >= MIN_COLUMN) {
    return {
      lineGap: besideGap,
      columnWidth: column,
      cauldron: { place: 'beside', height: beside },
    };
  }
  return { lineGap: staffLineGap(width, height), columnWidth, cauldron: null };
}
