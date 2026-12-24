import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  EmptyState,
  IconButton,
  ScreenContainer,
  StatusTag,
  TaskRow,
} from '@/components';
import {
  TASK_FILTERS,
  groupTasksForList,
  type TaskFilterValue,
} from '@/features/tasks/taskState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { toggleTaskDone } from '@manxtask/core/commands/taskCommands';
import { subjectName } from '@manxtask/core/finance';
import type { Task } from '@manxtask/core/types';

function FilterChip({
  label,
  selected,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        {
          minHeight: 48,
          paddingHorizontal: spacing[4],
          borderRadius: radius.full,
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.borderSubtle,
          backgroundColor: selected ? colors.primaryContainer : colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing[1],
        },
      ]}
    >
      {selected ? (
        <Ionicons name="checkmark" size={16} color={colors.onPrimaryContainer} />
      ) : null}
      <AppText variant="labelMd" color={selected ? 'onPrimaryContainer' : 'secondary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export default function TasksScreen() {
  const router = useRouter();
  const { state, update, notify } = useNativeStore();
  const { colors, spacing } = useTheme();
  const [filter, setFilter] = useState<TaskFilterValue>('semua');

  const list = useMemo(() => groupTasksForList(state, filter), [state, filter]);

  const toggle = async (task: Task) => {
    const wasDone = task.status === 'selesai';
    const result = await update((current) =>
      toggleTaskDone(current, task.id, new Date().toISOString()),
    );
    if (result === 'saved') {
      notify(wasDone ? `"${task.title}" dibuka kembali` : `"${task.title}" ditandai selesai`);
    }
  };

  return (
    <ScreenContainer
      title="Tugas"
      scroll={false}
      headerRight={
        <IconButton
          iconName="add"
          accessibilityLabel="Tambah tugas"
          onPress={() => router.push('/new/task')}
        />
      }
    >
      <View style={{ flex: 1, gap: spacing[3] }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Filter status tugas"
          contentContainerStyle={{ gap: spacing[2] }}
        >
          {TASK_FILTERS.map((item) => (
            <FilterChip
              key={item.value}
              label={item.label}
              accessibilityLabel={item.value === 'belum' ? 'Aktif, belum selesai' : item.label}
              selected={filter === item.value}
              onPress={() => setFilter(item.value)}
            />
          ))}
        </ScrollView>

        {list.emptyReason === 'no-tasks' ? (
          <AppCard>
            <EmptyState
              title="Belum ada tugas"
              message="Tambah tugas pertama untuk mulai mengatur tenggat."
            />
            <AppButton
              label="Tambah tugas"
              variant="primary"
              fullWidth
              onPress={() => router.push('/new/task')}
            />
          </AppCard>
        ) : list.emptyReason === 'no-match' ? (
          <AppCard>
            <EmptyState
              title="Tidak ada tugas yang sesuai"
              message={`Tidak ada tugas dengan filter ${TASK_FILTERS.find((item) => item.value === filter)?.label ?? ''}.`}
            />
            <AppButton
              label="Atur ulang filter"
              variant="secondary"
              fullWidth
              onPress={() => setFilter('semua')}
            />
          </AppCard>
        ) : (
          <SectionList
            sections={list.sections}
            keyExtractor={(item) => item.id}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: spacing[12] }}
            ItemSeparatorComponent={() => <View style={{ height: spacing[2] }} />}
            renderSectionHeader={({ section }) => (
              <View
                style={{
                  paddingTop: spacing[3],
                  paddingBottom: spacing[2],
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[2],
                }}
              >
                <AppText variant="titleMd" accessibilityRole="header" style={{ flex: 1 }}>
                  {section.title}
                </AppText>
                <StatusTag
                  label={`${section.data.length}`}
                  tone={
                    section.key === 'terlambat'
                      ? 'danger'
                      : section.key === 'selesai'
                        ? 'success'
                        : 'primary'
                  }
                />
              </View>
            )}
            renderItem={({ item }) => (
              <TaskRow
                title={item.title}
                dueAt={item.dueAt}
                priority={item.priority}
                status={item.status}
                subject={item.subjectId ? subjectName(state, item.subjectId) : undefined}
                isDemo={item.isDemo}
                onToggle={() => void toggle(item)}
                onOpen={() => router.push(`/taskDetail?id=${encodeURIComponent(item.id)}`)}
              />
            )}
          />
        )}
      </View>
    </ScreenContainer>
  );
}
