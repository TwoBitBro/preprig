"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { AuthUserSummary } from "@/components/StudentProfileModal";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { makeSafeId } from "@/lib/safe-id";
import { isDuelSoundMuted, setDuelSoundMuted } from "@/components/StudyDuelNotifier";

type DuelRow = {
  code: string;
  host_id: string;
  host_name: string;
  host_focus: number;
  host_tasks: number;
  host_cards: number;
  host_quiz_score: number;
  guest_id: string | null;
  guest_name: string | null;
  guest_focus: number;
  guest_tasks: number;
  guest_cards: number;
  guest_quiz_score: number;
  created_at: string;
  updated_at: string;
};

type PairedQuestion = {
  id: string;
  senderId: string;
  senderName: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  sentAt: string;
};

type LiveChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
};

type Props = {
  authUser: AuthUserSummary | null;
  myName: string;
  focusMinutes: number;
  tasksDone: number;
  cardsReviewed: number;
  initialRoomCode?: string;
  onStatus?: (message: string) => void;
};

const QUICK_QUESTIONS: Omit<PairedQuestion, "id" | "senderId" | "senderName" | "sentAt">[] = [
  {
    prompt: "Which organelle is known as the powerhouse of the cell?",
    options: ["Nucleus", "Mitochondria", "Ribosome", "Golgi apparatus"],
    correctIndex: 1,
  },
  {
    prompt: "What is the time complexity of binary search on a sorted array?",
    options: ["O(n)", "O(n log n)", "O(log n)", "O(1)"],
    correctIndex: 2,
  },
  {
    prompt: "What is the derivative of sin(x) with respect to x?",
    options: ["-sin(x)", "cos(x)", "-cos(x)", "tan(x)"],
    correctIndex: 1,
  },
  {
    prompt: "Which gas makes up roughly 78% of Earth's atmosphere?",
    options: ["Oxygen", "Carbon dioxide", "Argon", "Nitrogen"],
    correctIndex: 3,
  },
  {
    prompt: "In HTTP, which status code means 'Unauthorized'?",
    options: ["400", "401", "403", "404"],
    correctIndex: 1,
  },
  {
    prompt: "What is the SI unit of electrical resistance?",
    options: ["Volt", "Ampere", "Ohm", "Watt"],
    correctIndex: 2,
  },
];

function computeXp(focus: number, tasks: number, cards: number, quizScore: number): number {
  return focus * 2 + tasks * 15 + cards * 5 + quizScore;
}

function makeShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i += 1) out += chars[bytes[i] % chars.length];
  } else {
    for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, 6);
}

export default function StudyDuel({
  authUser,
  myName,
  focusMinutes,
  tasksDone,
  cardsReviewed,
  initialRoomCode,
  onStatus,
}: Props) {
  const [tab, setTab] = useState<"host" | "join">("host");
  const [joinInput, setJoinInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duels, setDuels] = useState<DuelRow[]>([]);
  const [activeCode, setActiveCode] = useState("");
  const [realtimeReady, setRealtimeReady] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => isDuelSoundMuted());
  const [copiedCode, setCopiedCode] = useState(false);

  // Live chat state
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Question pairing state
  const [activeQuestion, setActiveQuestion] = useState<PairedQuestion | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answeredQuestionIds, setAnsweredQuestionIds] = useState<string[]>([]);
  const [showCustomQn, setShowCustomQn] = useState(false);
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);

  const loadMyDuels = useCallback(async () => {
    if (!authUser || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const { data, error: loadErr } = await supabase
      .from("study_duels")
      .select("*")
      .or(`host_id.eq.${authUser.id},guest_id.eq.${authUser.id}`)
      .order("updated_at", { ascending: false })
      .limit(12);
    if (!loadErr && data) {
      const rows = data as DuelRow[];
      setDuels(rows);
      setActiveCode((curr) => (curr && rows.some((r) => r.code === curr) ? curr : rows[0]?.code || ""));
    }
  }, [authUser]);

  useEffect(() => {
    void loadMyDuels();
  }, [loadMyDuels]);

  useEffect(() => {
    if (!initialRoomCode) return;
    const normalized = initialRoomCode.trim().toUpperCase();
    if (normalized) {
      setActiveCode(normalized);
    }
  }, [initialRoomCode]);

  const activeDuel = useMemo(
    () => duels.find((d) => d.code === activeCode) || null,
    [duels, activeCode],
  );

const MAX_LOCAL_CHAT = 300;
function chatStorageKey(code: string) {
  return `student-os-duel-chat-${code.trim().toUpperCase()}`;
}
function loadLocalChat(code: string): LiveChatMessage[] {
  if (!code || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(chatStorageKey(code));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LiveChatMessage[]) : [];
  } catch {
    return [];
  }
}
function saveLocalChat(code: string, msgs: LiveChatMessage[]) {
  if (!code || typeof window === "undefined") return;
  try {
    localStorage.setItem(chatStorageKey(code), JSON.stringify(msgs.slice(-MAX_LOCAL_CHAT)));
  } catch {
    // Ignore quota errors.
  }
}

  // Subscribe to Supabase Realtime broadcast channel for the active 6-char room.
  // Messages save locally on each phone; Supabase only holds undelivered ones in `study_duel_relay`
  // until the receiver saves them locally and deletes the server copy.
  useEffect(() => {
    if (!activeCode) {
      setMessages([]);
      return;
    }
    setMessages(loadLocalChat(activeCode));
    if (!authUser || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();

    // Flush any undelivered relay messages addressed to this user: save locally first, then delete from server.
    let active = true;
    const flushRelay = async () => {
      if (!active) return;
      try {
        const { data: pending, error: pendErr } = await supabase
          .from("study_duel_relay")
          .select("id, sender_id, sender_name, text, sent_at")
          .eq("room_code", activeCode)
          .eq("receiver_id", authUser.id)
          .order("sent_at", { ascending: true });
        if (!active || pendErr || !pending || pending.length === 0) return;

        const incoming: LiveChatMessage[] = pending.map((row) => ({
          id: String(row.id),
          senderId: String(row.sender_id),
          senderName: String(row.sender_name),
          text: String(row.text),
          sentAt: String(row.sent_at),
        }));

        setMessages((curr) => {
          const seen = new Set(curr.map((m) => m.id));
          const merged = [...curr, ...incoming.filter((m) => !seen.has(m.id))].sort((a, b) =>
            a.sentAt.localeCompare(b.sentAt),
          );
          saveLocalChat(activeCode, merged);
          return merged;
        });

        // Delivered & saved locally — immediately delete from server relay!
        const deliveredIds = pending.map((row) => String(row.id));
        await supabase.from("study_duel_relay").delete().in("id", deliveredIds).eq("receiver_id", authUser.id);
      } catch {
        // Ignore transient offline errors; messages remain queued until next reconnect.
      }
    };

    void flushRelay();

    const onOnline = () => {
      void flushRelay();
    };
    const onVisible = () => {
      if (!document.hidden) void flushRelay();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    const pollTimer = window.setInterval(() => {
      if (!document.hidden && navigator.onLine) void flushRelay();
    }, 15000);

    const channel = supabase.channel(`study-duel-${activeCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;
    setRealtimeReady(false);

    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "study_duel_relay",
          filter: `receiver_id=eq.${authUser.id}`,
        },
        (payload: { new?: Record<string, unknown> }) => {
          const row = payload.new || {};
          if (String(row.room_code || "").toUpperCase() !== activeCode.toUpperCase()) return;
          void flushRelay();
        },
      )
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const msg = payload as LiveChatMessage;
        if (!msg?.id || !msg?.text) return;
        setMessages((curr) => {
          if (curr.some((m) => m.id === msg.id)) return curr;
          const next = [...curr, msg];
          saveLocalChat(activeCode, next);
          return next;
        });
        // ACK & immediately delete the relay copy from server since we saved it locally!
        void supabase.from("study_duel_relay").delete().eq("id", msg.id).eq("receiver_id", authUser.id);
      })
      .on("broadcast", { event: "question" }, ({ payload }) => {
        const q = payload as PairedQuestion;
        if (!q?.id || !q?.prompt || !Array.isArray(q.options)) return;
        setActiveQuestion(q);
        setSelectedOption(null);
        onStatus?.(`${q.senderName} sent you a paired question!`);
      })
      .on("broadcast", { event: "sync" }, () => {
        void loadMyDuels();
      })
      .subscribe((status) => {
        setRealtimeReady(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void flushRelay();
      });

    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
      channelRef.current = null;
      setRealtimeReady(false);
    };
  }, [authUser, activeCode, loadMyDuels, onStatus]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function broadcast(event: string, payload: Record<string, unknown>) {
    try {
      await channelRef.current?.send({ type: "broadcast", event, payload });
    } catch {
      // Non-fatal: DB sync remains available.
    }
  }

  async function handleCreateRoom() {
    if (!authUser || !isSupabaseConfigured()) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const code = makeShortCode();
      const { data, error: insErr } = await supabase
        .from("study_duels")
        .insert({
          code,
          host_id: authUser.id,
          host_name: (myName || authUser.displayName || "Student").slice(0, 40),
          host_focus: Math.max(0, Math.round(focusMinutes)),
          host_tasks: Math.max(0, Math.round(tasksDone)),
          host_cards: Math.max(0, Math.round(cardsReviewed)),
        })
        .select("*")
        .single();
      if (insErr) throw insErr;
      const row = data as DuelRow;
      setDuels((curr) => [row, ...curr.filter((d) => d.code !== row.code)]);
      setActiveCode(row.code);
      setMessages([]);
      setActiveQuestion(null);
      onStatus?.(`Room ${formatCode(row.code)} created! Share this 6-character code with your friend.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create room. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    if (!authUser || !isSupabaseConfigured()) return;
    setError("");
    const code = normalizeCode(joinInput);
    if (code.length !== 6) {
      setError("Enter the 6-character code (like K7M-4P2).");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: existing, error: fetchErr } = await supabase
        .from("study_duels")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) {
        setError(`Room ${formatCode(code)} was not found. Double-check the code with your friend.`);
        return;
      }
      const row = existing as DuelRow;
      if (row.host_id === authUser.id) {
        setActiveCode(row.code);
        setJoinInput("");
        onStatus?.(`Opened your room ${formatCode(row.code)}.`);
        return;
      }
      if (row.guest_id && row.guest_id !== authUser.id) {
        setError("That room already has two players connected.");
        return;
      }
      const { data: updated, error: updErr } = await supabase
        .from("study_duels")
        .update({
          guest_id: authUser.id,
          guest_name: (myName || authUser.displayName || "Student").slice(0, 40),
          guest_focus: Math.max(0, Math.round(focusMinutes)),
          guest_tasks: Math.max(0, Math.round(tasksDone)),
          guest_cards: Math.max(0, Math.round(cardsReviewed)),
          updated_at: new Date().toISOString(),
        })
        .eq("code", code)
        .select("*")
        .single();
      if (updErr) throw updErr;
      const joined = updated as DuelRow;
      setDuels((curr) => [joined, ...curr.filter((d) => d.code !== joined.code)]);
      setActiveCode(joined.code);
      setJoinInput("");
      setMessages([]);
      setActiveQuestion(null);
      onStatus?.(`Connected with ${joined.host_name} in room ${formatCode(joined.code)}!`);
      window.setTimeout(() => void broadcast("sync", { code }), 350);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncStats(bonusQuizXp = 0) {
    if (!authUser || !activeDuel || !isSupabaseConfigured()) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const isHost = activeDuel.host_id === authUser.id;
      const patch = isHost
        ? {
            host_name: (myName || authUser.displayName || "Student").slice(0, 40),
            host_focus: Math.max(0, Math.round(focusMinutes)),
            host_tasks: Math.max(0, Math.round(tasksDone)),
            host_cards: Math.max(0, Math.round(cardsReviewed)),
            host_quiz_score: activeDuel.host_quiz_score + bonusQuizXp,
            updated_at: new Date().toISOString(),
          }
        : {
            guest_name: (myName || authUser.displayName || "Student").slice(0, 40),
            guest_focus: Math.max(0, Math.round(focusMinutes)),
            guest_tasks: Math.max(0, Math.round(tasksDone)),
            guest_cards: Math.max(0, Math.round(cardsReviewed)),
            guest_quiz_score: activeDuel.guest_quiz_score + bonusQuizXp,
            updated_at: new Date().toISOString(),
          };
      const { data, error: updErr } = await supabase
        .from("study_duels")
        .update(patch)
        .eq("code", activeDuel.code)
        .select("*")
        .single();
      if (updErr) throw updErr;
      const updated = data as DuelRow;
      setDuels((curr) => [updated, ...curr.filter((d) => d.code !== updated.code)]);
      await broadcast("sync", { code: activeDuel.code });
      if (bonusQuizXp === 0) onStatus?.("Live scores synced with your friend.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sync scores.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendChat(event: FormEvent) {
    event.preventDefault();
    if (!authUser || !activeDuel) return;
    const text = draft.trim();
    if (!text) return;
    const msg: LiveChatMessage = {
      id: makeSafeId("msg"),
      senderId: authUser.id,
      senderName: myName || authUser.displayName || "Student",
      text: text.slice(0, 400),
      sentAt: new Date().toISOString(),
    };
    setMessages((curr) => {
      const next = [...curr, msg];
      saveLocalChat(activeDuel.code, next);
      return next;
    });
    setDraft("");
    await broadcast("chat", msg);

    // Also queue temporarily in `study_duel_relay` so if the partner is offline right now,
    // it delivers when they come back online — and deletes itself right after they save it locally.
    const receiverId = activeDuel.host_id === authUser.id ? activeDuel.guest_id : activeDuel.host_id;
    if (receiverId && isSupabaseConfigured()) {
      try {
        const supabase = createSupabaseBrowserClient();
        const { error: relayErr } = await supabase.from("study_duel_relay").insert({
          id: msg.id,
          room_code: activeDuel.code,
          sender_id: authUser.id,
          sender_name: msg.senderName,
          receiver_id: receiverId,
          text: msg.text,
          sent_at: msg.sentAt,
        });
        if (relayErr) {
          console.error("study_duel_relay insert failed:", relayErr.message);
          onStatus?.("Message sent live (offline queue unavailable).");
        }
      } catch (err) {
        console.error("study_duel_relay insert error:", err);
      }
    }
  }

  async function sendPairedQuestion(q: Omit<PairedQuestion, "id" | "senderId" | "senderName" | "sentAt">) {
    if (!authUser || !activeDuel) return;
    const full: PairedQuestion = {
      ...q,
      id: makeSafeId("qn"),
      senderId: authUser.id,
      senderName: myName || authUser.displayName || "Student",
      sentAt: new Date().toISOString(),
    };
    setActiveQuestion(full);
    setSelectedOption(null);
    await broadcast("question", full);
    onStatus?.("Paired question sent live to your friend!");
  }

  async function handleSendCustomQuestion(event: FormEvent) {
    event.preventDefault();
    const cleanedOptions = qOptions.map((o) => o.trim()) as [string, string, string, string];
    if (!qPrompt.trim() || cleanedOptions.some((o) => !o)) {
      setError("Fill in the question and all 4 answer choices.");
      return;
    }
    setError("");
    await sendPairedQuestion({
      prompt: qPrompt.trim().slice(0, 200),
      options: cleanedOptions,
      correctIndex: qCorrect,
    });
    setQPrompt("");
    setQOptions(["", "", "", ""]);
    setQCorrect(0);
    setShowCustomQn(false);
  }

  async function handleAnswerQuestion(idx: number) {
    if (!activeQuestion || !authUser || answeredQuestionIds.includes(activeQuestion.id)) return;
    setSelectedOption(idx);
    setAnsweredQuestionIds((curr) => [...curr, activeQuestion.id]);
    const isCorrect = idx === activeQuestion.correctIndex;
    if (isCorrect) {
      onStatus?.("Correct answer! +25 bonus Duel XP earned!");
      await handleSyncStats(25);
    } else {
      onStatus?.(`Not quite — correct answer was ${String.fromCharCode(65 + activeQuestion.correctIndex)}.`);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(formatCode(code));
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
      onStatus?.(`Code ${formatCode(code)} copied!`);
    } catch {
      onStatus?.("Copy failed — select the code manually.");
    }
  }

  async function removeRoom(code: string) {
    if (!authUser || !isSupabaseConfigured()) return;
    if (!window.confirm(`Remove room ${formatCode(code)}?`)) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.from("study_duels").delete().eq("code", code).eq("host_id", authUser.id);
    setDuels((curr) => curr.filter((d) => d.code !== code));
    if (activeCode === code) setActiveCode("");
  }

  // Signed-in members only gate
  if (!authUser) {
    const myLocalXp = computeXp(focusMinutes, tasksDone, cardsReviewed, 0);
    return (
      <div className="page-content tool-page">
        <div className="page-heading tool-heading">
          <div>
            <div className="eyebrow">
              <span className="live-dot" />
              MEMBERS-ONLY COMMUNITY
            </div>
            <h1>Study Duel &amp; Pairing</h1>
            <p>Connect with a friend using a short 6-character code, chat live, and battle with paired questions.</p>
          </div>
          <span
            className="pill-tag"
            style={{
              borderRadius: 999,
              padding: "7px 13px",
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
              borderColor: "color-mix(in srgb, var(--accent) 40%, var(--line))",
              background: "color-mix(in srgb, var(--accent) 12%, var(--panel))",
              color: "var(--text)",
            }}
          >
            Your XP: {myLocalXp}
          </span>
        </div>
        <section
          className="surface duel-lock-card"
          style={{
            maxWidth: 560,
            padding: "28px 26px",
            display: "grid",
            gap: 14,
            justifyItems: "start",
          }}
        >
          <div
            className="duel-lock-badge"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "5px 11px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.04em",
              color: "var(--accent)",
              background: "color-mix(in srgb, var(--accent) 12%, transparent)",
              border: "1px solid color-mix(in srgb, var(--accent) 32%, transparent)",
            }}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Signed-in members only
          </div>
          <h2 style={{ margin: 0, fontSize: 22, letterSpacing: "-0.03em" }}>Sign in to connect with a friend</h2>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>
            To keep rooms private and stop spam, only signed-in Student OS members can create or join live 6-character rooms, chat, and play Question Pairing.
          </p>
          <div className="duel-code-actions" style={{ marginTop: 4 }}>
            <Link href="/login?next=/student-community" className="primary-btn" style={{ textDecoration: "none", padding: "0 18px", minHeight: 40 }}>
              Sign in / Create account
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const isHost = activeDuel ? activeDuel.host_id === authUser.id : true;
  const myFocus = activeDuel ? (isHost ? activeDuel.host_focus : activeDuel.guest_focus) : focusMinutes;
  const myTasks = activeDuel ? (isHost ? activeDuel.host_tasks : activeDuel.guest_tasks) : tasksDone;
  const myCards = activeDuel ? (isHost ? activeDuel.host_cards : activeDuel.guest_cards) : cardsReviewed;
  const myQuiz = activeDuel ? (isHost ? activeDuel.host_quiz_score : activeDuel.guest_quiz_score) : 0;
  const myXp = computeXp(myFocus, myTasks, myCards, myQuiz);

  const oppName = activeDuel
    ? isHost
      ? activeDuel.guest_name || "Waiting for friend…"
      : activeDuel.host_name
    : "";
  const oppFocus = activeDuel ? (isHost ? activeDuel.guest_focus : activeDuel.host_focus) : 0;
  const oppTasks = activeDuel ? (isHost ? activeDuel.guest_tasks : activeDuel.host_tasks) : 0;
  const oppCards = activeDuel ? (isHost ? activeDuel.guest_cards : activeDuel.host_cards) : 0;
  const oppQuiz = activeDuel ? (isHost ? activeDuel.guest_quiz_score : activeDuel.host_quiz_score) : 0;
  const oppXp = activeDuel ? computeXp(oppFocus, oppTasks, oppCards, oppQuiz) : 0;
  const mySharePct = Math.round((myXp / Math.max(1, myXp + oppXp)) * 100);
  const friendJoined = Boolean(activeDuel?.guest_id);
  const myInitial = (myName || authUser.displayName || "Y").trim().charAt(0).toUpperCase();
  const oppInitial = friendJoined ? oppName.trim().charAt(0).toUpperCase() : "?";

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span
              className="live-dot"
              style={realtimeReady ? { background: "var(--teal)", boxShadow: "0 0 10px color-mix(in srgb, var(--teal) 70%, transparent)" } : undefined}
            />
            {realtimeReady ? "LIVE 1v1 STUDY ROOM · CONNECTED" : "LIVE 1v1 STUDY ROOM"}
          </div>
          <h1>Study Duel &amp; Pairing</h1>
          <p>Short 6-character code, instant live chat, real-time XP scoreboard, and head-to-head Question Pairing.</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            className="pill-tag"
            style={{
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
              color: "var(--text)",
              borderColor: "color-mix(in srgb, var(--accent) 40%, var(--line))",
              background: "color-mix(in srgb, var(--accent) 12%, var(--panel))",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
            </svg>
            {myXp} XP
          </span>
          {activeDuel && (
            <button
              type="button"
              className="duel-code-pill subtle-button"
              onClick={() => void copyCode(activeDuel.code)}
              title="Tap to copy room code"
              style={{
                borderRadius: 999,
                padding: "6px 13px",
                fontSize: 12,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontWeight: 800,
                letterSpacing: "0.14em",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                color: "var(--accent)",
                background: "var(--panel)",
                borderColor: "color-mix(in srgb, var(--accent) 36%, var(--line))",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: realtimeReady ? "var(--teal)" : "var(--quiet)",
                }}
              />
              {copiedCode ? "COPIED" : formatCode(activeDuel.code)}
            </button>
          )}
        </div>
      </div>

      <div className="duel-grid" style={{ display: "grid", gridTemplateColumns: "minmax(290px, 0.85fr) minmax(0, 1.45fr)", gap: 18, alignItems: "start" }}>
        <section className="surface duel-card" style={{ padding: 20, display: "grid", gap: 14 }}>
          <div
            className="duel-tabs"
            role="tablist"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 4,
              padding: 4,
              borderRadius: 999,
              background: "var(--panel-2)",
              border: "1px solid var(--line-soft)",
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "host"}
              className={tab === "host" ? "active" : ""}
              onClick={() => setTab("host")}
              style={{
                minHeight: 34,
                borderRadius: 999,
                border: "none",
                fontSize: 12.5,
                fontWeight: 650,
                background: tab === "host" ? "var(--panel)" : "transparent",
                color: tab === "host" ? "var(--text)" : "var(--muted)",
                boxShadow: tab === "host" ? "0 1px 3px rgba(0,0,0,0.14)" : "none",
              }}
            >
              Create room
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "join"}
              className={tab === "join" ? "active" : ""}
              onClick={() => setTab("join")}
              style={{
                minHeight: 34,
                borderRadius: 999,
                border: "none",
                fontSize: 12.5,
                fontWeight: 650,
                background: tab === "join" ? "var(--panel)" : "transparent",
                color: tab === "join" ? "var(--text)" : "var(--muted)",
                boxShadow: tab === "join" ? "0 1px 3px rgba(0,0,0,0.14)" : "none",
              }}
            >
              Join with code
            </button>
          </div>

          {error && <div className="inline-error">{error}</div>}

          {tab === "host" ? (
            <div className="duel-body" style={{ display: "grid", gap: 12 }}>
              <p className="duel-copy" style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
                Generate a short <strong style={{ color: "var(--text)" }}>6-character code</strong>. Your friend simply types it under <strong style={{ color: "var(--text)" }}>Join with code</strong> to connect instantly.
              </p>
              <button type="button" className="primary-btn" disabled={busy} onClick={() => void handleCreateRoom()} style={{ minHeight: 38 }}>
                {busy ? "Creating…" : "Create 6-char room code"}
              </button>
              {activeDuel && (
                <div
                  className="duel-code-box"
                  style={{
                    padding: "16px 14px",
                    borderRadius: 14,
                    background: "color-mix(in srgb, var(--accent) 8%, var(--panel-2))",
                    border: "1px dashed color-mix(in srgb, var(--accent) 42%, var(--line))",
                    display: "grid",
                    gap: 10,
                    textAlign: "center",
                  }}
                >
                  <small className="duel-code-label" style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>
                    Share this code with your friend
                  </small>
                  <div
                    className="duel-room-id duel-short-code"
                    style={{
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 28,
                      fontWeight: 800,
                      letterSpacing: "0.18em",
                      color: "var(--text)",
                    }}
                  >
                    {formatCode(activeDuel.code)}
                  </div>
                  <div className="duel-code-actions" style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                    <button type="button" className="primary-btn" onClick={() => void copyCode(activeDuel.code)} style={{ minHeight: 34, padding: "0 14px" }}>
                      {copiedCode ? "Copied!" : "Copy code"}
                    </button>
                    <button type="button" className="subtle-button" disabled={busy} onClick={() => void handleSyncStats(0)} style={{ minHeight: 34, padding: "0 13px" }}>
                      Sync my XP
                    </button>
                  </div>
                </div>
              )}
              <small className="duel-honest-note" style={{ fontSize: 11.5, lineHeight: 1.5, color: "var(--quiet)" }}>
                {realtimeReady
                  ? "Live link active — chat & paired questions arrive instantly."
                  : "Members-only Supabase room — no long codes or manual WebRTC steps."}
              </small>
            </div>
          ) : (
            <form className="duel-body" onSubmit={(e) => void handleJoinRoom(e)} style={{ display: "grid", gap: 12 }}>
              <p className="duel-copy" style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
                Enter your friend&apos;s 6-character code (example: <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", color: "var(--text)" }}>K7M-4P2</code>) to connect right away.
              </p>
              <input
                type="text"
                className="duel-short-input"
                value={joinInput}
                onChange={(e) => {
                  setJoinInput(formatCode(e.target.value));
                  setError("");
                }}
                placeholder="K7M-4P2"
                maxLength={7}
                autoCapitalize="characters"
                spellCheck={false}
                required
                style={{
                  minHeight: 48,
                  textAlign: "center",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  fontSize: 22,
                  fontWeight: 800,
                  letterSpacing: "0.2em",
                  background: "var(--panel-2)",
                  color: "var(--text)",
                }}
              />
              <button type="submit" className="primary-btn" disabled={busy} style={{ minHeight: 38 }}>
                {busy ? "Connecting…" : "Join room"}
              </button>
            </form>
          )}

          {duels.length > 0 && (
            <div style={{ display: "grid", gap: 8, paddingTop: 12, borderTop: "1px solid var(--line-soft)" }}>
              <small style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--quiet)" }}>
                Your rooms ({duels.length})
              </small>
              <div className="duel-history-chips" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {duels.map((d) => {
                  const isAct = d.code === activeCode;
                  return (
                    <button
                      key={d.code}
                      type="button"
                      className={isAct ? "active" : ""}
                      onClick={() => {
                        setActiveCode(d.code);
                        setMessages([]);
                        setActiveQuestion(null);
                      }}
                      style={{
                        borderRadius: 999,
                        padding: "5px 11px",
                        fontSize: 11.5,
                        fontWeight: isAct ? 700 : 500,
                        border: isAct
                          ? "1px solid color-mix(in srgb, var(--accent) 55%, transparent)"
                          : "1px solid var(--line)",
                        background: isAct ? "color-mix(in srgb, var(--accent) 14%, var(--panel-2))" : "var(--panel-2)",
                        color: isAct ? "var(--text)" : "var(--muted)",
                      }}
                    >
                      {formatCode(d.code)} · {d.host_id === authUser.id ? d.guest_name || "Open" : d.host_name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="surface duel-card" style={{ padding: 20, display: "grid", gap: 16 }}>
          <div className="section-head" style={{ paddingBottom: 12, borderBottom: "1px solid var(--line-soft)", flexWrap: "wrap" }}>
            <div>
              <div className="section-kicker" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {activeDuel && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: realtimeReady ? "var(--teal)" : "var(--amber)",
                    }}
                  />
                )}
                {activeDuel ? (realtimeReady ? "LIVE ROOM" : "ROOM READY") : "HEAD TO HEAD"}
              </div>
              <h3 style={{ marginTop: 4 }}>{activeDuel ? `Room ${formatCode(activeDuel.code)}` : "No active room"}</h3>
            </div>
            {activeDuel && (
              <div className="duel-code-actions" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button type="button" className="subtle-button" disabled={busy} onClick={() => void handleSyncStats(0)} style={{ minHeight: 32, padding: "0 12px", fontSize: 12 }}>
                  Sync
                </button>
                {activeDuel.host_id === authUser.id && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => void removeRoom(activeDuel.code)}
                    style={{ color: "var(--danger)", fontSize: 12, padding: "4px 6px" }}
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>

          {activeDuel ? (
            <div className="duel-scoreboard" style={{ display: "grid", gap: 16 }}>
              {/* Versus Card */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: 14,
                  background: "var(--panel-2)",
                  border: "1px solid var(--line-soft)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <div className="duel-versus" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 12 }}>
                  <div className="duel-player" style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 34,
                        height: 34,
                        flex: "none",
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 800,
                        fontSize: 13,
                        color: "var(--accent)",
                        background: "color-mix(in srgb, var(--accent) 16%, var(--panel))",
                        border: "1px solid color-mix(in srgb, var(--accent) 36%, transparent)",
                      }}
                    >
                      {myInitial}
                    </span>
                    <div style={{ minWidth: 0, display: "grid", gap: 2 }}>
                      <span style={{ fontSize: 12, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {myName || authUser.displayName} (You)
                      </span>
                      <strong style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
                        {myXp} XP
                      </strong>
                    </div>
                  </div>
                  <span
                    className="duel-vs-badge"
                    style={{
                      padding: "4px 9px",
                      borderRadius: 999,
                      fontSize: 10,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      color: "var(--quiet)",
                      background: "var(--panel)",
                      border: "1px solid var(--line)",
                    }}
                  >
                    VS
                  </span>
                  <div className="duel-player align-end" style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, minWidth: 0 }}>
                    <div style={{ minWidth: 0, display: "grid", gap: 2, textAlign: "right" }}>
                      <span style={{ fontSize: 12, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {oppName}
                      </span>
                      <strong style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
                        {friendJoined ? `${oppXp} XP` : "—"}
                      </strong>
                    </div>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 34,
                        height: 34,
                        flex: "none",
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 800,
                        fontSize: 13,
                        color: "var(--teal)",
                        background: "color-mix(in srgb, var(--teal) 15%, var(--panel))",
                        border: "1px solid color-mix(in srgb, var(--teal) 35%, transparent)",
                      }}
                    >
                      {oppInitial}
                    </span>
                  </div>
                </div>

                <div
                  className="duel-lead-bar"
                  role="img"
                  aria-label={`You have ${mySharePct}% of combined XP`}
                  style={{
                    height: 7,
                    borderRadius: 999,
                    overflow: "hidden",
                    background: "color-mix(in srgb, var(--teal) 26%, var(--panel))",
                  }}
                >
                  <i
                    style={{
                      display: "block",
                      height: "100%",
                      borderRadius: 999,
                      width: `${mySharePct}%`,
                      background: "linear-gradient(90deg, var(--accent), var(--blue))",
                      transition: "width 0.35s ease",
                    }}
                  />
                </div>

                <div
                  className="duel-stat-rows"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                    gap: 8,
                  }}
                >
                  {[
                    { label: "Focus", val: `${myFocus}m vs ${oppFocus}m` },
                    { label: "Tasks", val: `${myTasks} vs ${oppTasks}` },
                    { label: "Cards", val: `${myCards} vs ${oppCards}` },
                    { label: "Quiz XP", val: `${myQuiz} vs ${oppQuiz}` },
                  ].map((s) => (
                    <div
                      key={s.label}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "var(--panel)",
                        border: "1px solid var(--line-soft)",
                        display: "grid",
                        gap: 3,
                        textAlign: "center",
                      }}
                    >
                      <small style={{ fontSize: 10.5, color: "var(--quiet)", fontWeight: 600 }}>{s.label}</small>
                      <b style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}>{s.val}</b>
                    </div>
                  ))}
                </div>
              </div>

              {/* QUESTION PAIRING */}
              <div
                className="qn-pair-panel"
                style={{
                  padding: 15,
                  borderRadius: 14,
                  background: "var(--panel-2)",
                  border: "1px solid var(--line-soft)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <div className="p2p-chat-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ display: "grid", gap: 2 }}>
                    <b style={{ fontSize: 13.5 }}>Question Pairing</b>
                    <small style={{ fontSize: 11.5, color: "var(--quiet)" }}>Send a live quiz question — +25 XP for a right answer</small>
                  </div>
                  <div className="duel-code-actions" style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="subtle-button"
                      style={{ minHeight: 31, padding: "0 11px", fontSize: 12 }}
                      onClick={() => {
                        const pick = QUICK_QUESTIONS[Math.floor(Math.random() * QUICK_QUESTIONS.length)];
                        void sendPairedQuestion(pick);
                      }}
                    >
                      Quick Qn
                    </button>
                    <button
                      type="button"
                      className="subtle-button"
                      style={{ minHeight: 31, padding: "0 11px", fontSize: 12 }}
                      onClick={() => setShowCustomQn((v) => !v)}
                    >
                      {showCustomQn ? "Close" : "Custom Qn"}
                    </button>
                  </div>
                </div>

                {showCustomQn && (
                  <form className="qn-custom-form" onSubmit={(e) => void handleSendCustomQuestion(e)} style={{ display: "grid", gap: 8, padding: 12, borderRadius: 12, background: "var(--panel)", border: "1px solid var(--line-soft)" }}>
                    <input
                      type="text"
                      placeholder="Type your question…"
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      required
                      style={{ minHeight: 36, padding: "0 11px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                    />
                    <div className="qn-custom-opts" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {qOptions.map((opt, idx) => (
                        <input
                          key={idx}
                          type="text"
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          value={opt}
                          onChange={(e) => {
                            const next = [...qOptions] as [string, string, string, string];
                            next[idx] = e.target.value;
                            setQOptions(next);
                          }}
                          required
                          style={{ minHeight: 34, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 12.5 }}
                        />
                      ))}
                    </div>
                    <div className="duel-code-actions" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <label className="qn-correct-pick" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--muted)" }}>
                        Correct:
                        <select
                          value={qCorrect}
                          onChange={(e) => setQCorrect(Number(e.target.value))}
                          style={{ minHeight: 30, padding: "0 8px", background: "var(--panel-2)", color: "var(--text)", fontSize: 12 }}
                        >
                          <option value={0}>A</option>
                          <option value={1}>B</option>
                          <option value={2}>C</option>
                          <option value={3}>D</option>
                        </select>
                      </label>
                      <button type="submit" className="primary-btn" style={{ minHeight: 32, padding: "0 14px", fontSize: 12 }}>Send paired Qn</button>
                    </div>
                  </form>
                )}

                {activeQuestion && (
                  <div
                    className="qn-active-card"
                    style={{
                      padding: 13,
                      borderRadius: 12,
                      background: "var(--panel)",
                      border: "1px solid color-mix(in srgb, var(--accent) 28%, var(--line))",
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <small style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)" }}>
                      From {activeQuestion.senderId === authUser.id ? "You" : activeQuestion.senderName}
                    </small>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>{activeQuestion.prompt}</p>
                    <div className="qn-options-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {activeQuestion.options.map((opt, idx) => {
                        const answered = answeredQuestionIds.includes(activeQuestion.id);
                        const isPicked = selectedOption === idx;
                        const isRight = idx === activeQuestion.correctIndex;
                        const cls = answered
                          ? isRight
                            ? "is-right"
                            : isPicked
                              ? "is-wrong"
                              : ""
                          : "";
                        const borderColor = answered
                          ? isRight
                            ? "color-mix(in srgb, var(--teal) 60%, transparent)"
                            : isPicked
                              ? "color-mix(in srgb, var(--danger) 60%, transparent)"
                              : "var(--line)"
                          : "var(--line)";
                        const background = answered
                          ? isRight
                            ? "color-mix(in srgb, var(--teal) 14%, var(--panel-2))"
                            : isPicked
                              ? "color-mix(in srgb, var(--danger) 14%, var(--panel-2))"
                              : "var(--panel-2)"
                          : "var(--panel-2)";
                        return (
                          <button
                            key={idx}
                            type="button"
                            className={`qn-opt-btn ${cls}`}
                            disabled={answered}
                            onClick={() => void handleAnswerQuestion(idx)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "9px 11px",
                              borderRadius: 10,
                              border: `1px solid ${borderColor}`,
                              background,
                              color: "var(--text)",
                              fontSize: 12.5,
                              textAlign: "left",
                            }}
                          >
                            <span
                              style={{
                                width: 22,
                                height: 22,
                                flex: "none",
                                borderRadius: 6,
                                display: "grid",
                                placeItems: "center",
                                fontSize: 11,
                                fontWeight: 700,
                                background: "var(--panel)",
                                border: "1px solid var(--line-soft)",
                              }}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span style={{ lineHeight: 1.3 }}>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* LIVE CHAT (iMessage-inspired) */}
              <div
                className="p2p-chat-panel duel-chat-shell"
                style={{
                  padding: 15,
                  borderRadius: 16,
                  background: "var(--panel-2)",
                  border: "1px solid var(--line-soft)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <div className="p2p-chat-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, paddingBottom: 10, borderBottom: "1px solid var(--line-soft)" }}>
                  <div style={{ display: "grid", gap: 2 }}>
                    <b style={{ fontSize: 13.5 }}>Live Study Chat</b>
                    <small style={{ fontSize: 11.5, color: "var(--quiet)" }}>
                      {realtimeReady ? "Connected live via Supabase Realtime" : "Connecting room…"}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={`p2p-sound-toggle${soundMuted ? " is-muted" : ""}`}
                    onClick={() => {
                      const next = !soundMuted;
                      setSoundMuted(next);
                      setDuelSoundMuted(next);
                    }}
                    aria-pressed={soundMuted}
                    aria-label={soundMuted ? "Unmute message notification sound" : "Mute message notification sound"}
                    title={soundMuted ? "Message sound muted — tap to unmute" : "Mute message notification sound"}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 999,
                      border: "1px solid var(--line)",
                      background: "var(--panel)",
                      color: soundMuted ? "var(--quiet)" : "var(--accent)",
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    {soundMuted ? (
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <line x1="23" y1="9" x2="17" y2="15" />
                        <line x1="17" y1="9" x2="23" y2="15" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                      </svg>
                    )}
                  </button>
                </div>
                <div
                  className="p2p-messages"
                  aria-live="polite"
                  style={{
                    minHeight: 160,
                    maxHeight: 280,
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: "2px 2px 4px",
                  }}
                >
                  {messages.length ? messages.map((m) => {
                    const isMe = m.senderId === authUser.id;
                    return (
                      <div
                        key={m.id}
                        className={`p2p-msg duel-bubble${isMe ? " is-me" : ""}`}
                        style={{
                          alignSelf: isMe ? "flex-end" : "flex-start",
                          maxWidth: "82%",
                          padding: "8px 12px",
                          borderRadius: isMe ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                          background: isMe
                            ? "color-mix(in srgb, var(--accent) 18%, var(--panel))"
                            : "var(--panel)",
                          border: isMe
                            ? "1px solid color-mix(in srgb, var(--accent) 34%, transparent)"
                            : "1px solid var(--line-soft)",
                          display: "grid",
                          gap: 2,
                        }}
                      >
                        <small style={{ fontSize: 10, color: "var(--quiet)" }}>
                          {isMe ? "You" : m.senderName} · {new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </small>
                        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, color: "var(--text)", wordBreak: "break-word" }}>{m.text}</p>
                      </div>
                    );
                  }) : (
                    <div
                      className="p2p-empty"
                      style={{
                        margin: "auto",
                        padding: "20px 16px",
                        borderRadius: 12,
                        fontSize: 12.5,
                        color: "var(--quiet)",
                        textAlign: "center",
                      }}
                    >
                      No messages yet. Say hi to your study partner!
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form
                  className="p2p-composer duel-chat-form"
                  onSubmit={(e) => void handleSendChat(e)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: 5,
                    borderRadius: 999,
                    background: "var(--panel)",
                    border: "1px solid var(--line)",
                  }}
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    maxLength={400}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: "none",
                      background: "transparent",
                      color: "var(--text)",
                      padding: "6px 12px",
                      fontSize: 13.5,
                      boxShadow: "none",
                    }}
                  />
                  <button
                    type="submit"
                    className="primary-btn"
                    style={{ minHeight: 34, padding: "0 16px", fontSize: 12.5, flex: "none" }}
                  >
                    Send
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "32px 16px", gap: 8 }}>
              <span className="empty-icon" aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12 }}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <b>Ready to compete?</b>
              <span>Create a 6-character code or enter your friend&apos;s code to start chatting and playing Question Pairing.</span>
              <small style={{ color: "var(--quiet)", fontSize: 11 }}>XP = Focus × 2 + Tasks × 15 + Cards × 5 + Quiz XP</small>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
