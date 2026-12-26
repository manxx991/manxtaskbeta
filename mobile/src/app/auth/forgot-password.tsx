import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ErrorState,
  ScreenContainer,
} from '@/components';
import { AuthHeader } from '@/features/auth/AuthHeader';
import { hasErrors, validateForgotDraft } from '@/features/auth/authValidation';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { mapAuthError } from '@manxtask/core/auth/types';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { auth } = useNativeStore();
  const { spacing } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setFormError(null);
    const nextErrors = validateForgotDraft(email);
    setError(nextErrors.email);
    if (hasErrors(nextErrors)) return;
    setBusy(true);
    try {
      await auth.resetPassword(email.trim());
      setSentTo(email.trim());
    } catch (caught) {
      setFormError(mapAuthError(caught).message);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <ScreenContainer title="Lupa kata sandi" onBack={() => router.back()}>
        <AuthHeader
          logoVariant="mark"
          logoSize="md"
          title="Permintaan dicatat"
          subtitle="Mode development belum memiliki layanan email."
        />
        <AppCard>
          <View style={{ gap: spacing[3] }}>
            <AppText variant="bodyMd">
              Permintaan pemulihan untuk {sentTo} sudah dicatat oleh adapter autentikasi
              development di perangkat ini.
            </AppText>
            <AppText variant="bodySm" color="secondary">
              Email pemulihan belum dikirim karena layanan email/Firebase Authentication
              production belum tersedia pada Phase 6A. Pada production, tautan pemulihan akan
              dikirim oleh Firebase Authentication.
            </AppText>
            <AppButton
              testID="forgot-back-link"
              label="Kembali ke masuk"
              variant="primary"
              fullWidth
              onPress={() => router.replace('/auth/login')}
            />
          </View>
        </AppCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Lupa kata sandi" onBack={() => router.back()}>
      <AuthHeader
        logoVariant="mark"
        logoSize="md"
        title="Lupa kata sandi"
        subtitle="Masukkan email akun untuk meminta pemulihan kata sandi."
      />

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          {formError ? (
            <ErrorState
              title="Permintaan belum berhasil"
              message={formError}
              dismissLabel="Tutup"
              onDismiss={() => setFormError(null)}
            />
          ) : null}

          <AppInput
            testID="forgot-email"
            label="Email"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (error) setError(undefined);
            }}
            error={error}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            placeholder="nama@email.com"
            onSubmitEditing={() => void submit()}
          />

          <AppButton
            testID="forgot-submit"
            label="Kirim permintaan pemulihan"
            variant="primary"
            fullWidth
            loading={busy}
            disabled={busy}
            onPress={() => void submit()}
          />

          <AppText variant="bodySm" color="muted">
            Permintaan pemulihan membutuhkan email yang valid. Tidak ada input OTP enam digit
            karena mekanisme tersebut belum ditetapkan pada PRD.
          </AppText>
        </View>
      </AppCard>

      <AppCard>
        <AppButton
          testID="forgot-login-link"
          label="Kembali ke masuk"
          variant="secondary"
          fullWidth
          onPress={() => router.replace('/auth/login')}
        />
      </AppCard>
    </ScreenContainer>
  );
}
