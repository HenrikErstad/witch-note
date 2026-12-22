import React, { createContext, useContext } from 'react';
import * as Localization from 'expo-localization';

export type Lang = 'en' | 'nb';
export type LangSetting = 'system' | Lang;

type Dict = Record<string, string>;
type Params = Record<string, string | number>;

const en: Dict = {
  'app.name': 'Witch Note',
  'header.back': 'Back',
  'header.settings': 'Settings',
  'header.menu': 'Open menu',
  'title.practice': 'No time limit',
  'title.challenge': 'Timed',
  'title.battle': 'Multiplayer',
  'title.settings': 'Settings',

  'mode.practice': 'No time limit',
  'mode.practiceSub': 'Identify notes at your own pace',
  'mode.challenge': 'Timed',
  'mode.challengeSub': 'How many can you get before the time is up?',
  'mode.battle': 'Multiplayer',
  'mode.battleSub': 'Take turns against the clock',

  'menu.title': 'Game modes',
  'menu.close': 'Close menu',
  'menu.current': 'Current mode',
  'menu.settingsSub': 'Clefs, difficulty, sound, language',

  'challenge.intro': 'Name as many notes as you can in {s} seconds.',
  'challenge.difficultyHint': 'Difficulty is changed in Settings (in the ☰ menu).',
  'challenge.best': 'Best ({level}): {score} pts · {correct} notes · {accuracy}%',
  'challenge.noRecord': 'No record on {level} yet — set one!',
  'challenge.start': 'Start challenge',
  'challenge.thisRun': 'This run',
  'challenge.previousBest': 'Previous best',
  'challenge.newRecord': 'New record!',
  'challenge.none': '—',
  'challenge.history': 'Last {n} runs',

  'clef.trebleFull': 'Treble clef',
  'clef.bassFull': 'Bass clef',

  'practice.prompt': 'Which note is this?',
  'practice.correct': 'Correct — {note}',
  'practice.wrong': "That's {note} — try again",
  'practice.hear': '♪ Hear note',
  'practice.score': 'Score: {n}',
  'practice.streak': 'Streak: {n}',
  'practice.best': 'Best: {n}',
  'practice.melody': '♪ Melody — note {i} of {n}',

  'melody.ode': 'Ode to Joy',
  'melody.twinkle': 'Twinkle, Twinkle, Little Star',
  'melody.jacques': 'Frère Jacques',
  'melody.mary': 'Mary Had a Little Lamb',
  'melody.jingle': 'Jingle Bells',
  'melody.saints': 'When the Saints Go Marching In',
  'melody.london': 'London Bridge Is Falling Down',
  'melody.row': 'Row, Row, Row Your Boat',
  'melody.oldmac': 'Old MacDonald Had a Farm',
  'melody.clair': 'Au clair de la lune',
  'melody.spring': 'Spring (Vivaldi)',

  'battle.players': 'How many players?',
  'battle.setupNote':
    'Each player gets {s} seconds to name as many notes as they can. Scores are revealed at the end.',
  'battle.start': 'Start battle',
  'battle.player': 'Player {n}',
  'battle.getReady': 'Get ready!',
  'battle.readyNote':
    "Pass the device to player {n}. You'll have {s} seconds once you tap start.",
  'battle.startTurn': 'Start turn',
  'battle.results': 'Results',
  'battle.notesCorrect': 'notes correct',
  'battle.accuracy': 'accuracy',
  'battle.score': 'Score',
  'battle.playAgain': 'Play again',

  'settings.enabled': 'Enabled',
  'settings.lowest': 'Lowest note',
  'settings.highest': 'Highest note',
  'settings.rangeHint':
    'Each clef draws notes within its own range (capped to two ledger lines beyond the staff). At least one clef must stay on.',
  'settings.difficulty': 'Difficulty',
  'settings.notes': 'Notes',
  'settings.hardcore': 'Hardcore mode',
  'settings.difficultyHint':
    'Easy: naturals only. Intermediate: adds sharps & flats. Expert: also adds B♯, C♭, E♯, F♭. Hardcore hides the note names on the keys.',
  'settings.sound': 'Sound',
  'settings.playSound': 'Play note sound',
  'settings.soundHint':
    'Plays the pitch when a new note appears, and shows a "Hear note" button.',
  'settings.appearance': 'Appearance',
  'settings.colorMode': 'Color mode',
  'settings.colorModeHint': 'System follows your device light or dark mode.',
  'settings.orientation': 'Orientation',
  'settings.rotation': 'Screen rotation',
  'settings.rotationHint':
    'Portrait and Landscape lock the screen; Auto follows how you tilt the device.',
  'settings.language': 'Language',
  'settings.germanNotation': 'Use H instead of B',
  'settings.germanNotationHint':
    'Names the B-natural note "H" and B-flat "B", as in the Norwegian/German tradition.',
  'settings.version': 'Version {v}',
  'settings.unlockTitle': 'Reveal stats?',
  'settings.unlockMessage': 'Show the hidden stats button?',
  'settings.unlockConfirm': 'Show',
  'settings.stats': 'Stats',
  'settings.statsHint': 'Lifetime challenge bests per difficulty (score · correct/total · accuracy).',
  'settings.statsEmpty': 'No challenge runs recorded yet.',
  'settings.statsTotal': 'Total runs',
  'settings.resetStats': 'Reset stats',
  'settings.resetTitle': 'Reset stats?',
  'settings.resetMessage': 'This permanently deletes all challenge bests and history.',
  'settings.resetConfirm': 'Reset',
  'common.cancel': 'Cancel',

  'difficulty.easy': 'Easy',
  'difficulty.intermediate': 'Interm.',
  'difficulty.expert': 'Expert',

  'rotation.portrait': 'Portrait',
  'rotation.landscape': 'Landscape',
  'rotation.auto': 'Auto',

  'colorMode.system': 'System',
  'colorMode.light': 'Light',
  'colorMode.dark': 'Dark',

  'language.system': 'System',
  'language.en': 'English',
  'language.nb': 'Norsk',
};

const nb: Dict = {
  'app.name': 'Witch Note',
  'header.back': 'Tilbake',
  'header.settings': 'Innstillinger',
  'header.menu': 'Åpne meny',
  'title.practice': 'Uten klokke',
  'title.challenge': 'Med klokke',
  'title.battle': 'Flerspiller',
  'title.settings': 'Innstillinger',

  'mode.practice': 'Uten klokke',
  'mode.practiceSub': 'Gjenkjenn noter i ditt eget tempo',
  'mode.challenge': 'Med klokke',
  'mode.challengeSub': 'Hvor mange klarer du før tiden er ute?',
  'mode.battle': 'Flerspiller',
  'mode.battleSub': 'Kjemp mot hverandre på tid',

  'menu.title': 'Spillmoduser',
  'menu.close': 'Lukk meny',
  'menu.current': 'Valgt modus',
  'menu.settingsSub': 'Nøkler, vanskelighetsgrad, lyd, språk',

  'challenge.intro': 'Navngi så mange noter som mulig på {s} sekunder.',
  'challenge.difficultyHint': 'Vanskelighetsgrad endres i Innstillinger (i ☰-menyen).',
  'challenge.best': 'Rekord ({level}): {score} poeng · {correct} noter · {accuracy}%',
  'challenge.noRecord': 'Ingen rekord på {level} ennå — sett en!',
  'challenge.start': 'Start utfordring',
  'challenge.thisRun': 'Denne runden',
  'challenge.previousBest': 'Forrige rekord',
  'challenge.newRecord': 'Ny rekord!',
  'challenge.none': '—',
  'challenge.history': 'Siste {n} runder',

  'clef.trebleFull': 'G-nøkkel',
  'clef.bassFull': 'F-nøkkel',

  'practice.prompt': 'Hvilken note er dette?',
  'practice.correct': 'Riktig — {note}',
  'practice.wrong': 'Det er {note} — prøv igjen',
  'practice.hear': '♪ Hør note',
  'practice.score': 'Poeng: {n}',
  'practice.streak': 'Rekke: {n}',
  'practice.best': 'Rekord: {n}',
  'practice.melody': '♪ Melodi — note {i} av {n}',

  'melody.ode': 'Ode til gleden',
  'melody.twinkle': 'Blinke, blinke, stjernelill',
  'melody.jacques': 'Fader Jakob',
  'melody.mary': 'Mary hadde et lite lam',
  'melody.jingle': 'Bjelleklang',
  'melody.row': 'Ro, ro, ro din båt',
  'melody.oldmac': 'Per Olsen hadde en bondegård',
  'melody.spring': 'Våren (Vivaldi)',

  'battle.players': 'Hvor mange spillere?',
  'battle.setupNote':
    'Hver spiller får {s} sekunder på å navngi så mange noter som mulig. Resultatene vises til slutt.',
  'battle.start': 'Start kamp',
  'battle.player': 'Spiller {n}',
  'battle.getReady': 'Gjør deg klar!',
  'battle.readyNote':
    'Gi enheten til spiller {n}. Du får {s} sekunder når du trykker start.',
  'battle.startTurn': 'Start tur',
  'battle.results': 'Resultater',
  'battle.notesCorrect': 'riktige noter',
  'battle.accuracy': 'treffsikkerhet',
  'battle.score': 'Poeng',
  'battle.playAgain': 'Spill igjen',

  'settings.enabled': 'På',
  'settings.lowest': 'Laveste note',
  'settings.highest': 'Høyeste note',
  'settings.rangeHint':
    'Hver nøkkel henter noter innenfor sitt eget område (begrenset til to hjelpelinjer utenfor notesystemet). Minst én nøkkel må være på.',
  'settings.difficulty': 'Vanskelighetsgrad',
  'settings.notes': 'Noter',
  'settings.hardcore': 'Hardcore-modus',
  'settings.difficultyHint':
    'Lett: kun stamtoner. Middels: legger til kryss og b. Ekspert: legger også til B♯, C♭, E♯, F♭. Hardcore skjuler notenavnene på tangentene.',
  'settings.sound': 'Lyd',
  'settings.playSound': 'Spill notelyd',
  'settings.soundHint':
    'Spiller tonen når en ny note vises, og viser en «Hør note»-knapp.',
  'settings.appearance': 'Utseende',
  'settings.colorMode': 'Fargemodus',
  'settings.colorModeHint': 'System følger lys eller mørk modus på enheten.',
  'settings.orientation': 'Skjermretning',
  'settings.rotation': 'Skjermrotasjon',
  'settings.rotationHint':
    'Stående og Liggende låser skjermen; Auto følger hvordan du vrir enheten.',
  'settings.language': 'Språk',
  'settings.germanNotation': 'Bruk H i stedet for B',
  'settings.germanNotationHint':
    'Kaller noten B for «H» og B-en (bb) for «B», slik som i norsk/tysk tradisjon.',
  'settings.version': 'Versjon {v}',
  'settings.unlockTitle': 'Vis statistikk?',
  'settings.unlockMessage': 'Vil du vise den skjulte statistikk-knappen?',
  'settings.unlockConfirm': 'Vis',
  'settings.stats': 'Statistikk',
  'settings.statsHint': 'Beste utfordringer per vanskelighetsgrad (poeng · riktige/totalt · treffsikkerhet).',
  'settings.statsEmpty': 'Ingen utfordringer registrert ennå.',
  'settings.statsTotal': 'Totalt antall forsøk',
  'settings.resetStats': 'Nullstill statistikk',
  'settings.resetTitle': 'Nullstille statistikk?',
  'settings.resetMessage': 'Dette sletter all utfordringsstatistikk og historikk permanent.',
  'settings.resetConfirm': 'Nullstill',
  'common.cancel': 'Avbryt',

  'difficulty.easy': 'Lett',
  'difficulty.intermediate': 'Middels',
  'difficulty.expert': 'Ekspert',

  'rotation.portrait': 'Stående',
  'rotation.landscape': 'Liggende',
  'rotation.auto': 'Auto',

  'colorMode.system': 'System',
  'colorMode.light': 'Lys',
  'colorMode.dark': 'Mørk',

  'language.system': 'System',
  'language.en': 'English',
  'language.nb': 'Norsk',
};

const DICTS: Record<Lang, Dict> = { en, nb };

// Resolve the effective language from the setting, falling back to the device.
export function resolveLang(setting: LangSetting): Lang {
  if (setting === 'en' || setting === 'nb') return setting;
  const code = Localization.getLocales()[0]?.languageCode ?? 'en';
  return code === 'nb' || code === 'nn' || code === 'no' ? 'nb' : 'en';
}

export function translate(lang: Lang, key: string, params?: Params): string {
  let s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      s = s.replace(`{${k}}`, String(v));
    }
  }
  return s;
}

export type T = (key: string, params?: Params) => string;

const LangContext = createContext<Lang>('en');
export const LangProvider = LangContext.Provider;

export function useT(): T {
  const lang = useContext(LangContext);
  return (key, params) => translate(lang, key, params);
}
