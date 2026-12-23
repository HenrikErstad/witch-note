// Opening phrases of well-known public-domain tunes. Practice mode offers one
// after a run of correct single notes: the rounds then follow the tune note by
// note instead of being drawn at random.
//
// A tune is written in degrees of the major scale (0 = do, 1 = re ... 7 = the
// do above, -1 = the ti below), so it can be placed in any key and octave that
// fits the player's clefs, range and difficulty.

import {
  Accidental,
  Clef,
  LETTERS,
  Letter,
  Note,
  SHARP_AFTER,
  Settings,
  clefWindow,
  enabledClefs,
  noteFromIndex,
  noteIndex,
  pianoRange,
  randomInt,
  semitone,
} from './music';

// A scale degree lasting one beat, or [degree, beats].
type Step = number | [degree: number, beats: number];

export interface Melody {
  id: string; // the title is the i18n key `melody.<id>`
  steps: Step[];
  beatMs: number; // length of one beat when the tune is played back
}

const BEAT_MS = 340;

export const MELODIES: Melody[] = [
  {
    id: 'ode',
    steps: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, [2, 1.5], [1, 0.5], [1, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'twinkle',
    steps: [0, 0, 4, 4, 5, 5, [4, 2], 3, 3, 2, 2, 1, 1, [0, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'jacques',
    steps: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, [4, 2], 2, 3, [4, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'mary',
    steps: [2, 1, 0, 1, 2, 2, [2, 2], 1, 1, [1, 2], 2, 4, [4, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'jingle',
    steps: [2, 2, [2, 2], 2, 2, [2, 2], 2, 4, [0, 1.5], [1, 0.5], [2, 3]],
    beatMs: BEAT_MS,
  },
  {
    id: 'saints',
    steps: [0, 2, 3, [4, 3], 0, 2, 3, [4, 3]],
    beatMs: BEAT_MS,
  },
  {
    id: 'london',
    steps: [[4, 1.5], [5, 0.5], 4, 3, 2, 3, [4, 2], 1, 2, [3, 2], 2, 3, [4, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'row',
    steps: [
      [0, 1.5],
      [0, 1.5],
      0,
      [1, 0.5],
      [2, 1.5],
      2,
      [1, 0.5],
      2,
      [3, 0.5],
      [4, 3],
    ],
    beatMs: BEAT_MS,
  },
  {
    id: 'oldmac',
    steps: [0, 0, 0, -3, -2, -2, [-3, 2], 2, 2, 1, 1, [0, 2]],
    beatMs: BEAT_MS,
  },
  {
    id: 'clair',
    steps: [0, 0, 0, 1, [2, 2], [1, 2], 0, 2, 1, 1, [0, 3]],
    beatMs: BEAT_MS,
  },
  {
    // Written in eighth notes, so the beat is shorter.
    id: 'spring',
    steps: [
      0,
      2,
      2,
      2,
      [1, 0.5],
      [0, 0.5],
      [4, 3],
      [4, 0.5],
      [3, 0.5],
      2,
      2,
      2,
      [1, 0.5],
      [0, 0.5],
      [4, 3],
    ],
    beatMs: 250,
  },
];

// --- keys ---

type Signature = Record<Letter, Accidental>;

// Semitones of each major-scale degree above the tonic.
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

// Major keys of up to four sharps or flats. None of them needs B#, Cb, E# or
// Fb, so every note has an ordinary key on the on-screen keyboard.
const TONICS: Note[] = [
  { letter: 'C', octave: 0 },
  { letter: 'G', octave: 0 },
  { letter: 'D', octave: 0 },
  { letter: 'A', octave: 0 },
  { letter: 'E', octave: 0 },
  { letter: 'F', octave: 0 },
  { letter: 'B', octave: 0, accidental: 'flat' },
  { letter: 'E', octave: 0, accidental: 'flat' },
  { letter: 'A', octave: 0, accidental: 'flat' },
];

// Which accidental each letter carries in the major key on `tonic`.
function signatureOf(tonic: Note): Signature {
  const tonicDegree = noteIndex(tonic) % 7;
  const tonicPitch = semitone(tonic);
  const sig = {} as Signature;
  MAJOR_STEPS.forEach((step, k) => {
    const letter = LETTERS[(tonicDegree + k) % 7];
    const natural = semitone({ letter, octave: 0 });
    const diff = (((tonicPitch + step - natural) % 12) + 12) % 12;
    sig[letter] = diff === 0 ? 'natural' : diff === 1 ? 'sharp' : 'flat';
  });
  return sig;
}

const KEYS = TONICS.map((tonic) => ({
  degree: noteIndex(tonic) % 7,
  signature: signatureOf(tonic),
}));

// --- placing a tune on the staff ---

// A tune placed in a key, octave and clef, ready to be played through.
export interface MelodyRun {
  melody: Melody;
  clef: Clef;
  notes: Note[];
  beats: number[]; // length of each note, in beats
}

const degreeOf = (step: Step): number =>
  typeof step === 'number' ? step : step[0];
const beatsOf = (step: Step): number =>
  typeof step === 'number' ? 1 : step[1];

// Every way the tune fits the settings: inside one enabled clef's range, with
// only the accidentals the difficulty allows, and every note on the keyboard.
function placements(melody: Melody, s: Settings): { clef: Clef; notes: Note[] }[] {
  const degrees = melody.steps.map(degreeOf);
  const low = Math.min(...degrees);
  const high = Math.max(...degrees);
  const clefs = enabledClefs(s);
  const keyboard = pianoRange(s);
  const found: { clef: Clef; notes: Note[] }[] = [];

  for (const clef of clefs) {
    const { lo, hi } = clefWindow(s, clef, clefs.length === 2);
    // `tonic` is the staff position of degree 0.
    for (let tonic = lo - low; tonic + high <= hi; tonic++) {
      for (const key of KEYS) {
        if (((tonic % 7) + 7) % 7 !== key.degree) continue;
        const notes: Note[] = [];
        for (const degree of degrees) {
          const index = tonic + degree;
          const natural = noteFromIndex(index);
          const accidental = key.signature[natural.letter];
          if (accidental === 'natural') {
            notes.push(natural);
            continue;
          }
          if (s.difficulty === 'easy') break;
          // The black key sits between this note and its neighbour, so the
          // neighbour has to be on the keyboard too.
          const below = accidental === 'sharp' ? index : index - 1;
          if (below < keyboard.min || below + 1 > keyboard.max) break;
          if (!SHARP_AFTER[noteFromIndex(below).letter]) break;
          notes.push({ ...natural, accidental });
        }
        if (notes.length === degrees.length) found.push({ clef, notes });
      }
    }
  }
  return found;
}

// A random tune that fits the settings, or null when none does (a very narrow
// range, say). `avoidId` is skipped when there is another tune to play.
export function pickMelody(
  s: Settings,
  avoidId: string | null = null
): MelodyRun | null {
  const options = MELODIES.map((melody) => ({
    melody,
    places: placements(melody, s),
  })).filter((o) => o.places.length > 0);
  if (options.length === 0) return null;

  const fresh = options.filter((o) => o.melody.id !== avoidId);
  const pool = fresh.length > 0 ? fresh : options;
  const { melody, places } = pool[randomInt(pool.length)];
  return {
    melody,
    ...places[randomInt(places.length)],
    beats: melody.steps.map(beatsOf),
  };
}
