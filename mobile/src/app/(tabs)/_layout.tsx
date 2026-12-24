import { Tabs } from 'expo-router';
import { AppTabBar } from '@/navigation/AppTabBar';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <AppTabBar />}>
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tugas' }} />
      <Tabs.Screen name="schedule" options={{ title: 'Jadwal' }} />
      <Tabs.Screen name="money" options={{ title: 'Uang' }} />
    </Tabs>
  );
}
