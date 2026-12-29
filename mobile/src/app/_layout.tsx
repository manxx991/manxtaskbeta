import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandLogo, ErrorState, LoadingState, ScreenContainer, Snackbar } from '@/components';
import { profileNeedsSetup } from '@/features/profile/profileState';
import { StorageIssueScreen } from '@/features/storage/StorageIssueScreen';
import { isStorageBlocked } from '@/features/storage/storageState';
import { createMemoryDevicePreferences } from '@/platform/memoryDevicePreferences';
import { createNativeRuntime } from '@/platform/nativeRuntime';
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

function ProductionGuard() {
  const { resolvedTheme } = useTheme();
  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <ScreenContainer title="ManxTask" storeStatus={false}>
        <ErrorState
          title="Mode pengembangan tidak tersedia"
          message="Build produksi ini belum memiliki adapter autentikasi dan penyimpanan produksi. Adapter memory hanya untuk development dan tidak memeriksa kata sandi."
        />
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
  // Development default: SQLite; EXPO_PUBLIC_STORAGE_MODE=memory hanya untuk E2E lama/fault injection.
  const [runtime] = useState(() => (__DEV__ ? createNativeRuntime() : null));
  const [fallbackPreferences] = useState(() => createMemoryDevicePreferences());
  const devicePreferences = runtime?.devicePreferences ?? fallbackPreferences;
  return (
    <SafeAreaProvider>
      <ThemeProvider preferences={devicePreferences}>
        {__DEV__ && runtime ? (
          <NativeStoreProvider
            repository={runtime.repository}
            storageMode={runtime.storageMode}
            auth={runtime.auth}
            corruptStorageForDevelopment={runtime.corruptStorageForDevelopment}
            deviceStateRepository={runtime.deviceState}
            syncTransport={runtime.sync.transport}
            syncMode={runtime.sync.mode}
            syncDescription={runtime.sync.description}
            fakeSyncControls={runtime.sync.fakeControls}
            notificationScheduler={runtime.notifications}
          >
            <RootNavigator />
          </NativeStoreProvider>
        ) : (
          <ProductionGuard />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
