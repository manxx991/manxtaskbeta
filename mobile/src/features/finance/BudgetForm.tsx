import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  CurrencyInput,
  ErrorState,
  ScreenContainer,
  StatusTag,
} from '@/components';
import { validateBudgetDraft, type BudgetFormErrors } from '@/features/finance/budgetState';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { saveBudget } from '@manxtask/core/commands/budgetCommands';
import { budgetFor } from '@manxtask/core/finance';
import {
  formatRupiah,
  isValidMonthKey,
  monthKey,
  monthLabel,
} from '@manxtask/core/format';
import { parseAmount } from '@manxtask/core/money';

/**
 * Form tambah/edit anggaran untuk satu periode. Identitas periode adalah kunci domain
 * (satu anggaran per pemilik per bulan); draft ID tetap menjaga retry tidak menduplikasi.
 * Perubahan hanya menyentuh koleksi budgets, tidak mengubah saldo atau transaksi.
 */
export function BudgetForm({ initialPeriod }: { initialPeriod?: string }) {
  const router = useRouter();
  const { state, uid, commit, notify, saving } = useNativeStore();
  const { spacing } = useTheme();

  const period = useMemo(() => {
    if (initialPeriod && isValidMonthKey(initialPeriod)) return initialPeriod;
    return monthKey(new Date());
  }, [initialPeriod]);

  const existing = budgetFor(state, period, uid);
  const initialAmount = existing ? String(existing.limitMinor) : '';

  const [draftId] = useState(() => nativeIdGenerator.next());
  const [amount, setAmount] = useState(initialAmount);
  const [errors, setErrors] = useState<BudgetFormErrors>({});
  const submittingRef = useRef(false);

  const parsedAmount = parseAmount(amount);
  const previewAmount = parsedAmount.ok ? parsedAmount.value : 0;
  const isDirty = amount !== initialAmount;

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

  const submit = async () => {
    if (submittingRef.current) return;
    const validation = validateBudgetDraft({ period, amount });
    setErrors(validation.errors);
    if (!validation.ok) return;
    if (!uid) {
      setErrors((prev) => ({
        ...prev,
        general: 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.',
      }));
      return;
    }
    submittingRef.current = true;
    try {
      const ts = new Date().toISOString();
      const result = await commit((current) =>
        saveBudget(current, uid, draftId, validation.input, ts),
      );
      if (!result.ok) {
        setErrors((prev) => ({
          ...prev,
          general: result.error ?? 'Anggaran belum tersimpan.',
        }));
        return;
      }
      notify(
        existing
          ? `Anggaran ${monthLabel(period)} diperbarui di perangkat ini`
          : `Anggaran ${monthLabel(period)} tersimpan di perangkat ini`,
      );
      router.back();
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <ScreenContainer
      title={existing ? 'Edit anggaran' : 'Atur anggaran'}
      onBack={handleBack}
    >
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing[2],
              flexWrap: 'wrap',
            }}
          >
            <View style={{ gap: 2, flexShrink: 1 }}>
              <AppText variant="labelSm" color="muted">
                Periode anggaran
              </AppText>
              <AppText variant="titleMd">{monthLabel(period)}</AppText>
            </View>
            <StatusTag
              label={existing ? 'Sudah ada' : 'Belum ada'}
              tone={existing ? 'primary' : 'neutral'}
            />
          </View>
          <AppText variant="bodySm" color="secondary">
            {existing
              ? `Anggaran ${monthLabel(period)} sudah ada sebesar ${formatRupiah(existing.limitMinor)}. Menyimpan akan memperbarui batasnya; saldo dan transaksi tidak berubah.`
              : `Belum ada anggaran untuk ${monthLabel(period)}. Satu akun memiliki paling banyak satu anggaran per bulan.`}
          </AppText>
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <CurrencyInput
            label="Nominal batas (IDR)"
            value={amount}
            onChangeText={(text) => {
              setAmount(text);
              if (errors.amount || errors.general) {
                setErrors((prev) => ({ ...prev, amount: undefined, general: undefined }));
              }
            }}
            error={errors.amount}
            placeholder="500000"
            helperText="Anggaran berfungsi sebagai peringatan, bukan larangan mencatat pengeluaran."
          />
          {previewAmount > 0 ? (
            <AppText variant="bodySm" color="secondary" style={{ marginTop: -8 }}>
              {formatRupiah(previewAmount)}
            </AppText>
          ) : null}
        </View>
      </AppCard>

      {errors.period ? (
        <ErrorState
          title="Periode anggaran tidak valid"
          message={errors.period}
          dismissLabel="Tutup"
          onDismiss={() => setErrors((prev) => ({ ...prev, period: undefined }))}
        />
      ) : null}

      {errors.general ? (
        <ErrorState
          title="Anggaran belum dapat disimpan"
          message={errors.general}
          dismissLabel="Tutup"
          onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
        />
      ) : null}

      <AppButton
        label={existing ? 'Simpan perubahan' : 'Simpan anggaran'}
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving}
        onPress={() => void submit()}
      />

      <AppText variant="bodySm" color="muted">
        Nominal wajib angka bulat Rupiah lebih dari nol, maksimal Rp1.000.000.000.000. Perubahan
        anggaran tidak mengubah saldo, pemasukan, pengeluaran, atau riwayat transaksi. Data
        disimpan di memori development dan hilang saat aplikasi ditutup.
      </AppText>
    </ScreenContainer>
  );
}
