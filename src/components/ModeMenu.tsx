import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useTheme } from '../theme';
import GearIcon from './GearIcon';
import {
  CheckIcon,
  ChevronRightIcon,
  NoteIcon,
  PeopleIcon,
  TimerIcon,
} from './Icons';

export type GameMode = 'practice' | 'challenge' | 'battle';

// The menu is built from this list: a new mode is one more entry here
// (plus its labels in i18n and its colours in the theme).
const MODES: {
  id: GameMode;
  Icon: (p: { size?: number; color?: string }) => React.ReactElement;
}[] = [
  { id: 'practice', Icon: NoteIcon },
  { id: 'challenge', Icon: TimerIcon },
  { id: 'battle', Icon: PeopleIcon },
];

const MAX_DRAWER_WIDTH = 304;
const DURATION = 200;

interface Props {
  visible: boolean;
  current: GameMode;
  onSelect: (mode: GameMode) => void;
  onSettings: () => void;
  onClose: () => void;
}

export default function ModeMenu({
  visible,
  current,
  onSelect,
  onSettings,
  onClose,
}: Props) {
  const t = useT();
  const theme = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(MAX_DRAWER_WIDTH, Math.round(width * 0.85));

  // Keep the modal mounted until the closing animation has finished.
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: DURATION,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('menu.close')}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.drawer,
          {
            width: drawerWidth,
            backgroundColor: c.surface,
            shadowColor: c.shadow,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 12,
            paddingLeft: insets.left + 14,
            transform: [{ translateX }],
          },
        ]}
        accessibilityViewIsModal
      >
        <View style={styles.head}>
          <Text style={[styles.appName, { color: c.text }]}>
            {t('app.name')}
          </Text>
          <Text style={[styles.kicker, { color: c.textMuted }]}>
            {t('menu.title')}
          </Text>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {MODES.map(({ id, Icon }) => {
            const selected = id === current;
            const colors = theme.homeButtons[id];
            return (
              <Pressable
                key={id}
                onPress={() => onSelect(id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.row,
                  selected && { backgroundColor: c.background },
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.tile, { backgroundColor: colors.background }]}>
                  <Icon size={22} color={colors.title} />
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: c.text }]}>
                    {t(`mode.${id}`)}
                  </Text>
                  <Text style={[styles.rowSub, { color: c.textMuted }]}>
                    {t(`mode.${id}Sub`)}
                  </Text>
                </View>
                {selected && (
                  <View accessibilityLabel={t('menu.current')}>
                    <CheckIcon size={20} color={c.primary} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.divider, { backgroundColor: c.divider }]} />
        <Pressable
          onPress={onSettings}
          accessibilityRole="button"
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={[styles.tile, { backgroundColor: c.primaryMuted }]}>
            <GearIcon size={22} color={c.primary} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: c.text }]}>
              {t('title.settings')}
            </Text>
            <Text style={[styles.rowSub, { color: c.textMuted }]}>
              {t('menu.settingsSub')}
            </Text>
          </View>
          <ChevronRightIcon size={18} color={c.textMuted} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    backgroundColor: 'rgba(10,4,20,0.42)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    paddingRight: 14,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 8, height: 0 },
    elevation: 16,
  },
  head: {
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 14,
  },
  appName: {
    fontSize: 24,
    fontWeight: '800',
  },
  kicker: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    minHeight: 56,
  },
  pressed: {
    opacity: 0.7,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 10,
    marginBottom: 6,
  },
});
