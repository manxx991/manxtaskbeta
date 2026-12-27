import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, useWindowDimensions, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  BottomSheet,
  ChoiceChip,
  EmptyState,
  IconButton,
  ScreenContainer,
  StatusTag,
  SubjectOptionRow,
  TaskRow,
} from '@/components';
import { subjectTerms } from '@/features/subjects/subjectState';
import {
  TASK_FILTERS,
  TASK_SUBJECT_FILTER_ALL,
  findTaskSubjectFilterOption,
  groupTasksForList,
  resolveTaskSubjectFilter,
  taskSubjectFilterOptions,
  type TaskFilterValue,
  type TaskSubjectFilter,
  type TaskSubjectFilterOption,
} from '@/features/tasks/taskState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { toggleTaskDone } from '@manxtask/core/commands/taskCommands';
import { subjectName } from '@manxtask/core/finance';
import { activeSubjects } from '@manxtask/core/study';
import type { Task } from '@manxtask/core/types';

function sameSubjectFilter(a: TaskSubjectFilter, b: TaskSubjectFilter): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'subject' && b.kind === 'subject') return a.subjectId === b.subjectId;
  return true;
}

function subjectOptionTestId(option: TaskSubjectFilterOption): string {
  if (option.filter.kind === 'all') return 'task-filter-option-all';
  if (option.filter.kind === 'none') return 'task-filter-option-none';
  return `task-filter-option-${option.filter.subjectId}`;
}

export default function TasksScreen() {
  const router = useRouter();
  const { state, user, uid, update, notify } = useNativeStore();
  const { colors, spacing, radius } = useTheme();
  const { fontScale } = useWindowDimensions();
  const terms = subjectTerms(user?.studentType);
  // Pada font besar, tombol footer sheet ditumpuk agar label tidak terpotong di tengah kata.
  const stackFooter = fontScale > 1.5;

  const [filter, setFilter] = useState<TaskFilterValue>('semua');
  const [subjectFilter, setSubjectFilter] = useState<TaskSubjectFilter>(TASK_SUBJECT_FILTER_ALL);
  const [draftSubjectFilter, setDraftSubjectFilter] = useState<TaskSubjectFilter>(
    TASK_SUBJECT_FILTER_ALL,
  );
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const subjectOptions = useMemo(
    () => taskSubjectFilterOptions(state, terms.noun),
    [state, terms.noun],
  );
  const appliedFilter = useMemo(
    () => resolveTaskSubjectFilter(subjectFilter, subjectOptions),
    [subjectFilter, subjectOptions],
  );
  const effectiveSubjectFilter = appliedFilter.filter;
  const list = useMemo(
    () => groupTasksForList(state, filter, effectiveSubjectFilter),
    [state, filter, effectiveSubjectFilter],
  );

  // Filter adalah state tampilan per akun: reset saat akun berubah agar tidak terbawa.
  useEffect(() => {
    setFilter('semua');
    setSubjectFilter(TASK_SUBJECT_FILTER_ALL);
    setDraftSubjectFilter(TASK_SUBJECT_FILTER_ALL);
    setFilterSheetOpen(false);
  }, [uid]);

  // Bila subject yang difilter sudah tidak sah (dihapus / arsip tanpa tugas historis), reset ke semua.
  useEffect(() => {
    if (!appliedFilter.reset) return;
    setSubjectFilter(TASK_SUBJECT_FILTER_ALL);
    setDraftSubjectFilter(TASK_SUBJECT_FILTER_ALL);
    notify(`Filter ${terms.noun} direset karena pilihan sudah tidak tersedia`);
  }, [appliedFilter.reset, notify, terms.noun]);

  const appliedSubjectOption = findTaskSubjectFilterOption(
    effectiveSubjectFilter,
    subjectOptions,
  );
  const appliedSubjectLabel =
    effectiveSubjectFilter.kind === 'subject'
      ? appliedSubjectOption?.label ??
        subjectName(state, effectiveSubjectFilter.subjectId) ??
        'Pelajaran tidak tersedia'
      : null;
  const appliedSubjectArchived = Boolean(appliedSubjectOption?.archived);
  const subjectFilterActive = effectiveSubjectFilter.kind !== 'all';
  const subjectFilterButtonLabel =
    effectiveSubjectFilter.kind === 'all'
      ? `Filter ${terms.noun}`
      : effectiveSubjectFilter.kind === 'none'
        ? `Tanpa ${terms.noun}`
        : `${terms.term}: ${appliedSubjectLabel}`;
  const activeSubjectDescription =
    effectiveSubjectFilter.kind === 'none'
      ? `tanpa ${terms.noun}`
      : effectiveSubjectFilter.kind === 'subject'
        ? `${terms.noun} ${appliedSubjectLabel}${appliedSubjectArchived ? ' (arsip)' : ''}`
        : '';
  const statusLabel = TASK_FILTERS.find((item) => item.value === filter)?.label ?? filter;
  const noMatchParts: string[] = [];
  if (filter !== 'semua') noMatchParts.push(`status ${statusLabel}`);
  if (subjectFilterActive) noMatchParts.push(activeSubjectDescription);
  const noMatchMessage =
    noMatchParts.length > 0
      ? `Tidak ada tugas dengan filter ${noMatchParts.join(' + ')}.`
      : 'Tidak ada tugas yang sesuai.';

  const openFilterSheet = () => {
    setDraftSubjectFilter(effectiveSubjectFilter);
    setFilterSheetOpen(true);
  };

  const closeFilterSheet = () => {
    // Menutup tanpa Terapkan tidak mengubah applied filter.
    setFilterSheetOpen(false);
  };

  const applySubjectFilter = () => {
    setSubjectFilter(draftSubjectFilter);
    setFilterSheetOpen(false);
  };

  const resetDraftSubjectFilter = () => {
    setDraftSubjectFilter(TASK_SUBJECT_FILTER_ALL);
  };

  const clearSubjectFilter = () => {
    setSubjectFilter(TASK_SUBJECT_FILTER_ALL);
    setDraftSubjectFilter(TASK_SUBJECT_FILTER_ALL);
  };

  const resetAllFilters = () => {
    setFilter('semua');
    clearSubjectFilter();
  };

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
      contentStyle={{ paddingBottom: 0 }}
      headerRight={
        <IconButton
          iconName="add"
          accessibilityLabel="Tambah tugas"
          onPress={() => router.push('/new/task')}
        />
      }
    >
      <View style={{ flex: 1, gap: spacing[3] }}>
        <View style={{ gap: spacing[2] }}>
          <View
            accessibilityLabel="Filter status tugas"
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: spacing[2],
            }}
          >
            {TASK_FILTERS.map((item) => (
              <ChoiceChip
                key={item.value}
                testID={`task-status-filter-${item.value}`}
                label={item.label}
                accessibilityLabel={item.value === 'belum' ? 'Aktif, belum selesai' : item.label}
                selected={filter === item.value}
                onPress={() => setFilter(item.value)}
              />
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
            <Pressable
              testID="task-subject-filter-button"
              accessibilityRole="button"
              accessibilityLabel={
                subjectFilterActive
                  ? `${subjectFilterButtonLabel}, filter ${terms.noun} aktif`
                  : subjectFilterButtonLabel
              }
              accessibilityHint={`Membuka pilihan filter ${terms.noun}`}
              accessibilityState={{ expanded: filterSheetOpen }}
              onPress={openFilterSheet}
              style={({ pressed }) => [
                {
                  flex: 1,
                  minHeight: 48,
                  paddingHorizontal: spacing[4],
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: subjectFilterActive ? colors.primary : colors.borderSubtle,
                  backgroundColor: subjectFilterActive
                    ? colors.primaryContainer
                    : pressed
                      ? colors.surfaceMuted
                      : colors.surface,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: spacing[2],
                },
              ]}
            >
              <Ionicons
                name={subjectFilterActive ? 'funnel' : 'filter'}
                size={16}
                color={subjectFilterActive ? colors.onPrimaryContainer : colors.textSecondary}
              />
              <AppText
                variant="labelMd"
                color={subjectFilterActive ? 'onPrimaryContainer' : 'secondary'}
                style={{ flexShrink: 1 }}
              >
                {subjectFilterButtonLabel}
              </AppText>
            </Pressable>
            {subjectFilterActive ? (
              <IconButton
                testID="task-subject-filter-clear"
                iconName="close"
                variant="surface"
                accessibilityLabel={`Hapus filter ${terms.noun}`}
                onPress={clearSubjectFilter}
              />
            ) : null}
          </View>

          {subjectFilterActive && list.emptyReason !== 'no-match' ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: spacing[1],
              }}
            >
              <StatusTag label="Filter aktif" tone="primary" />
              <AppText variant="bodySm" color="secondary" style={{ flexShrink: 1 }}>
                {activeSubjectDescription}
              </AppText>
            </View>
          ) : null}
        </View>

        {list.emptyReason === 'none' ? (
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
        ) : (
          // Empty state ikut dapat di-scroll agar tombol aksi tetap terjangkau pada layar sempit
          // dan font besar.
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: spacing[12], gap: spacing[3] }}
          >
            {list.emptyReason === 'no-tasks' ? (
              <AppCard>
                <EmptyState
                  compact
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
            ) : (
              <AppCard>
                <EmptyState compact title="Tidak ada tugas yang sesuai" message={noMatchMessage} />
                <View style={{ gap: spacing[2] }}>
                  <AppButton
                    testID="task-empty-change-filter"
                    label="Ubah filter"
                    variant="primary"
                    fullWidth
                    onPress={openFilterSheet}
                  />
                  <AppButton
                    testID="task-empty-reset-filter"
                    label="Atur ulang filter"
                    variant="secondary"
                    fullWidth
                    onPress={resetAllFilters}
                  />
                </View>
              </AppCard>
            )}
          </ScrollView>
        )}
      </View>

      <BottomSheet
        visible={filterSheetOpen}
        title="Filter tugas"
        onClose={closeFilterSheet}
        footer={
          <View style={{ flexDirection: stackFooter ? 'column' : 'row', gap: spacing[3] }}>
            <AppButton
              testID="task-filter-reset"
              label="Reset filter"
              variant="secondary"
              fullWidth
              style={stackFooter ? undefined : { flex: 1 }}
              onPress={resetDraftSubjectFilter}
            />
            <AppButton
              testID="task-filter-apply"
              label="Terapkan filter"
              variant="primary"
              fullWidth
              style={stackFooter ? undefined : { flex: 1 }}
              onPress={applySubjectFilter}
            />
          </View>
        }
      >
        <View style={{ gap: spacing[1] }}>
          <AppText variant="labelMd">Pilih {terms.noun}</AppText>
          {stackFooter ? null : (
            <AppText variant="bodySm" color="muted">
              Menutup sheet tanpa Terapkan tidak mengubah filter aktif.
            </AppText>
          )}
        </View>
        {activeSubjects(state).length === 0 ? (
          <AppText variant="bodySm" color="muted">
            Belum ada {terms.noun} aktif.
            Tambah lewat {terms.term} di Profil dan pengaturan.
          </AppText>
        ) : null}
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={`Pilih ${terms.noun}`}
          style={{ gap: spacing[2] }}
        >
          {subjectOptions.map((option) => (
            <SubjectOptionRow
              key={option.key}
              testID={subjectOptionTestId(option)}
              label={option.label}
              archived={option.archived}
              archivedTag={option.archived}
              metaLabel={`${option.taskCount} tugas`}
              accessibilityLabel={`${option.label}${option.archived ? ', arsip' : ''}, ${option.taskCount} tugas`}
              selected={sameSubjectFilter(draftSubjectFilter, option.filter)}
              onPress={() => setDraftSubjectFilter(option.filter)}
            />
          ))}
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}
