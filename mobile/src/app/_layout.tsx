import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorState, LoadingState, ScreenContainer, Snackbar } from '@/components';
import { NativeStoreProvider, useNativeStore } from '@/store/NativeStoreProvider';
import { ThemeProvider, useTheme } from '@/theme';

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

function RootNavigator() {
  const { ready } = useNativeStore();
  const { resolvedTheme, colors } = useTheme();
  const statusBarStyle = resolvedTheme === 'dark' ? 'light' : 'dark';

  if (!ready) {
    return (
      <>
        <StatusBar style={statusBarStyle} />
        <ScreenContainer scroll={false}>
          <LoadingState label="Menyiapkan sesi pengembangan…" />
        </ScreenContainer>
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
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="taskDetail" />
        <Stack.Screen name="classDetail" />
        <Stack.Screen name="subjects" />
        <Stack.Screen name="subjectForm" />
        <Stack.Screen name="opening" />
        <Stack.Screen name="transactions" />
        <Stack.Screen name="transactionDetail" />
        <Stack.Screen name="transfer" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="categoryForm" />
        <Stack.Screen name="budget" />
        <Stack.Screen name="budgetForm" />
        <Stack.Screen name="report" />
        <Stack.Screen name="chartProbe" />
        <Stack.Screen name="new/task" />
        <Stack.Screen name="new/class" />
        <Stack.Screen name="new/transaction" />
        <Stack.Screen name="smoke" />
      </Stack>
      <Snackbar />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {__DEV__ ? (
          <NativeStoreProvider>
            <RootNavigator />
          </NativeStoreProvider>
        ) : (
          <ProductionGuard />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
