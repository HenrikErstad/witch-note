import React from 'react';
import Svg, { Line, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import {
  Clef,
  Note,
  MIDDLE_LINE_NOTE,
  noteIndex,
} from '../music';
import { BASS_CLEF, FLAT, GLYPH_EM, SHARP, TREBLE_CLEF } from '../glyphs';
import { useTheme } from '../theme';

interface StaffContent {
  clef: Clef;
  note: Note;
  // A whole phrase to draw instead of the single note. A phrase too long for
  // the staff is split into pages, and the page holding `cursor` is shown.
  melody?: Note[];
  // Index of the melody note that the red bar stands in front of.
  cursor?: number | null;
  width: number;
  lineGap?: number; // distance between adjacent staff lines (one staff space)
}

const DEFAULT_LINE_GAP = 14;

const CLEF_X = 18;
const STAFF_MARGIN = 12;

// Melody spacing, in staff spaces.
const NOTE_RX = 0.66; // half the width of a notehead
const NOTE_RY = 0.52;
const CURSOR_GAP = 0.4; // from the cursor to the ink of its note
const SLOT_PAD = 0.3; // clear space on the left of the cursor
const SLOT_TRAIL = 0.1; // clear space on the right of the notehead
const ACCIDENTAL_GAP = 0.35; // between an accidental and its notehead
// A melody is shown this many notes at a time.
const NOTES_PER_PAGE = 4;

function accidentalGlyph(note: Note) {
  return note.accidental === 'sharp'
    ? SHARP
    : note.accidental === 'flat'
      ? FLAT
      : null;
}

// Where everything on the staff goes, in pixels from its top left corner.
function layoutStaff({
  clef,
  note,
  melody,
  cursor = null,
  width,
  lineGap: LINE_GAP = DEFAULT_LINE_GAP,
}: StaffContent) {
  const HEIGHT = LINE_GAP * 15; // room for the staff plus ledger lines / clef overflow
  const MIDDLE_LINE_Y = HEIGHT / 2;

  // Pixel y for a note, given its diatonic step offset from the clef's middle line.
  const yForOffset = (offset: number) => MIDDLE_LINE_Y - offset * (LINE_GAP / 2);
  const offsetOf = (n: Note) => noteIndex(n) - noteIndex(MIDDLE_LINE_NOTE[clef]);

  // SMuFL glyphs: 1 staff space = 0.25 em, so the em is 4 spaces.
  const glyphScale = (4 * LINE_GAP) / GLYPH_EM;
  const clefGlyph = clef === 'treble' ? TREBLE_CLEF : BASS_CLEF;

  const noteRx = LINE_GAP * NOTE_RX;
  const noteRy = LINE_GAP * NOTE_RY;

  // Where each visible note sits, and how tightly it is drawn.
  let placed: { note: Note; x: number; index: number }[];
  let pageLabel: string | null = null;

  // Width of the ink in front of a notehead's centre: half the head, plus the
  // accidental when there is one.
  const inkBefore = (n: Note) => {
    const acc = accidentalGlyph(n);
    return (
      noteRx +
      (acc ? LINE_GAP * ACCIDENTAL_GAP + acc.advance * glyphScale : 0)
    );
  };

  if (melody) {
    const left = CLEF_X + clefGlyph.advance * glyphScale + LINE_GAP * 0.4;
    const room = width - STAFF_MARGIN - LINE_GAP * 0.3 - left;
    // Every page has the same evenly spaced slots, so the notes keep their
    // places from page to page and a short last page fills from the left.
    const lead =
      LINE_GAP * (SLOT_PAD + CURSOR_GAP) + Math.max(...melody.map(inkBefore));
    const minSlot = lead + noteRx + LINE_GAP * SLOT_TRAIL;
    // Fewer notes to a page only when the staff is too narrow for all of them.
    const perPage = Math.max(
      1,
      Math.min(NOTES_PER_PAGE, Math.floor(room / minSlot))
    );
    const slot = room / perPage;
    const pageCount = Math.ceil(melody.length / perPage);
    const shown = Math.max(0, Math.min(cursor ?? 0, melody.length - 1));
    const pageIndex = Math.floor(shown / perPage);
    placed = melody
      .slice(pageIndex * perPage, (pageIndex + 1) * perPage)
      .map((n, k) => ({
        note: n,
        index: pageIndex * perPage + k,
        x: left + slot * k + (slot - minSlot) / 2 + lead,
      }));
    if (pageCount > 1) pageLabel = `${pageIndex + 1}/${pageCount}`;
  } else {
    placed = [{ note, index: 0, x: Math.max(width * 0.58, 160) }];
  }

  return {
    HEIGHT,
    MIDDLE_LINE_Y,
    yForOffset,
    offsetOf,
    glyphScale,
    clefGlyph,
    noteRx,
    noteRy,
    placed,
    pageLabel,
    inkBefore,
  };
}

// The centre of the note to play: the one at the cursor, or the single note.
export function playedNotePosition(content: StaffContent): {
  x: number;
  y: number;
} {
  const { placed, yForOffset, offsetOf } = layoutStaff(content);
  const at =
    placed.find((p) => p.index === (content.cursor ?? 0)) ?? placed[0];
  return { x: at.x, y: yForOffset(offsetOf(at.note)) };
}

export default function Staff(props: StaffContent) {
  const { clef, melody, cursor = null, width } = props;
  const LINE_GAP = props.lineGap ?? DEFAULT_LINE_GAP;
  const theme = useTheme();
  const ink = theme.colors.staffInk;
  const {
    HEIGHT,
    MIDDLE_LINE_Y,
    yForOffset,
    offsetOf,
    glyphScale,
    clefGlyph,
    noteRx,
    noteRy,
    placed,
    pageLabel,
    inkBefore,
  } = layoutStaff(props);
  const tight = melody != null;

  // The five staff lines (k = -2 .. 2, with 0 = middle line).
  const staffLines = [-2, -1, 0, 1, 2].map((k) => MIDDLE_LINE_Y + k * LINE_GAP);

  // Glyph baseline sits on a specific staff line.
  const clefBaselineY =
    clef === 'treble' ? MIDDLE_LINE_Y + LINE_GAP : MIDDLE_LINE_Y - LINE_GAP;

  // The cursor is as tall as the clef, and never shorter than the staff.
  const cursorNote =
    melody && cursor != null ? placed.find((p) => p.index === cursor) : null;
  const cursorTop = Math.min(
    clefBaselineY + clefGlyph.top * glyphScale,
    MIDDLE_LINE_Y - 2 * LINE_GAP
  );
  const cursorBottom = Math.max(
    clefBaselineY + clefGlyph.bottom * glyphScale,
    MIDDLE_LINE_Y + 2 * LINE_GAP
  );

  return (
    <Svg width={width} height={HEIGHT}>
      {/* staff lines */}
      {staffLines.map((y, i) => (
        <Line
          key={`s${i}`}
          x1={STAFF_MARGIN}
          y1={y}
          x2={width - STAFF_MARGIN}
          y2={y}
          stroke={ink}
          strokeWidth={1.4}
        />
      ))}

      {/* clef */}
      <Path
        d={clefGlyph.path}
        fill={ink}
        transform={`translate(${CLEF_X} ${clefBaselineY}) scale(${glyphScale})`}
      />

      {placed.map(({ note: n, x, index }) => {
        const offset = offsetOf(n);
        const y = yForOffset(offset);

        // Ledger lines above (offset >= 6) and below (offset <= -6) the staff.
        const ledgers: number[] = [];
        for (let o = 6; o <= offset; o += 2) ledgers.push(yForOffset(o));
        for (let o = -6; o >= offset; o -= 2) ledgers.push(yForOffset(o));
        // In a melody the ledger lines stay clear of the cursor.
        const ledgerHalf = noteRx + (tight ? LINE_GAP * 0.28 : 6);

        // Accidental glyph (sharp/flat) sits just left of the notehead,
        // vertically centred on it (SMuFL accidentals are registered on the
        // baseline centre).
        const accGlyph = accidentalGlyph(n);
        const accX = tight
          ? x - inkBefore(n)
          : x - noteRx - LINE_GAP * 0.5 - (accGlyph?.advance ?? 0) * glyphScale;

        return (
          <G key={`n${index}`}>
            {ledgers.map((ly, i) => (
              <Line
                key={`l${i}`}
                x1={x - ledgerHalf}
                y1={ly}
                x2={x + ledgerHalf}
                y2={ly}
                stroke={ink}
                strokeWidth={1.6}
              />
            ))}
            {accGlyph && (
              <Path
                d={accGlyph.path}
                fill={ink}
                transform={`translate(${accX} ${y}) scale(${glyphScale})`}
              />
            )}
            {/* notehead (slightly tilted oval) */}
            <G transform={`rotate(-18 ${x} ${y})`}>
              <Ellipse cx={x} cy={y} rx={noteRx} ry={noteRy} fill={ink} />
            </G>
          </G>
        );
      })}

      {/* cursor: a thin bar just in front of the note to play */}
      {cursorNote && (
        <Line
          x1={cursorNote.x - inkBefore(cursorNote.note) - LINE_GAP * CURSOR_GAP}
          y1={cursorTop}
          x2={cursorNote.x - inkBefore(cursorNote.note) - LINE_GAP * CURSOR_GAP}
          y2={cursorBottom}
          stroke={theme.colors.staffCursor}
          strokeWidth={1.5}
        />
      )}

      {pageLabel && (
        <SvgText
          x={width - STAFF_MARGIN - 2}
          y={LINE_GAP * 1.4}
          fontSize={Math.round(LINE_GAP * 0.85)}
          fontWeight="600"
          fill={ink}
          opacity={0.5}
          textAnchor="end"
        >
          {pageLabel}
        </SvgText>
      )}
    </Svg>
  );
}
