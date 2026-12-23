import { useEffect } from 'react';
import { StoreProvider, useStore } from './store/store';
import { ThemeProvider } from './theme/useTheme';
import { useHashRoute, type Route } from './infrastructure/web/router';
import { BottomNav, type TabName } from './components/BottomNav';
import { SyncBanner } from './components/SyncBanner';
import { AuthScreen } from './screens/AuthScreen';
import { HomeScreen } from './screens/HomeScreen';
import { TasksScreen } from './screens/TasksScreen';
import { TaskDetailScreen } from './screens/TaskDetailScreen';
import { TaskFormScreen } from './screens/TaskFormScreen';
import { ClassDetailScreen, ClassFormScreen, ScheduleScreen } from './screens/ScheduleScreens';
import {
  BudgetFormScreen,
  BudgetScreen,
  CategoriesScreen,
  CategoryFormScreen,
  MoneyScreen,
  OpeningBalanceScreen,
  ReportScreen,
  TransactionDetailScreen,
  TransactionFormScreen,
  TransactionsScreen,
  TransferScreen,
} from './screens/MoneyScreens';
import {
  ProfileScreen,
  ProfileSetupScreen,
  ReminderScreen,
  SubjectFormScreen,
  SubjectsScreen,
  SyncScreen,
  ThemeScreen,
} from './screens/ProfileScreens';
import { Snackbar } from './components/ui';
import { SaveErrorBar, StorageIssuePanel } from './components/StorageNotice';

const tabRoutes: Record<string, TabName> = {
  home: 'home',
  tasks: 'tasks',
  schedule: 'schedule',
  money: 'money',
};

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}

function AppShell() {
  const { state, user, authReady, storageIssue } = useStore();
  const [route, navigate] = useHashRoute();

  useEffect(() => {
    const titles: Record<string, string> = {
      home: 'Beranda',
      tasks: 'Tugas',
      taskDetail: 'Detail tugas',
      taskForm: 'Tugas',
      schedule: 'Jadwal',
      classDetail: 'Detail jadwal',
      classForm: 'Jadwal',
      money: 'Uang',
      transfer: 'Transfer antar-dompet',
      opening: 'Saldo awal',
      transactions: 'Transaksi',
      transactionForm: 'Transaksi',
      transactionDetail: 'Detail transaksi',
      categories: 'Kategori',
      categoryForm: 'Kategori',
      budget: 'Anggaran',
      budgetForm: 'Anggaran',
      report: 'Laporan bulanan',
      profile: 'Profil',
      profileSetup: 'Profil awal',
      theme: 'Tampilan',
      reminders: 'Pengingat',
      sync: 'Sinkronisasi',
      subjects: 'Mata pelajaran/kuliah',
      subjectForm: 'Mata pelajaran/kuliah',
    };
    document.title = `${titles[route.name] ?? 'Beranda'} • ManxTask`;
  }, [route.name]);

  if (!authReady) {
    return (
      <ThemeProvider preference={state.settings.themePreference}>
        <div role="status" className="min-h-full bg-background flex items-center justify-center px-6">
          <p className="text-body-md text-text-secondary">Memeriksa sesi akun…</p>
        </div>
      </ThemeProvider>
    );
  }

  if (!user) {
    return (
      <ThemeProvider preference={state.settings.themePreference}>
        <AuthScreen />
      </ThemeProvider>
    );
  }

  const showNav = route.name in tabRoutes;

  return (
    <ThemeProvider preference={state.settings.themePreference}>
      <a
        href="#main"
        className="skiplink"
        onClick={(event) => {
          event.preventDefault();
          const target = document.getElementById('main');
          if (!target) return;
          target.focus();
          target.scrollIntoView();
        }}
      >
        Lewati ke konten utama
      </a>
      <div className="min-h-full flex flex-col">
        <SaveErrorBar />
        <SyncBanner onOpen={() => navigate({ name: 'sync' })} />
        {storageIssue && (
          <div className="px-4 py-3 bg-background">
            <div className="max-w-[390px] mx-auto">
              <StorageIssuePanel issue={storageIssue} />
            </div>
          </div>
        )}
        <div id="main" tabIndex={-1} className="flex-1 flex flex-col">
          <Screen route={route} navigate={navigate} />
        </div>
        <Snackbar />
        {showNav && (
          <BottomNav
            active={tabRoutes[route.name]}
            onNavigate={(t) => {
              navigate({ name: t });
              window.scrollTo(0, 0);
            }}
            onQuickAdd={(target) => {
              if (target === 'task') navigate({ name: 'taskForm' });
              if (target === 'class') navigate({ name: 'classForm' });
              if (target === 'transaction') navigate({ name: 'transactionForm' });
            }}
          />
        )}
      </div>
    </ThemeProvider>
  );
}

function Screen({ route, navigate }: { route: Route; navigate: (r: Route) => void }) {
  const p = route.params ?? {};
  switch (route.name) {
    case 'home':
      return <HomeScreen navigate={navigate} />;
    case 'tasks':
      return <TasksScreen navigate={navigate} />;
    case 'taskDetail':
      return <TaskDetailScreen id={p.id} navigate={navigate} />;
    case 'taskForm':
      return <TaskFormScreen id={p.id} navigate={navigate} />;
    case 'schedule':
      return <ScheduleScreen navigate={navigate} />;
    case 'classDetail':
      return <ClassDetailScreen id={p.id} navigate={navigate} />;
    case 'classForm':
      return <ClassFormScreen id={p.id} navigate={navigate} />;
    case 'money':
      return <MoneyScreen navigate={navigate} />;
    case 'transfer':
      return <TransferScreen navigate={navigate} />;
    case 'opening':
      return <OpeningBalanceScreen navigate={navigate} />;
    case 'transactions':
      return <TransactionsScreen navigate={navigate} />;
    case 'transactionForm':
      return <TransactionFormScreen id={p.id} type={p.type} navigate={navigate} />;
    case 'transactionDetail':
      return <TransactionDetailScreen id={p.id} navigate={navigate} />;
    case 'categories':
      return <CategoriesScreen navigate={navigate} />;
    case 'categoryForm':
      return <CategoryFormScreen id={p.id} navigate={navigate} />;
    case 'budget':
      return <BudgetScreen navigate={navigate} />;
    case 'budgetForm':
      return <BudgetFormScreen navigate={navigate} />;
    case 'report':
      return <ReportScreen navigate={navigate} />;
    case 'profile':
      return <ProfileScreen navigate={navigate} />;
    case 'profileSetup':
      return <ProfileSetupScreen navigate={navigate} />;
    case 'theme':
      return <ThemeScreen navigate={navigate} />;
    case 'reminders':
      return <ReminderScreen navigate={navigate} />;
    case 'sync':
      return <SyncScreen navigate={navigate} />;
    case 'subjects':
      return <SubjectsScreen navigate={navigate} />;
    case 'subjectForm':
      return <SubjectFormScreen id={p.id} navigate={navigate} />;
    default:
      return <HomeScreen navigate={navigate} />;
  }
}
