import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Staff, { playedNotePosition } from '../components/Staff';
import Piano, { Feedback } from '../components/Piano';
import Confetti from '../components/Confetti';
import Cauldron, {
  CAULDRON_ASPECT,
  toCauldron,
} from '../components/Cauldron';
import { CAULDRON_LINES, CauldronSim } from '../cauldron';
import {
  Settings,
  Note,
  Clef,
  samePitch,
  semitone,
  noteName,
  pitchClassName,
  nextRound,
  pianoRange,
} from '../music';
import { playSemitone } from '../sound';
import { useNotePlayback } from '../useNotePlayback';
import { WeakNotes, noteWeight, recordAnswer } from '../weakNotes';
import { loadPractice, savePractice } from '../storage';
import { MelodyRun, pickMelody } from '../melodies';
import { useT } from '../i18n';
import { pianoKeyHeight, practiceLayout } from '../layout';
import { useTheme } from '../theme';

interface Props {
  settings: Settings;
}

type RoundState = { id: number; clef: Clef; note: Note };

// How long the message and lit key for a correct answer stay up.
const CORRECT_MS = 850;
// Single notes answered correctly in a row before a tune is offered. One tune
// is played through, then it is back to single notes. The cauldron has one
// staff line for each of them.
const NOTES_PER_MELODY = CAULDRON_LINES;
// Playback of a finished tune: the pause before it, in which the last note falls
// into the cauldron and sets it off, the dark gap that
// separates two notes, and the time the last note is left to ring.
const REPLAY_LEAD_MS = 900;
const REPLAY_GAP_MS = 60;
const REPLAY_TAIL_MS = 500;
// How long the tune's name stays up when sound is off and nothing is played.
// The cauldron needs the time to boil over.
const REPLAY_SILENT_MS = 2600;
// Beating a best streak shorter than this is not worth confetti.
const MIN_CELEBRATED_STREAK = 5;
// Long enough for the slowest confetti piece to leave the screen.
const CONFETTI_MS = 4200;
const CARD_PADDING_TOP = 8;

export default function PracticeScreen({ settings }: Props) {
  const t = useT();
  const theme = useTheme();
  const c = theme.colors;
  const { width, height } = useWindowDimensions();
  const roundSeq = useRef(0);
  // How shaky each note is; shaky notes are drawn a little more often.
  const weak = useRef<WeakNotes>({});
  // The round whose first answer has already been counted towards `weak`.
  const scoredRound = useRef(0);
  // The tune the rounds are following and the note it has reached, if any.
  const melody = useRef<{ run: MelodyRun; pos: number } | null>(null);
  const lastMelodyId = useRef<string | null>(null);
  // Single notes answered correctly in a row since the last tune or miss.
  const singlesRun = useRef(0);
  function makeRound(): RoundState {
    roundSeq.current += 1;
    const id = roundSeq.current;
    const m = melody.current;
    if (m) return { id, clef: m.run.clef, note: m.run.notes[m.pos] };
    return {
      id,
      ...nextRound(settings, (clef, note) =>
        noteWeight(weak.current, clef, note)
      ),
    };
  }

  const [round, setRound] = useState<RoundState>(() => makeRound());
  const [feedback, setFeedback] = useState<Feedback>(null);
  // The note of the last correct answer, as written on the staff. The round
  // has moved on by the time its message shows.
  const [answered, setAnswered] = useState<Note | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  // The tune on the staff and the note the player has reached in it.
  const [progress, setProgress] = useState<{ run: MelodyRun; pos: number } | null>(
    null
  );
  // A finished tune being played back; `index` is the note sounding (-1 before
  // the first) and `lit` whether its key is lit.
  const [replay, setReplay] = useState<{
    run: MelodyRun;
    index: number;
    lit: boolean;
  } | null>(null);
  // Mirrors of the streak state, readable from timers and async callbacks.
  const streakRef = useRef(0);
  const bestStreak = useRef(0);
  // The record this run of correct answers set out to beat, and whether the
  // run has already been celebrated for beating it.
  const bestAtRunStart = useRef(0);
  const celebrated = useRef(false);
  // Key of the confetti burst on screen, or null when there is none.
  const [confetti, setConfetti] = useState<number | null>(null);
  const confettiSeq = useRef(0);
  const confettiTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didMount = useRef(false);
  const [cauldron] = useState(() => new CauldronSim());
  // Tops of the staff card and the cauldron below it, in the same container.
  const cardTop = useRef(0);
  const cauldronTop = useRef(0);

  // Re-roll whenever the settings change (clefs toggled / range adjusted).
  // Skip the first run: the initial round is already set by useState above,
  // so re-rolling here would replace it and play the note twice.
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    // The tune in progress may no longer fit the new range or difficulty.
    melody.current = null;
    showNextRound();
    cauldron.send({
      kind: 'settle',
      level: melody.current ? CAULDRON_LINES : singlesRun.current,
    });
  }, [settings]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (confettiTimer.current) clearTimeout(confettiTimer.current);
  }, []);

  useEffect(() => {
    loadPractice().then((saved) => {
      // Anything answered before the load finished wins over the saved value.
      weak.current = { ...saved.weak, ...weak.current };
      if (saved.bestStreak > bestStreak.current) {
        bestStreak.current = saved.bestStreak;
        setBest(saved.bestStreak);
      }
      bestAtRunStart.current = Math.max(
        bestAtRunStart.current,
        saved.bestStreak
      );
    });
  }, []);

  function celebrate() {
    if (confettiTimer.current) clearTimeout(confettiTimer.current);
    confettiSeq.current += 1;
    setConfetti(confettiSeq.current);
    // Unmount the overlay once every piece has fallen.
    confettiTimer.current = setTimeout(() => setConfetti(null), CONFETTI_MS);
  }

  // Show the next round: a single note, the next note of the tune in progress,
  // or the start of a tune once enough single notes have been answered.
  // `keepFeedback` leaves the message for the answer just given on screen.
  function showNextRound(keepFeedback = false) {
    if (!melody.current && singlesRun.current >= NOTES_PER_MELODY) {
      const run = pickMelody(settings, lastMelodyId.current);
      if (run) {
        singlesRun.current = 0;
        melody.current = { run, pos: 0 };
        lastMelodyId.current = run.melody.id;
      }
    }
    const m = melody.current;
    setProgress(m ? { run: m.run, pos: m.pos } : null);
    setReplay(null);
    if (!keepFeedback) setFeedback(null);
    setRound(makeRound());
  }

  // Move on after a correct answer: the next note, or, when that was the last
  // note of a tune, the tune played back as the reward. Returns whether the
  // playback started.
  function afterCorrect(): boolean {
    const m = melody.current;
    if (m && m.pos + 1 >= m.run.notes.length) {
      melody.current = null;
      playBack(m.run);
      return true;
    }
    if (m) m.pos += 1;
    showNextRound(true);
    return false;
  }

  // The tune is over: the pot is empty again and the single notes resume.
  function endPlayback() {
    cauldron.send({ kind: 'settle', level: 0 });
    showNextRound();
  }

  // Name the finished tune and play it through in rhythm, lighting each key.
  function playBack(run: MelodyRun) {
    setFeedback(null);
    setProgress(null);
    setReplay({ run, index: -1, lit: false });
    if (!settings.sound) {
      timer.current = setTimeout(endPlayback, REPLAY_SILENT_MS);
      return;
    }
    const sound = (i: number) => {
      if (i >= run.notes.length) {
        endPlayback();
        return;
      }
      setReplay({ run, index: i, lit: true });
      playSemitone(semitone(run.notes[i]));
      cauldron.send({ kind: 'beat' });
      const length = run.beats[i] * run.melody.beatMs;
      // Dim the key just before the next note so a repeated note pulses.
      timer.current = setTimeout(() => {
        setReplay({ run, index: i, lit: false });
        const tail = i === run.notes.length - 1 ? REPLAY_TAIL_MS : 0;
        timer.current = setTimeout(() => sound(i + 1), REPLAY_GAP_MS + tail);
      }, length - REPLAY_GAP_MS);
    };
    timer.current = setTimeout(() => sound(0), REPLAY_LEAD_MS);
  }

  useNotePlayback(round.note, settings.sound, round.id);

  // Only the playback of a finished tune holds the keys; a correct answer
  // moves straight on, so the next note can be answered at once.
  const locked = replay !== null;

  // Drop the note just answered off the staff and into the cauldron.
  function feedCauldron() {
    const m = melody.current;
    let from: { x: number; y: number } | undefined;
    if (layout.cauldron?.place === 'below') {
      const at = playedNotePosition({
        clef: round.clef,
        note: round.note,
        melody: m?.run.notes,
        cursor: m?.pos,
        width: staffWidth,
        lineGap,
      });
      from = toCauldron(
        at.x - staffWidth / 2,
        cardTop.current + CARD_PADDING_TOP + at.y - cauldronTop.current,
        layout.cauldron.height
      );
    }
    if (!m) {
      cauldron.send({ kind: 'note', level: singlesRun.current, ...from });
    } else if (m.pos + 1 >= m.run.notes.length) {
      cauldron.send({ kind: 'boil', ...from });
    } else {
      const swell = (m.pos + 1) / m.run.notes.length;
      cauldron.send({ kind: 'swell', swell, ...from });
    }
  }

  function handlePress(note: Note) {
    if (locked) return;
    if (timer.current) clearTimeout(timer.current);
    const correct = samePitch(note, round.note);
    // Only the first answer says whether the note was known; the retries
    // after a miss do not count.
    let dirty = false;
    if (scoredRound.current !== round.id) {
      scoredRound.current = round.id;
      const next = recordAnswer(weak.current, round.clef, round.note, correct);
      if (next !== weak.current) {
        weak.current = next;
        dirty = true;
      }
    }
    if (correct) {
      const run = streakRef.current + 1;
      streakRef.current = run;
      if (!melody.current) singlesRun.current += 1;
      feedCauldron();
      setFeedback({ note, kind: 'correct' });
      setAnswered(round.note);
      setStreak(run);
      if (run > bestStreak.current) {
        bestStreak.current = run;
        setBest(run);
        dirty = true;
        // One burst per run, and none while there is no real record to beat.
        if (
          !celebrated.current &&
          bestAtRunStart.current > 0 &&
          run >= MIN_CELEBRATED_STREAK
        ) {
          celebrated.current = true;
          celebrate();
        }
      }
      // The next note is up already; the message for this one lingers until
      // it times out or the next answer replaces it.
      if (!afterCorrect()) {
        timer.current = setTimeout(() => setFeedback(null), CORRECT_MS);
      }
    } else {
      // A miss ends the streak, and the tune with it: back to single notes.
      melody.current = null;
      setProgress(null);
      streakRef.current = 0;
      singlesRun.current = 0;
      bestAtRunStart.current = bestStreak.current;
      celebrated.current = false;
      cauldron.send({ kind: 'miss' });
      setFeedback({ note, kind: 'wrong' });
      setStreak(0);
      timer.current = setTimeout(() => setFeedback(null), 650);
    }
    if (dirty) {
      savePractice({ bestStreak: bestStreak.current, weak: weak.current });
    }
  }

  const insets = useSafeAreaInsets();
  const keyHeight = pianoKeyHeight(height);
  const layout = practiceLayout(
    width - insets.left - insets.right,
    height - insets.top - insets.bottom,
    keyHeight,
    settings.sound,
    CAULDRON_ASPECT
  );
  const { lineGap } = layout;
  const staffWidth = Math.max(layout.columnWidth - 64, 220);

  // A tune is drawn whole, with a cursor in front of the note to play; during
  // playback the cursor and the keyboard follow the tune.
  const replayNote =
    replay && replay.index >= 0 ? replay.run.notes[replay.index] : null;
  const shownMelody = replay ? replay.run.notes : progress?.run.notes;
  const shownCursor = replay
    ? replay.index >= 0
      ? replay.index
      : null
    : (progress?.pos ?? null);
  const shownClef = replay ? replay.run.clef : round.clef;
  const shownNote = replayNote ?? round.note;
  const shownFeedback: Feedback = replay
    ? replayNote && replay.lit
      ? { note: replayNote, kind: 'correct' }
      : null
    : feedback;

  // Empty between messages; the banner keeps its height so nothing moves.
  let banner = '';
  let bannerColor = c.textMuted;
  if (replay) {
    banner = `♪ ${t(`melody.${replay.run.melody.id}`)}`;
    bannerColor = c.primary;
  } else if (progress && !feedback) {
    banner = t('practice.melody', {
      i: progress.pos + 1,
      n: progress.run.notes.length,
    });
    bannerColor = c.primary;
  } else if (feedback?.kind === 'correct') {
    banner = t('practice.correct', {
      note: noteName(answered ?? round.note, settings.germanNotation),
    });
    bannerColor = c.success;
  } else if (feedback?.kind === 'wrong') {
    banner = t('practice.wrong', {
      note: pitchClassName(feedback.note, settings.germanNotation),
    });
    bannerColor = c.danger;
  }

  return (
    <View style={styles.scroll}>
    <ScrollView
      style={[styles.scroll, { backgroundColor: c.background }]}
      contentContainerStyle={styles.root}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topArea}>
      <View style={[styles.top, { width: layout.columnWidth }]}>
        <Text style={[styles.clefLabel, { color: c.textMuted }]}>
          {t(shownClef === 'treble' ? 'clef.trebleFull' : 'clef.bassFull')}
        </Text>

        <View
          style={[
            styles.card,
            { backgroundColor: c.staffCard, shadowColor: c.shadow },
          ]}
          onLayout={(e) => {
            cardTop.current = e.nativeEvent.layout.y;
          }}
        >
          <Staff
            clef={shownClef}
            note={shownNote}
            melody={shownMelody}
            cursor={shownCursor}
            width={staffWidth}
            lineGap={lineGap}
          />
        </View>

        <Text style={[styles.banner, { color: bannerColor }]}>{banner}</Text>

        {settings.sound && (
          <Pressable
            onPress={() => playSemitone(semitone(round.note))}
            disabled={replay !== null}
            style={[styles.hearBtn, { backgroundColor: c.primaryMuted }]}
            hitSlop={8}
          >
            <Text style={[styles.hearBtnText, { color: c.primary }]}>
              {t('practice.hear')}
            </Text>
          </Pressable>
        )}

        {layout.cauldron?.place === 'below' ? (
          <View
            style={styles.cauldronRow}
            onLayout={(e) => {
              cauldronTop.current = e.nativeEvent.layout.y;
            }}
          >
            <Score label={t('practice.streak')} value={streak} />
            <Score label={t('practice.best')} value={best} right />
            <Cauldron sim={cauldron} height={layout.cauldron.height} />
          </View>
        ) : (
          <View style={styles.scoreRow}>
            <Text style={[styles.scoreText, { color: c.textSecondary }]}>
              {t('practice.streak')}: {streak}
            </Text>
            <Text style={[styles.scoreText, { color: c.textSecondary }]}>
              {t('practice.best')}: {best}
            </Text>
          </View>
        )}
      </View>
      {layout.cauldron?.place === 'beside' && (
        <Cauldron sim={cauldron} height={layout.cauldron.height} />
      )}
      </View>

      <View style={styles.pianoWrap}>
        <Piano
          minIndex={pianoRange(settings).min}
          maxIndex={pianoRange(settings).max}
          onPressKey={handlePress}
          feedback={shownFeedback}
          disabled={locked}
          showLabels={!settings.hardcore}
          blackKeysActive={settings.difficulty !== 'easy'}
          enharmonicWhites={settings.difficulty === 'expert'}
          accidentalStyle={shownNote.accidental === 'flat' ? 'flat' : 'sharp'}
          german={settings.germanNotation}
          keyHeight={keyHeight}
        />
      </View>
    </ScrollView>
    {confetti !== null && <Confetti key={confetti} />}
    </View>
  );
}

// A score in one of the cauldron's upper corners.
function Score({
  label,
  value,
  right = false,
}: {
  label: string;
  value: number;
  right?: boolean;
}) {
  const c = useTheme().colors;
  return (
    <View style={[styles.score, right ? styles.scoreRight : styles.scoreLeft]}>
      <Text style={[styles.scoreLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.scoreValue, { color: c.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  root: {
    flexGrow: 1,
    paddingVertical: 8,
  },
  topArea: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  top: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  clefLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8e8e93',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: CARD_PADDING_TOP,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  banner: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    height: 24,
  },
  hearBtn: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#eef2ff',
  },
  hearBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007aff',
  },
  scoreRow: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 12,
  },
  scoreText: {
    fontSize: 15,
    color: '#3a3a3c',
    fontWeight: '500',
  },
  cauldronRow: {
    width: '100%',
    alignItems: 'center',
  },
  score: {
    position: 'absolute',
    top: 16,
  },
  scoreLeft: {
    left: 0,
    alignItems: 'flex-start',
  },
  scoreRight: {
    right: 0,
    alignItems: 'flex-end',
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  scoreValue: {
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pianoWrap: {
    paddingBottom: 24,
  },
});
