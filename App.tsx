import React, { useEffect, useState } from 'react';
import {
  AppState,
  Appearance,
  Platform,
  View,
  Text,
  Pressable,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as NavigationBar from 'expo-navigation-bar';

import { Settings } from './src/music';
import { loadSettings, saveSettings } from './src/storage';
import { initSound } from './src/sound';
import { LangProvider, resolveLang, translate } from './src/i18n';
import { ThemeProvider, THEMES, resolveColorMode } from './src/theme';
import { MAX_CONTENT_WIDTH } from './src/layout';
import { MenuIcon } from './src/components/Icons';
import ModeMenu, { GameMode } from './src/components/ModeMenu';
import PracticeScreen from './src/screens/PracticeScreen';
import ChallengeScreen from './src/screens/ChallengeScreen';
import BattleScreen from './src/screens/BattleScreen';
import SettingsScreen from './src/screens/SettingsScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Fade the splash out (rather than cutting) once the app is ready.
SplashScreen.setOptions({ fade: true, duration: 300 });

type Screen = GameMode | 'settings';

const TITLE_KEY: Record<Screen, string> = {
  practice: 'title.practice',
  challenge: 'title.challenge',
  battle: 'title.battle',
  settings: 'title.settings',
};

export default function App() {
  const systemColorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    Bravura: require('./assets/Bravura.otf'),
  });
  const [settings, setSettings] = useState<Settings | null>(null);
  // The app opens straight into practice; other modes are in the menu.
  const [screen, setScreen] = useState<Screen>('practice');
  // The mode to return to when leaving Settings.
  const [settingsFrom, setSettingsFrom] = useState<GameMode>('practice');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
    initSound();
  }, []);

  // Android: run fullscreen (the status bar is hidden by <StatusBar hidden />).
  // Hide the system navigation bar; a swipe from the bottom edge shows it
  // briefly. Hide it again whenever the app returns to the foreground, since
  // Android can restore it while the app is away.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const hide = () => {
      NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    };
    hide();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') hide();
    });
    return () => sub.remove();
  }, []);

  const ready = (fontsLoaded || fontError) && settings !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Lock to portrait / landscape, or follow the device, per the setting.
  const rotation = settings?.rotation;
  useEffect(() => {
    if (rotation === undefined) return;
    if (rotation === 'portrait') {
      ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.PORTRAIT_UP
      ).catch(() => {});
    } else if (rotation === 'landscape') {
      ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.LANDSCAPE
      ).catch(() => {});
    } else {
      ScreenOrientation.unlockAsync().catch(() => {});
    }
  }, [rotation]);

  const colorMode = settings?.colorMode;
  useEffect(() => {
    if (typeof Appearance.setColorScheme !== 'function') return;
    Appearance.setColorScheme(
      colorMode === 'light' || colorMode === 'dark' ? colorMode : null
    );
  }, [colorMode]);

  if (!ready || !settings) return null;

  function updateSettings(next: Settings) {
    setSettings(next);
    saveSettings(next);
  }

  function selectMode(mode: GameMode) {
    setMenuOpen(false);
    setScreen(mode);
  }

  function openSettings() {
    if (screen !== 'settings') setSettingsFrom(screen);
    setMenuOpen(false);
    setScreen('settings');
  }

  const currentMode: GameMode = screen === 'settings' ? settingsFrom : screen;

  const lang = resolveLang(settings.language);
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(lang, key, params);
  const theme = THEMES[resolveColorMode(settings.colorMode, systemColorScheme)];
  const c = theme.colors;

  return (
    <ThemeProvider value={theme}>
      <LangProvider value={lang}>
        <SafeAreaProvider>
          <SafeAreaView
            style={[styles.safe, { backgroundColor: c.background }]}
            edges={['top', 'bottom', 'left', 'right']}
          >
            <StatusBar style={theme.statusBarStyle} hidden />
            <View style={styles.header}>
              <View style={styles.headerInner}>
                <View style={styles.headerSide}>
                  {screen === 'settings' ? (
                    <Pressable
                      onPress={() => setScreen(settingsFrom)}
                      hitSlop={12}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.headerAction, { color: c.primary }]}>
                        {t('header.done')}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => setMenuOpen(true)}
                      hitSlop={12}
                      accessibilityRole="button"
                      accessibilityLabel={t('header.menu')}
                    >
                      <MenuIcon size={26} color={c.primary} />
                    </Pressable>
                  )}
                </View>
                <Text style={[styles.title, { color: c.text }]}>
                  {t(TITLE_KEY[screen])}
                </Text>
                <View style={styles.headerSide} />
              </View>
            </View>

            <View style={[styles.body, { backgroundColor: c.background }]}>
              {screen === 'practice' && <PracticeScreen settings={settings} />}
              {screen === 'challenge' && <ChallengeScreen settings={settings} />}
              {screen === 'battle' && <BattleScreen settings={settings} />}
              {screen === 'settings' && (
                <SettingsScreen settings={settings} onChange={updateSettings} />
              )}
            </View>

            <ModeMenu
              visible={menuOpen}
              current={currentMode}
              onSelect={selectMode}
              onSettings={openSettings}
              onClose={() => setMenuOpen(false)}
            />
          </SafeAreaView>
        </SafeAreaProvider>
      </LangProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  header: {
    alignItems: 'center',
  },
  headerInner: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerSide: {
    width: 80,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: '#1c1c1e',
  },
  headerAction: {
    fontSize: 16,
    color: '#007aff',
    fontWeight: '600',
  },
  body: {
    flex: 1,
  },
});
