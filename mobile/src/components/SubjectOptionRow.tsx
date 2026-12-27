import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { StatusTag } from './StatusTag';

export interface SubjectOptionRowProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  archived?: boolean;
  /** Label sekunder di bawah nama, mis. jumlah tugas untuk filter daftar Tugas. */
  metaLabel?: string;
  /** Tampilkan tag "Arsip" di samping nama (filter daftar Tugas). */
  archivedTag?: boolean;
  /** Override label aksesibilitas bila ada informasi tambahan (mis. jumlah tugas). */
  accessibilityLabel?: string;
  testID?: string;
}

/** Radio-style row for choosing a subject inside a BottomSheet. */
export function SubjectOptionRow({
  label,
  selected,
  onPress,
  archived = false,
  metaLabel,
  archivedTag = false,
  accessibilityLabel,
  testID,
}: SubjectOptionRowProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  const labelColor = selected ? 'onPrimaryContainer' : archived ? 'muted' : 'default';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.buttonMinHeight,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[2],
          borderRadius: radius.input,
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.borderSubtle,
          backgroundColor: selected
            ? colors.primaryContainer
            : pressed
              ? colors.surfaceMuted
              : colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
        },
      ]}
    >
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? colors.primary : colors.textMuted}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: spacing[2],
          }}
        >
          <AppText variant="labelLg" color={labelColor} style={{ flexShrink: 1 }}>
            {label}
          </AppText>
          {archivedTag ? <StatusTag label="Arsip" tone="warning" /> : null}
        </View>
        {metaLabel ? (
          <AppText variant="bodySm" color={selected ? 'onPrimaryContainer' : 'secondary'}>
            {metaLabel}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}
