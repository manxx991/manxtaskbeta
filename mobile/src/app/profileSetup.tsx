import { useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { saveProfile } from '@manxtask/core/commands/profileCommands';
import type { StudentType } from '@manxtask/core/types';
import { AppButton, AppCard, AppInput, AppText, ErrorState, ScreenContainer } from '@/components';
import {
  PROFILE_STUDENT_TYPES,
  profileNeedsSetup,
  validateProfileDraft,
} from '@/features/profile/profileState';
import { subjectTerms } from '@/features/subjects/subjectState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';

interface ProfileErrors {
  displayName?: string;
  studentType?: string;
  general?: string;
}

function ProfileSetupForm() {
  const router = useRouter();
  const {
    user,
    uid,
    update,
    notify,
    saving,
    isDevelopmentMemory,
    isDevelopmentAuth,
    simulateNextSaveFailure,
  } = useNativeStore();
  const { colors, spacing, radius, componentSize } = useTheme();
  const needsSetup = profileNeedsSetup(user);
  const [name, setName] = useState(user?.displayName ?? '');
  const [studentType, setStudentType] = useState<StudentType>(user?.studentType ?? 'mahasiswa');
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);

  const submit = async () => {
    if (submittingRef.current) return;
    setErrors({});
    if (!uid) {
      setErrors({ general: 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.' });
      return;
    }
    const validation = validateProfileDraft({ displayName: name, studentType });
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    try {
      const result = await update((state) =>
        saveProfile(state, uid, validation.input, new Date().toISOString()),
      );
      if (result !== 'saved') {
        setErrors({
          general:
            'Belum tersimpan: penyimpanan perangkat gagal. Isian tetap dipertahankan; coba simpan lagi.',
        });
        return;
      }
      notify('Profil tersimpan di perangkat ini');
      router.replace('/');
    } catch {
      setErrors({ general: 'Profil belum tersimpan. Coba lagi.' });
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <ScreenContainer
      title={needsSetup ? 'Profil awal' : 'Edit profil'}
      onBack={needsSetup ? undefined : () => router.back()}
    >
      <View style={{ gap: spacing[2] }}>
        <AppText variant="headlineLg">
          {needsSetup ? 'Lengkapi profil awal' : 'Ubah profil'}
        </AppText>
        <AppText variant="bodySm" color="secondary">
          Nama panggilan dipakai menyapa di Beranda. Pilihan Siswa/Mahasiswa hanya menyesuaikan
          istilah tampilan; ketiga modul tetap sama.
        </AppText>
      </View>

      <AppCard>
        <View style={{ gap: spacing[4] }}>
          {errors.general ? (
            <ErrorState
              title="Belum tersimpan"
              message={errors.general}
              dismissLabel="Tutup"
              onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
            />
          ) : null}

          <AppInput
            testID="profile-name"
            label="Nama panggilan"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errors.displayName) {
                setErrors((prev) => ({ ...prev, displayName: undefined }));
              }
            }}
            error={errors.displayName}
            placeholder="Contoh: Rani"
            autoCapitalize="words"
            autoComplete="name"
            helperText="Wajib diisi. Dapat diubah lagi dari Profil dan pengaturan."
          />

          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd">Tipe profil</AppText>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Pilih tipe profil"
              style={{ gap: spacing[2] }}
            >
              {PROFILE_STUDENT_TYPES.map((option) => {
                const selected = studentType === option.value;
                const terms = subjectTerms(option.value);
                const description = `Istilah: ${terms.noun}, ${terms.teacherLabel.toLowerCase()}.`;
                return (
                  <Pressable
                    key={option.value}
                    testID={`profile-student-type-${option.value}`}
                    accessibilityRole="radio"
                    accessibilityLabel={`${option.label}. ${description}`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      setStudentType(option.value);
                      if (errors.studentType) {
                        setErrors((prev) => ({ ...prev, studentType: undefined }));
                      }
                    }}
                    style={({ pressed }) => [
                      {
                        minHeight: componentSize.buttonMinHeight,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing[3],
                        paddingHorizontal: spacing[4],
                        paddingVertical: spacing[2],
                        borderRadius: radius.input,
                        borderWidth: 1,
                        borderColor: selected ? colors.primary : colors.borderControl,
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : pressed
                            ? colors.surfaceMuted
                            : colors.surface,
                      },
                    ]}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={componentSize.icon}
                      color={selected ? colors.primary : colors.textMuted}
                    />
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <AppText
                        variant="labelLg"
                        color={selected ? 'onPrimaryContainer' : 'default'}
                      >
                        {option.label}
                      </AppText>
                      <AppText
                        variant="bodySm"
                        color={selected ? 'onPrimaryContainer' : 'secondary'}
                      >
                        {description}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {errors.studentType ? (
              <AppText variant="bodySm" color="danger">
                {errors.studentType}
              </AppText>
            ) : null}
          </View>

          <AppButton
            testID="profile-submit"
            label="Simpan profil"
            variant="primary"
            fullWidth
            loading={busy}
            disabled={busy || saving}
            onPress={() => void submit()}
          />

          {__DEV__ && isDevelopmentAuth ? (
            <AppText variant="bodySm" color="muted">
              {isDevelopmentMemory
                ? 'Mode development: profil hanya tersimpan di memori perangkat ini sampai aplikasi ditutup. Perubahan nama belum dikirim ke Firebase production.'
                : 'Mode development: autentikasi memakai adapter in-memory. Profil tersimpan di penyimpanan perangkat ini dan belum dikirim ke Firebase production.'}
            </AppText>
          ) : null}

          {__DEV__ && isDevelopmentMemory ? (
            <AppButton
              testID="profile-simulate-save-failure"
              label="Simulasikan gagal simpan (dev)"
              variant="secondary"
              fullWidth
              onPress={() => {
                simulateNextSaveFailure();
                notify('Fixture dev: simpan berikutnya akan gagal sekali');
              }}
            />
          ) : null}
        </View>
      </AppCard>
    </ScreenContainer>
  );
}

/** Key by uid agar state form akun sebelumnya tidak pernah terbawa saat ganti akun. */
export default function ProfileSetupRoute() {
  const { uid } = useNativeStore();
  return <ProfileSetupForm key={uid ?? 'signed-out'} />;
}
