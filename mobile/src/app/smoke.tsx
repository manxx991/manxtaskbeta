import { useCallback, useEffect, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ErrorState,
  IconButton,
  PasswordInput,
  ScreenContainer,
  ThemeSwitcher,
} from '@/components';
import { runCoreSmoke, type SmokeResult } from '@/dev/smokeCore';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';

function SmokeScreenDev() {
  const router = useRouter();
  const { notify } = useNativeStore();
  const { resolvedTheme, preference, colors, spacing } = useTheme();
  const [result, setResult] = useState<SmokeResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleInput, setSampleInput] = useState('');
  const [samplePassword, setSamplePassword] = useState('');

  const run = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const next = await runCoreSmoke(nativeIdGenerator, `${resolvedTheme} (${preference})`);
      setResult(next);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught));
    } finally {
      setRunning(false);
    }
  }, [resolvedTheme, preference]);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <ScreenContainer title="Smoke test core (dev)" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="labelLg">
          Tema aktif: {resolvedTheme} (preferensi: {preference})
        </AppText>
        <ThemeSwitcher />
        <AppText variant="bodySm" color="muted">
          Ganti tema lalu jalankan ulang smoke test untuk memeriksa pembacaan runtime.
        </AppText>
      </AppCard>

      <AppButton
        label={running ? 'Menjalankan…' : 'Jalankan ulang smoke test'}
        variant="primary"
        fullWidth
        loading={running}
        onPress={() => void run()}
      />

      <AppCard>
        <AppText variant="titleMd">Komponen dasar (dev)</AppText>
        <AppInput
          label="Contoh input"
          value={sampleInput}
          onChangeText={setSampleInput}
          placeholder="Tulis teks uji"
          helperText="Komponen AppInput"
        />
        <PasswordInput
          label="Contoh kata sandi"
          value={samplePassword}
          onChangeText={setSamplePassword}
          placeholder="Minimal 6 karakter"
          error={
            samplePassword.length > 0 && samplePassword.length < 6
              ? 'Kata sandi minimal 6 karakter'
              : null
          }
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], alignItems: 'center' }}>
          <AppButton
            label="Snackbar uji"
            variant="secondary"
            onPress={() => notify('Snackbar uji tampil dari komposisi native')}
          />
          <AppButton label="Nonaktif" variant="secondary" disabled onPress={() => {}} />
          <IconButton
            iconName="settings-outline"
            accessibilityLabel="Ikon pengaturan uji"
            disabled
            onPress={() => {}}
          />
        </View>
      </AppCard>

      {error ? (
        <ErrorState
          title="Smoke test gagal dijalankan"
          message={error}
          actionLabel="Coba lagi"
          onAction={() => void run()}
        />
      ) : null}

      {running && !result ? (
        <View style={{ alignItems: 'center', padding: spacing[4] }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}

      {result ? (
        <>
          <AppCard>
            <AppText variant="titleMd">Ringkasan</AppText>
            <AppText variant="bodySm" color={result.failCount === 0 ? 'success' : 'danger'}>
              {result.passCount} PASS, {result.failCount} FAIL dari {result.checks.length} pemeriksaan
            </AppText>
            <AppText variant="bodySm" color="muted">
              Selesai: {result.finishedAt}
            </AppText>
            <AppText variant="labelMd">Runtime</AppText>
            <AppText variant="bodySm" color="secondary">
              Hermes: {String(result.facts.isHermes)}
              {result.facts.hermesVersion ? ` (${result.facts.hermesVersion})` : ''}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              Timezone: {result.facts.timezone}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              Intl Number/DateTime: {String(result.facts.hasIntlNumberFormat)}/{String(result.facts.hasIntlDateTimeFormat)}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              crypto.randomUUID: {String(result.facts.hasCryptoRandomUUID)} | structuredClone:{' '}
              {String(result.facts.hasStructuredClone)} | MAX_SAFE_INTEGER:{' '}
              {result.facts.maxSafeInteger}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              Locale id-ID sample: {result.facts.localeSample}
            </AppText>
          </AppCard>

          {result.checks.map((check) => (
            <AppCard key={check.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
                <View
                  style={{
                    backgroundColor:
                      check.status === 'PASS' ? colors.successContainer : colors.dangerContainer,
                    borderRadius: 999,
                    paddingHorizontal: spacing[2],
                    paddingVertical: 2,
                  }}
                >
                  <AppText
                    variant="labelSm"
                    color={check.status === 'PASS' ? 'success' : 'danger'}
                  >
                    {check.status}
                  </AppText>
                </View>
                <AppText variant="labelMd" style={{ flex: 1 }}>
                  {check.label}
                </AppText>
              </View>
              <AppText variant="bodySm" color="secondary">
                {check.detail}
              </AppText>
            </AppCard>
          ))}
        </>
      ) : null}
    </ScreenContainer>
  );
}

export default function SmokeScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <SmokeScreenDev />;
}
