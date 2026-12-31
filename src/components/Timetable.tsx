"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { OFFLINE_AI_MESSAGE } from "@/lib/ai-offline";
import { makeSafeId } from "@/lib/safe-id";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const CATEGORIES = ["Class/Lecture", "Deep Study", "Revision", "Practice", "Break"] as const;
const SUBJECT_COLORS = ["purple", "blue", "teal", "amber", "pink"] as const;
const START_MINUTE = 6 * 60;
const END_MINUTE = 24 * 60;
const HOUR_HEIGHT = 64;
const STORAGE_KEY = "student-os-timetable-v1";

type Category = (typeof CATEGORIES)[number];
type Priority = "High" | "Medium" | "Low";
type ScheduleSession = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  subject: string;
  category: Category;
  done: boolean;
};
type SubjectPriority = { id: string; name: string; priority: Priority };
type BusyHour = { id: string; title: string; start: string; end: string };
type GeneratorSettings = {
  subjects: SubjectPriority[];
  wakeStart: string;
  dayEnd: string;
  busyHours: BusyHour[];
  sessionLength: number;
  breakDuration: number;
  peakFocus: "Morning" | "Afternoon" | "Night";
  extraNotes: string;
};
type SessionDraft = Omit<ScheduleSession, "id" | "done"> & { id?: string; done: boolean };

const CATEGORY_ACCENT: Record<Category, string> = {
  "Class/Lecture": "var(--blue)",
  "Deep Study": "var(--purple)",
  Revision: "var(--amber)",
  Practice: "var(--teal)",
  Break: "var(--pink)",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function displayTime(value: string): string {
  const minutes = parseTime(value);
  if (minutes === null) return value;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function dayIndex(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 7) return value;
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const index = DAYS.findIndex((day) => day.toLowerCase() === normalized);
  if (index >= 0) return index;
  const shortIndex = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(normalized.slice(0, 3));
  return shortIndex >= 0 ? shortIndex : null;
}

function categoryValue(value: unknown): Category {
  return CATEGORIES.includes(value as Category) ? value as Category : "Deep Study";
}

function makeId(): string {
  return makeSafeId("tt");
}

function normalizeSchedule(value: unknown): ScheduleSession[] {
  const root = isRecord(value) ? value : null;
  const rows = Array.isArray(value) ? value : root && Array.isArray(root.schedule) ? root.schedule : [];
  return rows.flatMap((row) => {
    if (!isRecord(row)) return [];
    const day = dayIndex(row.day ?? row.dayIndex);
    const start = readString(row, "start").trim() || readString(row, "startTime").trim();
    const end = readString(row, "end").trim() || readString(row, "endTime").trim();
    const startMinutes = parseTime(start);
    const endMinutes = parseTime(end);
    if (day === null || startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return [];
    return [{
      id: readString(row, "id") || makeId(),
      day,
      start: formatTime(startMinutes),
      end: formatTime(endMinutes),
      title: readString(row, "title").trim() || readString(row, "subject").trim() || "Study session",
      subject: readString(row, "subject").trim() || "Study",
      category: categoryValue(row.category),
      done: row.done === true,
    }];
  });
}

const DEFAULT_SETTINGS: GeneratorSettings = {
  subjects: [],
  wakeStart: "07:00",
  dayEnd: "22:00",
  busyHours: [],
  sessionLength: 50,
  breakDuration: 10,
  peakFocus: "Morning",
  extraNotes: "",
};

type TimetableRecord = StoredRecord & {
  schedule: ScheduleSession[];
  settings: GeneratorSettings;
};

function extractJSON(answer: string): unknown {
  const cleaned = answer.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.search(/[[{]/);
  const end = Math.max(cleaned.lastIndexOf("]"), cleaned.lastIndexOf("}"));
  if (start < 0 || end < start) throw new Error("The AI response did not contain a schedule.");
  return JSON.parse(cleaned.slice(start, end + 1)) as unknown;
}

function overlaps(start: number, end: number, busyStart: number, busyEnd: number): boolean {
  return start < busyEnd && end > busyStart;
}

function generateFallback(settings: GeneratorSettings): ScheduleSession[] {
  const subjects = settings.subjects.length ? settings.subjects : [{ id: makeId(), name: "Study", priority: "Medium" as Priority }];
  const wake = parseTime(settings.wakeStart) ?? 7 * 60;
  const dayEnd = parseTime(settings.dayEnd) ?? 22 * 60;
  const sessionLength = settings.sessionLength;
  const breakLength = settings.breakDuration;
  const busy = settings.busyHours.flatMap((hour) => {
    const start = parseTime(hour.start);
    const end = parseTime(hour.end);
    return start !== null && end !== null && end > start ? [{ start, end }] : [];
  });
  const peakStart = settings.peakFocus === "Morning" ? 8 * 60 : settings.peakFocus === "Afternoon" ? 13 * 60 : 18 * 60;
  const schedule: ScheduleSession[] = [];
  const weekendMath = /math/i.test(settings.extraNotes);

  DAYS.forEach((_, day) => {
    let cursor = wake;
    let subjectIndex = day % subjects.length;
    let sessionsToday = 0;
    while (cursor + sessionLength <= dayEnd && sessionsToday < 3) {
      const end = cursor + sessionLength;
      const conflict = busy.find((hour) => overlaps(cursor, end, hour.start, hour.end));
      if (conflict) {
        cursor = conflict.end;
        continue;
      }
      const subject = weekendMath && day >= 5 && /math/i.test(subjects[subjectIndex]?.name || "")
        ? subjects[subjectIndex]
        : subjects[subjectIndex];
      const category: Category = sessionsToday === 0 ? "Deep Study" : sessionsToday === 1 ? "Revision" : "Practice";
      schedule.push({
        id: makeId(),
        day,
        start: formatTime(cursor),
        end: formatTime(end),
        title: `${subject.name} · ${category}`,
        subject: subject.name,
        category,
        done: false,
      });
      sessionsToday += 1;
      cursor = end + breakLength;
      subjectIndex = (subjectIndex + 1) % subjects.length;
    }
    if (sessionsToday === 0) {
      const fallbackStart = Math.max(wake, peakStart);
      const fallbackEnd = fallbackStart + sessionLength;
      if (fallbackEnd <= dayEnd) {
        schedule.push({
          id: makeId(),
          day,
          start: formatTime(fallbackStart),
          end: formatTime(fallbackEnd),
          title: `${subjects[0].name} · Deep Study`,
          subject: subjects[0].name,
          category: "Deep Study",
          done: false,
        });
      }
    }
  });
  return schedule;
}

function buildStarterWeek(): ScheduleSession[] {
  const starterSubjects = [
    { name: "Mathematics", topic: "Core problem set", category: "Deep Study" as Category },
    { name: "Physics", topic: "Concept walkthrough", category: "Class/Lecture" as Category },
    { name: "Active Recall", topic: "Flashcard review", category: "Revision" as Category },
  ];
  return [0, 1, 2, 3, 4].flatMap((day, idx) => {
    const primary = starterSubjects[idx % starterSubjects.length];
    return [
      {
        id: makeId(),
        day,
        start: "09:00",
        end: "10:00",
        title: `${primary.name} · ${primary.topic}`,
        subject: primary.name,
        category: primary.category,
        done: false,
      },
      {
        id: makeId(),
        day,
        start: "17:00",
        end: "17:50",
        title: day % 2 === 0 ? "Timed practice drill" : "Key notes revision",
        subject: day % 2 === 0 ? "Practice" : "Revision",
        category: day % 2 === 0 ? "Practice" : "Revision",
        done: false,
      },
    ];
  });
}

function buildPrompt(settings: GeneratorSettings): string {
  return `Create a realistic weekly study timetable. Return only valid JSON with this shape:
{"schedule":[{"day":"Monday","start":"07:00","end":"07:50","title":"Topic","subject":"Subject","category":"Deep Study"}]}

Use day names Monday-Sunday. Categories must be exactly one of: Class/Lecture, Deep Study, Revision, Practice, Break.
Subjects and priorities: ${settings.subjects.map((item) => `${item.name} (${item.priority})`).join(", ") || "General Study"}.
Available routine: wake/start ${settings.wakeStart}, end ${settings.dayEnd}.
Blocked busy hours: ${settings.busyHours.map((item) => `${item.title} ${item.start}-${item.end}`).join(", ") || "none"}.
Study style: ${settings.sessionLength} minute sessions, ${settings.breakDuration} minute breaks, peak focus ${settings.peakFocus}.
Extra rules: ${settings.extraNotes || "none"}.
Schedule around blocked hours. Keep JSON compact and include only the schedule array.`;
}

function durationMinutes(session: ScheduleSession): number {
  const start = parseTime(session.start);
  const end = parseTime(session.end);
  return start === null || end === null ? 0 : Math.max(0, end - start);
}

function sessionPosition(session: ScheduleSession, hourHeight: number): { top: number; height: number } {
  const start = parseTime(session.start) ?? START_MINUTE;
  const end = parseTime(session.end) ?? start;
  return {
    top: ((Math.max(START_MINUTE, start) - START_MINUTE) / 60) * hourHeight,
    height: Math.max(30, ((Math.max(start + 30, end) - Math.max(START_MINUTE, start)) / 60) * hourHeight),
  };
}

export default function Timetable() {
  const [schedule, setSchedule] = useState<ScheduleSession[]>([]);
  const [scheduleLoaded, setScheduleLoaded] = useState(false);
  const [scheduleLoadError, setScheduleLoadError] = useState("");
  const [viewMode, setViewMode] = useState<"week" | "day">("week");
  const [zoomHeight, setZoomHeight] = useState<48 | 64 | 80>(HOUR_HEIGHT);
  const [selectedDay, setSelectedDay] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const IS_DEV = process.env.NODE_ENV !== "production";
  const [previewSample, setPreviewSample] = useState(false);
  const activePreview = IS_DEV && previewSample;
  const [clockNow, setClockNow] = useState(0);
  const [editing, setEditing] = useState<SessionDraft | null>(null);
  const [editError, setEditError] = useState("");
  const [status, setStatus] = useState("");
  const [draggedId, setDraggedId] = useState("");
  const [aiOpen, setAiOpen] = useState(false);
  const [previewSchedule, setPreviewSchedule] = useState<ScheduleSession[]>([]);
  const [generating, setGenerating] = useState(false);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [aiError, setAiError] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectPriority, setSubjectPriority] = useState<Priority>("Medium");
  const [busyTitle, setBusyTitle] = useState("");
  const [busyStart, setBusyStart] = useState("09:00");
  const [busyEnd, setBusyEnd] = useState("10:00");
  const sessionTargetRef = useRef<HTMLButtonElement | null>(null);
  const [settings, setSettings] = useState<GeneratorSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const saved = await getRecord<TimetableRecord>("timetable", "weekly-schedule");
        if (!active) return;
        if (saved) {
          if (!Array.isArray(saved.schedule) || !isRecord(saved.settings)) {
            throw new Error("The saved timetable has an unsupported format. Its data was left unchanged.");
          }
          setSchedule(normalizeSchedule(saved.schedule));
          setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
        } else {
          const legacy = localStorage.getItem(STORAGE_KEY);
          if (legacy) {
            setSchedule(normalizeSchedule(JSON.parse(legacy) as unknown));
          }
        }
        setScheduleLoaded(true);
      } catch (error) {
        if (active) {
          setScheduleLoadError(error instanceof Error
            ? `Could not read saved timetable: ${error.message}`
            : "Could not read saved timetable.");
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!scheduleLoaded) return;
    void putRecord("timetable", {
      id: "weekly-schedule",
      schedule,
      settings,
    }).then(() => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        setStatus(error instanceof Error
          ? `Timetable saved, but its old browser copy could not be removed: ${error.message}`
          : "Timetable saved, but its old browser copy could not be removed.");
      }
    }).catch((error: unknown) => {
      setStatus(error instanceof Error ? `Could not save timetable: ${error.message}` : "Could not save timetable.");
    });
  }, [schedule, scheduleLoaded, settings]);

  useEffect(() => {
    const update = () => setClockNow(Date.now());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!clockNow) return;
    const today = (new Date(clockNow).getDay() + 6) % 7;
    const timer = window.setTimeout(() => setSelectedDay(today), 0);
    return () => window.clearTimeout(timer);
  }, [clockNow]);

  const currentDay = clockNow ? (new Date(clockNow).getDay() + 6) % 7 : -1;
  const currentMinutes = clockNow ? new Date(clockNow).getHours() * 60 + new Date(clockNow).getMinutes() : -1;
  const activeSession = schedule.find((session) =>
    session.day === currentDay &&
    (parseTime(session.start) ?? -1) <= currentMinutes &&
    currentMinutes < (parseTime(session.end) ?? -1),
  );
  const nextSession = schedule
    .filter((session) => session.day === currentDay && (parseTime(session.start) ?? -1) > currentMinutes)
    .sort((a, b) => (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0))[0];

  useEffect(() => {
    if (!scheduleLoaded) return;
    const timer = window.setTimeout(() => {
      sessionTargetRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [scheduleLoaded, activeSession?.id, nextSession?.id]);

  const samplePreviewSchedule = useMemo<ScheduleSession[]>(
    () => [
      { id: "pv-1", day: 0, start: "09:00", end: "10:00", subject: "Mathematics", title: "Algebra & Geometry", category: "Deep Study", done: true },
      { id: "pv-2", day: 1, start: "09:00", end: "10:00", subject: "Physics", title: "Mechanics & Lab Prep", category: "Class/Lecture", done: false },
      { id: "pv-3", day: 4, start: "09:00", end: "10:00", subject: "Biology", title: "Cell Structure Review", category: "Revision", done: false },
      { id: "pv-4", day: 0, start: "10:00", end: "11:00", subject: "English", title: "Literature & Grammar", category: "Revision", done: false },
      { id: "pv-5", day: 3, start: "10:00", end: "11:00", subject: "Chemistry", title: "Organic Reactions", category: "Practice", done: false },
      { id: "pv-6", day: 5, start: "10:00", end: "11:00", subject: "Computer Science", title: "Algorithms Practice", category: "Practice", done: false },
      { id: "pv-7", day: 2, start: "11:00", end: "12:00", subject: "History", title: "World History Notes", category: "Deep Study", done: false },
      { id: "pv-8", day: 4, start: "11:00", end: "12:00", subject: "Mathematics", title: "Past Paper Drills", category: "Practice", done: false },
      { id: "pv-9", day: 6, start: "11:00", end: "12:00", subject: "Weekly Recap", title: "Mistake Notebook Review", category: "Revision", done: false },
    ],
    [],
  );

  const sourceSchedule = activePreview ? samplePreviewSchedule : schedule;
  const filteredSchedule = useMemo(
    () => (categoryFilter === "all" ? sourceSchedule : sourceSchedule.filter((s) => s.category === categoryFilter)),
    [categoryFilter, sourceSchedule],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<Category, number>();
    schedule.forEach((s) => counts.set(s.category, (counts.get(s.category) || 0) + 1));
    return counts;
  }, [schedule]);

  const subjectMinutes = useMemo(() => {
    const totals = new Map<string, number>();
    schedule.filter((session) => session.category !== "Break").forEach((session) => {
      totals.set(session.subject, (totals.get(session.subject) || 0) + durationMinutes(session));
    });
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [schedule]);
  const totalMinutes = subjectMinutes.reduce((total, [, minutes]) => total + minutes, 0);
  const todaySessions = schedule.filter((session) => session.day === currentDay);
  const todayDone = todaySessions.filter((session) => session.done).length;
  const todayCompletion = todaySessions.length ? Math.round((todayDone / todaySessions.length) * 100) : 0;
  const conflictingIds = useMemo(() => {
    const conflicts = new Set<string>();
    for (let i = 0; i < schedule.length; i += 1) {
      const a = schedule[i];
      const aStart = parseTime(a.start);
      const aEnd = parseTime(a.end);
      if (aStart === null || aEnd === null) continue;
      for (let j = i + 1; j < schedule.length; j += 1) {
        const b = schedule[j];
        if (a.day !== b.day) continue;
        const bStart = parseTime(b.start);
        const bEnd = parseTime(b.end);
        if (bStart !== null && bEnd !== null && overlaps(aStart, aEnd, bStart, bEnd)) {
          conflicts.add(a.id);
          conflicts.add(b.id);
        }
      }
    }
    return conflicts;
  }, [schedule]);

  if (!scheduleLoaded) {
    return (
      <section className="surface module-placeholder">
        <div className="section-kicker">LOCAL STUDY PLANNER</div>
        <h2>{scheduleLoadError ? "Your saved timetable was not changed" : "Loading your saved timetable…"}</h2>
        <p>{scheduleLoadError || "Opening the planner and its settings from this device."}</p>
        {scheduleLoadError && (
          <button className="primary-btn" onClick={() => window.location.reload()}>
            Retry loading
          </button>
        )}
      </section>
    );
  }

  function openAdd(day = selectedDay, start = "09:00", end = "10:00") {
    setEditError("");
    setEditing({
      day,
      start,
      end,
      title: "",
      subject: "",
      category: "Deep Study",
      done: false,
    });
  }

  function deleteSessionById(id: string) {
    setSchedule((current) => current.filter((item) => item.id !== id));
    setStatus("Schedule slot deleted.");
  }

  function openEdit(session: ScheduleSession) {
    setEditError("");
    setEditing({ ...session });
  }

  function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const start = parseTime(editing.start);
    const end = parseTime(editing.end);
    if (!editing.title.trim() || !editing.subject.trim()) {
      setEditError("Add a session title and subject.");
      return;
    }
    if (start === null || end === null || end <= start) {
      setEditError("End time must be later than start time.");
      return;
    }
    const session: ScheduleSession = {
      id: editing.id || makeId(),
      day: editing.day,
      start: formatTime(start),
      end: formatTime(end),
      title: editing.title.trim(),
      subject: editing.subject.trim(),
      category: editing.category,
      done: editing.done,
    };
    setSchedule((current) => editing.id
      ? current.map((item) => item.id === editing.id ? session : item)
      : [...current, session]);
    setEditing(null);
    setStatus(editing.id ? "Schedule slot updated." : "Schedule slot added.");
  }

  function deleteEditing() {
    if (!editing?.id) return;
    setSchedule((current) => current.filter((item) => item.id !== editing.id));
    setEditing(null);
    setStatus("Schedule slot deleted.");
  }

  function toggleDone(id: string) {
    setSchedule((current) => current.map((session) =>
      session.id === id ? { ...session, done: !session.done } : session,
    ));
  }

  function handleDrop(day: number, event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!draggedId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeY = Math.max(0, event.clientY - rect.top);
    const rounded = Math.round((relativeY / zoomHeight) * 2) / 2;
    const start = Math.min(END_MINUTE - 30, START_MINUTE + rounded * 60);
    setSchedule((current) => current.map((session) => {
      if (session.id !== draggedId) return session;
      const duration = durationMinutes(session);
      return { ...session, day, start: formatTime(start), end: formatTime(Math.min(END_MINUTE, start + duration)) };
    }));
    setDraggedId("");
  }

  function clearSchedule() {
    if (!window.confirm("Clear the complete timetable? This cannot be undone.")) return;
    setSchedule([]);
    setStatus("Timetable cleared.");
  }

  function loadStarterWeek() {
    setSchedule(buildStarterWeek());
    setStatus("Starter week added — click any block to customize.");
  }

  function exportSchedule() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), schedule }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "student-os-timetable.json";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Timetable JSON exported.");
  }

  function addSubject() {
    const name = subjectName.trim();
    if (!name) return;
    setSettings((current) => ({
      ...current,
      subjects: [...current.subjects, { id: makeId(), name, priority: subjectPriority }],
    }));
    setSubjectName("");
  }

  function addBusyHour() {
    const title = busyTitle.trim();
    if (!title || parseTime(busyStart) === null || parseTime(busyEnd) === null || parseTime(busyEnd)! <= parseTime(busyStart)!) return;
    setSettings((current) => ({
      ...current,
      busyHours: [...current.busyHours, { id: makeId(), title, start: busyStart, end: busyEnd }],
    }));
    setBusyTitle("");
  }

  async function generateWithAI() {
    setGenerating(true);
    setAiError("");
    setFallbackUsed(false);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setPreviewSchedule(generateFallback(settings));
      setFallbackUsed(true);
      setAiError(`${OFFLINE_AI_MESSAGE} An offline timetable was created instead.`);
      setGenerating(false);
      return;
    }
    try {
      const form = new FormData();
      form.set("feature", "tutor");
      form.set("prompt", buildPrompt(settings));
      const response = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const result = await readAPIResponse<{ answer: string }>(response);
      if (!result.ok) throw new Error(result.error);
      const generated = normalizeSchedule(extractJSON(result.data.answer));
      if (!generated.length) throw new Error("The AI returned an empty schedule.");
      setPreviewSchedule(generated);
    } catch (error) {
      setPreviewSchedule(generateFallback(settings));
      setFallbackUsed(true);
      const online = typeof navigator === "undefined" || navigator.onLine;
      const offlineMessage = !online || error instanceof TypeError
        ? `${OFFLINE_AI_MESSAGE} An offline timetable was created instead.`
        : error instanceof Error
          ? `AI unavailable — offline timetable created: ${error.message}`
          : "AI unavailable — offline timetable created.";
      setAiError(offlineMessage);
    } finally {
      setGenerating(false);
    }
  }

  function applyPreview(mode: "replace" | "merge") {
    setSchedule((current) => mode === "replace" ? previewSchedule : [...current, ...previewSchedule]);
    setPreviewSchedule([]);
    setAiOpen(false);
    setStatus(mode === "replace" ? "AI timetable replaced your schedule." : "AI timetable merged with your schedule.");
  }

  function renderSession(session: ScheduleSession) {
    const position = sessionPosition(session, zoomHeight);
    const active = activeSession?.id === session.id;
    const next = nextSession?.id === session.id;
    const hasConflict = conflictingIds.has(session.id);
    const accent = CATEGORY_ACCENT[session.category];
    return (
      <button
        key={session.id}
        type="button"
        ref={(element) => {
          if (active || next) sessionTargetRef.current = element;
        }}
        draggable
        onDragStart={() => setDraggedId(session.id)}
        onClick={() => openEdit(session)}
        className={`timetable-session category-${session.category.toLowerCase().replace(/[^a-z]+/g, "-")} ${session.done ? "done" : ""} ${active ? "active" : ""} ${next ? "next" : ""} ${hasConflict ? "conflict" : ""}`}
        style={{
          top: position.top,
          height: position.height,
          borderLeft: `3px solid ${hasConflict ? "var(--danger)" : accent}`,
          borderRadius: 9,
          transition: "transform 140ms ease, box-shadow 140ms ease, opacity 140ms ease",
        }}
        aria-label={`${session.title}, ${displayTime(session.start)} to ${displayTime(session.end)}${hasConflict ? ", time conflict" : ""}`}
      >
        <span className="timetable-session-top">
          <b style={{ fontSize: 11, fontWeight: 650, letterSpacing: "-0.01em" }}>{session.title}</b>
          <span
            role="checkbox"
            aria-checked={session.done}
            tabIndex={0}
            className="timetable-done"
            style={{
              borderRadius: 5,
              borderColor: session.done ? accent : "var(--line)",
              background: session.done ? accent : "var(--panel)",
              color: session.done ? "var(--bg)" : "var(--quiet)",
            }}
            onClick={(event) => { event.stopPropagation(); toggleDone(session.id); }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                toggleDone(session.id);
              }
            }}
          >{session.done ? "✓" : ""}</span>
        </span>
        <small style={{ fontSize: 9, fontVariantNumeric: "tabular-nums" }}>
          {displayTime(session.start)} – {displayTime(session.end)}
        </small>
        <span
          className="timetable-category"
          style={{
            background: `color-mix(in srgb, ${accent} 16%, transparent)`,
            color: accent,
            fontWeight: 600,
            padding: "2px 6px",
          }}
        >
          {session.category}
        </span>
        {hasConflict && (
          <span
            className="timetable-conflict-flag"
            style={{
              fontSize: 9,
              fontWeight: 700,
              color: "var(--danger)",
              letterSpacing: "0.02em",
            }}
          >
            Overlap
          </span>
        )}
      </button>
    );
  }

  const nowTop = currentMinutes >= START_MINUTE && currentMinutes <= END_MINUTE
    ? ((currentMinutes - START_MINUTE) / 60) * zoomHeight
    : -1;
  const gridBg = `repeating-linear-gradient(to bottom, transparent 0, transparent ${zoomHeight - 1}px, var(--line-soft) ${zoomHeight - 1}px, var(--line-soft) ${zoomHeight}px)`;
  const focusSpot = activeSession ?? nextSession;

  return (
    <div className="page-content tool-page timetable-page">
      {/* Editorial Header */}
      <div
        className="page-heading tool-heading timetable-heading"
        style={{ gap: 16, marginBottom: 18 }}
      >
        <div>
          <div className="eyebrow"><span className="live-dot" /> STUDY PLANNER</div>
          <h1 className="editorial-heading" style={{ letterSpacing: "-0.03em" }}>
            Timetable &amp; Schedule
          </h1>
          <p style={{ color: "var(--muted)", marginTop: 4 }}>
            Plan focused blocks like a calendar, drag to reschedule, and keep your week calm.
          </p>
        </div>
        <div className="timetable-header-actions" style={{ alignItems: "center" }}>
          {IS_DEV && (
            <button
              type="button"
              className={`subtle-button${activePreview ? " active" : ""}`}
              onClick={() => setPreviewSample((v) => !v)}
              style={activePreview ? { borderColor: "var(--accent)", color: "var(--accent)", background: "color-mix(in srgb, var(--accent) 12%, transparent)" } : undefined}
              title="Dev-only preview (completely stripped from live website & release APK)"
            >
              {activePreview ? "Exit preview" : "Preview"}
            </button>
          )}
          <button className="subtle-button" onClick={exportSchedule}>Export JSON</button>
          {schedule.length > 0 && (
            <button className="subtle-button danger-text" onClick={clearSchedule}>Clear</button>
          )}
          <button className="primary-btn" onClick={() => setAiOpen(true)}>
            Generate with AI
          </button>
        </div>
      </div>

      {/* Main Calendar Shell (Graph/Grid + Frequent Actions First) */}
      <section
        className="surface timetable-shell"
        style={{
          borderRadius: 14,
          border: "1px solid var(--line)",
          background: "var(--panel)",
        }}
      >
        {/* Primary Toolbar */}
        <div
          className="timetable-toolbar"
          style={{
            flexWrap: "wrap",
            padding: "12px 14px",
            gap: 10,
            borderBottom: "1px solid var(--line)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div className="timetable-view-switch">
              <button className={viewMode === "week" ? "active" : ""} onClick={() => setViewMode("week")}>
                Weekly grid
              </button>
              <button className={viewMode === "day" ? "active" : ""} onClick={() => setViewMode("day")}>
                Daily timeline
              </button>
            </div>
            <div
              className="timetable-zoom-control"
              role="group"
              aria-label="Grid density"
              style={{
                display: "inline-flex",
                padding: 3,
                border: "1px solid var(--line)",
                borderRadius: 8,
                background: "var(--panel-2)",
                gap: 2,
              }}
            >
              {([
                [48, "Compact"],
                [64, "Standard"],
                [80, "Spacious"],
              ] as const).map(([height, label]) => (
                <button
                  key={height}
                  type="button"
                  className={zoomHeight === height ? "active" : ""}
                  onClick={() => setZoomHeight(height)}
                  style={{
                    border: 0,
                    borderRadius: 6,
                    padding: "5px 9px",
                    fontSize: 10,
                    fontWeight: zoomHeight === height ? 650 : 500,
                    background: zoomHeight === height ? "var(--surface-hover)" : "transparent",
                    color: zoomHeight === height ? "var(--text)" : "var(--muted)",
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="timetable-toolbar-actions"
            style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
          >
            {conflictingIds.size > 0 && (
              <span
                className="timetable-conflict-pill"
                role="status"
                style={{
                  fontSize: 11,
                  fontWeight: 650,
                  padding: "5px 10px",
                  borderRadius: 99,
                  background: "color-mix(in srgb, var(--danger) 14%, transparent)",
                  color: "var(--danger)",
                  border: "1px solid color-mix(in srgb, var(--danger) 30%, transparent)",
                }}
              >
                {conflictingIds.size} overlapping
              </span>
            )}
            <button
              className="subtle-button"
              onClick={() => sessionTargetRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
                inline: "center",
              })}
            >
              Jump to now
            </button>
            <button className="primary-btn" onClick={() => openAdd()}>
              + Add block
            </button>
          </div>
        </div>

        {/* Clean Category Pill Filter Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "10px 14px",
            overflowX: "auto",
            borderBottom: "1px solid var(--line-soft)",
          }}
          role="group"
          aria-label="Filter blocks by category"
        >
          {(["all", ...CATEGORIES] as const).map((cat) => {
            const isActive = categoryFilter === cat;
            const count = cat === "all" ? schedule.length : (categoryCounts.get(cat) || 0);
            const dotColor = cat === "all" ? "var(--accent)" : CATEGORY_ACCENT[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  flexShrink: 0,
                  padding: "5px 11px",
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: isActive ? 650 : 500,
                  border: `1px solid ${isActive ? dotColor : "var(--line)"}`,
                  background: isActive ? `color-mix(in srgb, ${dotColor} 14%, var(--panel))` : "var(--panel-2)",
                  color: isActive ? "var(--text)" : "var(--muted)",
                  cursor: "pointer",
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 99, background: dotColor }} />
                <span>{cat === "all" ? "All blocks" : cat}</span>
                <span style={{ fontSize: 10, color: "var(--quiet)", fontVariantNumeric: "tabular-nums" }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {status && (
          <div
            className="timetable-status"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <span>{status}</span>
            <button
              type="button"
              onClick={() => setStatus("")}
              aria-label="Dismiss message"
              style={{
                border: 0,
                background: "transparent",
                color: "var(--quiet)",
                cursor: "pointer",
                fontSize: 14,
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        )}

        {/* Slim inline starter bar when empty (hidden during Preview) */}
        {!activePreview && schedule.length === 0 && (
          <div className="tt-slim-empty">
            <span>No blocks yet — tap any slot below to add, or:</span>
            <div className="tt-slim-empty-actions">
              <button type="button" className="subtle-button" onClick={loadStarterWeek}>Load starter</button>
              <button type="button" className="primary-btn" onClick={() => setAiOpen(true)}>Generate with AI</button>
            </div>
          </div>
        )}

        {/* Calendar Body: Non-Scrolling Professional Weekly Matrix (PC) & Stacked Day Cards (Phone) */}
        {(() => {
          const defaultSlots: [string, string][] = [
            ["09:00", "10:00"],
            ["10:00", "11:00"],
            ["11:00", "12:00"],
          ];
          const slotMap = new Map<string, [string, string]>();
          for (const [s, e] of defaultSlots) slotMap.set(`${s}-${e}`, [s, e]);
          for (const item of filteredSchedule) {
            const key = `${item.start}-${item.end}`;
            if (!slotMap.has(key)) slotMap.set(key, [item.start, item.end]);
          }
          const timeSlots = Array.from(slotMap.values()).sort(
            (a, b) => (parseTime(a[0]) ?? 0) - (parseTime(b[0]) ?? 0),
          );

          const SOFT_PALETTE = [
            "#7cb8ff", // soft sky blue
            "#b79bff", // soft lavender
            "#6ee7b7", // soft mint
            "#fcd38d", // soft butter peach
            "#fda4af", // soft rose
            "#7dd3fc", // soft aqua
            "#f9a8d4", // soft sakura pink
            "#c4b5fd", // soft periwinkle
          ];

          const hashKey = (raw: string) => {
            let h = 0;
            const s = raw.trim().toLowerCase();
            for (let i = 0; i < s.length; i += 1) {
              h = (h * 31 + s.charCodeAt(i)) >>> 0;
            }
            return h;
          };

          const colorForSession = (session: { subject?: string; title?: string; category?: string }) => {
            const key = (session.subject || session.title || session.category || "study").trim();
            const base = SOFT_PALETTE[hashKey(key) % SOFT_PALETTE.length];
            return `color-mix(in srgb, ${base} 78%, var(--accent, #6366f1) 22%)`;
          };

          const colorForCategory = (cat: string) => {
            if (cat === "Deep Study") return colorForSession({ subject: "deep-study" });
            if (cat === "Revision") return colorForSession({ subject: "revision" });
            if (cat === "Class/Lecture" || cat === "Class / Lecture") return colorForSession({ subject: "lecture" });
            if (cat === "Practice") return colorForSession({ subject: "practice" });
            if (cat === "Break") return colorForSession({ subject: "break" });
            return colorForSession({ subject: cat });
          };

          const shortWeekLabel = (raw: string) => {
            const cleaned = raw.trim();
            const lower = cleaned.toLowerCase();
            if (lower.startsWith("mathematics")) return "Math";
            if (lower.startsWith("physics")) return "Physics";
            if (lower.startsWith("chemistry")) return "Chem";
            if (lower.startsWith("biology")) return "Bio";
            if (lower.startsWith("active recall")) return "Recall";
            if (lower.startsWith("computer")) return "CS";
            if (lower.startsWith("history")) return "History";
            if (lower.startsWith("geography")) return "Geo";
            if (lower.startsWith("economics")) return "Econ";
            if (lower.startsWith("english")) return "Eng";
            if (cleaned.length <= 8) return cleaned;
            const firstWord = cleaned.split(/\s+/)[0];
            return firstWord.length <= 8 ? firstWord : `${firstWord.slice(0, 6)}.`;
          };

          const mobileDaySessions = filteredSchedule
            .filter((s) => s.day === selectedDay)
            .sort((a, b) => (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0));

          const nowDate = new Date(clockNow);
          const monthLabel = nowDate.toLocaleDateString(undefined, { month: "short", year: "numeric" });
          const daysInMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
          const firstWeekday = (new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getDay() + 6) % 7;
          const todayNum = nowDate.getDate();

          const upcomingToday = filteredSchedule
            .filter((s) => s.day === currentDay && !s.done)
            .sort((a, b) => (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0));
          const upcomingTomorrow = filteredSchedule
            .filter((s) => s.day === (currentDay + 1) % 7 && !s.done)
            .sort((a, b) => (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0));

          return (
            <div className="tt-ref-layout">
              <div className="tt-ref-main">
                {/* PC: Airy Weekly Grid matching reference image */}
                {viewMode === "week" ? (
                  <div className="tt-matrix-desktop">
                    <div className="tt-matrix-grid tt-matrix-head">
                      <div className="tt-matrix-time-head" />
                      {DAYS.map((day, idx) => {
                        const dayCats = Array.from(
                          new Set(filteredSchedule.filter((s) => s.day === idx).map((s) => s.category)),
                        ).slice(0, 4);
                        return (
                          <button
                            key={day}
                            type="button"
                            className={`tt-matrix-day-head${idx === currentDay ? " is-today" : ""}`}
                            onClick={() => { setSelectedDay(idx); setViewMode("day"); }}
                          >
                            <span className="tt-day-dots" aria-hidden="true">
                              {dayCats.map((cat) => (
                                <i key={cat} style={{ background: colorForCategory(cat) }} />
                              ))}
                            </span>
                            <span className="tt-day-title">{day}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="tt-matrix-body">
                      {timeSlots.map(([start, end]) => (
                        <div key={`${start}-${end}`} className="tt-matrix-grid tt-matrix-row">
                          <div className="tt-matrix-time">
                            <span>{displayTime(start)}</span>
                          </div>
                          {DAYS.map((day, dayIdx) => {
                            const match = filteredSchedule.find(
                              (s) => s.day === dayIdx && s.start === start && s.end === end,
                            );
                            if (!match) {
                              return (
                                <button
                                  key={`${day}-${start}`}
                                  type="button"
                                  className="tt-matrix-empty"
                                  onClick={() => openAdd(dayIdx, start, end)}
                                  aria-label={`Add slot on ${day} at ${displayTime(start)}`}
                                >
                                  <span>+</span>
                                </button>
                              );
                            }
                            const tone = colorForSession(match);
                            return (
                              <div
                                key={match.id}
                                className={`tt-matrix-card${match.done ? " is-done" : ""}`}
                                style={{
                                  background: `color-mix(in srgb, ${tone} 18%, transparent)`,
                                  borderColor: `color-mix(in srgb, ${tone} 32%, transparent)`,
                                }}
                              >
                                <span className="tt-card-corner-dot" style={{ background: tone }} aria-hidden="true" />
                                <button
                                  type="button"
                                  className="tt-matrix-card-main"
                                  onClick={() => toggleDone(match.id)}
                                  title={match.done ? "Mark not done" : "Mark done"}
                                >
                                  <b>{match.subject || match.title}</b>
                                  <small>{match.title}</small>
                                </button>
                                <div className="tt-matrix-card-foot">
                                  <span className="tt-card-time">{displayTime(match.start)}</span>
                                  <div className="tt-matrix-card-actions">
                                    <button type="button" className="tt-mini-btn" onClick={() => openEdit(match)} aria-label={`Edit ${match.title}`}>
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" /></svg>
                                    </button>
                                    <button type="button" className="tt-mini-btn is-danger" onClick={() => deleteSessionById(match.id)} aria-label={`Delete ${match.title}`}>
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Phone (clean Week mini-grid & Day tabs toggle matching reference image #2) */}
                <div className={`tt-day-stack${viewMode === "day" ? " is-forced" : ""}`}>
                  <div className="tt-phone-mode-bar" role="tablist" aria-label="Timetable view mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "week"}
                      className={`tt-phone-mode-tab${viewMode === "week" ? " active" : ""}`}
                      onClick={() => setViewMode("week")}
                    >
                      Week
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "day"}
                      className={`tt-phone-mode-tab${viewMode === "day" ? " active" : ""}`}
                      onClick={() => setViewMode("day")}
                    >
                      Day
                    </button>
                  </div>

                  {viewMode === "week" ? (
                    <div className="tt-phone-miniweek" aria-label="Compact weekly overview">
                      <div className="tt-miniweek-row tt-miniweek-head">
                        <span />
                        {DAYS.map((day, idx) => (
                          <button
                            key={day}
                            type="button"
                            className={`tt-miniweek-day${idx === currentDay ? " is-today" : ""}`}
                            onClick={() => { setSelectedDay(idx); setViewMode("day"); }}
                          >
                            {day.slice(0, 2)}
                          </button>
                        ))}
                      </div>
                      {timeSlots.map(([start, end]) => (
                        <div key={`mw-${start}-${end}`} className="tt-miniweek-row">
                          <span className="tt-miniweek-time">{start.slice(0, 5)}</span>
                          {DAYS.map((day, dayIdx) => {
                            const match = filteredSchedule.find(
                              (s) => s.day === dayIdx && s.start === start && s.end === end,
                            );
                            if (!match) {
                              return (
                                <button
                                  key={`mw-${day}-${start}`}
                                  type="button"
                                  className="tt-miniweek-empty"
                                  onClick={() => openAdd(dayIdx, start, end)}
                                  aria-label={`Add slot ${day} ${start}`}
                                />
                              );
                            }
                            const tone = colorForSession(match);
                            return (
                              <button
                                key={match.id}
                                type="button"
                                className={`tt-miniweek-tile${match.done ? " is-done" : ""}`}
                                style={{
                                  background: `color-mix(in srgb, ${tone} 22%, transparent)`,
                                  borderColor: `color-mix(in srgb, ${tone} 34%, transparent)`,
                                }}
                                onClick={() => openEdit(match)}
                                title={`${match.subject || match.title} (${start}–${end})`}
                              >
                                <b>{shortWeekLabel(match.subject || match.title)}</b>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="tt-underline-tabs" role="tablist" aria-label="Select day">
                        {DAYS.map((day, idx) => {
                          const has = filteredSchedule.some((s) => s.day === idx);
                          const active = selectedDay === idx;
                          return (
                            <button
                              key={day}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              className={`tt-underline-tab${active ? " active" : ""}`}
                              onClick={() => setSelectedDay(idx)}
                            >
                              <span>{day.slice(0, 3)}</span>
                              {has && !active && <i className="tt-pill-dot" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="tt-day-cards">
                        {mobileDaySessions.length === 0 ? (
                          <div className="tt-day-empty">
                            <span>Nothing scheduled for {DAYS[selectedDay]}</span>
                            <button type="button" className="subtle-button" onClick={() => openAdd(selectedDay, "09:00", "10:00")}>
                              + Add slot
                            </button>
                          </div>
                        ) : (
                          mobileDaySessions.map((session) => {
                            const tone = colorForSession(session);
                            return (
                              <div
                                key={session.id}
                                className={`tt-soft-block${session.done ? " is-done" : ""}`}
                                style={{
                                  background: `color-mix(in srgb, ${tone} 15%, transparent)`,
                                  border: `1px solid color-mix(in srgb, ${tone} 26%, transparent)`,
                                }}
                              >
                                <div
                                  className="tt-soft-swatch"
                                  style={{ background: `color-mix(in srgb, ${tone} 58%, transparent)` }}
                                  aria-hidden="true"
                                />
                                <button type="button" className="tt-day-card-body" onClick={() => toggleDone(session.id)}>
                                  <span className="tt-soft-time">{displayTime(session.start)} – {displayTime(session.end)}</span>
                                  <b>{session.subject || session.title}</b>
                                  <small>{session.title}</small>
                                </button>
                                <div className="tt-matrix-card-actions">
                                  <button type="button" className="tt-mini-btn" onClick={() => openEdit(session)} aria-label={`Edit ${session.title}`}>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" /></svg>
                                  </button>
                                  <button type="button" className="tt-mini-btn is-danger" onClick={() => deleteSessionById(session.id)} aria-label={`Delete ${session.title}`}>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* PC Right Rail: Mini Month Calendar + Upcoming Events (matches reference image 4) */}
              <aside className="tt-ref-aside" aria-label="Mini calendar and upcoming events">
                <div className="tt-mini-cal">
                  <div className="tt-mini-cal-head">
                    <b>{monthLabel}</b>
                  </div>
                  <div className="tt-mini-cal-weekdays">
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                      <span key={i}>{d}</span>
                    ))}
                  </div>
                  <div className="tt-mini-cal-grid">
                    {Array.from({ length: firstWeekday }).map((_, i) => (
                      <span key={`e-${i}`} />
                    ))}
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const dayNum = i + 1;
                      const isToday = dayNum === todayNum;
                      return (
                        <span key={dayNum} className={isToday ? "is-today" : ""}>
                          {dayNum}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="tt-upcoming">
                  <h4>Upcoming events</h4>
                  <div className="tt-upcoming-group">
                    <small>Today</small>
                    {upcomingToday.length === 0 ? (
                      <p className="tt-upcoming-empty">Clear today</p>
                    ) : (
                      upcomingToday.slice(0, 4).map((ev) => (
                        <button key={ev.id} type="button" className="tt-upcoming-card" onClick={() => openEdit(ev)}>
                          <i style={{ background: colorForCategory(ev.category) }} aria-hidden="true" />
                          <span>
                            <b>{ev.subject || ev.title}</b>
                            <small>{ev.title}</small>
                          </span>
                          <em>{displayTime(ev.start)}</em>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="tt-upcoming-group">
                    <small>Tomorrow</small>
                    {upcomingTomorrow.length === 0 ? (
                      <p className="tt-upcoming-empty">No slots tomorrow</p>
                    ) : (
                      upcomingTomorrow.slice(0, 3).map((ev) => (
                        <button key={ev.id} type="button" className="tt-upcoming-card" onClick={() => openEdit(ev)}>
                          <i style={{ background: colorForCategory(ev.category) }} aria-hidden="true" />
                          <span>
                            <b>{ev.subject || ev.title}</b>
                            <small>{ev.title}</small>
                          </span>
                          <em>{displayTime(ev.start)}</em>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </aside>
            </div>
          );
        })()}
      </section>

      {/* Summary KPI Strip & Subject Balance (Below Primary Planner Chart) */}
      <section
        aria-label="Timetable summary"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 10,
          marginTop: 14,
        }}
      >
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)", textTransform: "uppercase" }}>
            Weekly Focus
          </span>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)" }}>
            {schedule.length} scheduled block{schedule.length === 1 ? "" : "s"}
          </small>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)", textTransform: "uppercase" }}>
              Today&apos;s Blocks
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 99,
                background: "color-mix(in srgb, var(--accent) 14%, transparent)",
                color: "var(--accent)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {todayCompletion}%
            </span>
          </div>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {todayDone}/{todaySessions.length}
          </b>
          <div className="timetable-progress" style={{ height: 6 }}>
            <i style={{ width: `${todayCompletion}%`, background: "var(--accent)", borderRadius: 99 }} />
          </div>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            minWidth: 0,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)", textTransform: "uppercase" }}>
            {activeSession ? "In Progress Now" : "Up Next Today"}
          </span>
          <b
            style={{
              fontSize: 15,
              fontWeight: 650,
              color: "var(--text)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {focusSpot ? focusSpot.title : "Open schedule"}
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {focusSpot
              ? `${displayTime(focusSpot.start)} – ${displayTime(focusSpot.end)}`
              : "Add a block to lock in today"}
          </small>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 8,
            minWidth: 0,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)", textTransform: "uppercase" }}>
            Subject Balance
          </span>
          <div className="timetable-breakdown-bar" style={{ height: 8, margin: 0 }}>
            {subjectMinutes.length > 0 ? subjectMinutes.map(([subject, minutes], index) => (
              <i
                key={subject}
                title={`${subject}: ${Math.round((minutes / 60) * 10) / 10}h`}
                style={{
                  width: `${totalMinutes ? (minutes / totalMinutes) * 100 : 0}%`,
                  backgroundColor: `var(--${SUBJECT_COLORS[index % SUBJECT_COLORS.length]})`,
                }}
              />
            )) : (
              <i style={{ width: "100%", background: "var(--line-soft)" }} />
            )}
          </div>
          <div className="timetable-breakdown-labels" style={{ gap: "4px 10px" }}>
            {subjectMinutes.slice(0, 3).map(([subject, minutes], index) => (
              <span key={subject} style={{ fontSize: 10 }}>
                <i style={{ backgroundColor: `var(--${SUBJECT_COLORS[index % SUBJECT_COLORS.length]})` }} />
                {subject} · {Math.round((minutes / 60) * 10) / 10}h
              </span>
            ))}
            {subjectMinutes.length === 0 && (
              <span style={{ fontSize: 10, color: "var(--quiet)" }}>No study hours logged yet</span>
            )}
          </div>
        </div>
      </section>

      {editing && (
        <div
          className="timetable-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(null);
          }}
        >
          <form className="timetable-modal" onSubmit={saveEdit} role="dialog" aria-modal="true" aria-label="Edit schedule slot">
            <div className="timetable-modal-head">
              <div>
                <span className="section-kicker">SCHEDULE BLOCK</span>
                <h2>{editing.id ? "Edit session" : "Add a session"}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Close">×</button>
            </div>
            <label>
              Session title
              <input value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} placeholder="e.g. Quadratic equations" required />
            </label>
            <label>
              Subject
              <input value={editing.subject} onChange={(event) => setEditing({ ...editing, subject: event.target.value })} placeholder="e.g. Mathematics" required />
            </label>
            <div className="timetable-form-grid">
              <label>
                Day
                <select value={editing.day} onChange={(event) => setEditing({ ...editing, day: Number(event.target.value) })}>
                  {DAYS.map((day, index) => <option value={index} key={day}>{day}</option>)}
                </select>
              </label>
              <label>
                Category
                <select value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value as Category })}>
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label>
                Start
                <input type="time" value={editing.start} onChange={(event) => setEditing({ ...editing, start: event.target.value })} />
              </label>
              <label>
                End
                <input type="time" value={editing.end} onChange={(event) => setEditing({ ...editing, end: event.target.value })} />
              </label>
            </div>
            <label className="timetable-check-label">
              <input type="checkbox" checked={editing.done} onChange={(event) => setEditing({ ...editing, done: event.target.checked })} />
              Mark complete
            </label>
            {editError && <div className="inline-error">{editError}</div>}
            <div className="timetable-modal-actions">
              {editing.id && <button type="button" className="danger-button" onClick={deleteEditing}>Delete</button>}
              <button type="button" className="subtle-button" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="primary-btn">Save block</button>
            </div>
          </form>
        </div>
      )}

      {aiOpen && (
        <div
          className="timetable-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAiOpen(false);
          }}
        >
          <div className="timetable-modal ai-timetable-modal" role="dialog" aria-modal="true" aria-label="AI timetable generator">
            <div className="timetable-modal-head">
              <div>
                <span className="section-kicker">AI TIMETABLE GENERATOR</span>
                <h2>{previewSchedule.length ? "Preview your timetable" : "Build your ideal week"}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => { setAiOpen(false); setPreviewSchedule([]); }} aria-label="Close">×</button>
            </div>

            {previewSchedule.length ? (
              <>
                <div className="timetable-preview-note">
                  {fallbackUsed ? "AI was unavailable, so a smart offline timetable was created." : "Your AI timetable is ready for review."}
                </div>
                <div className="timetable-preview-list">
                  {previewSchedule.map((session) => (
                    <div key={session.id}>
                      <span><b>{DAYS[session.day]}</b> · {displayTime(session.start)}–{displayTime(session.end)}</span>
                      <strong>{session.subject} · {session.title}</strong>
                      <small>{session.category}</small>
                    </div>
                  ))}
                </div>
                {aiError && <div className="inline-error">{aiError}</div>}
                <div className="timetable-modal-actions">
                  <button type="button" className="subtle-button" onClick={() => setPreviewSchedule([])}>Back to setup</button>
                  <button type="button" className="subtle-button" onClick={generateWithAI} disabled={generating}>
                    {generating ? "Generating…" : "Regenerate"}
                  </button>
                  <button type="button" className="subtle-button" onClick={() => applyPreview("merge")}>Merge with existing</button>
                  <button type="button" className="primary-btn" onClick={() => applyPreview("replace")}>Replace current timetable</button>
                </div>
              </>
            ) : (
              <>
                <div className="timetable-generator-section">
                  <h3>Subjects &amp; priorities</h3>
                  <div className="timetable-inline-form">
                    <input value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Subject or topic" />
                    <select value={subjectPriority} onChange={(event) => setSubjectPriority(event.target.value as Priority)}>
                      <option>High</option><option>Medium</option><option>Low</option>
                    </select>
                    <button type="button" className="subtle-button" onClick={addSubject}>Add</button>
                  </div>
                  <div className="timetable-chip-list">
                    {settings.subjects.map((subject) => (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => setSettings((current) => ({
                          ...current,
                          subjects: current.subjects.filter((item) => item.id !== subject.id),
                        }))}
                      >
                        {subject.name} · {subject.priority} ×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="timetable-generator-section">
                  <h3>Daily routine</h3>
                  <div className="timetable-form-grid">
                    <label>Wake / start<input type="time" value={settings.wakeStart} onChange={(event) => setSettings({ ...settings, wakeStart: event.target.value })} /></label>
                    <label>End of day<input type="time" value={settings.dayEnd} onChange={(event) => setSettings({ ...settings, dayEnd: event.target.value })} /></label>
                  </div>
                  <div className="timetable-inline-form">
                    <input value={busyTitle} onChange={(event) => setBusyTitle(event.target.value)} placeholder="School, coaching, meal…" />
                    <input type="time" value={busyStart} onChange={(event) => setBusyStart(event.target.value)} />
                    <input type="time" value={busyEnd} onChange={(event) => setBusyEnd(event.target.value)} />
                    <button type="button" className="subtle-button" onClick={addBusyHour}>Add busy hour</button>
                  </div>
                  <div className="timetable-chip-list">
                    {settings.busyHours.map((hour) => (
                      <button
                        key={hour.id}
                        type="button"
                        onClick={() => setSettings((current) => ({
                          ...current,
                          busyHours: current.busyHours.filter((item) => item.id !== hour.id),
                        }))}
                      >
                        {hour.title} · {displayTime(hour.start)}–{displayTime(hour.end)} ×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="timetable-generator-section">
                  <h3>Study style</h3>
                  <div className="timetable-form-grid">
                    <label>
                      Session length
                      <select value={settings.sessionLength} onChange={(event) => setSettings({ ...settings, sessionLength: Number(event.target.value) })}>
                        <option value={25}>25m Pomodoro</option>
                        <option value={50}>50m Deep Work</option>
                        <option value={90}>90m Block</option>
                      </select>
                    </label>
                    <label>
                      Break duration
                      <select value={settings.breakDuration} onChange={(event) => setSettings({ ...settings, breakDuration: Number(event.target.value) })}>
                        <option value={5}>5 minutes</option>
                        <option value={10}>10 minutes</option>
                        <option value={15}>15 minutes</option>
                      </select>
                    </label>
                    <label>
                      Peak focus
                      <select value={settings.peakFocus} onChange={(event) => setSettings({ ...settings, peakFocus: event.target.value as GeneratorSettings["peakFocus"] })}>
                        <option>Morning</option><option>Afternoon</option><option>Night</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Extra rules
                    <textarea
                      rows={3}
                      value={settings.extraNotes}
                      onChange={(event) => setSettings({ ...settings, extraNotes: event.target.value })}
                      placeholder="Extra Math practice on weekends, keep Sunday evening free…"
                    />
                  </label>
                </div>
                {aiError && <div className="inline-error">{aiError}</div>}
                <div className="timetable-modal-actions">
                  <button type="button" className="subtle-button" onClick={() => setAiOpen(false)}>Cancel</button>
                  <button type="button" className="primary-btn" onClick={generateWithAI} disabled={generating}>
                    {generating ? "Generating…" : "Generate timetable"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
