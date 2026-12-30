import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AppCard,
  AppText,
  BrandLogo,
  ErrorState,
  LoadingState,
  ScreenContainer,
  Snackbar,
} from '@/components';
import { profileNeedsSetup } from '@/features/profile/profileState';
import { StorageIssueScreen } from '@/features/storage/StorageIssueScreen';
import { isStorageBlocked } from '@/features/storage/storageState';
import { createMemoryDevicePreferences } from '@/platform/memoryDevicePreferences';
import {
  createNativeRuntime,
  planNativeRuntime,
  readNativeRuntimeEnv,
} from '@/platform/nativeRuntime';
import { PRODUCTION_AUTH_REQUIRED_ENV_VARS } from '@/platform/runtimeMode';
import { NativeStoreProvider, useNativeStore } from '@/store/NativeStoreProvider';
import { ThemeProvider, useTheme } from '@/theme';

const AUTH_ROUTES = ['auth/login', 'auth/register', 'auth/forgot-password'] as const;
const PROTECTED_ROUTES = [
  '(tabs)',
  'profileSetup',
  'settings',
  'taskDetail',
  'classDetail',
  'subjects',
  'subjectForm',
  'opening',
  'transactions',
  'transactionDetail',
  'transfer',
  'categories',
  'categoryForm',
  'budget',
  'budgetForm',
  'report',
  'chartProbe',
  'storageBench',
  'sync',
  'reminders',
  'new/task',
  'new/class',
  'new/transaction',
  'smoke',
] as const;

function ProductionConfigError({ error }: { error: string }) {
  const { resolvedTheme } = useTheme();
  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <ScreenContainer title="ManxTask" storeStatus={false}>
        <BrandLogo variant="full" size="md" accessibilityLabel="Logo ManxTask" />
        <ErrorState
          title="Konfigurasi produksi tidak valid"
          message="Aplikasi tidak dapat dibuka karena konfigurasi build produksi belum lengkap atau berisi mode yang tidak diizinkan."
        />
        <AppCard testID="production-config-error">
          <AppText variant="titleMd">Detail konfigurasi</AppText>
          <AppText variant="bodySm" color="secondary" testID="production-config-error-message">
            {error}
          </AppText>
          <AppText variant="labelMd">Variabel wajib untuk build produksi:</AppText>
          {PRODUCTION_AUTH_REQUIRED_ENV_VARS.map((name) => (
            <AppText key={name} variant="bodySm" color="secondary">
              {name}
            </AppText>
          ))}
          <AppText variant="bodySm" color="muted">
            Opsional: EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, EXPO_PUBLIC_SYNC_MODE=firebase,
            EXPO_PUBLIC_AUTH_MODE=firebase. Nilai EXPO_PUBLIC_* ikut masuk ke bundle publik.
          </AppText>
        </AppCard>
      </ScreenContainer>
    </>
  );
}

function SessionLoadingScreen() {
  const { resolvedTheme } = useTheme();
  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <ScreenContainer scroll={false} storeStatus={false}>
        <BrandLogo variant="full" size="md" accessibilityLabel="Logo ManxTask" />
        <LoadingState label="Menyiapkan sesi…" />
      </ScreenContainer>
    </>
  );
}

function RootNavigator() {
  const {
    ready,
    uid,
    user,
    storageStatus,
    notificationRoute,
    clearNotificationRoute,
  } = useNativeStore();
  const { resolvedTheme, colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const statusBarStyle = resolvedTheme === 'dark' ? 'light' : 'dark';
  const inAuthGroup = segments[0] === 'auth';
  const onProfileSetup = segments[0] === 'profileSetup';
  const needsProfileSetup = profileNeedsSetup(user);
  const storageBlocked = isStorageBlocked(storageStatus);

  // Tap notifikasi pengingat (termasuk cold start) -> buka detail tugas/jadwal.
  // Bila entitas sudah dihapus, store sudah menampilkan pesan jelas; layar detail juga
  // menampilkan keadaan "tidak ditemukan" dengan tombol kembali.
  useEffect(() => {
    if (!notificationRoute || !ready || storageBlocked) return;
    const target = notificationRoute;
    clearNotificationRoute();
    router.push(target as never);
  }, [notificationRoute, ready, storageBlocked, clearNotificationRoute, router]);

  // Guard deklaratif tambahan selain Stack.Protected: pastikan deep link protected tidak
  // pernah tampil saat belum login, akun tanpa nama diarahkan ke /profileSetup, dan
  // layar auth tidak tampil saat sudah login.
  useEffect(() => {
    if (!ready || storageBlocked) return;
    if (!uid) {
      if (!inAuthGroup) router.replace('/auth/login');
      return;
    }
    // Tunggu baris profil akun aktif siap sebelum memutuskan redirect (hindari flash Beranda).
    if (!user) return;
    if (needsProfileSetup && !onProfileSetup) {
      router.replace('/profileSetup');
      return;
    }
    if (inAuthGroup) {
      router.replace('/');
    }
  }, [ready, storageBlocked, uid, user, inAuthGroup, onProfileSetup, needsProfileSetup, router]);

  if (!ready) {
    return <SessionLoadingScreen />;
  }

  if (storageBlocked) {
    return (
      <>
        <StatusBar style={statusBarStyle} />
        <StorageIssueScreen />
      </>
    );
  }

  return (
    <>
      <StatusBar style={statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!uid} redirectTo="(tabs)">
          {AUTH_ROUTES.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={Boolean(uid)} redirectTo="auth/login">
          {PROTECTED_ROUTES.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
      </Stack>
      <Snackbar />
    </>
  );
}

export default function RootLayout() {
  // Preferensi perangkat (tema) hidup di luar auth guard agar tetap berlaku saat login/logout.
  // Runtime mengikuti planNativeRuntime(env, { dev: __DEV__ }): produksi fail-closed dengan
  // Firebase lengkap, bukan berdasarkan __DEV__ semata.
  const [boot] = useState(() => {
    const env = readNativeRuntimeEnv();
    const plan = planNativeRuntime(env, { dev: __DEV__ });
    return {
      plan,
      runtime: plan.kind === 'ready' ? createNativeRuntime(env, __DEV__) : null,
    };
  });
  const [fallbackPreferences] = useState(() => createMemoryDevicePreferences());
  const devicePreferences = boot.runtime?.devicePreferences ?? fallbackPreferences;
  const configError = boot.plan.kind === 'config-error' ? boot.plan.error : null;
  return (
    <SafeAreaProvider>
      <ThemeProvider preferences={devicePreferences}>
        {configError || !boot.runtime ? (
          <ProductionConfigError error={configError ?? 'Runtime produksi gagal disiapkan.'} />
        ) : (
          <NativeStoreProvider
            repository={boot.runtime.repository}
            storageMode={boot.runtime.storageMode}
            auth={boot.runtime.auth}
            devCorruptStorage={boot.runtime.devCorruptStorage}
            deviceStateRepository={boot.runtime.deviceState}
            syncTransport={boot.runtime.sync.transport}
            syncMode={boot.runtime.sync.mode}
            syncDescription={boot.runtime.sync.description}
            fakeSyncControls={boot.runtime.sync.fakeControls}
            notificationScheduler={boot.runtime.notifications}
          >
            <RootNavigator />
          </NativeStoreProvider>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
