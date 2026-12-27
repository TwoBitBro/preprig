/**
 * Sujo Smart Notifications — Deterministic Local Notification Engine.
 *
 * - Original Student OS / Sujo voice (friendly, supportive, never guilt-tripping).
 * - Zero AI API cost for triggers or scheduling.
 * - Quiet hours, Focus Mode suppression, category toggles, and duplicate guard.
 */

export type NotificationPersonality = "friendly" | "calm" | "playful" | "minimal";
export type NotificationFrequency = "important" | "balanced" | "frequent";

export type NotificationCategory =
  | "tasks"
  | "study"
  | "exams"
  | "achievements"
  | "wellness"
  | "community"
  | "sujo";

export type SmartNotificationPrefs = {
  enabled: boolean;
  personality: NotificationPersonality;
  frequency: NotificationFrequency;
  quietStart: string; // HH:MM
  quietEnd: string;   // HH:MM
  categories: Record<NotificationCategory, boolean>;
};

const PREFS_KEY = "student-os-smart-notif-prefs-v1";
const SENT_KEY = "student-os-smart-notif-sent-v1";

export const DEFAULT_SMART_NOTIF_PREFS: SmartNotificationPrefs = {
  enabled: false,
  personality: "friendly",
  frequency: "balanced",
  quietStart: "22:30",
  quietEnd: "07:00",
  categories: {
    tasks: true,
    study: true,
    exams: true,
    achievements: true,
    wellness: false,
    community: true,
    sujo: true,
  },
};

export function loadSmartNotifPrefs(): SmartNotificationPrefs {
  if (typeof window === "undefined") return DEFAULT_SMART_NOTIF_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_SMART_NOTIF_PREFS;
    const parsed = JSON.parse(raw) as Partial<SmartNotificationPrefs>;
    return {
      ...DEFAULT_SMART_NOTIF_PREFS,
      ...parsed,
      categories: {
        ...DEFAULT_SMART_NOTIF_PREFS.categories,
        ...(parsed.categories || {}),
      },
    };
  } catch {
    return DEFAULT_SMART_NOTIF_PREFS;
  }
}

export function saveSmartNotifPrefs(prefs: SmartNotificationPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors safely.
  }
}

export function isWithinQuietHours(prefs: SmartNotificationPrefs, now = new Date()): boolean {
  const [sh, sm] = prefs.quietStart.split(":").map(Number);
  const [eh, em] = prefs.quietEnd.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start === end) return false;
  return start < end ? cur >= start && cur < end : cur >= start || cur < end;
}

export function formatSujoMessage(
  personality: NotificationPersonality,
  event: { kind: NotificationCategory; title: string },
): string {
  const t = event.title.trim() || "your study task";
  if (event.kind === "achievements") {
    if (personality === "playful") return `BOOM! ${t} — you crushed it!`;
    if (personality === "calm") return `Milestone reached: ${t}. Well done.`;
    if (personality === "minimal") return `Completed: ${t}`;
    return `Nice work! You finished ${t}.`;
  }
  if (event.kind === "wellness") {
    if (personality === "playful") return `Tiny recharge check: ${t}.`;
    if (personality === "calm") return `Gentle reminder: ${t}.`;
    if (personality === "minimal") return t;
    return `Take a quick breather — ${t}.`;
  }
  if (event.kind === "exams") {
    if (personality === "calm") return `Upcoming exam prep: ${t}.`;
    if (personality === "minimal") return `Exam reminder: ${t}`;
    return `Your exam prep for ${t} is coming up — let’s carve out a calm session.`;
  }
  if (personality === "playful") return `Your notes miss you — ${t} is up next!`;
  if (personality === "calm") return `Scheduled reminder: ${t}.`;
  if (personality === "minimal") return t;
  return `Hey! ${t} is waiting whenever you’re ready.`;
}

function wasRecentlySent(dedupeKey: string): boolean {
  try {
    const raw = localStorage.getItem(SENT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const prev = map[dedupeKey] || 0;
    return Date.now() - prev < 12 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function markSent(dedupeKey: string): void {
  try {
    const raw = localStorage.getItem(SENT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[dedupeKey] = Date.now();
    // Prune older entries to stay lightweight.
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    for (const k of Object.keys(map)) {
      if (map[k] < cutoff) delete map[k];
    }
    localStorage.setItem(SENT_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors safely.
  }
}

export async function dispatchLocalNotification({
  dedupeKey,
  category,
  title,
  body,
  prefs,
  inFocusMode = false,
  forcePreview = false,
}: {
  dedupeKey: string;
  category: NotificationCategory;
  title: string;
  body: string;
  prefs: SmartNotificationPrefs;
  inFocusMode?: boolean;
  forcePreview?: boolean;
}): Promise<{ delivered: boolean; reason?: string }> {
  if (!forcePreview) {
    if (!prefs.enabled) return { delivered: false, reason: "disabled" };
    if (!prefs.categories[category]) return { delivered: false, reason: "category-off" };
    if (inFocusMode && category !== "achievements") return { delivered: false, reason: "focus-mode" };
    if (isWithinQuietHours(prefs)) return { delivered: false, reason: "quiet-hours" };
    if (wasRecentlySent(dedupeKey)) return { delivered: false, reason: "duplicate" };
  }

  if (typeof window === "undefined") {
    return { delivered: false, reason: "unsupported" };
  }

  // Native Android APK path (uses real NotificationChannel + POST_NOTIFICATIONS).
  const {
    isAndroidNativeNotificationsAvailable,
    requestNativeNotificationPermission,
    showNativeNotification,
  } = await import("./native-notifications");

  if (isAndroidNativeNotificationsAvailable()) {
    const granted = await requestNativeNotificationPermission();
    if (!granted) return { delivered: false, reason: "permission-denied" };
    const result = await showNativeNotification({
      title,
      body,
      channel: category === "community" ? "messages" : "reminders",
      tag: dedupeKey,
    });
    if (result.delivered && !forcePreview) markSent(dedupeKey);
    return result;
  }

  if (!("Notification" in window)) {
    return { delivered: false, reason: "unsupported" };
  }
  if (Notification.permission === "default") {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return { delivered: false, reason: "permission-denied" };
  }
  if (Notification.permission !== "granted") {
    return { delivered: false, reason: "permission-denied" };
  }

  new Notification(title, {
    body,
    icon: "/branding/app-icon.png",
    tag: dedupeKey,
  });
  if (!forcePreview) markSent(dedupeKey);
  return { delivered: true };
}
