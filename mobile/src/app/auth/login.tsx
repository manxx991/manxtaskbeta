import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ErrorState,
  PasswordInput,
  ScreenContainer,
} from '@/components';
import { AuthHeader } from '@/features/auth/AuthHeader';
import { hasErrors, validateLoginDraft } from '@/features/auth/authValidation';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { mapAuthError } from '@manxtask/core/auth/types';

export default function LoginScreen() {
  const router = useRouter();
  const { auth, isDevelopmentAuth, sessionExpired, dismissSessionExpired } = useNativeStore();
  const { spacing, componentSize } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setFormError(null);
    const nextErrors = validateLoginDraft(email, password);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    dismissSessionExpired();
    setBusy(true);
    try {
      await auth.signIn(email.trim(), password);
    } catch (error) {
      setFormError(mapAuthError(error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title="Masuk">
      <AuthHeader
        title="Masuk ke akunmu"
        subtitle="Tugas, jadwal, dan keuangan tersimpan per akun di perangkat ini."
      />

      {sessionExpired ? (
        <ErrorState
          title="Sesi berakhir"
          message="Sesi sebelumnya sudah tidak aktif. Silakan masuk kembali untuk melanjutkan."
          dismissLabel="Tutup"
          onDismiss={dismissSessionExpired}
        />
      ) : null}

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          {formError ? (
            <ErrorState
              title="Belum berhasil masuk"
              message={formError}
              dismissLabel="Tutup"
              onDismiss={() => setFormError(null)}
            />
          ) : null}

          <AppInput
            testID="login-email"
            label="Email"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            placeholder="nama@email.com"
          />

          <PasswordInput
            testID="login-password"
            label="Kata sandi"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={errors.password}
            autoComplete="current-password"
            onSubmitEditing={() => void submit()}
          />

          <AppButton
            testID="login-submit"
            label="Masuk"
            variant="primary"
            fullWidth
            loading={busy}
            disabled={busy}
            onPress={() => void submit()}
          />

          {__DEV__ && isDevelopmentAuth ? (
            <AppText variant="bodySm" color="muted">
              Mode development: autentikasi memakai adapter in-memory di perangkat. Kata sandi dan
              akun tidak dikirim ke server.
            </AppText>
          ) : null}
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <Pressable
            testID="login-register-link"
            accessibilityRole="button"
            accessibilityLabel="Belum punya akun? Buat akun"
            onPress={() => router.push('/auth/register')}
            style={{ minHeight: componentSize.touchTarget, justifyContent: 'center' }}
          >
            <AppText variant="labelMd" color="primary">
              Belum punya akun? Buat akun
            </AppText>
          </Pressable>
          <Pressable
            testID="login-forgot-link"
            accessibilityRole="button"
            accessibilityLabel="Lupa kata sandi"
            onPress={() => router.push('/auth/forgot-password')}
            style={{ minHeight: componentSize.touchTarget, justifyContent: 'center' }}
          >
            <AppText variant="labelMd" color="primary">
              Lupa kata sandi
            </AppText>
          </Pressable>
        </View>
      </AppCard>
    </ScreenContainer>
  );
}
