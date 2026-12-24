import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Alert, BackHandler, Pressable, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  BottomSheet,
  ChoiceChip,
  ErrorState,
  ScreenContainer,
  SelectField,
} from '@/components';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { createTask, updateTask } from '@manxtask/core/commands/taskCommands';
import { formatDateLong, localDateKey, timeKey } from '@manxtask/core/format';
import type { Priority, Task } from '@manxtask/core/types';
import {
  REMINDER_OPTIONS,
  TASK_PRIORITIES,
  draftFromTask,
  findTaskForDetail,
  parseLocalDueAt,
  taskPriorityLabel,
  taskSubjectOptions,
  validateTaskDraft,
  type SubjectOption,
  type TaskFormDraft,
  type TaskFormErrors,
} from './taskState';

type IconName = ComponentProps<typeof Ionicons>['name'];

function PickerField({
  label,
  value,
  iconName,
  onPress,
}: {
  label: string;
  value: string;
  iconName: IconName;
  onPress: () => void;
}) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <View style={{ gap: spacing[2], flex: 1 }}>
      <AppText variant="labelMd">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={({ pressed }) => [
          {
            minHeight: componentSize.inputMinHeight,
            borderRadius: radius.input,
            borderWidth: 1,
            borderColor: colors.borderControl,
            backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
            paddingHorizontal: spacing[3],
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
          },
        ]}
      >
        <Ionicons name={iconName} size={18} color={colors.textMuted} />
        <AppText variant="bodySm" style={{ flex: 1 }}>
          {value}
        </AppText>
      </Pressable>
    </View>
  );
}

function SubjectOptionRow({
  label,
  selected,
  onPress,
  archived = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  archived?: boolean;
}) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.buttonMinHeight,
          paddingHorizontal: spacing[4],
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
      <AppText
        variant="labelLg"
        color={selected ? 'onPrimaryContainer' : archived ? 'muted' : 'default'}
        style={{ flex: 1 }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

function TaskFormFields({ editing }: { editing?: Task }) {
  const router = useRouter();
  const { state, uid, update, notify, saving } = useNativeStore();
  const { colors, spacing } = useTheme();

  const [draftId] = useState(() => nativeIdGenerator.next());
  const initialDraft = useMemo<TaskFormDraft>(
    () =>
      editing
        ? draftFromTask(editing)
        : {
            title: '',
            subjectId: '',
            dueDate: localDateKey(new Date()),
            dueTime: '23:59',
            priority: 'sedang',
            notes: '',
            reminderLeadMinutes: 0,
          },
    [editing],
  );

  const [title, setTitle] = useState(initialDraft.title);
  const [subjectId, setSubjectId] = useState(initialDraft.subjectId);
  const [dueDate, setDueDate] = useState(initialDraft.dueDate);
  const [dueTime, setDueTime] = useState(initialDraft.dueTime);
  const [priority, setPriority] = useState<Priority>(
    initialDraft.priority as Priority,
  );
  const [notes, setNotes] = useState(initialDraft.notes);
  const [reminderLeadMinutes, setReminderLeadMinutes] = useState(
    initialDraft.reminderLeadMinutes,
  );
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [subjectSheetOpen, setSubjectSheetOpen] = useState(false);

  const subjectOptions = useMemo(() => taskSubjectOptions(state, editing), [state, editing]);
  const selectedSubject: SubjectOption | undefined = subjectOptions.find(
    (option) => option.id === subjectId,
  );
  const subjectValue = !subjectId
    ? 'Tanpa pelajaran'
    : selectedSubject
      ? `${selectedSubject.name}${selectedSubject.archived ? ' (diarsipkan)' : ''}`
      : 'Mata pelajaran tidak tersedia';

  const currentDraft: TaskFormDraft = {
    title,
    subjectId,
    dueDate,
    dueTime,
    priority,
    notes,
    reminderLeadMinutes,
  };

  const isDirty = useMemo(
    () => JSON.stringify(currentDraft) !== JSON.stringify(initialDraft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, subjectId, dueDate, dueTime, priority, notes, reminderLeadMinutes, initialDraft],
  );

  const handleBack = useCallback(() => {
    if (!isDirty) {
      router.back();
      return;
    }
    Alert.alert('Perubahan belum disimpan', 'Isian yang sudah diketik akan hilang jika keluar sekarang.', [
      { text: 'Tetap mengedit', style: 'cancel' },
      { text: 'Keluar tanpa menyimpan', style: 'destructive', onPress: () => router.back() },
    ]);
  }, [isDirty, router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isDirty) return false;
      handleBack();
      return true;
    });
    return () => subscription.remove();
  }, [isDirty, handleBack]);

  const duePreview = parseLocalDueAt(dueDate, dueTime);
  const dueDateLabel = duePreview ? formatDateLong(duePreview) : dueDate || 'Pilih tanggal';
  const dueTimeLabel = dueTime || 'Pilih waktu';

  const openDatePicker = () => {
    DateTimePickerAndroid.open({
      value: duePreview ?? new Date(),
      mode: 'date',
      onChange: (event, selectedDate) => {
        if (event.type === 'set' && selectedDate) {
          setDueDate(localDateKey(selectedDate));
          setErrors((prev) => ({ ...prev, deadline: undefined }));
        }
      },
    });
  };

  const openTimePicker = () => {
    DateTimePickerAndroid.open({
      value: duePreview ?? new Date(),
      mode: 'time',
      is24Hour: true,
      onChange: (event, selectedDate) => {
        if (event.type === 'set' && selectedDate) {
          setDueTime(timeKey(selectedDate));
          setErrors((prev) => ({ ...prev, deadline: undefined }));
        }
      },
    });
  };

  const submit = async () => {
    const validation = validateTaskDraft(currentDraft, { subjectOptions });
    setErrors(validation.errors);
    if (!validation.ok) return;

    const ts = new Date().toISOString();
    const result = await update((s) =>
      editing
        ? updateTask(s, editing.id, validation.input, ts)
        : createTask(s, uid ?? '', draftId, validation.input, ts),
    );
    if (result !== 'saved') return;
    notify(
      editing ? 'Perubahan tugas tersimpan di perangkat ini' : 'Tugas tersimpan di perangkat ini',
    );
    router.back();
  };

  return (
    <ScreenContainer
      title={editing ? 'Edit tugas' : 'Tambah tugas'}
      onBack={handleBack}
    >
      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <AppInput
            label="Judul tugas"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
            placeholder="Contoh: Latihan percabangan"
            error={errors.title}
            returnKeyType="next"
          />

          <SelectField
            label="Mata pelajaran/kuliah"
            value={subjectValue}
            placeholder="Tanpa pelajaran"
            onPress={() => setSubjectSheetOpen(true)}
            error={errors.subject}
            helperText={
              subjectOptions.length === 0
                ? 'Belum ada pelajaran aktif. Biarkan kosong atau pilih Tanpa pelajaran.'
                : undefined
            }
          />

          <View style={{ flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' }}>
            <PickerField
              label="Tenggat tanggal"
              value={dueDateLabel}
              iconName="calendar-outline"
              onPress={openDatePicker}
            />
            <PickerField
              label="Tenggat waktu"
              value={dueTimeLabel}
              iconName="time-outline"
              onPress={openTimePicker}
            />
          </View>
          {errors.deadline ? (
            <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
              {errors.deadline}
            </AppText>
          ) : null}

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Prioritas</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {TASK_PRIORITIES.map((option) => (
                <ChoiceChip
                  key={option}
                  label={taskPriorityLabel(option)}
                  selected={priority === option}
                  accessibilityRole="radio"
                  onPress={() => setPriority(option)}
                />
              ))}
            </View>
            {errors.priority ? (
              <AppText variant="bodySm" color="danger">
                {errors.priority}
              </AppText>
            ) : null}
          </View>

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Pengingat</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {REMINDER_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  selected={reminderLeadMinutes === option.value}
                  accessibilityRole="radio"
                  onPress={() => setReminderLeadMinutes(option.value)}
                />
              ))}
            </View>
            {errors.reminder ? (
              <AppText variant="bodySm" color="danger">
                {errors.reminder}
              </AppText>
            ) : null}
            {reminderLeadMinutes > 0 ? (
              <AppText variant="bodySm" color="warning">
                Pengingat disimpan sebagai preferensi. Pengiriman notifikasi Android belum tersedia
                pada Phase 6A dan dijadwalkan pada Phase 7C.
              </AppText>
            ) : null}
          </View>

          <AppInput
            label="Catatan"
            value={notes}
            onChangeText={setNotes}
            placeholder="Opsional"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            inputStyle={{ minHeight: 96, paddingTop: 12, paddingBottom: 12 }}
          />
        </View>
      </AppCard>

      <AppButton
        label={editing ? 'Simpan perubahan' : 'Simpan tugas'}
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving}
        onPress={() => void submit()}
      />

      <AppText variant="bodySm" color="muted">
        Data disimpan di memori development dan hilang saat aplikasi ditutup.
      </AppText>

      <BottomSheet
        visible={subjectSheetOpen}
        title="Pilih mata pelajaran"
        onClose={() => setSubjectSheetOpen(false)}
      >
        <SubjectOptionRow
          label="Tanpa pelajaran"
          selected={subjectId === ''}
          onPress={() => {
            setSubjectId('');
            setSubjectSheetOpen(false);
          }}
        />
        {subjectOptions.map((option) => (
          <SubjectOptionRow
            key={option.id}
            label={option.archived ? `${option.name} (diarsipkan)` : option.name}
            archived={option.archived}
            selected={subjectId === option.id}
            onPress={() => {
              setSubjectId(option.id);
              setSubjectSheetOpen(false);
            }}
          />
        ))}
        {subjectOptions.length === 0 ? (
          <AppText variant="bodySm" color="muted">
            Belum ada pelajaran aktif. Tambah mata pelajaran pada M3B atau biarkan kosong.
          </AppText>
        ) : null}
      </BottomSheet>
    </ScreenContainer>
  );
}

export function TaskForm({ taskId }: { taskId?: string }) {
  const router = useRouter();
  const { state, uid } = useNativeStore();
  const editing = taskId ? findTaskForDetail(state, taskId, uid) : undefined;

  if (taskId && !editing) {
    return (
      <ScreenContainer title="Edit tugas" onBack={() => router.back()}>
        <ErrorState
          title="Tugas tidak ditemukan"
          message="Tugas ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke Tugas"
          onAction={() => router.replace('/tasks')}
        />
      </ScreenContainer>
    );
  }

  return <TaskFormFields editing={editing} />;
}
