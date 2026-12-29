import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppCheckbox,
  AppInput,
  AppText,
  BottomSheet,
  ChoiceChip,
  ErrorState,
  PickerField,
  ScreenContainer,
  SelectField,
  SubjectOptionRow,
} from '@/components';
import { taskSubjectOptions } from '@/features/tasks/taskState';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import {
  createClass,
  updateClass,
} from '@manxtask/core/commands/scheduleCommands';
import { subjectName } from '@manxtask/core/finance';
import { timeKey, weekdayName } from '@manxtask/core/format';
import {
  scheduleReminderChoices,
} from '@manxtask/core/reminders';
import { reminderNotificationNote } from '@manxtask/core/reminderPlan';
import { collisions } from '@manxtask/core/study';
import type { Weekday, WeeklyClass } from '@manxtask/core/types';
import {
  WEEKDAYS,
  draftFromClass,
  findClassForDetail,
  isValidLocalTime,
  validateScheduleDraft,
  type ScheduleFormDraft,
  type ScheduleFormErrors,
} from './scheduleState';

function timeStringToDate(value: string): Date {
  const [hour, minute] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(Number.isFinite(hour) ? hour : 0, Number.isFinite(minute) ? minute : 0, 0, 0);
  return date;
}

function ScheduleFormFields({ editing }: { editing?: WeeklyClass }) {
  const router = useRouter();
  const { state, uid, update, notify, saving, notificationPermission, remindersEnabled } =
    useNativeStore();
  const { colors, spacing } = useTheme();

  const [draftId] = useState(() => nativeIdGenerator.next());
  const initialDraft = useMemo<ScheduleFormDraft>(
    () =>
      editing
        ? draftFromClass(editing)
        : {
            subjectId: '',
            weekday: 1,
            startLocalTime: '08:00',
            endLocalTime: '09:40',
            room: '',
            instructorOverride: '',
            reminderLeadMinutes: 0,
          },
    [editing],
  );

  const [subjectId, setSubjectId] = useState(initialDraft.subjectId);
  const [weekday, setWeekday] = useState<Weekday>(Number(initialDraft.weekday) as Weekday);
  const [start, setStart] = useState(initialDraft.startLocalTime);
  const [end, setEnd] = useState(initialDraft.endLocalTime);
  const [room, setRoom] = useState(initialDraft.room);
  const [instructor, setInstructor] = useState(initialDraft.instructorOverride);
  const [reminder, setReminder] = useState(initialDraft.reminderLeadMinutes);
  const [errors, setErrors] = useState<ScheduleFormErrors>({});
  const [subjectSheetOpen, setSubjectSheetOpen] = useState(false);
  const [clashAck, setClashAck] = useState(false);

  const subjectOptions = useMemo(() => taskSubjectOptions(state, editing), [state, editing]);
  const selectedSubject = subjectOptions.find((option) => option.id === subjectId);
  const subjectValue = !subjectId
    ? 'Pilih mata pelajaran'
    : selectedSubject
      ? `${selectedSubject.name}${selectedSubject.archived ? ' (diarsipkan)' : ''}`
      : 'Mata pelajaran tidak tersedia';

  const reminderChoices = useMemo(
    () => scheduleReminderChoices(editing?.reminderLeadMinutes),
    [editing?.reminderLeadMinutes],
  );

  const currentDraft: ScheduleFormDraft = {
    subjectId,
    weekday,
    startLocalTime: start,
    endLocalTime: end,
    room,
    instructorOverride: instructor,
    reminderLeadMinutes: reminder,
  };

  const isDirty = useMemo(
    () => JSON.stringify(currentDraft) !== JSON.stringify(initialDraft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjectId, weekday, start, end, room, instructor, reminder, initialDraft],
  );

  const timesValid = isValidLocalTime(start) && isValidLocalTime(end) && end > start;
  const clashList = useMemo(
    () =>
      timesValid
        ? collisions(state, {
            id: editing?.id ?? '__new__',
            weekday,
            startLocalTime: start,
            endLocalTime: end,
          })
        : [],
    [state, editing?.id, weekday, start, end, timesValid],
  );

  useEffect(() => {
    setClashAck(false);
  }, [weekday, start, end]);

  const handleBack = useCallback(() => {
    if (!isDirty) {
      router.back();
      return;
    }
    Alert.alert(
      'Perubahan belum disimpan',
      'Isian yang sudah diketik akan hilang jika keluar sekarang.',
      [
        { text: 'Tetap mengedit', style: 'cancel' },
        { text: 'Keluar tanpa menyimpan', style: 'destructive', onPress: () => router.back() },
      ],
    );
  }, [isDirty, router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isDirty) return false;
      handleBack();
      return true;
    });
    return () => subscription.remove();
  }, [isDirty, handleBack]);

  const openStartPicker = () => {
    DateTimePickerAndroid.open({
      value: timeStringToDate(start),
      mode: 'time',
      is24Hour: true,
      onValueChange: (_event, selectedDate) => {
        setStart(timeKey(selectedDate));
        setErrors((prev) => ({ ...prev, start: undefined, end: undefined }));
      },
    });
  };

  const openEndPicker = () => {
    DateTimePickerAndroid.open({
      value: timeStringToDate(end),
      mode: 'time',
      is24Hour: true,
      onValueChange: (_event, selectedDate) => {
        setEnd(timeKey(selectedDate));
        setErrors((prev) => ({ ...prev, start: undefined, end: undefined }));
      },
    });
  };

  const submit = async () => {
    const validation = validateScheduleDraft(currentDraft, {
      subjectOptions,
      legacyReminderValue: editing?.reminderLeadMinutes,
    });
    setErrors(validation.errors);
    if (!validation.ok) return;
    if (clashList.length > 0 && !clashAck) return;

    const ts = new Date().toISOString();
    const result = await update((current) =>
      editing
        ? updateClass(current, editing.id, validation.input, ts)
        : createClass(current, uid ?? '', draftId, validation.input, ts),
    );
    if (result !== 'saved') return;
    notify(
      editing
        ? 'Perubahan jadwal tersimpan di perangkat ini'
        : 'Jadwal tersimpan di perangkat ini',
    );
    router.back();
  };

  return (
    <ScreenContainer title={editing ? 'Edit jadwal' : 'Tambah jadwal'} onBack={handleBack}>
      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <SelectField
            label="Mata pelajaran/kuliah"
            value={subjectValue}
            placeholder="Pilih mata pelajaran"
            onPress={() => setSubjectSheetOpen(true)}
            error={errors.subject}
            helperText={
              subjectOptions.length === 0
                ? 'Belum ada mata pelajaran aktif. Tambah terlebih dahulu.'
                : undefined
            }
          />

          {subjectOptions.length === 0 ? (
            <AppButton
              label="Tambah mata pelajaran"
              variant="secondary"
              fullWidth
              onPress={() => router.push('/subjects')}
            />
          ) : null}

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Hari</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {WEEKDAYS.map((option) => (
                <ChoiceChip
                  key={option}
                  label={weekdayName(option)}
                  selected={weekday === option}
                  accessibilityRole="radio"
                  onPress={() => setWeekday(option)}
                />
              ))}
            </View>
            {errors.weekday ? (
              <AppText variant="bodySm" color="danger">
                {errors.weekday}
              </AppText>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' }}>
            <PickerField
              label="Jam mulai"
              value={start}
              iconName="time-outline"
              onPress={openStartPicker}
              style={{ flex: 1 }}
            />
            <PickerField
              label="Jam selesai"
              value={end}
              iconName="time-outline"
              onPress={openEndPicker}
              style={{ flex: 1 }}
            />
          </View>
          {errors.start ? (
            <AppText variant="bodySm" color="danger">
              {errors.start}
            </AppText>
          ) : null}
          {errors.end ? (
            <AppText variant="bodySm" color="danger">
              {errors.end}
            </AppText>
          ) : null}
          <AppText variant="bodySm" color="muted">
            Jadwal berulang setiap minggu. Waktu selesai harus setelah waktu mulai.
          </AppText>

          <AppInput
            label="Ruangan"
            value={room}
            onChangeText={setRoom}
            placeholder="Contoh: Lab 02"
            helperText="Opsional"
          />

          <AppInput
            label="Nama guru/dosen"
            value={instructor}
            onChangeText={setInstructor}
            placeholder="Opsional"
          />

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Pengingat (khusus jadwal)</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {reminderChoices.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  selected={reminder === option.value}
                  accessibilityRole="radio"
                  onPress={() => setReminder(option.value)}
                />
              ))}
            </View>
            {errors.reminder ? (
              <AppText variant="bodySm" color="danger">
                {errors.reminder}
              </AppText>
            ) : null}
            {reminder > 0 ? (
              <AppText variant="bodySm" color="warning">
                {reminderNotificationNote(notificationPermission, remindersEnabled)}
              </AppText>
            ) : null}
          </View>
        </View>
      </AppCard>

      {clashList.length > 0 && timesValid ? (
        <AppCard
          style={{
            backgroundColor: colors.warningContainer,
            borderColor: colors.warning,
          }}
        >
          <View style={{ gap: spacing[2] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
              <Ionicons name="warning-outline" size={20} color={colors.warning} />
              <AppText variant="labelMd" color="warning">
                Benturan jadwal
              </AppText>
            </View>
            {clashList.map((item) => (
              <AppText key={item.other.id} variant="bodySm" color="warning">
                {subjectName(state, item.other.subjectId) ?? 'Kelas'}{' '}
                {item.other.startLocalTime}–{item.other.endLocalTime} bertabrakan pada{' '}
                {item.start}–{item.end}.
              </AppText>
            ))}
            <AppCheckbox
              label="Tetap simpan meski benturan"
              checked={clashAck}
              onCheckedChange={setClashAck}
            />
          </View>
        </AppCard>
      ) : null}

      <AppButton
        label={editing ? 'Simpan perubahan' : 'Simpan jadwal'}
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving || (clashList.length > 0 && !clashAck)}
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
        {subjectOptions.length === 0 ? (
          <AppText variant="bodySm" color="muted">
            Belum ada mata pelajaran aktif.
          </AppText>
        ) : (
          subjectOptions.map((option) => (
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
          ))
        )}
        <AppButton
          label="Kelola mata pelajaran"
          variant="secondary"
          fullWidth
          onPress={() => {
            setSubjectSheetOpen(false);
            router.push('/subjects');
          }}
        />
      </BottomSheet>
    </ScreenContainer>
  );
}

export function ScheduleForm({ classId }: { classId?: string }) {
  const router = useRouter();
  const { state, uid } = useNativeStore();
  const editing = classId ? findClassForDetail(state, classId, uid) : undefined;

  if (classId && !editing) {
    return (
      <ScreenContainer title="Edit jadwal" onBack={() => router.back()}>
        <ErrorState
          title="Jadwal tidak ditemukan"
          message="Jadwal ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke Jadwal"
          onAction={() => router.replace('/schedule')}
        />
      </ScreenContainer>
    );
  }

  return <ScheduleFormFields editing={editing} />;
}
