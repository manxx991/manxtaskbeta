import { useState } from 'react';
import { View } from 'react-native';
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
import { hasErrors, validateRegisterDraft } from '@/features/auth/authValidation';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { mapAuthError } from '@manxtask/core/auth/types';

export default function RegisterScreen() {
  const router = useRouter();
  const { auth, isDevelopmentAuth } = useNativeStore();
  const { spacing } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setFormError(null);
    const nextErrors = validateRegisterDraft(email, password);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setBusy(true);
    try {
      await auth.signUp(email.trim(), password, name.trim() || undefined);
    } catch (error) {
      setFormError(mapAuthError(error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title="Daftar" onBack={() => router.back()}>
      <AuthHeader
        logoSize="sm"
        title="Buat akun"
        subtitle="Akun baru memakai data terpisah dari akun lain di perangkat ini."
      />

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          {formError ? (
            <ErrorState
              title="Belum berhasil membuat akun"
              message={formError}
              dismissLabel="Tutup"
              onDismiss={() => setFormError(null)}
            />
          ) : null}

          <AppInput
            testID="register-name"
            label="Nama panggilan (opsional)"
            value={name}
            onChangeText={setName}
            helperText="Dipakai menyapa di Beranda. Bisa diubah nanti."
            autoCapitalize="words"
            autoComplete="name"
            placeholder="Contoh: Rani"
          />

          <AppInput
            testID="register-email"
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
            testID="register-password"
            label="Kata sandi"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={errors.password}
            helperText="Minimal 6 karakter. Kebijakan kata sandi final mengikuti keputusan PRD OQ-04."
            autoComplete="new-password"
            onSubmitEditing={() => void submit()}
          />

          <AppButton
            testID="register-submit"
            label="Buat akun"
            variant="primary"
            fullWidth
            loading={busy}
            disabled={busy}
            onPress={() => void submit()}
          />

          {__DEV__ && isDevelopmentAuth ? (
            <AppText variant="bodySm" color="muted">
              Mode development: akun baru hanya tersimpan di memori perangkat ini sampai aplikasi
              ditutup.
            </AppText>
          ) : null}
        </View>
      </AppCard>

      <AppCard>
        <AppButton
          testID="register-login-link"
          label="Sudah punya akun? Masuk"
          variant="secondary"
          fullWidth
          onPress={() => router.replace('/auth/login')}
        />
      </AppCard>
    </ScreenContainer>
  );
}
