import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ErrorState,
  ScreenContainer,
  StatusTag,
} from '@/components';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import {
  createSubject,
  deleteSubject,
  toggleSubjectArchive,
  updateSubject,
} from '@manxtask/core/commands/subjectCommands';
import type { Subject } from '@manxtask/core/types';
import {
  findSubjectForDetail,
  subjectTerms,
  subjectUsage,
  validateSubjectDraft,
} from './subjectState';

function SubjectFormFields({ editing }: { editing?: Subject }) {
  const router = useRouter();
  const { state, user, uid, update, notify, saving } = useNativeStore();
  const { spacing } = useTheme();
  const terms = subjectTerms(user?.studentType);

  const [draftId] = useState(() => nativeIdGenerator.next());
  const [name, setName] = useState(editing?.name ?? '');
  const [instructorName, setInstructorName] = useState(editing?.instructorName ?? '');
  const [errors, setErrors] = useState<{ name?: string }>({});

  const initialName = editing?.name ?? '';
  const initialInstructor = editing?.instructorName ?? '';
  const isDirty = name !== initialName || instructorName !== initialInstructor;
  const usage = editing ? subjectUsage(state, editing.id) : { tasks: 0, classes: 0, used: false };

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

  const save = async () => {
    const validation = validateSubjectDraft({ name, instructorName }, user?.studentType);
    setErrors(validation.errors);
    if (!validation.ok) return;
    const ts = new Date().toISOString();
    const result = await update((current) =>
      editing
        ? updateSubject(current, editing.id, validation.input, ts)
        : createSubject(current, uid ?? '', draftId, validation.input, ts),
    );
    if (result !== 'saved') return;
    notify(
      editing
        ? `${terms.term} diperbarui di perangkat ini`
        : `${terms.term} tersimpan di perangkat ini`,
    );
    router.back();
  };

  const toggleArchive = async () => {
    if (!editing) return;
    const wasArchived = Boolean(editing.archivedAt);
    const result = await update((current) =>
      toggleSubjectArchive(current, editing.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify(wasArchived ? `${terms.term} dipulihkan dari arsip` : `${terms.term} diarsipkan`);
  };

  const runDelete = async (target: Subject) => {
    const result = await update((current) =>
      deleteSubject(current, target.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify(`${terms.term} dihapus`);
    router.replace('/subjects');
  };

  const confirmDelete = () => {
    if (!editing) return;
    Alert.alert(
      `Hapus ${terms.noun} ini?`,
      `${editing.name} tidak dipakai tugas atau jadwal. Tindakan ini tidak dapat dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => void runDelete(editing) },
      ],
    );
  };

  return (
    <ScreenContainer
      title={editing ? `Edit ${terms.noun}` : `Tambah ${terms.noun}`}
      onBack={handleBack}
    >
      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <AppInput
            label={
              user?.studentType === 'siswa' ? 'Nama mata pelajaran' : 'Nama mata kuliah'
            }
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errors.name) setErrors({});
            }}
            placeholder="Contoh: Algoritma dan Pemrograman"
            error={errors.name}
          />
          <AppInput
            label={`Nama ${terms.teacherLabel.toLowerCase()}`}
            value={instructorName}
            onChangeText={setInstructorName}
            placeholder="Opsional"
            helperText="Opsional"
          />
        </View>
      </AppCard>

      {editing ? (
        <AppCard>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing[2],
              flexWrap: 'wrap',
            }}
          >
            <StatusTag
              label={editing.archivedAt ? 'Diarsipkan' : 'Aktif'}
              tone={editing.archivedAt ? 'warning' : 'success'}
            />
            {editing.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="bodySm" color="secondary">
            Dipakai oleh {usage.tasks} tugas dan {usage.classes} jadwal.
          </AppText>
          <AppText variant="bodySm" color={usage.used ? 'warning' : 'muted'}>
            {usage.used
              ? 'Data ini dipakai tugas/jadwal. Penghapusan tidak diizinkan; arsipkan jika sudah tidak dipakai.'
              : 'Belum dipakai tugas atau jadwal.'}
          </AppText>
        </AppCard>
      ) : null}

      <AppButton
        label={editing ? 'Simpan perubahan' : 'Simpan'}
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving}
        onPress={() => void save()}
      />

      {editing ? (
        <AppButton
          label={editing.archivedAt ? 'Pulihkan dari arsip' : 'Arsipkan'}
          variant="secondary"
          fullWidth
          loading={saving}
          disabled={saving}
          onPress={() => void toggleArchive()}
        />
      ) : null}

      {editing && !usage.used ? (
        <AppButton
          label="Hapus"
          variant="destructive"
          fullWidth
          loading={saving}
          disabled={saving}
          onPress={confirmDelete}
        />
      ) : null}

      <AppText variant="bodySm" color="muted">
        Arsip hanya menyembunyikan pilihan untuk tugas/jadwal baru. Referensi lama tetap menampilkan
        nama {terms.noun} ini.
      </AppText>
    </ScreenContainer>
  );
}

export function SubjectForm({ subjectId }: { subjectId?: string }) {
  const router = useRouter();
  const { state, uid, user } = useNativeStore();
  const terms = subjectTerms(user?.studentType);
  const editing = subjectId ? findSubjectForDetail(state, subjectId, uid) : undefined;

  if (subjectId && !editing) {
    return (
      <ScreenContainer title={`Edit ${terms.noun}`} onBack={() => router.back()}>
        <ErrorState
          title="Data tidak ditemukan"
          message="Mata pelajaran ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke daftar"
          onAction={() => router.replace('/subjects')}
        />
      </ScreenContainer>
    );
  }

  return <SubjectFormFields editing={editing} />;
}
