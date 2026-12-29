import { Capacitor, registerPlugin } from "@capacitor/core";

type NativeNotificationsBridge = {
  hasPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  show(options: {
    title: string;
    body: string;
    channel?: "messages" | "reminders";
    tag?: string;
    silent?: boolean;
    openView?: string;
    openRoom?: string;
  }): Promise<{ delivered: boolean; reason?: string }>;
  scheduleReminder(options: {
    id: string;
    title: string;
    body: string;
    triggerAtMs: number;
  }): Promise<{ scheduled: boolean }>;
  cancelReminder(options: { id: string }): Promise<{ cancelled: boolean }>;
  setTheme(options: { accent: string; surface?: string; text?: string; label?: string }): Promise<{ saved: boolean }>;
  getFcmToken(): Promise<{ token: string }>;
};

const NativeNotifications = registerPlugin<NativeNotificationsBridge>("NativeNotifications");

export function isAndroidNativeNotificationsAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function requestNativeNotificationPermission(): Promise<boolean> {
  if (!isAndroidNativeNotificationsAvailable()) return false;
  try {
    const res = await NativeNotifications.requestPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function showNativeNotification(options: {
  title: string;
  body: string;
  channel?: "messages" | "reminders";
  tag?: string;
  silent?: boolean;
  openView?: string;
  openRoom?: string;
}): Promise<{ delivered: boolean; reason?: string }> {
  if (!isAndroidNativeNotificationsAvailable()) {
    return { delivered: false, reason: "unsupported" };
  }
  try {
    return await NativeNotifications.show(options);
  } catch {
    return { delivered: false, reason: "native-error" };
  }
}

export async function scheduleNativeReminder(options: {
  id: string;
  title: string;
  body: string;
  triggerAtMs: number;
}): Promise<boolean> {
  if (!isAndroidNativeNotificationsAvailable()) return false;
  try {
    const res = await NativeNotifications.scheduleReminder(options);
    return Boolean(res?.scheduled);
  } catch {
    return false;
  }
}

export async function cancelNativeReminder(id: string): Promise<void> {
  if (!isAndroidNativeNotificationsAvailable()) return;
  try {
    await NativeNotifications.cancelReminder({ id });
  } catch {
    // Ignore cancellation errors safely.
  }
}

export async function syncNativeNotificationTheme(
  accent: string,
  label?: string,
  palette?: { surface?: string; text?: string },
): Promise<void> {
  if (!isAndroidNativeNotificationsAvailable()) return;
  try {
    await NativeNotifications.setTheme({
      accent,
      surface: palette?.surface || "#141820",
      text: palette?.text || "#f4f4f6",
      label: label || "",
    });
  } catch {
    // Ignore theme sync errors safely.
  }
}

export async function getNativeFcmToken(): Promise<string> {
  if (!isAndroidNativeNotificationsAvailable()) return "";
  try {
    const res = await NativeNotifications.getFcmToken();
    return typeof res?.token === "string" ? res.token.trim() : "";
  } catch {
    return "";
  }
}
