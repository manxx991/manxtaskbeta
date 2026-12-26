import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, BottomSheet } from '@/components';
import { useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface TabDefinition {
  href: '/' | '/tasks' | '/schedule' | '/money';
  label: string;
  icon: IconName;
  iconActive: IconName;
}

const TAB_HOME: TabDefinition = { href: '/', label: 'Beranda', icon: 'home-outline', iconActive: 'home' };
const TAB_TASKS: TabDefinition = { href: '/tasks', label: 'Tugas', icon: 'checkbox-outline', iconActive: 'checkbox' };
const TAB_SCHEDULE: TabDefinition = { href: '/schedule', label: 'Jadwal', icon: 'calendar-outline', iconActive: 'calendar' };
const TAB_MONEY: TabDefinition = { href: '/money', label: 'Uang', icon: 'wallet-outline', iconActive: 'wallet' };

const LEFT_TABS = [TAB_HOME, TAB_TASKS];
const RIGHT_TABS = [TAB_SCHEDULE, TAB_MONEY];

const ADD_OPTIONS: Array<{ label: string; icon: IconName; href: '/new/task' | '/new/class' | '/new/transaction' }> = [
  { label: 'Tambah tugas', icon: 'checkbox-outline', href: '/new/task' },
  { label: 'Tambah jadwal', icon: 'calendar-outline', href: '/new/class' },
  { label: 'Catat transaksi', icon: 'wallet-outline', href: '/new/transaction' },
];

function useIsTabActive(href: TabDefinition['href']): boolean {
  const pathname = usePathname();
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function TabItem({ tab }: { tab: TabDefinition }) {
  const router = useRouter();
  const active = useIsTabActive(tab.href);
  const { colors, spacing, componentSize } = useTheme();

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(tab.href)}
      style={({ pressed }) => [
        styles.tabItem,
        {
          minHeight: componentSize.touchTarget,
          gap: spacing[1],
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Ionicons
        name={active ? tab.iconActive : tab.icon}
        size={componentSize.icon}
        color={active ? colors.primary : colors.textMuted}
      />
      <AppText
        variant="labelSm"
        color={active ? 'primary' : 'muted'}
        align="center"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {tab.label}
      </AppText>
    </Pressable>
  );
}

function SheetAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
}) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.buttonMinHeight,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
          paddingHorizontal: spacing[4],
          borderRadius: radius.input,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
        },
      ]}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primaryContainer,
        }}
      >
        <Ionicons name={icon} size={componentSize.icon} color={colors.primary} />
      </View>
      <AppText variant="labelLg" style={{ flex: 1 }}>
        {label}
      </AppText>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/**
 * Custom bottom navigation: Beranda, Tugas, slot Tambah (tengah), Jadwal, Uang.
 * Base height 72 + bottom safe area; add button is 56 and raised above the bar.
 */
export function AppTabBar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, spacing, componentSize } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);

  const openRoute = (href: '/new/task' | '/new/class' | '/new/transaction') => {
    setSheetOpen(false);
    router.push(href);
  };

  return (
    <>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Navigasi utama"
        style={[
          styles.bar,
          {
            height: componentSize.bottomBarMinHeight + insets.bottom,
            paddingBottom: insets.bottom,
            backgroundColor: colors.surface,
            borderTopColor: colors.borderSubtle,
            paddingHorizontal: spacing[2],
          },
        ]}
      >
        {LEFT_TABS.map((tab) => (
          <TabItem key={tab.href} tab={tab} />
        ))}
        <View style={styles.addSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah catatan"
            onPress={() => setSheetOpen(true)}
            style={({ pressed }) => [
              {
                width: componentSize.quickAddDiameter,
                height: componentSize.quickAddDiameter,
                borderRadius: componentSize.quickAddDiameter / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.primaryPressed : colors.primary,
                transform: [{ translateY: -20 }],
              },
            ]}
          >
            <Ionicons name="add" size={30} color={colors.onPrimary} />
          </Pressable>
        </View>
        {RIGHT_TABS.map((tab) => (
          <TabItem key={tab.href} tab={tab} />
        ))}
      </View>

      <BottomSheet visible={sheetOpen} title="Tambah catatan" onClose={() => setSheetOpen(false)}>
        {ADD_OPTIONS.map((option) => (
          <SheetAction
            key={option.href}
            label={option.label}
            icon={option.icon}
            onPress={() => openRoute(option.href)}
          />
        ))}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
