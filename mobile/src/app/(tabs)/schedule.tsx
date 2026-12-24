import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  EmptyState,
  IconButton,
  ScheduleRow,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import {
  addDays,
  dateChipParts,
  isSameLocalDate,
  weekDates,
  weekRangeLabel,
  type ScheduleView,
} from '@/features/schedule/scheduleState';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { alive, subjectName } from '@manxtask/core/finance';
import { dayName, formatDateLong, formatDateShort } from '@manxtask/core/format';
import { classesForDay } from '@manxtask/core/study';
import type { Weekday } from '@manxtask/core/types';

export default function ScheduleScreen() {
  const router = useRouter();
  const now = useNow(60_000);
  const { state } = useNativeStore();
  const { colors, spacing, radius } = useTheme();

  const [view, setView] = useState<ScheduleView>('hari');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  const week = weekDates(selectedDate);
  const dayClasses = classesForDay(state, selectedDate.getDay() as Weekday);
  const hasAnyClasses = alive(state.classes).length > 0;
  const weekGroups = week.map((date) => ({
    date,
    items: classesForDay(state, date.getDay()),
  }));

  const openDetail = (id: string) => router.push(`/classDetail?id=${encodeURIComponent(id)}`);

  return (
    <ScreenContainer
      title="Jadwal"
      headerRight={
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            iconName="book-outline"
            accessibilityLabel="Mata pelajaran"
            onPress={() => router.push('/subjects')}
          />
          <IconButton
            iconName="add"
            accessibilityLabel="Tambah jadwal"
            onPress={() => router.push('/new/class')}
          />
        </View>
      }
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Tampilan jadwal"
        style={{
          flexDirection: 'row',
          backgroundColor: colors.surfaceMuted,
          borderRadius: radius.button,
          padding: 4,
          alignSelf: 'flex-start',
          gap: 4,
        }}
      >
        {(['hari', 'minggu'] as const).map((option) => {
          const selected = view === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={option === 'hari' ? 'Tampilan harian' : 'Tampilan mingguan'}
              onPress={() => setView(option)}
              style={{
                minHeight: 48,
                paddingHorizontal: spacing[4],
                borderRadius: radius.input,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? colors.surface : 'transparent',
              }}
            >
              <AppText variant="labelMd" color={selected ? 'default' : 'secondary'}>
                {option === 'hari' ? 'Harian' : 'Mingguan'}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
        <IconButton
          iconName="chevron-back"
          accessibilityLabel="Minggu sebelumnya"
          onPress={() => setSelectedDate((current) => addDays(current, -7))}
        />
        <View style={{ flex: 1 }}>
          <AppText variant="labelLg" align="center">
            {weekRangeLabel(week)}
          </AppText>
        </View>
        <IconButton
          iconName="chevron-forward"
          accessibilityLabel="Minggu berikutnya"
          onPress={() => setSelectedDate((current) => addDays(current, 7))}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel="Pilih tanggal"
        contentContainerStyle={{ gap: spacing[1], paddingHorizontal: 2 }}
      >
        {week.map((date) => {
          const selected = isSameLocalDate(date, selectedDate);
          const today = isSameLocalDate(date, now);
          const parts = dateChipParts(date);
          return (
            <Pressable
              key={date.toISOString()}
              accessibilityRole="button"
              accessibilityLabel={`${dayName(date)} ${formatDateShort(date.toISOString())}${today ? ', hari ini' : ''}`}
              accessibilityState={{ selected }}
              onPress={() => setSelectedDate(date)}
              style={({ pressed }) => [
                {
                  width: 56,
                  minHeight: 60,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.card,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.borderSubtle,
                  backgroundColor: selected
                    ? colors.primaryContainer
                    : pressed
                      ? colors.surfaceMuted
                      : colors.surface,
                },
              ]}
            >
              <AppText variant="labelSm" color={selected ? 'onPrimaryContainer' : 'muted'}>
                {parts.day}
              </AppText>
              <AppText variant="titleMd" color={selected ? 'onPrimaryContainer' : 'default'}>
                {parts.date}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing[2],
        }}
      >
        <AppText variant="labelLg" style={{ flex: 1 }}>
          {formatDateLong(selectedDate)}
        </AppText>
        <AppButton
          label="Hari ini"
          variant="secondary"
          onPress={() => setSelectedDate(new Date())}
        />
      </View>

      {view === 'hari' ? (
        !hasAnyClasses ? (
          <AppCard>
            <EmptyState
              title="Belum ada jadwal"
              message="Tambah jadwal pertama untuk mulai menyusun agenda belajar."
            />
            <AppButton
              label="Tambah jadwal"
              variant="primary"
              fullWidth
              onPress={() => router.push('/new/class')}
            />
          </AppCard>
        ) : dayClasses.length === 0 ? (
          <AppCard>
            <AppText variant="bodySm" color="secondary">
              Belum ada jadwal pada {dayName(selectedDate)}.
            </AppText>
          </AppCard>
        ) : (
          <AppCard padded={false}>
            {dayClasses.map((item, index) => (
              <View
                key={item.id}
                style={{
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.borderSubtle,
                }}
              >
                <ScheduleRow
                  startLocalTime={item.startLocalTime}
                  endLocalTime={item.endLocalTime}
                  subjectName={subjectName(state, item.subjectId) ?? 'Kelas'}
                  room={item.room}
                  instructorOverride={item.instructorOverride}
                  isDemo={item.isDemo}
                  onPress={() => openDetail(item.id)}
                />
              </View>
            ))}
          </AppCard>
        )
      ) : (
        <View style={{ gap: spacing[4] }}>
          {!hasAnyClasses ? (
            <AppCard>
              <EmptyState
                title="Belum ada jadwal"
                message="Tambah jadwal pertama untuk mulai menyusun agenda belajar."
              />
              <AppButton
                label="Tambah jadwal"
                variant="primary"
                fullWidth
                onPress={() => router.push('/new/class')}
              />
            </AppCard>
          ) : (
            weekGroups.map(({ date, items }) => (
              <View key={date.toISOString()} style={{ gap: spacing[2] }}>
                <SectionHeader title={`${dayName(date)}, ${formatDateShort(date.toISOString())}`} />
                {items.length === 0 ? (
                  <AppCard>
                    <AppText variant="bodySm" color="muted">
                      Belum ada jadwal.
                    </AppText>
                  </AppCard>
                ) : (
                  <AppCard padded={false}>
                    {items.map((item, index) => (
                      <View
                        key={item.id}
                        style={{
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderTopColor: colors.borderSubtle,
                        }}
                      >
                        <ScheduleRow
                          startLocalTime={item.startLocalTime}
                          endLocalTime={item.endLocalTime}
                          subjectName={subjectName(state, item.subjectId) ?? 'Kelas'}
                          room={item.room}
                          instructorOverride={item.instructorOverride}
                          isDemo={item.isDemo}
                          onPress={() => openDetail(item.id)}
                        />
                      </View>
                    ))}
                  </AppCard>
                )}
              </View>
            ))
          )}
        </View>
      )}
    </ScreenContainer>
  );
}
