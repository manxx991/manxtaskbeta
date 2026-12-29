import * as Notifications from 'expo-notifications';
import type { ExpoNotificationsModule } from './notificationScheduler';

/**
 * Modul expo-notifications nyata untuk runtime Expo.
 * Dipisah agar adapter tetap dapat diuji di Node dengan modul palsu.
 */
export const expoNotificationsModule = Notifications as unknown as ExpoNotificationsModule;
