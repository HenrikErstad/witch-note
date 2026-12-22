import {
  createAudioPlayer,
  setAudioModeAsync,
  AudioPlayer,
} from 'expo-audio';
import { TONES, TONE_SEMITONES } from './tones';

// One player per pitch, created the first time that pitch is played and then
// kept. Using exact-pitch files avoids playback-rate timing races where a note
// can briefly start at the wrong pitch.
type Voice = {
  player: AudioPlayer;
  rewound: Promise<void>; // settles once the player is back at the start
};

const voices: Record<number, Voice> = {};
// The only voice that can be away from its start position.
let lastVoice: Voice | null = null;
let audioMode: Promise<void> | null = null;
let playbackChain: Promise<void> = Promise.resolve();
let playbackRequest = 0;
const MIN_ST = Math.min(...TONE_SEMITONES);
const MAX_ST = Math.max(...TONE_SEMITONES);

export function initSound(): Promise<void> {
  audioMode ??= setAudioModeAsync({ playsInSilentMode: true }).catch(() => {
    // non-fatal
  });
  return audioMode;
}

function voiceFor(pitch: number): Voice {
  let voice = voices[pitch];
  if (!voice) {
    const player = createAudioPlayer(TONES[pitch]);
    player.shouldCorrectPitch = false;
    voice = { player, rewound: Promise.resolve() };
    voices[pitch] = voice;
  }
  return voice;
}

function stopLastVoice(): void {
  if (!lastVoice) return;
  const voice = lastVoice;
  lastVoice = null;
  voice.player.pause();
  voice.rewound = voice.player.seekTo(0, 0, 0).catch(() => {
    // ignore transient playback errors
  });
}

async function playSemitoneQueued(st: number, request: number): Promise<void> {
  // Wait for the audio mode, so a note requested during startup still plays.
  await initSound();
  if (playbackRequest !== request) return;

  const pitch = Math.max(MIN_ST, Math.min(MAX_ST, st));
  try {
    stopLastVoice();
    const voice = voiceFor(pitch);
    // Only a repeat of a recently stopped pitch has anything to wait for.
    await voice.rewound;
    if (playbackRequest !== request) return;
    lastVoice = voice;
    voice.player.play();
  } catch {
    // ignore transient playback errors
  }
}

// Play the given chromatic pitch (semitone, MIDI-like: C4 = 48).
export function playSemitone(st: number): void {
  const request = ++playbackRequest;
  playbackChain = playbackChain.then(() => playSemitoneQueued(st, request));
}
