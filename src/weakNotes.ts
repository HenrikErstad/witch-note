// Tracks which notes the player gets wrong, so practice can draw them a little
// more often. Each note has a "shakiness" from 0 (solid, not stored) to
// WEAK_MAX; a miss raises it and a first-try correct answer lowers it.

import type { Clef, Note } from './music';

export type WeakNotes = Record<string, number>;

export const WEAK_MAX = 3;
const MISS_STEP = 1;
const HIT_STEP = 0.5; // two clean answers undo one miss

// Notes are tracked as they are written: clef and spelling, so C#4 and Db4
// count separately, as do the same pitch in treble and bass.
export function weakKey(clef: Clef, note: Note): string {
  const acc =
    note.accidental === 'sharp' ? '#' : note.accidental === 'flat' ? 'b' : '';
  return `${clef}:${note.letter}${acc}${note.octave}`;
}

// Draw weight for a note: 1 for a solid note, rising to 2 for the shakiest.
export function noteWeight(weak: WeakNotes, clef: Clef, note: Note): number {
  return 1 + (weak[weakKey(clef, note)] ?? 0) / WEAK_MAX;
}

// The shakiness map after an answer. Returns the same object when nothing
// changed, so callers can skip saving.
export function recordAnswer(
  weak: WeakNotes,
  clef: Clef,
  note: Note,
  correct: boolean
): WeakNotes {
  const key = weakKey(clef, note);
  const prev = weak[key] ?? 0;
  const next = correct
    ? Math.max(prev - HIT_STEP, 0)
    : Math.min(prev + MISS_STEP, WEAK_MAX);
  if (next === prev) return weak;
  const { [key]: _dropped, ...rest } = weak;
  return next > 0 ? { ...rest, [key]: next } : rest;
}
