import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import Staff from '../components/Staff';
import Piano, { Feedback } from '../components/Piano';
import Confetti from '../components/Confetti';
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
import { useT } from '../i18n';
import { PHONE_CONTENT_WIDTH, pianoKeyHeight, staffLineGap } from '../layout';
import { useTheme } from '../theme';

interface Props {
  settings: Settings;
}

type RoundState = { id: number; clef: Clef; note: Note };

// Beating a best streak shorter than this is not worth confetti.
const MIN_CELEBRATED_STREAK = 5;
// Long enough for the slowest confetti piece to leave the screen.
const CONFETTI_MS = 4200;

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
  function makeRound(): RoundState {
    roundSeq.current += 1;
    return {
      id: roundSeq.current,
      ...nextRound(settings, (clef, note) =>
        noteWeight(weak.current, clef, note)
      ),
    };
  }

  const [round, setRound] = useState<RoundState>(() => makeRound());
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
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

  // Re-roll whenever the settings change (clefs toggled / range adjusted).
  // Skip the first run: the initial round is already set by useState above,
  // so re-rolling here would replace it and play the note twice.
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    setFeedback(null);
    setRound(makeRound());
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

  useNotePlayback(round.note, settings.sound, round.id);

  const locked = feedback?.kind === 'correct';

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
      setFeedback({ note, kind: 'correct' });
      setScore((s) => s + 1);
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
      timer.current = setTimeout(() => {
        setFeedback(null);
        setRound(makeRound());
      }, 850);
    } else {
      streakRef.current = 0;
      bestAtRunStart.current = bestStreak.current;
      celebrated.current = false;
      setFeedback({ note, kind: 'wrong' });
      setStreak(0);
      timer.current = setTimeout(() => setFeedback(null), 650);
    }
    if (dirty) {
      savePractice({ bestStreak: bestStreak.current, weak: weak.current });
    }
  }

  const contentWidth = Math.min(width, PHONE_CONTENT_WIDTH);
  const staffWidth = Math.max(contentWidth - 64, 220);
  const lineGap = staffLineGap(width, height);
  const keyHeight = pianoKeyHeight(height);

  let banner = t('practice.prompt');
  let bannerColor = c.textMuted;
  if (feedback?.kind === 'correct') {
    banner = t('practice.correct', {
      note: noteName(round.note, settings.germanNotation),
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
      <View style={styles.top}>
        <Text style={[styles.clefLabel, { color: c.textMuted }]}>
          {t(round.clef === 'treble' ? 'clef.trebleFull' : 'clef.bassFull')}
        </Text>

        <View
          style={[
            styles.card,
            { backgroundColor: c.staffCard, shadowColor: c.shadow },
          ]}
        >
          <Staff
            clef={round.clef}
            note={round.note}
            width={staffWidth}
            lineGap={lineGap}
          />
        </View>

        <Text style={[styles.banner, { color: bannerColor }]}>{banner}</Text>

        {settings.sound && (
          <Pressable
            onPress={() => playSemitone(semitone(round.note))}
            style={[styles.hearBtn, { backgroundColor: c.primaryMuted }]}
            hitSlop={8}
          >
            <Text style={[styles.hearBtnText, { color: c.primary }]}>
              {t('practice.hear')}
            </Text>
          </Pressable>
        )}

        <View style={styles.scoreRow}>
          <Text style={[styles.scoreText, { color: c.textSecondary }]}>
            {t('practice.score', { n: score })}
          </Text>
          <Text style={[styles.scoreText, { color: c.textSecondary }]}>
            {t('practice.streak', { n: streak })}
          </Text>
          <Text style={[styles.scoreText, { color: c.textSecondary }]}>
            {t('practice.best', { n: best })}
          </Text>
        </View>
      </View>
      </View>

      <View style={styles.pianoWrap}>
        <Piano
          minIndex={pianoRange(settings).min}
          maxIndex={pianoRange(settings).max}
          onPressKey={handlePress}
          feedback={feedback}
          disabled={locked}
          showLabels={!settings.hardcore}
          blackKeysActive={settings.difficulty !== 'easy'}
          enharmonicWhites={settings.difficulty === 'expert'}
          accidentalStyle={round.note.accidental === 'flat' ? 'flat' : 'sharp'}
          german={settings.germanNotation}
          keyHeight={keyHeight}
        />
      </View>
    </ScrollView>
    {confetti !== null && <Confetti key={confetti} />}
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
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  top: {
    paddingHorizontal: 16,
    alignItems: 'center',
    width: '100%',
    maxWidth: PHONE_CONTENT_WIDTH,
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
    paddingVertical: 8,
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
  pianoWrap: {
    paddingBottom: 24,
  },
});
