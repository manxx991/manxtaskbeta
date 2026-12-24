import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  CurrencyInput,
  PickerField,
  ScreenContainer,
  StatusTag,
} from '@/components';
import {
  isValidLocalDateKey,
  validateOpeningBalanceDraft,
  type OpeningBalanceErrors,
} from '@/features/finance/financeState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { saveOpeningBalance } from '@manxtask/core/commands/walletCommands';
import {
  formatDateLong,
  formatRupiah,
  localDateKey,
} from '@manxtask/core/format';
import { walletSetupFor } from '@manxtask/core/migrate';

export default function OpeningBalanceScreen() {
  const router = useRouter();
  const { state, uid, update, notify, saving } = useNativeStore();
  const { spacing } = useTheme();
  const setup = walletSetupFor(state, uid);

  const setupExists =
    setup.openingCash !== 0 ||
    setup.openingCashless !== 0 ||
    Boolean(setup.startDate) ||
    Boolean(setup.isDemo);

  const initialCash = setupExists ? String(setup.openingCash) : '';
  const initialCashless = setupExists ? String(setup.openingCashless) : '';
  const initialStartDate = setup.startDate ?? localDateKey(new Date());

  const [cash, setCash] = useState(initialCash);
  const [cashless, setCashless] = useState(initialCashless);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [errors, setErrors] = useState<OpeningBalanceErrors>({});

  const validation = validateOpeningBalanceDraft({ cash, cashless, startDate });
  const previewTotal = validation.ok ? validation.total : 0;
  const startDateLabel = isValidLocalDateKey(startDate)
    ? formatDateLong(new Date(`${startDate}T00:00:00`))
    : startDate || 'Pilih tanggal';

  const isDirty =
    cash !== initialCash || cashless !== initialCashless || startDate !== initialStartDate;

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
    const value = isValidLocalDateKey(startDate)
      ? new Date(`${startDate}T00:00:00`)
      : new Date();
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      onValueChange: (_event, selectedDate) => {
        setStartDate(localDateKey(selectedDate));
        setErrors((prev) => ({ ...prev, startDate: undefined }));
      },
    });
  };

  const submit = async () => {
    const result = validateOpeningBalanceDraft({ cash, cashless, startDate });
    setErrors(result.errors);
    if (!result.ok) return;
    if (!uid) {
      setErrors({ cash: 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.' });
      return;
    }
    const outcome = await update((current) =>
      saveOpeningBalance(current, uid, {
        openingCash: result.openingCash,
        openingCashless: result.openingCashless,
        startDate: result.startDate,
      }),
    );
    if (outcome !== 'saved') return;
    notify('Saldo awal dompet tersimpan di perangkat ini');
    router.back();
  };

  return (
    <ScreenContainer title="Saldo awal dompet" onBack={handleBack}>
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' }}>
            <StatusTag
              label={setupExists ? 'Sudah diatur' : 'Belum diatur'}
              tone={setupExists ? 'success' : 'neutral'}
            />
            {setup.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="bodySm" color="secondary">
            Catat saldo awal untuk mulai memantau uang. Saldo ini ditambahkan ke transaksi yang
            kamu catat dan tidak dihitung sebagai pemasukan bulanan.
          </AppText>
          {setupExists ? (
            <AppText variant="bodySm" color="muted">
              Tersimpan: Cash {formatRupiah(setup.openingCash)} • Cashless{' '}
              {formatRupiah(setup.openingCashless)}
              {setup.startDate ? ` • mulai ${setup.startDate}` : ''}
            </AppText>
          ) : null}
          {setup.isDemo ? (
            <AppText variant="bodySm" color="warning">
              Saldo awal ini bagian dari data contoh/fixture akun ini.
            </AppText>
          ) : null}
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          <CurrencyInput
            label="Saldo awal Cash (IDR)"
            value={cash}
            onChangeText={(text) => {
              setCash(text);
              if (errors.cash) setErrors((prev) => ({ ...prev, cash: undefined }));
            }}
            error={errors.cash}
            placeholder="0"
          />
          <CurrencyInput
            label="Saldo awal Cashless (IDR)"
            value={cashless}
            onChangeText={(text) => {
              setCashless(text);
              if (errors.cashless) setErrors((prev) => ({ ...prev, cashless: undefined }));
            }}
            error={errors.cashless}
            placeholder="0"
          />
          <PickerField
            label="Tanggal mulai pencatatan"
            value={startDateLabel}
            iconName="calendar-outline"
            onPress={openDatePicker}
          />
          {errors.startDate ? (
            <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
              {errors.startDate}
            </AppText>
          ) : null}
          <AppText variant="labelLg">Total saldo awal {formatRupiah(previewTotal)}</AppText>
          <AppText variant="bodySm" color="muted">
            Nominal 0 diperbolehkan. Nominal kosong, negatif, desimal, atau melebihi batas aman
            ditolak. Cash dan Cashless adalah dompet pencatatan manual, bukan rekening bank atau
            e-wallet.
          </AppText>
        </View>
      </AppCard>

      <AppButton
        label="Simpan saldo awal"
        variant="primary"
        fullWidth
        loading={saving}
        disabled={saving}
        onPress={() => void submit()}
      />

      <AppText variant="bodySm" color="muted">
        Perubahan saldo awal hanya memengaruhi akun aktif dan langsung tercermin di Keuangan dan
        Beranda.
      </AppText>
    </ScreenContainer>
  );
}
