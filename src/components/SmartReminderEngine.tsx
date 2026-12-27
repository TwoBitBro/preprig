"use client";

import { useEffect } from "react";
import {
  dispatchLocalNotification,
  formatSujoMessage,
  loadSmartNotifPrefs,
} from "@/lib/smart-notifications";
import {
  cancelNativeReminder,
  isAndroidNativeNotificationsAvailable,
  scheduleNativeReminder,
} from "@/lib/native-notifications";

type TaskLike = {
  id: string;
  title: string;
  completed?: boolean;
  dueDate?: string | null;
};

/**
 * Lightweight client-side reminder scheduler.
 * Periodically checks due/overdue tasks and dispatches real native Android
 * (or browser) notifications through `dispatchLocalNotification`, honoring
 * master toggle, category switches, quiet hours, Focus Mode, and deduplication.
 */
export default function SmartReminderEngine({
  tasks,
  inFocusMode,
}: {
  tasks: TaskLike[];
  inFocusMode: boolean;
}) {
  useEffect(() => {
    const checkReminders = async () => {
      const prefs = loadSmartNotifPrefs();
      if (!prefs.enabled) return;

      const now = Date.now();
      const todayIso = new Date().toISOString().slice(0, 10);

      // Sync upcoming task alarms into native Android AlarmManager so reminders
      // fire even when Student OS is completely swiped away / closed / rebooted.
      if (isAndroidNativeNotificationsAvailable() && prefs.categories.tasks) {
        for (const task of tasks) {
          const alarmId = `task-${task.id}`;
          if (task.completed || !task.dueDate) {
            void cancelNativeReminder(alarmId);
            continue;
          }
          const datePart = task.dueDate.slice(0, 10);
          const triggerDate = new Date(`${datePart}T09:00:00`);
          const triggerMs = triggerDate.getTime();
          if (Number.isFinite(triggerMs) && triggerMs > now + 10_000) {
            const body = formatSujoMessage(prefs.personality, {
              kind: "tasks",
              title: task.title,
            });
            void scheduleNativeReminder({
              id: alarmId,
              title: "Task reminder · Student OS",
              body,
              triggerAtMs: triggerMs,
            });
          }
        }
      }

      // 1. Due today / overdue incomplete tasks (in-app / foreground check).
      const pendingDue = tasks.filter(
        (t) => !t.completed && t.dueDate && t.dueDate.slice(0, 10) <= todayIso,
      );
      if (pendingDue.length > 0 && prefs.categories.tasks) {
        const nextTask = pendingDue[0];
        const body = formatSujoMessage(prefs.personality, {
          kind: "tasks",
          title: nextTask.title,
        });
        await dispatchLocalNotification({
          dedupeKey: `task-due-${nextTask.id}-${todayIso}`,
          category: "tasks",
          title: pendingDue.length === 1 ? "Task reminder · Student OS" : `${pendingDue.length} tasks due · Student OS`,
          body,
          prefs,
          inFocusMode,
        });
      }
    };

    // Initial check shortly after mount, then every 5 minutes while app is open.
    const initTimer = window.setTimeout(() => {
      void checkReminders();
    }, 8000);
    const interval = window.setInterval(() => {
      void checkReminders();
    }, 5 * 60 * 1000);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [tasks, inFocusMode]);

  return null;
}
