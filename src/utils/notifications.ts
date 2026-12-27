import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppointmentItem, MedicineReminder } from '../types/clinic';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

const FIRED_ALERTS_KEY = 'ss_clinic_fired_alerts';

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function checkNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  return getNotificationPermission();
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const result = await LocalNotifications.requestPermissions();
      if (result.display === 'granted') return 'granted';
      if (result.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }

  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

function stableNotificationId(rawId: string): number {
  let hash = 0;
  for (let i = 0; i < rawId.length; i += 1) {
    hash = (hash * 31 + rawId.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 2_000_000_000) + 1;
}

export async function syncNativeMedicineSchedules(medicines: MedicineReminder[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }

    const notifications = medicines
      .map((med) => {
        const [hStr, mStr] = med.time24.split(':');
        const hour = Number(hStr);
        const minute = Number(mStr);
        if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
        return {
          id: stableNotificationId(med.id),
          title: `Medicine Reminder: ${med.name}`,
          body: `${med.displayTime} • ${med.instruction} — SS Clinic Care`,
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Ignore scheduling errors on unsupported runtimes
  }
}

export async function syncNativeAppointmentSchedules(appointments: AppointmentItem[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return;

    const todayStr = getTodayDateKey();
    const notifications = appointments
      .map((appt) => {
        const apptDateStr = appt.appointmentDate || todayStr;
        const [y, m, d] = apptDateStr.split('-').map(Number);
        if (!y || !m || !d) return null;

        const isEvening = appt.shift === 'evening' || appt.dateTimeLabel.toLowerCase().includes('evening') || appt.dateTimeLabel.toLowerCase().includes('5:00');
        const hour = isEvening ? 16 : 8; // 4 PM = 16:00, Morning = 8:00 AM
        const minute = 0;

        const apptDateObj = new Date(y, m - 1, d, hour, minute, 0);
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);
        if (apptDateObj.getTime() < todayMidnight.getTime()) return null;

        return {
          id: stableNotificationId(`appt-${appt.id}`),
          title: `Appointment Reminder: ${appt.title}`,
          body: `${appt.dateTimeLabel} • ${appt.doctor} — SS Clinic Care`,
          schedule: {
            at: apptDateObj,
            allowWhileIdle: true,
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Ignore scheduling errors on unsupported runtimes
  }
}

export async function sendTestNativeNotification(title: string, body: string): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 999999,
          title,
          body,
          schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export function showBrowserNotification(title: string, body: string, tag?: string): boolean {
  if (isNativePlatform()) {
    void sendTestNativeNotification(title, body);
    return true;
  }
  if (getNotificationPermission() !== 'granted') {
    return false;
  }
  try {
    const notification = new window.Notification(title, {
      body,
      tag,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTime24(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function loadFiredAlertIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FIRED_ALERTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
    if (parsed?.date !== getTodayDateKey() || !Array.isArray(parsed.ids)) {
      return new Set();
    }
    return new Set(parsed.ids.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

export function saveFiredAlertIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(
      FIRED_ALERTS_KEY,
      JSON.stringify({
        date: getTodayDateKey(),
        ids: Array.from(ids),
      }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearFiredAlertIds(): void {
  try {
    window.localStorage.removeItem(FIRED_ALERTS_KEY);
  } catch {
    // Ignore storage errors
  }
}
