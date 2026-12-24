import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  BottomSheet,
  ChoiceChip,
  CurrencyInput,
  ErrorState,
  PickerField,
  ScreenContainer,
  SelectField,
  SubjectOptionRow,
} from '@/components';
import {
  transactionCategoryOptions,
  type TransactionCategoryOption,
} from '@/features/categories/categoryState';
import { isValidLocalDateKey } from '@/features/finance/financeState';
import {
  TRANSACTION_TYPE_OPTIONS,
  draftFromTransaction,
  validateTransactionDraft,
  type TransactionFormDraft,
  type TransactionFormErrors,
} from '@/features/finance/transactionState';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { findOwned } from '@manxtask/core/access';
import {
  createTransaction,
  updateTransaction,
} from '@manxtask/core/commands/transactionCommands';
import { walletBalances, walletLabel } from '@manxtask/core/finance';
import { formatDateLong, formatRupiah, localDateKey } from '@manxtask/core/format';
import { parseAmount } from '@manxtask/core/money';
import type {
  MoneyTransaction,
  PaymentType,
  TransactionType,
} from '@manxtask/core/types';

function TransactionFormFields({
  editing,
  initialType,
}: {
  editing?: MoneyTransaction;
  initialType?: TransactionType;
}) {
  const router = useRouter();
  const { state, uid, commit, notify, saving } = useNativeStore();
  const { spacing } = useTheme();

  const [draftId] = useState(() => nativeIdGenerator.next());
  const initialDraft = useMemo<TransactionFormDraft>(() => {
    if (editing) return draftFromTransaction(editing);
    const today = new Date();
    return {
      type: initialType ?? 'expense',
      amount: '',
      categoryId: '',
      paymentType: 'cashless',
      date: localDateKey(today),
      note: '',
    };
  }, [editing, initialType]);

  const [type, setType] = useState<TransactionType>(initialDraft.type as TransactionType);
  const [amount, setAmount] = useState(initialDraft.amount);
  const [categoryId, setCategoryId] = useState(initialDraft.categoryId);
  const [paymentType, setPaymentType] = useState<PaymentType>(
    initialDraft.paymentType as PaymentType,
  );
  const [date, setDate] = useState(initialDraft.date);
  const [note, setNote] = useState(initialDraft.note);
  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);

  const wallets = walletBalances(state, uid);
  const categoryOptions: TransactionCategoryOption[] = useMemo(
    () => transactionCategoryOptions(state, type, editing),
    [state, type, editing],
  );
  const selectedCategory = categoryOptions.find((option) => option.id === categoryId);
  const categoryValue = !categoryId
    ? 'Pilih kategori'
    : selectedCategory
      ? `${selectedCategory.name}${selectedCategory.archived ? ' (diarsipkan)' : ''}${selectedCategory.typeMismatch ? ' (jenis berbeda)' : ''}`
      : 'Kategori tidak ditemukan';

  const parsedAmount = parseAmount(amount);
  const previewAmount = parsedAmount.ok ? parsedAmount.value : 0;
  const dateLabel = isValidLocalDateKey(date)
    ? formatDateLong(new Date(`${date}T00:00:00`))
    : date || 'Pilih tanggal';

  const currentDraft: TransactionFormDraft = {
    type,
    amount,
    categoryId,
    paymentType,
    date,
    note,
  };

  const isDirty = useMemo(
    () => JSON.stringify(currentDraft) !== JSON.stringify(initialDraft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, amount, categoryId, paymentType, date, note, initialDraft],
  );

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

  const openDatePicker = () => {
    const value = isValidLocalDateKey(date) ? new Date(`${date}T00:00:00`) : new Date();
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      onValueChange: (_event, selectedDate) => {
        setDate(localDateKey(selectedDate));
        setErrors((prev) => ({ ...prev, date: undefined, general: undefined }));
      },
    });
  };

  const submit = async () => {
    const now = new Date();
    const validation = validateTransactionDraft(state, uid, currentDraft, {
      editing,
      draftId,
      now,
    });
    setErrors(validation.errors);
    if (!validation.ok) return;

    const ts = now.toISOString();
    const result = await commit((current) =>
      editing
        ? updateTransaction(current, editing.id, validation.input, ts)
        : createTransaction(current, uid ?? '', draftId, validation.input, ts),
    );
    if (!result.ok) {
      setErrors((prev) => ({
        ...prev,
        general: result.error ?? 'Transaksi belum tersimpan.',
      }));
      return;
    }
    notify(
      editing
        ? 'Perubahan transaksi tersimpan di perangkat ini'
        : 'Transaksi tersimpan di perangkat ini',
    );
    router.back();
  };

  return (
    <ScreenContainer
      title={editing ? 'Edit transaksi' : 'Catat transaksi'}
      onBack={handleBack}
    >
      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Jenis transaksi</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {TRANSACTION_TYPE_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  selected={type === option.value}
                  accessibilityRole="radio"
                  onPress={() => {
                    if (type !== option.value) {
                      setType(option.value);
                      setCategoryId('');
                    }
                  }}
                />
              ))}
            </View>
          </View>

          <CurrencyInput
            label="Nominal (IDR)"
            value={amount}
            onChangeText={(text) => {
              setAmount(text);
              if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
            }}
            error={errors.amount}
            placeholder="Contoh: 25000"
          />
          {previewAmount > 0 ? (
            <AppText variant="bodySm" color="secondary" style={{ marginTop: -8 }}>
              {formatRupiah(previewAmount)}
            </AppText>
          ) : null}

          <SelectField
            label="Kategori"
            value={categoryValue}
            placeholder="Pilih kategori"
            onPress={() => setCategorySheetOpen(true)}
            error={errors.category}
            helperText={
              categoryOptions.length === 0
                ? `Belum ada kategori ${type === 'income' ? 'pemasukan' : 'pengeluaran'} aktif.`
                : undefined
            }
          />

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Dompet</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {(['cash', 'cashless'] as const).map((wallet) => (
                <ChoiceChip
                  key={wallet}
                  label={`${walletLabel[wallet]} • ${formatRupiah(wallets[wallet])}`}
                  selected={paymentType === wallet}
                  accessibilityRole="radio"
                  onPress={() => setPaymentType(wallet)}
                />
              ))}
            </View>
            {errors.paymentType ? (
              <AppText variant="bodySm" color="danger">
                {errors.paymentType}
              </AppText>
            ) : null}
          </View>

          <PickerField
            label="Tanggal"
            value={dateLabel}
            iconName="calendar-outline"
            onPress={openDatePicker}
          />
          {errors.date ? (
            <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
              {errors.date}
            </AppText>
          ) : null}

          <AppInput
            label="Catatan"
            value={note}
            onChangeText={setNote}
            placeholder="Opsional"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            inputStyle={{ minHeight: 80, paddingTop: 12, paddingBottom: 12 }}
          />
        </View>
      </AppCard>

      {errors.general ? (
        <ErrorState
          title="Transaksi belum dapat disimpan"
          message={errors.general}
          dismissLabel="Tutup"
          onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
        />
      ) : null}

      <AppButton
        label={editing ? 'Simpan perubahan' : 'Simpan transaksi'}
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
        visible={categorySheetOpen}
        title="Pilih kategori"
        onClose={() => setCategorySheetOpen(false)}
      >
        {categoryOptions.length === 0 ? (
          <AppText variant="bodySm" color="muted">
            Belum ada kategori {type === 'income' ? 'pemasukan' : 'pengeluaran'} aktif.
          </AppText>
        ) : (
          categoryOptions.map((option) => (
            <SubjectOptionRow
              key={option.id}
              label={`${option.name}${option.archived ? ' (diarsipkan)' : ''}${option.typeMismatch ? ' (jenis berbeda)' : ''}`}
              archived={option.archived || option.typeMismatch}
              selected={categoryId === option.id}
              onPress={() => {
                setCategoryId(option.id);
                setCategorySheetOpen(false);
              }}
            />
          ))
        )}
        <AppButton
          label="Kelola kategori"
          variant="secondary"
          fullWidth
          onPress={() => {
            setCategorySheetOpen(false);
            router.push('/categories');
          }}
        />
      </BottomSheet>
    </ScreenContainer>
  );
}

export function TransactionForm({
  transactionId,
  initialType,
}: {
  transactionId?: string;
  initialType?: TransactionType;
}) {
  const router = useRouter();
  const { state, uid } = useNativeStore();
  const editing = transactionId ? findOwned(state.transactions, transactionId, uid) : undefined;

  if (transactionId && !editing) {
    return (
      <ScreenContainer title="Edit transaksi" onBack={() => router.back()}>
        <ErrorState
          title="Transaksi tidak ditemukan"
          message="Transaksi ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke Keuangan"
          onAction={() => router.replace('/money')}
        />
      </ScreenContainer>
    );
  }

  return <TransactionFormFields editing={editing} initialType={initialType} />;
}
