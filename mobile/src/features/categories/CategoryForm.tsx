import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ChoiceChip,
  ErrorState,
  ScreenContainer,
  StatusTag,
} from '@/components';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import {
  createCategory,
  removeOrArchiveCategory,
  updateCategory,
} from '@manxtask/core/commands/transactionCommands';
import type { Category, TransactionType } from '@manxtask/core/types';
import {
  CATEGORY_TYPE_OPTIONS,
  categoryTypeLabel,
  categoryUsageCount,
  findCategoryForDetail,
  validateCategoryDraft,
} from './categoryState';

function CategoryFormFields({ editing }: { editing?: Category }) {
  const router = useRouter();
  const { state, uid, update, notify, saving } = useNativeStore();
  const { spacing } = useTheme();

  const [draftId] = useState(() => nativeIdGenerator.next());
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<TransactionType>(editing?.transactionType ?? 'expense');
  const [errors, setErrors] = useState<{ name?: string; transactionType?: string }>({});

  const initialName = editing?.name ?? '';
  const initialType: TransactionType = editing?.transactionType ?? 'expense';
  const isDirty = name !== initialName || type !== initialType;
  const usage = editing ? categoryUsageCount(state, editing.id) : 0;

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
    const validation = validateCategoryDraft({ name, transactionType: type });
    setErrors(validation.errors);
    if (!validation.ok) return;
    const ts = new Date().toISOString();
    const result = await update((current) =>
      editing
        ? updateCategory(current, editing.id, validation.input, ts)
        : createCategory(current, uid ?? '', draftId, validation.input, ts),
    );
    if (result !== 'saved') return;
    notify(
      editing
        ? 'Kategori diperbarui di perangkat ini'
        : 'Kategori tersimpan di perangkat ini',
    );
    router.back();
  };

  const runArchiveOrRestore = async () => {
    if (!editing) return;
    const wasArchived = Boolean(editing.archivedAt);
    const result = await update((current) =>
      removeOrArchiveCategory(current, editing.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify(wasArchived ? 'Kategori dipulihkan dari arsip' : 'Kategori diarsipkan');
  };

  const runDelete = async (target: Category) => {
    const result = await update((current) =>
      removeOrArchiveCategory(current, target.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify('Kategori dihapus');
    router.back();
  };

  const confirmDelete = () => {
    if (!editing) return;
    Alert.alert(
      'Hapus kategori ini?',
      `${editing.name} tidak dipakai transaksi. Tindakan ini tidak dapat dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => void runDelete(editing) },
      ],
    );
  };

  return (
    <ScreenContainer
      title={editing ? 'Edit kategori' : 'Tambah kategori'}
      onBack={handleBack}
    >
      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <AppInput
            label="Nama kategori"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Contoh: Makan"
            error={errors.name}
          />
          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Jenis transaksi</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {CATEGORY_TYPE_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  selected={type === option.value}
                  accessibilityRole="radio"
                  onPress={() => setType(option.value)}
                />
              ))}
            </View>
            {errors.transactionType ? (
              <AppText variant="bodySm" color="danger">
                {errors.transactionType}
              </AppText>
            ) : null}
            {editing && usage > 0 ? (
              <AppText variant="bodySm" color="muted">
                Mengubah jenis kategori yang sudah dipakai transaksi tidak memindahkan riwayat
                secara otomatis.
              </AppText>
            ) : null}
          </View>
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
            <StatusTag label={categoryTypeLabel(editing.transactionType)} tone="primary" />
            {editing.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="bodySm" color="secondary">
            Dipakai oleh {usage} transaksi.
          </AppText>
        </AppCard>
      ) : null}

      <AppButton
        label={editing ? 'Simpan perubahan' : 'Simpan kategori'}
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
          onPress={() => void runArchiveOrRestore()}
        />
      ) : null}

      {editing && usage === 0 && !editing.archivedAt ? (
        <AppButton
          label="Hapus kategori"
          variant="destructive"
          fullWidth
          loading={saving}
          disabled={saving}
          onPress={confirmDelete}
        />
      ) : null}

      <AppText variant="bodySm" color="muted">
        Kategori yang masih dipakai transaksi diarsipkan, bukan dihapus, agar riwayat tetap utuh.
        Kategori arsip tidak muncul pada formulir transaksi baru.
      </AppText>
    </ScreenContainer>
  );
}

export function CategoryForm({ categoryId }: { categoryId?: string }) {
  const router = useRouter();
  const { state, uid } = useNativeStore();
  const editing = categoryId ? findCategoryForDetail(state, categoryId, uid) : undefined;

  if (categoryId && !editing) {
    return (
      <ScreenContainer title="Edit kategori" onBack={() => router.back()}>
        <ErrorState
          title="Kategori tidak ditemukan"
          message="Kategori ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke daftar"
          onAction={() => router.replace('/categories')}
        />
      </ScreenContainer>
    );
  }

  return <CategoryFormFields editing={editing} />;
}
