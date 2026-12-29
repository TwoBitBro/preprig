"use client";

import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getNativeFcmToken,
  isAndroidNativeNotificationsAvailable,
  showNativeNotification,
} from "@/lib/native-notifications";

type IncomingAlert = {
  id: string;
  roomCode: string;
  senderName: string;
  text: string;
};

export function isDuelSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem("student-os-duel-sound-muted") === "true";
  } catch {
    return false;
  }
}

export function setDuelSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("student-os-duel-sound-muted", muted ? "true" : "false");
  } catch {
    // Ignore storage errors.
  }
}

function playMessageChime() {
  if (isDuelSoundMuted()) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
    window.setTimeout(() => { void ctx.close(); }, 350);
  } catch {
    // Autoplay may be blocked before first gesture — fail silently.
  }
}

/**
 * Global WhatsApp-style Live Study Chat notifier.
 * Listens for new rows in `study_duel_relay` addressed to the signed-in user
 * on ANY page of Student OS, shows a crisp floating alert banner, plays a gentle chime,
 * and triggers a browser/OS Notification when permitted.
 */
export default function StudyDuelNotifier({
  userId,
  activeView,
  onOpenChat,
}: {
  userId?: string | null;
  activeView: string;
  onOpenChat: (roomCode?: string) => void;
}) {
  const [alert, setAlert] = useState<IncomingAlert | null>(null);
  const timerRef = useRef<number | null>(null);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let active = true;

    // Register this Android device's FCM token in Supabase so closed-app pushes reach it.
    if (isAndroidNativeNotificationsAvailable()) {
      void (async () => {
        const token = await getNativeFcmToken();
        if (!active || !token) return;
        try {
          await supabase.from("device_tokens").upsert(
            {
              user_id: userId,
              token,
              platform: "android",
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,token" },
          );
        } catch {
          // Ignore transient offline token sync errors.
        }
      })();
    }

    const notifyRow = (row: {
      id?: string;
      room_code?: string;
      sender_name?: string;
      text?: string;
    }) => {
      if (!row?.id || !row?.text || seenRef.current.has(row.id)) return;
      seenRef.current.add(row.id);

      const senderName = String(row.sender_name || "Study Partner");
      const roomCode = String(row.room_code || "");
      const text = String(row.text);

      // Skip in-app banner if already staring at Student Community while tab is visible.
      const insideVisibleChat = activeView === "Student Community" && !document.hidden;
      if (!insideVisibleChat) {
        setAlert({ id: row.id, roomCode, senderName, text });
        playMessageChime();
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setAlert(null), 5500);
      }

      // Fire native Android OS notification (or browser Notification on web).
      if (document.hidden || activeView !== "Student Community") {
        if (isAndroidNativeNotificationsAvailable()) {
          void showNativeNotification({
            title: `${senderName} · Room ${roomCode}`,
            body: text.slice(0, 140),
            channel: "messages",
            tag: `duel-${roomCode}`,
            silent: isDuelSoundMuted(),
            openView: "Student Community",
            openRoom: roomCode,
          });
        } else if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          try {
            const n = new Notification(`${senderName} · Room ${roomCode}`, {
              body: text.slice(0, 120),
              icon: "/branding/icon-192.png",
              tag: `duel-${roomCode}`,
            });
            n.onclick = () => {
              window.focus();
              onOpenChat(roomCode);
              n.close();
            };
          } catch {
            // Ignore notification errors in restricted WebViews.
          }
        }
      }
    };

    // Check for any queued messages that arrived while this user was offline.
    // Note: rows are NOT deleted here unless inside the room (StudyDuel.tsx saves & deletes them).
    const checkPendingInbox = async () => {
      if (!active) return;
      try {
        const { data: pending, error } = await supabase
          .from("study_duel_relay")
          .select("id, room_code, sender_name, text, sent_at")
          .eq("receiver_id", userId)
          .order("sent_at", { ascending: true })
          .limit(20);
        if (!active || error || !pending?.length) return;
        const latest = pending[pending.length - 1];
        if (latest) notifyRow(latest);
      } catch {
        // Ignore transient offline errors.
      }
    };

    void checkPendingInbox();
    const onOnline = () => {
      void checkPendingInbox();
    };
    const onVisible = () => {
      if (!document.hidden) void checkPendingInbox();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    const channel = supabase
      .channel(`duel-inbox-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "study_duel_relay",
          filter: `receiver_id=eq.${userId}`,
        },
        (payload: { new?: Record<string, unknown> }) => {
          notifyRow((payload.new || {}) as {
            id?: string;
            room_code?: string;
            sender_name?: string;
            text?: string;
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void checkPendingInbox();
      });

    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, activeView, onOpenChat]);

  if (!alert) return null;

  return (
    <button
      type="button"
      className="duel-toast-alert"
      onClick={() => {
        const targetRoom = alert.roomCode;
        setAlert(null);
        onOpenChat(targetRoom);
      }}
      role="status"
      aria-live="polite"
    >
      <span className="duel-toast-dot" aria-hidden="true" />
      <span className="duel-toast-body">
        <b>{alert.senderName} · {alert.roomCode}</b>
        <small>{alert.text}</small>
      </span>
      <span className="duel-toast-cta">Open</span>
    </button>
  );
}
