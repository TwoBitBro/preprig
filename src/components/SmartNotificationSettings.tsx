"use client";

import { useState } from "react";
import {
  dispatchLocalNotification,
  formatSujoMessage,
  loadSmartNotifPrefs,
  saveSmartNotifPrefs,
  type NotificationCategory,
  type NotificationFrequency,
  type NotificationPersonality,
  type SmartNotificationPrefs,
} from "@/lib/smart-notifications";

const CATEGORY_LABELS: { id: NotificationCategory; label: string }[] = [
  { id: "tasks", label: "Tasks & deadlines" },
  { id: "study", label: "Study & timetable reminders" },
  { id: "exams", label: "Exam milestones" },
  { id: "achievements", label: "Achievements & goals" },
  { id: "wellness", label: "Optional wellness breaks" },
  { id: "community", label: "Community invites" },
  { id: "sujo", label: "Sujo check-ins" },
];

import {
  isAndroidNativeNotificationsAvailable,
  requestNativeNotificationPermission,
} from "@/lib/native-notifications";

export default function SmartNotificationSettings({
  onStatus,
}: {
  onStatus?: (message: string) => void;
}) {
  const [prefs, setPrefs] = useState<SmartNotificationPrefs>(() => loadSmartNotifPrefs());

  function update(next: SmartNotificationPrefs) {
    setPrefs(next);
    saveSmartNotifPrefs(next);
  }

  async function toggleMaster() {
    if (!prefs.enabled) {
      if (isAndroidNativeNotificationsAvailable()) {
        await requestNativeNotificationPermission();
      } else if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission().catch(() => undefined);
      }
    }
    update({ ...prefs, enabled: !prefs.enabled });
  }

  async function sendPreview() {
    const body = formatSujoMessage(prefs.personality, {
      kind: "tasks",
      title: "your next Physics chapter",
    });
    const res = await dispatchLocalNotification({
      dedupeKey: `preview-${Date.now()}`,
      category: "sujo",
      title: "Sujo · Student OS",
      body,
      prefs,
      forcePreview: true,
    });
    if (res.delivered) {
      onStatus?.("Preview notification sent!");
    } else if (res.reason === "permission-denied") {
      onStatus?.("Notification permission is blocked in your browser or Android app settings.");
    } else {
      onStatus?.(`Preview: "${body}" (Browser notifications aren't supported here.)`);
    }
  }

  return (
    <div className="sos-notif-settings">
      <div className="settings-row">
        <span>
          <b>Sujo Smart Notifications</b>
          <small>Helpful, kind study reminders. Browser delivery depends on permission and open tabs; never sends spam.</small>
        </span>
        <button
          type="button"
          className={prefs.enabled ? "primary-btn" : "subtle-button"}
          onClick={() => void toggleMaster()}
        >
          {prefs.enabled ? "On" : "Off"}
        </button>
      </div>

      <div className="sos-notif-grid">
        <label>
          Tone / Personality
          <select
            value={prefs.personality}
            onChange={(e) => update({ ...prefs, personality: e.target.value as NotificationPersonality })}
          >
            <option value="friendly">Friendly &amp; Cheerful</option>
            <option value="calm">Calm &amp; Professional</option>
            <option value="playful">Playful &amp; Funny</option>
            <option value="minimal">Minimal &amp; Direct</option>
          </select>
        </label>
        <label>
          Frequency
          <select
            value={prefs.frequency}
            onChange={(e) => update({ ...prefs, frequency: e.target.value as NotificationFrequency })}
          >
            <option value="important">Important only</option>
            <option value="balanced">Balanced</option>
            <option value="frequent">More frequent</option>
          </select>
        </label>
        <label>
          Quiet hours start
          <input
            type="time"
            value={prefs.quietStart}
            onChange={(e) => update({ ...prefs, quietStart: e.target.value })}
          />
        </label>
        <label>
          Quiet hours end
          <input
            type="time"
            value={prefs.quietEnd}
            onChange={(e) => update({ ...prefs, quietEnd: e.target.value })}
          />
        </label>
      </div>

      <div className="sos-chip-row">
        {CATEGORY_LABELS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`sos-select-chip${prefs.categories[cat.id] ? " active" : ""}`}
            onClick={() =>
              update({
                ...prefs,
                categories: {
                  ...prefs.categories,
                  [cat.id]: !prefs.categories[cat.id],
                },
              })
            }
          >
            {prefs.categories[cat.id] ? "✓ " : ""}{cat.label}
          </button>
        ))}
      </div>

      <div className="sos-module-footer-actions">
        <button type="button" className="subtle-button" onClick={() => void sendPreview()}>
          Send preview notification
        </button>
      </div>
    </div>
  );
}
