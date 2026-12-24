import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  ChoiceChip,
  CurrencyInput,
  ErrorState,
  PickerField,
  ScreenContainer,
} from '@/components';
import { isValidLocalDateKey } from '@/features/finance/financeState';
import { validateTransferDraft } from '@/features/finance/transactionState';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { transferWallet } from '@manxtask/core/commands/walletCommands';
import { walletBalances, walletLabel } from '@manxtask/core/finance';
import { formatDateLong, formatRupiah, localDateKey } from '@manxtask/core/format';
import type { PaymentType } from '@manxtask/core/types';

export function TransferForm() {
  const router = useRouter();
  const { state, uid, commit, notify, saving } = useNativeStore();
  const { spacing } = useTheme();

  const [draftId] = useState(() => nativeIdGenerator.next());
  const [fromWallet, setFromWallet] = useState<PaymentType>('cash');
  const [toWallet, setToWallet] = useState<PaymentType>('cashless');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => localDateKey(new Date()));

  const initial = {
    fromWallet: 'cash' as PaymentType,
    toWallet: 'cashless' as PaymentType,
    amount: '',
    date: localDateKey(new Date()),
  };

  const wallets = walletBalances(state, uid);
  const currentDraft = { fromWallet, toWallet, amount, date };
  const isDirty = JSON.stringify(currentDraft) !== JSON.stringify(initial);

  const liveValidation = validateTransferDraft(state, uid, currentDraft, { now: new Date() });
  const preview =
    liveValidation.ok && fromWallet !== toWallet && liveValidation.amountValue > 0
      ? {
          ...wallets,
          [fromWallet]: wallets[fromWallet] - liveValidation.amountValue,
          [toWallet]: wallets[toWallet] + liveValidation.amountValue,
        }
      : null;

  const dateLabel = isValidLocalDateKey(date)
    ? formatDateLong(new Date(`${date}T00:00:00`))
    : date || 'Pilih tanggal';

  const [errors, setErrors] = useState<{
    amount?: string;
    date?: string;
    general?: string;
  }>({});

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
    const validation = validateTransferDraft(state, uid, currentDraft, { now });
    if (!validation.ok) {
      setErrors({
        amount: validation.errors.amount,
        date: validation.errors.date,
        general: validation.errors.general,
      });
      return;
    }
    setErrors({});
    const result = await commit((current) =>
      transferWallet(current, uid ?? '', draftId, validation.input, now.toISOString()),
    );
    if (!result.ok) {
      setErrors({ general: result.error ?? 'Transfer belum tersimpan.' });
      return;
    }
    notify(
      `Transfer ${formatRupiah(validation.amountValue)} dari ${walletLabel[fromWallet]} ke ${walletLabel[toWallet]} tersimpan di perangkat ini`,
    );
    router.back();
  };

  return (
    <ScreenContainer title="Transfer antar-dompet" onBack={handleBack}>
      <AppCard>
        <AppText variant="bodySm" color="secondary">
          Pindahkan saldo antara Cash dan Cashless. Transfer internal tidak mengubah total saldo
          dan tidak dihitung sebagai pemasukan atau pengeluaran.
        </AppText>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Dompet asal</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {(['cash', 'cashless'] as const).map((wallet) => (
                <ChoiceChip
                  key={wallet}
                  label={`${walletLabel[wallet]} • ${formatRupiah(wallets[wallet])}`}
                  selected={fromWallet === wallet}
                  accessibilityRole="radio"
                  onPress={() => setFromWallet(wallet)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Dompet tujuan</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {(['cash', 'cashless'] as const).map((wallet) => (
                <ChoiceChip
                  key={wallet}
                  label={`${walletLabel[wallet]} • ${formatRupiah(wallets[wallet])}`}
                  selected={toWallet === wallet}
                  accessibilityRole="radio"
                  onPress={() => setToWallet(wallet)}
                />
              ))}
            </View>
          </View>

          <CurrencyInput
            label="Nominal (IDR)"
            value={amount}
            onChangeText={(text) => {
              setAmount(text);
              if (errors.amount || errors.general) {
                setErrors((prev) => ({ ...prev, amount: undefined, general: undefined }));
              }
            }}
            error={errors.amount}
            placeholder="Contoh: 50000"
          />

          <PickerField
            label="Tanggal transfer"
            value={dateLabel}
            iconName="calendar-outline"
            onPress={openDatePicker}
          />
          {errors.date ? (
            <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
              {errors.date}
            </AppText>
          ) : null}
        </View>
      </AppCard>

      {preview ? (
        <AppCard>
          <View style={{ gap: spacing[2] }}>
            <AppText variant="titleMd">Pratinjau setelah transfer</AppText>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="bodySm" color="secondary">
                {walletLabel.cash} menjadi
              </AppText>
              <AppText variant="labelLg">{formatRupiah(preview.cash)}</AppText>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="bodySm" color="secondary">
                {walletLabel.cashless} menjadi
              </AppText>
              <AppText variant="labelLg">{formatRupiah(preview.cashless)}</AppText>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="bodySm" color="secondary">
                Total saldo tetap
              </AppText>
              <AppText variant="labelLg">
                {formatRupiah(preview.cash + preview.cashless)}
              </AppText>
            </View>
          </View>
        </AppCard>
      ) : null}

      {errors.general ? (
        <ErrorState
          title="Transfer belum dapat disimpan"
          message={errors.general}
          dismissLabel="Tutup"
          onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
        />
      ) : null}

      <AppButton
        label="Simpan transfer"
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving}
        onPress={() => void submit()}
      />

      <AppText variant="bodySm" color="muted">
        Catatan transfer belum didukung oleh command domain saat ini. Perubahan langsung
        tercermin di Keuangan dan Beranda setelah tersimpan.
      </AppText>
    </ScreenContainer>
  );
}
