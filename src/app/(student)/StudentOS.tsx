"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { studentPathForView, studentViewFromPath, type StudentView } from "@/lib/student-routes";
import AIAnswer from "@/components/AIAnswer";
import BackupManager from "@/components/BackupManager";
import VoiceSettingsCard from "@/components/VoiceSettingsCard";
import { naturalVoiceEngine } from "@/lib/student-os-natural-voice";
import ScholarshipFinder from "@/components/ScholarshipFinder";
import FocusDeviceControls from "@/components/FocusDeviceControls";
import VoiceInput from "@/components/VoiceInput";
import ProgressAnalytics from "@/components/ProgressAnalytics";
import ThemeStudio from "@/components/ThemeStudio";
import FlashcardImport, { type FlashcardImportDeck } from "@/components/FlashcardImport";
import ThemeTransitionOverlay from "@/components/ThemeTransitionOverlay";
import BtsThemeStickers from "@/components/BtsThemeStickers";
import DemonSlayerThemeStickers from "@/components/DemonSlayerThemeStickers";
import AotThemeStickers from "@/components/AotThemeStickers";
import AnimeThemeStickers from "@/components/AnimeThemeStickers";
import ThemeStickerFxLayer from "@/components/ThemeStickerFxLayer";
import { triggerStickerFx } from "@/lib/sticker-fx";
import { syncNativeNotificationTheme } from "@/lib/native-notifications";
import { isNewAnimeTheme } from "@/lib/anime-theme-stickers";
import DocumentLibrary, { type LibraryItem } from "@/components/DocumentLibrary";
import Timetable from "@/components/Timetable";
import SujoRobot from "@/components/SujoRobot";
import SujoAssistant from "@/components/SujoAssistant";
import SyllabusTracker from "@/components/SyllabusTracker";
import AttendanceTracker from "@/components/AttendanceTracker";
import FormulaVault from "@/components/FormulaVault";
import FocusStoryCardButton from "@/components/FocusStoryCardButton";
import ExamCountdown from "@/components/ExamCountdown";
import ScreenTimeTracker from "@/components/ScreenTimeTracker";
import StudyShareCard from "@/components/StudyShareCard";
import { getSavedWidgetPreset, saveWidgetPreset, syncAndroidWidgets, WIDGET_THEME_PRESETS, type WidgetThemePreset } from "@/lib/native-widgets";
import NotesEditor from "@/components/NotesEditor";
import MistakeNotebook from "@/components/MistakeNotebook";
import VocabularyBuilder from "@/components/VocabularyBuilder";
import DashboardHeroAnalytics from "@/components/DashboardHeroAnalytics";
import StudentProfileModal, { type AuthUserSummary } from "@/components/StudentProfileModal";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { attachNativeAuthCallbackListener } from "@/lib/supabase/native-callback";
import StudyDuel from "@/components/StudyDuel";
import VisualStudyOutput from "@/components/VisualStudyOutput";
import LazyStudyDiagram from "@/components/LazyStudyDiagram";
import InteractiveLabsHub, { InlineInteractiveLab, detectInteractiveLab } from "@/components/InteractiveLabs";
import PrivacyPolicy from "@/components/PrivacyPolicy";
import TermsOfService from "@/components/TermsOfService";
import StudentWellness from "@/components/StudentWellness";
import StudentResourcesCentre from "@/components/StudentResourcesCentre";
import CareerExplorer from "@/components/CareerExplorer";
import SmartNotificationSettings from "@/components/SmartNotificationSettings";
import AppIconPickerCard, { AppIconSettingsRow, matchIconForTheme } from "@/components/AppIconPickerCard";
import DownloadApkButton from "@/components/DownloadApkButton";
import { getActiveAppIcon, switchAppIcon } from "@/lib/native-app-icon";
import StudyDuelNotifier from "@/components/StudyDuelNotifier";
import SmartReminderEngine from "@/components/SmartReminderEngine";
import AppUpdateBanner from "@/components/AppUpdateBanner";
import DesktopUpdateBanner from "@/components/DesktopUpdateBanner";
import { getLanguageAiName, getSavedAppLanguage, type AppLanguage } from "@/lib/app-language";
import { clearOfflineProfile, loadOfflineProfile, saveOfflineProfile } from "@/lib/offline-profile";
import SignOutAllDevicesButton from "@/components/SignOutAllDevicesButton";
import AmbientMotionBg from "@/components/AmbientMotionBg";
import ThemeMouseTrail from "@/components/ThemeMouseTrail";
import GsapReveal from "@/components/GsapReveal";
import MagicSpotlight from "@/components/MagicSpotlight";
import { MotionConfig, motion } from "motion/react";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { hasBtsThemeStickers } from "@/lib/bts-theme-stickers";
import { themes, type ThemeCategory } from "@/lib/themes";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";
import {
  THEME_WAVE_DURATION_MS,
  THEME_WAVE_EASING,
  buildWavyPolygonClipKeyframes,
} from "@/lib/theme-wave";
import { clearAllLocalData, initializeLocalStorage, requestPersistentStorage } from "@/lib/storage/storageManager";
import { listRecords, putRecord, replaceRecords, replaceRecordsAtomically, type StoredRecord } from "@/lib/storage/storageService";
import { aiNetworkErrorMessage, OFFLINE_AI_MESSAGE } from "@/lib/ai-offline";
import { loadStudentProfile, type StudentProfile } from "@/lib/student-profile";
import { describeTaskDeadline } from "@/lib/task-deadlines";
import { NativeFocus } from "@/lib/native-focus";
import { getFocusSetupPrompt } from "@/lib/focus-readiness";
import {
  createFocusSession,
  getCompletedFocusMinutes,
  getFocusSessionRemainingSeconds,
  parseFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  type FocusSessionState,
} from "@/lib/focus-session";

type Task = { id: string; title: string; subject: string; dueDate: string | null; priority: string; completed: boolean; [key: string]: unknown };
type Flashcard = { id: string; q: string; a: string; dueAt: number; interval: number; deckId?: string; [key: string]: unknown };
type FocusRecord = StoredRecord & {
  focusTotal?: number;
  focusHistory?: Record<string, number>;
  completedTaskHistory?: Record<string, number>;
  flashcardReviewHistory?: Record<string, number>;
  focusMinutes?: number;
  breakMinutes?: number;
  activeFocusSession?: unknown;
};
type Provider = { id: "gemini" | "openrouter"; name: string; model: string; supportsFiles: boolean; note: string };
type View = StudentView;

const nav: { title: View; icon: string; group: string }[] = [
  { title: "Dashboard", icon: "grid", group: "LEARN" },
  { title: "Notes Editor", icon: "file", group: "LEARN" },
  { title: "AI Personal Tutor", icon: "book", group: "LEARN" },
  { title: "Study Planner", icon: "calendar", group: "PLAN & ORGANIZE" },
  { title: "To-do List", icon: "check", group: "PLAN & ORGANIZE" },
  { title: "Focus Mode", icon: "timer", group: "PLAN & ORGANIZE" },
  { title: "AI Question Generator", icon: "brain", group: "STUDY TOOLS" },
  { title: "AI Summarizer", icon: "file", group: "STUDY TOOLS" },
  { title: "Ask My Notes", icon: "search", group: "STUDY TOOLS" },
  { title: "Smart Flashcards", icon: "layers", group: "STUDY TOOLS" },
  { title: "Vocabulary Builder", icon: "book", group: "STUDY TOOLS" },
  { title: "Revision Centre", icon: "refresh", group: "REVISION & ASSESSMENT" },
  { title: "Exam Mode", icon: "award", group: "REVISION & ASSESSMENT" },
  { title: "Mistake Notebook", icon: "help", group: "REVISION & ASSESSMENT" },
  { title: "AI Doubt Solver", icon: "help", group: "REVISION & ASSESSMENT" },
  { title: "Syllabus Tracker", icon: "list", group: "ACADEMIC PROGRESS" },
  { title: "Attendance Tracker", icon: "check", group: "ACADEMIC PROGRESS" },
  { title: "Formula Vault", icon: "book", group: "ACADEMIC PROGRESS" },
  { title: "Exam Countdown", icon: "timer", group: "ACADEMIC PROGRESS" },
  { title: "Screen Time", icon: "chart", group: "ACADEMIC PROGRESS" },
  { title: "Performance Analytics", icon: "chart", group: "ACADEMIC PROGRESS" },
  { title: "Scholarship Finder", icon: "award", group: "ACADEMIC PROGRESS" },
  { title: "Student Wellness", icon: "spark", group: "STUDENT WELLNESS" },
  { title: "Student Community", icon: "users", group: "COMMUNITY & RESOURCES" },
  { title: "Document Library", icon: "folder", group: "COMMUNITY & RESOURCES" },
  { title: "Student Resources Centre", icon: "book", group: "COMMUNITY & RESOURCES" },
  { title: "Career Explorer", icon: "award", group: "COMMUNITY & RESOURCES" },
  { title: "Interactive Labs", icon: "brain", group: "STUDY TOOLS" },
  { title: "Notifications", icon: "bell", group: "COMMUNITY & RESOURCES" },
  { title: "Profile and Settings", icon: "settings", group: "PROFILE & SETTINGS" },
];

const pageDescriptions: Record<View, string> = {
  Dashboard: "Your private PrepRig dashboard for planning study, finding focus, and learning with AI.",
  "Notes Editor": "Write and organize private Markdown study notes saved locally on this device.",
  "AI Personal Tutor": "Work through difficult ideas step by step with your private AI study companion.",
  "Study Planner": "Organize classes and study sessions into a clear weekly timetable.",
  "To-do List": "Track study tasks, priorities, and clear deadline reminders in your private workspace.",
  "Focus Mode": "Set a focus session, take a planned break, and keep your study time on track.",
  "AI Question Generator": "Create practice questions from the study material you choose to share.",
  "AI Summarizer": "Turn a chapter or study document into focused revision notes with AI.",
  "Ask My Notes": "Ask questions about your notes and study documents in a private workspace.",
  "Smart Flashcards": "Create and review flashcards with a simple spaced-review schedule.",
  "Vocabulary Builder": "Save academic terms with meanings, pronunciation, examples, and quick quizzes.",
  "Mistake Notebook": "Log tricky problems, causes, and corrections to revise before exams.",
  "Exam Mode": "Practice with questions based on the study material you provide.",
  "Syllabus Tracker": "Track chapters across every subject privately on this device.",
  "Attendance Tracker": "Track attendance offline with an instant 75% safe-skip and recovery calculator.",
  "Formula Vault": "Search 36 Physics, Math & Chemistry formulas, pin favorites, and save custom formulas offline.",
  "Exam Countdown": "Pin exam dates and calculate realistic daily chapter targets automatically.",
  "Screen Time": "Track active study screen time, daily limits, and top tools privately on this device.",
  "Performance Analytics": "Review the focus sessions and task progress you have logged on this device.",
  "Scholarship Finder": "Review scholarship matches using information processed locally in your browser.",
  "AI Doubt Solver": "Get a step-by-step explanation for the part of a study problem where you are stuck.",
  "Revision Centre": "Prepare for revision with questions based on the material you share.",
  "Student Community": "Explore the PrepRig workspace and its study tools.",
  "Document Library": "Browse and manage notes and study materials saved on this device.",
  "Student Wellness": "Optional private routines, hydration, sleep, mood check-ins, and study-balance guidance.",
  "Student Resources Centre": "Curated verified learning portals, textbooks, Olympiads, and admissions links.",
  "Career Explorer": "Explore careers, academic streams, skills, and side-by-side education pathways.",
  "Interactive Labs": "Interactive offline physics & math simulations with live sliders.",
  Notifications: "Review PrepRig alerts and configure Sujo Smart Notifications.",
  "Privacy Policy": "Read how PrepRig handles local-first storage, AI processing, device backups, and Android permissions.",
  "Terms and Conditions": "Read the terms for using PrepRig, AI study tools, Google Drive backup, and Study Duel rooms.",
  "Profile and Settings": "Manage your private device workspace, backups, and PrepRig themes.",
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.1L12 19l-1.9-5.9L4 11l6.1-2.2L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17a2 2 0 0 1 2-2h14M8 7h8M8 10h6"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    check: <><path d="m5 12 4 4L19 6"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></>,
    timer: <><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 3 7h5ZM12 18V5a3 3 0 0 1 5.8-1A4 4 0 0 1 20 11a4 4 0 0 1-3 7h-5Z"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5M8 10.5h5"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    award: <><circle cx="12" cy="8" r="6"/><path d="m8.2 13-1 8 4.8-3 4.8 3-1-8"/></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.5 1.5c-.9 1.1-2 1.2-2 3M12 17h.01"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6"/></>,
    folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.2 1-1.5 2.6-1.5-.6a8 8 0 0 1-1.5.9l-.3 1.6h-3l-.3-1.6a8 8 0 0 1-1.5-.9l-1.5.6-1.5-2.6 1.2-1a8 8 0 0 1 0-1.8l-1.2-1 1.5-2.6 1.5.6a8 8 0 0 1 1.5-.9l.3-1.6h3l.3 1.6a8 8 0 0 1 1.5.9l1.5-.6 1.5 2.6-1.2 1a8 8 0 0 1 0 1.8Z"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
    moon: <><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></>,
    palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.6 1.6 0 0 1 1.1-2.7H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="10" r=".8" fill="currentColor"/><circle cx="10" cy="6.8" r=".8" fill="currentColor"/><circle cx="14.3" cy="7.2" r=".8" fill="currentColor"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.spark}</svg>;
}

const dayLabel = () => new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
const DEFAULT_FOCUS_MINUTES = 25;
const DEFAULT_BREAK_MINUTES = 5;
const featureFor: Partial<Record<View, string>> = {
  "AI Personal Tutor": "tutor", "AI Question Generator": "questions", "AI Summarizer": "summarize",
  "Ask My Notes": "notes", "AI Doubt Solver": "doubt",
  "Scholarship Finder": undefined,
};

function TaskDeadline({
  dueDate,
  subject,
  important = false,
}: {
  dueDate: string | null;
  subject: string;
  important?: boolean;
}) {
  const deadline = describeTaskDeadline(dueDate);

  return (
    <small className="task-deadline">
      {subject}
      <span className="deadline-status-separator" aria-hidden="true"> · </span>
      <span className={`deadline-status ${deadline.status}`}>
        {important && <><b>Important</b> · </>}
        {deadline.label}
      </span>
    </small>
  );
}

export default function Home() {
  const pathname = usePathname();
  const router = useRouter();
  const view = studentViewFromPath(pathname);
  const navOrder: Partial<Record<View, number>> = {
    Dashboard: 0,
    "Study Planner": 1,
    "To-do List": 2,
    "Focus Mode": 3,
    "Notes Editor": 4,
    "AI Personal Tutor": 5,
    "AI Question Generator": 6,
    "AI Summarizer": 7,
    "Ask My Notes": 8,
    "AI Doubt Solver": 9,
    "Exam Mode": 10,
    "Revision Centre": 11,
    "Smart Flashcards": 12,
    "Vocabulary Builder": 13,
    "Mistake Notebook": 14,
    "Syllabus Tracker": 15,
    "Performance Analytics": 16,
    "Scholarship Finder": 17,
    "Document Library": 18,
    "Student Community": 19,
    Notifications: 20,
    "Profile and Settings": 21,
  };
  const navDirRef = useRef<1 | -1 | 0>(0);
  const setView = useCallback((nextView: View, options?: { replace?: boolean }) => {
    const prevIdx = navOrder[view];
    const nextIdx = navOrder[nextView];
    if (prevIdx !== undefined && nextIdx !== undefined && prevIdx !== nextIdx) {
      navDirRef.current = nextIdx > prevIdx ? 1 : -1;
    } else {
      navDirRef.current = 0;
    }
    const path = studentPathForView(nextView);
    if (pathname === path) return;
    if (options?.replace) {
      router.replace(path);
    } else {
      router.push(path);
    }
  }, [pathname, router, view]);

  useEffect(() => {
    const handleOpenRoute = (raw?: { view?: string; roomCode?: string }) => {
      if (!raw?.view) return;
      const target = raw.view as View;
      const valid = nav.some((item) => item.title === target) || target === "Profile and Settings" || target === "Privacy Policy" || target === "Terms and Conditions";
      if (!valid) return;
      if (raw.roomCode && target === "Student Community") {
        setDuelTargetRoom(raw.roomCode.trim().toUpperCase());
      }
      setView(target);
    };

    const win = window as unknown as {
      __studentOsPendingRoute?: { view?: string; roomCode?: string };
    };
    if (win.__studentOsPendingRoute) {
      const pending = win.__studentOsPendingRoute;
      delete win.__studentOsPendingRoute;
      handleOpenRoute(pending);
    }

    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string; roomCode?: string }>).detail;
      delete win.__studentOsPendingRoute;
      handleOpenRoute(detail);
    };
    window.addEventListener("studentos-open-route", onEvent);
    return () => window.removeEventListener("studentos-open-route", onEvent);
  }, [setView]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navDropdown, setNavDropdown] = useState<"ai" | "more" | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [duelTargetRoom, setDuelTargetRoom] = useState("");
  const [appIconPageOpen, setAppIconPageOpen] = useState(false);
  const [activeAppIconId, setActiveAppIconId] = useState("sunset");
  const [widgetPreset, setWidgetPreset] = useState<WidgetThemePreset>("auto");
  const [iconToast, setIconToast] = useState<{ themeName: string; iconId: string } | null>(null);
  useEffect(() => {
    void getActiveAppIcon().then((id) => setActiveAppIconId(id));
    setWidgetPreset(getSavedWidgetPreset());
  }, []);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [theme, setTheme] = useState("sunset");
  const activeThemeRef = useRef(theme);
  const [selectedThemeId, setSelectedThemeId] = useState("sunset");
  const [themeTransition, setThemeTransition] = useState<ThemeTransitionRequest | null>(null);
  const themeTransitionRef = useRef<ThemeTransitionRequest | null>(null);
  const transitionTokenRef = useRef(0);
  const [themeCategory, setThemeCategory] = useState<ThemeCategory>("dark");
  const [localStateLoaded, setLocalStateLoaded] = useState(false);
  const [localStateError, setLocalStateError] = useState("");
  const [localStateAttempt, setLocalStateAttempt] = useState(0);
  const [clockNow, setClockNow] = useState(0);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiFeature, setAiFeature] = useState("tutor");
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiMonthlyRemaining, setAiMonthlyRemaining] = useState(400);
  const [aiMonthlyLimit, setAiMonthlyLimit] = useState(400);
  const [aiProvider, setAiProvider] = useState<Provider["id"] | "">("");
  const [answerProvider, setAnswerProvider] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSubject, setTaskSubject] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskPriority, setTaskPriority] = useState("Medium");
  const [taskFilter, setTaskFilter] = useState<"all" | "open" | "done">("all");
  const [taskError, setTaskError] = useState("");
  const [focusMinutes, setFocusMinutes] = useState(DEFAULT_FOCUS_MINUTES);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [isOffline, setIsOffline] = useState(false);
  const [dockCompact, setDockCompact] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(true);
  const [onboardTask, setOnboardTask] = useState("");
  const lastScrollTopRef = useRef(0);
  const toolstripRef = useRef<HTMLElement>(null);
  const answerRef = useRef<HTMLElement>(null);
  const [stripScroll, setStripScroll] = useState({ canLeft: false, canRight: true, progress: 0 });

  const syncStripScroll = useCallback(() => {
    const el = toolstripRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    setStripScroll({
      canLeft: el.scrollLeft > 4,
      canRight: max - el.scrollLeft > 4,
      progress: max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0,
    });
  }, []);

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const target = event.target as Element | null;
      const wrap = target?.closest?.(".studio-toolstrip-wrap");
      if (!wrap) return;
      const el = wrap.querySelector<HTMLElement>(".studio-toolstrip");
      if (!el || el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(event.deltaY) >= Math.abs(event.deltaX) && event.deltaY !== 0) {
        event.preventDefault();
        event.stopPropagation();
        el.scrollLeft += event.deltaY * 1.15;
        syncStripScroll();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("resize", syncStripScroll);
    const id = window.setTimeout(syncStripScroll, 120);
    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("resize", syncStripScroll);
      window.clearTimeout(id);
    };
  }, [syncStripScroll]);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    try {
      setOnboardingDismissed(localStorage.getItem("student-os-onboarding-dismissed-v1") === "1");
    } catch {
      setOnboardingDismissed(false);
    }
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  function dismissOnboarding() {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem("student-os-onboarding-dismissed-v1", "1");
    } catch {
      // Ignore storage errors.
    }
  }
  const [breakMinutes, setBreakMinutes] = useState(DEFAULT_BREAK_MINUTES);
  const [seconds, setSeconds] = useState(DEFAULT_FOCUS_MINUTES * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [focusSession, setFocusSession] = useState<FocusSessionState | null>(null);
  const [isBreak, setIsBreak] = useState(false);
  const [focusTotal, setFocusTotal] = useState(0);
  const [focusHistory, setFocusHistory] = useState<Record<string, number>>({});
  const [completedTaskHistory, setCompletedTaskHistory] = useState<Record<string, number>>({});
  const [flashcardReviewHistory, setFlashcardReviewHistory] = useState<Record<string, number>>({});
  const [focusSetupPrompt, setFocusSetupPrompt] = useState<"dnd" | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardImportDeck[]>([]);
  const [flashcardImportOpen, setFlashcardImportOpen] = useState(false);
  const [flashcardDeckFilter, setFlashcardDeckFilter] = useState("all");
  const [flashQ, setFlashQ] = useState("");
  const [flashA, setFlashA] = useState("");
  const [cardIndex, setCardIndex] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);
  const [status, setStatus] = useState("");
  const [ttsActive, setTtsActive] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const themeTimer = window.setTimeout(() => {
      const saved = localStorage.getItem("student-os-theme");
      const savedTheme = themes.find((item) => item.id === saved);
      if (savedTheme) {
        activeThemeRef.current = savedTheme.id;
        setSelectedThemeId(savedTheme.id);
        setTheme(savedTheme.id);
        setThemeCategory(savedTheme.category);
      }
      setSidebarCollapsed(localStorage.getItem("student-os-sidebar-collapsed") === "true");
      try {
        setStudentProfile(loadStudentProfile());
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Could not load your local username.");
      }
      const savedGoal = Number(localStorage.getItem("student-os-daily-goal"));
      if (Number.isFinite(savedGoal) && savedGoal >= 15 && savedGoal <= 720) setDailyGoalMinutes(savedGoal);
    }, 0);
    if ("serviceWorker" in navigator) {
      const isTauriDesktop =
        typeof window !== "undefined" &&
        Boolean(
          (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ ||
          (window as unknown as { __TAURI__?: unknown }).__TAURI__,
        );
      if (process.env.NODE_ENV === "production" && !isTauriDesktop) {
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      } else {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((reg) => void reg.unregister());
        }).catch(() => undefined);
        if (isTauriDesktop && "caches" in window) {
          caches.keys().then((keys) => {
            keys.forEach((key) => void caches.delete(key));
          }).catch(() => undefined);
        }
      }
    }
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdOpen((open) => !open);
      } else if (event.key === "Escape") {
        setCmdOpen(false);
        setNavDropdown(null);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => { window.clearTimeout(themeTimer); window.removeEventListener("keydown", onGlobalKey); };
  }, []);

  useEffect(() => {
    if (!localStateLoaded && !localStateError) return;
    document.documentElement.dataset.studentOsReady = "true";
    window.dispatchEvent(new Event("student-os:ready"));
  }, [localStateLoaded, localStateError]);

  useEffect(() => {
    fetch(apiUrl("/api/ai")).then(async (res) => {
      const result = await readAPIResponse<{ providers: Provider[]; quota: { monthlyRemaining: number; monthlyLimit: number } }>(res);
      return result.ok ? result.data : null;
    }).then((data) => {
      if (!data) return;
      const available = data.providers as Provider[];
      setAiProvider((current) => available.some((provider) => provider.id === current) ? current : available[0]?.id || "");
      if (data.quota) { setAiMonthlyRemaining(data.quota.monthlyRemaining); setAiMonthlyLimit(data.quota.monthlyLimit); }
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setClockNow(Date.now()), 0);
    const interval = window.setInterval(() => setClockNow(Date.now()), 60_000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setClockNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, [flashcards]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void (async () => {
      try {
        await initializeLocalStorage();
        const [savedTasks, savedItems, savedFlashcards, savedFlashcardDecks, performance] = await Promise.all([
          listRecords<Task>("tasks"),
          listRecords<LibraryItem>("aiStudyMaterials"),
          listRecords<Flashcard>("flashcards"),
          listRecords<FlashcardImportDeck>("flashcardDecks"),
          listRecords<StoredRecord>("performanceRecords"),
        ]);
        const focus = performance.find((record) => record.id === "legacy-focus") as FocusRecord | undefined;
        const savedFocusMinutes = Number(focus?.focusMinutes);
        const savedBreakMinutes = Number(focus?.breakMinutes);
        const savedFocusTotal = Number(focus?.focusTotal) || 0;
        const savedFocusHistory = focus?.focusHistory && typeof focus.focusHistory === "object" ? focus.focusHistory : {};
        const savedCompletedTaskHistory = focus?.completedTaskHistory && typeof focus.completedTaskHistory === "object" ? focus.completedTaskHistory : {};
        const savedFlashcardReviewHistory = focus?.flashcardReviewHistory && typeof focus.flashcardReviewHistory === "object" ? focus.flashcardReviewHistory : {};
        setTasks(savedTasks); setItems(savedItems);
        setFlashcards(savedFlashcards);
        setFlashcardDecks(savedFlashcardDecks);
        setFocusTotal(savedFocusTotal);
        setFocusHistory(savedFocusHistory);
        setCompletedTaskHistory(savedCompletedTaskHistory);
        setFlashcardReviewHistory(savedFlashcardReviewHistory);
        if (savedFocusMinutes >= 1 && savedFocusMinutes <= 180) {
          setFocusMinutes(savedFocusMinutes);
          setSeconds(savedFocusMinutes * 60);
        }
        if ([5, 10, 15].includes(savedBreakMinutes)) setBreakMinutes(savedBreakMinutes);
        const savedSession = parseFocusSession(focus?.activeFocusSession);
        if (savedSession) {
          const remaining = getFocusSessionRemainingSeconds(savedSession, Date.now());
          if (savedSession.endAt !== null && remaining === 0) {
            setIsBreak(savedSession.phase === "focus");
            setSeconds(savedSession.phase === "focus"
              ? ([5, 10, 15].includes(savedBreakMinutes) ? savedBreakMinutes : DEFAULT_BREAK_MINUTES) * 60
              : (savedFocusMinutes >= 1 && savedFocusMinutes <= 180 ? savedFocusMinutes : DEFAULT_FOCUS_MINUTES) * 60);
            if (savedSession.phase === "focus") {
              const key = new Date().toISOString().slice(0, 10);
              setFocusTotal(savedFocusTotal + savedSession.durationMinutes);
              setFocusHistory({ ...savedFocusHistory, [key]: (savedFocusHistory[key] || 0) + savedSession.durationMinutes });
              setStatus("Your focus session completed while PrepRig was closed. Your local focus history is updated.");
            } else {
              setStatus("Your break ended while PrepRig was closed. Start another focus session whenever you’re ready.");
            }
          } else {
            setFocusSession({ ...savedSession, remainingSeconds: remaining });
            setIsBreak(savedSession.phase === "break");
            setSeconds(remaining);
            setTimerRunning(savedSession.endAt !== null);
          }
        }
        setLocalStateError("");
        setLocalStateLoaded(true);
        try {
          await requestPersistentStorage();
        } catch {
          // Persistent storage is best-effort; avoid nagging on every app launch.
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not initialize local data.";
        setLocalStateError(message);
      }
    })(); }, 0);
    return () => window.clearTimeout(timer);
  }, [localStateAttempt]);

  useEffect(() => {
    if (!localStateLoaded) return;
    void Promise.all([
      replaceRecords("tasks", tasks),
      replaceRecords("aiStudyMaterials", items),
      replaceRecords("flashcards", flashcards),
      replaceRecords("flashcardDecks", flashcardDecks),
      putRecord("performanceRecords", {
        id: "legacy-focus",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        focusTotal,
        focusHistory,
        completedTaskHistory,
        flashcardReviewHistory,
        focusMinutes,
        breakMinutes,
        activeFocusSession: focusSession,
      }),
    ]).catch((error: unknown) => {
      setStatus(error instanceof Error ? `Could not save local data: ${error.message}` : "Could not save local data.");
    });
  }, [localStateLoaded, tasks, items, flashcards, flashcardDecks, focusTotal, focusHistory, completedTaskHistory, flashcardReviewHistory, focusMinutes, breakMinutes, focusSession]);

  const recordFocusMinutes = useCallback((minutes: number) => {
    const completedMinutes = Math.max(0, Math.floor(minutes));
    if (completedMinutes === 0) return;
    setFocusTotal((total) => total + completedMinutes);
    setFocusHistory((history) => {
      const key = new Date().toISOString().slice(0, 10);
      return { ...history, [key]: (history[key] || 0) + completedMinutes };
    });
  }, []);

  useEffect(() => {
    if (!timerRunning || !focusSession?.endAt) return;
    let completed = false;
    const updateTimer = () => {
      const remaining = getFocusSessionRemainingSeconds(focusSession, Date.now());
      setSeconds(remaining);
      if (remaining > 0 || completed) return;
      completed = true;
      setTimerRunning(false);
      setFocusSession(null);
      if (focusSession.phase === "focus") {
        recordFocusMinutes(focusSession.durationMinutes);
        setIsBreak(true);
        setSeconds(breakMinutes * 60);
        setStatus("Focus session complete. Your break is ready when you are.");
      } else {
        setIsBreak(false);
        setSeconds(focusMinutes * 60);
        setStatus("Break complete. Start another focus session whenever you’re ready.");
      }
      if (Capacitor.getPlatform() === "android") {
        void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
          setStatus(error instanceof Error ? `Session ended, but Android cleanup failed: ${error.message}` : "Session ended, but Android cleanup failed.");
        });
      }
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, focusSession, focusMinutes, breakMinutes, recordFocusMinutes]);

  const handleNativeSessionEnded = useCallback(() => {
    if (focusSession?.endAt && focusSession.endAt <= Date.now()) return;
    if (focusSession?.phase === "focus") {
      recordFocusMinutes(getCompletedFocusMinutes(focusSession, Date.now()));
    }
    setFocusSession(null);
    setTimerRunning(false);
    setIsBreak(false);
    setSeconds(focusMinutes * 60);
    setStatus("The Android focus session ended early.");
  }, [focusMinutes, focusSession, recordFocusMinutes, setFocusSession, setIsBreak, setSeconds, setStatus, setTimerRunning]);

  useEffect(() => {
    if (!localStateLoaded || Capacitor.getPlatform() !== "android") return;
    let active = true;
    void NativeFocus.getStatus().then(async (nativeStatus) => {
      if (!active) return;
      if (nativeStatus.activeSession && nativeStatus.activeSession.id !== focusSession?.id) {
        await NativeFocus.stopFocusSession({ sessionId: nativeStatus.activeSession.id });
        if (active) setStatus("An Android focus session without matching local timer data was stopped.");
        return;
      }
      if (
        !nativeStatus.activeSession &&
        focusSession?.endAt !== null &&
        focusSession?.endAt !== undefined &&
        focusSession.endAt > Date.now()
      ) {
        handleNativeSessionEnded();
      }
    }).catch((error: unknown) => {
      if (active) {
        setStatus(error instanceof Error ? `Could not reconcile Android focus state: ${error.message}` : "Could not reconcile Android focus state.");
      }
    });
    return () => { active = false; };
  }, [localStateLoaded, focusSession, handleNativeSessionEnded]);

  const makeSessionId = () =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `focus-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  async function toggleFocusTimer(options: { skipDndPrompt?: boolean } = {}) {
    if (!localStateLoaded) {
      setStatus("Local study data is still loading. Try again in a moment.");
      return;
    }

    if (timerRunning && focusSession) {
      const paused = pauseFocusSession(focusSession, Date.now());
      try {
        if (Capacitor.getPlatform() === "android") {
          await NativeFocus.pauseFocusSession({
            sessionId: focusSession.id,
            remainingMillis: paused.remainingSeconds * 1000,
          });
        }
        setFocusSession(paused);
        setTimerRunning(false);
        setSeconds(paused.remainingSeconds);
        setStatus("Focus session paused. Android Do Not Disturb is restored while paused.");
      } catch (error) {
        setStatus(error instanceof Error ? `Could not pause Android focus protections: ${error.message}` : "Could not pause Android focus protections.");
      }
      return;
    }

    const duration = seconds > 0 ? seconds : (isBreak ? breakMinutes : focusMinutes) * 60;
    const validExisting = focusSession && focusSession.id.trim().length > 0 && focusSession.remainingSeconds >= 1;
    const nextSession = validExisting
      ? resumeFocusSession(focusSession, Date.now())
      : createFocusSession(
          makeSessionId(),
          isBreak ? "break" : "focus",
          isBreak ? breakMinutes : focusMinutes,
          Math.max(1, duration),
          Date.now(),
        );
    try {
      if (Capacitor.getPlatform() === "android") {
        const nativeStatus = await NativeFocus.getStatus();
        const setupPrompt = getFocusSetupPrompt(nativeStatus, {
          phase: nextSession.phase,
          skipDndPrompt: options.skipDndPrompt,
        });
        if (setupPrompt) {
          setFocusSetupPrompt(setupPrompt);
          return;
        }
        const remainingSeconds = Math.max(1, getFocusSessionRemainingSeconds(nextSession, Date.now()));
        await NativeFocus.startFocusSession({
          sessionId: nextSession.id.trim(),
          durationMillis: Math.round(remainingSeconds * 1000),
          restrictions: nextSession.phase === "focus",
        });
      }
      setFocusSession(nextSession);
      setTimerRunning(true);
      setSeconds(getFocusSessionRemainingSeconds(nextSession, Date.now()));
      setFocusSetupPrompt(null);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not start the focus session.");
    }
  }

  async function stopFocusTimer() {
    if (focusSession?.phase === "focus") {
      recordFocusMinutes(getCompletedFocusMinutes(focusSession, Date.now()));
    }
    if (focusSession && Capacitor.getPlatform() === "android") {
      try {
        await NativeFocus.stopFocusSession({ sessionId: focusSession.id });
      } catch (error) {
        setStatus(error instanceof Error ? `Could not confirm Android cleanup: ${error.message}` : "Could not confirm Android cleanup.");
      }
    }
    setTimerRunning(false);
    setFocusSession(null);
    setIsBreak(false);
    setSeconds(focusMinutes * 60);
  }

  function chooseFocusDuration(minutes: number) {
    if (focusSession && Capacitor.getPlatform() === "android") {
      void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
        setStatus(error instanceof Error ? `Could not stop Android focus protections: ${error.message}` : "Could not stop Android focus protections.");
      });
    }
    setFocusSession(null);
    setTimerRunning(false);
    setIsBreak(false);
    setFocusMinutes(minutes);
    setSeconds(minutes * 60);
  }

  const visibleNav = useMemo(() => nav.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase())), [query]);
  const [sujoOpen, setSujoOpen] = useState(false);
  const [sujoInitialPrompt, setSujoInitialPrompt] = useState("");
  const [qCount, setQCount] = useState("8");
  const [qType, setQType] = useState("Mixed");
  const [qDifficulty, setQDifficulty] = useState("Medium");
  const [aiLanguage, setAiLanguage] = useState("English");
  const [summaryFormat, setSummaryFormat] = useState("Bullet Summary");
  const [aiVisualMode, setAiVisualMode] = useState<"auto" | "text" | "diagram" | "mindmap" | "graph" | "summary">("auto");
  const [lastAiPrompt, setLastAiPrompt] = useState("");
  const [tutorChat, setTutorChat] = useState<{ id: string; role: "user" | "assistant"; text: string; visualPrompt?: string }[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("student-os-tutor-chat-v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(-60) : [];
    } catch {
      return [];
    }
  });
  type SavedAiSession = {
    id: string;
    feature: string;
    title: string;
    updatedAt: string;
    messages: { id: string; role: "user" | "assistant"; text: string; visualPrompt?: string }[];
  };
  const [aiSessions, setAiSessions] = useState<SavedAiSession[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("student-os-ai-sessions-v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
    } catch {
      return [];
    }
  });
  const [activeAiSessionId, setActiveAiSessionId] = useState<string>("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem("student-os-ai-sessions-v1", JSON.stringify(aiSessions.slice(0, 40)));
    } catch {
      // Ignore quota errors safely.
    }
  }, [aiSessions]);
  const startNewAiChat = () => {
    setActiveAiSessionId("");
    setTutorChat([]);
    setAiAnswer("");
    setLastAiPrompt("");
    setAiPrompt("");
    setAiFile(null);
    setAiError("");
    if (fileRef.current) fileRef.current.value = "";
  };
  const loadAiSession = (session: SavedAiSession) => {
    setActiveAiSessionId(session.id);
    setAiError("");
    if (session.feature === "tutor" || view === "AI Personal Tutor") {
      setTutorChat(session.messages);
      const lastAssistant = [...session.messages].reverse().find((m) => m.role === "assistant");
      setAiAnswer(lastAssistant?.text || "");
      setLastAiPrompt(lastAssistant?.visualPrompt || "");
    } else {
      const lastAssistant = [...session.messages].reverse().find((m) => m.role === "assistant");
      const lastUser = [...session.messages].reverse().find((m) => m.role === "user");
      setAiAnswer(lastAssistant?.text || "");
      setLastAiPrompt(lastUser?.text || "");
    }
  };
  const deleteAiSession = (id: string) => {
    setAiSessions((curr) => curr.filter((s) => s.id !== id));
    if (activeAiSessionId === id) startNewAiChat();
  };
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem("student-os-tutor-chat-v1", JSON.stringify(tutorChat.slice(-60)));
    } catch {
      // Ignore quota errors safely.
    }
  }, [tutorChat]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const openSujo = (prompt = "") => {
    setSujoInitialPrompt(prompt);
    setSujoOpen(true);
  };
  const openAI = (feature: string, label?: View, initialPrompt = "") => { setAiFeature(feature); setAiPrompt(initialPrompt); setAiFile(null); setAiError(""); setAiAnswer(""); setView(label || (feature === "questions" ? "AI Question Generator" : feature === "summarize" ? "AI Summarizer" : feature === "notes" ? "Ask My Notes" : feature === "doubt" ? "AI Doubt Solver" : "AI Personal Tutor")); };
  const openThemeStudio = () => {
    setThemeCategory(themes.find((item) => item.id === theme)?.category || "dark");
    setMenuOpen(false);
    setView("Profile and Settings");
    window.setTimeout(() => document.getElementById("theme-studio")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };
  const selectTheme = (nextThemeId: string) => {
    const nextTheme = themes.find((item) => item.id === nextThemeId);
    if (!nextTheme) {
      setStatus("That theme is no longer available.");
      return;
    }
    if (nextTheme.category === "special") {
      setIconToast({ themeName: nextTheme.name, iconId: matchIconForTheme(nextTheme.id) });
    } else {
      setIconToast(null);
    }

    const fromTheme = themes.find((item) => item.id === activeThemeRef.current) || themes[0];
    if (fromTheme.id === nextTheme.id) return;
    activeThemeRef.current = nextTheme.id;

    const commitTheme = () => {
      setTheme(nextTheme.id);
      setSelectedThemeId(nextTheme.id);
      setThemeCategory(nextTheme.category);
      try {
        localStorage.setItem("student-os-theme", nextTheme.id);
      } catch {
        // Ignore storage errors.
      }
    };

    const request: ThemeTransitionRequest = {
      token: ++transitionTokenRef.current,
      fromTheme,
      toTheme: nextTheme,
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isNativeApk = platform === "android";

    // On Android APK: keep theme switching instant & 100% lag-free with a crisp opacity fade.
    // On Website: keep the full beloved textured multi-layer wavy splash transition!
    if (reduceMotion || isNativeApk) {
      if (!reduceMotion && isNativeApk) {
        const shell = document.querySelector(".app-shell") as HTMLElement | null;
        shell?.animate?.([{ opacity: 0.72 }, { opacity: 1 }], {
          duration: 190,
          easing: "ease-out",
        });
      }
      commitTheme();
      return;
    }

    if (typeof docWithVT.startViewTransition === "function") {
      document.documentElement.dataset.sosThemeVt = "1";
      document.documentElement.style.setProperty("--sos-vt-accent", nextTheme.colors.accent);
      themeTransitionRef.current = request;
      setThemeTransition(request);

      const vt = docWithVT.startViewTransition(() => {
        flushSync(commitTheme);
      });

      vt.ready
        .then(() => {
          const [startClip, endClip] = buildWavyPolygonClipKeyframes(
            nextTheme.id,
            window.innerWidth || 1,
            window.innerHeight || 1,
            36,
          );
          document.documentElement.animate(
            {
              clipPath: [startClip, endClip],
            },
            {
              duration: THEME_WAVE_DURATION_MS,
              easing: THEME_WAVE_EASING,
              pseudoElement: "::view-transition-new(root)",
              fill: "forwards",
            },
          );
        })
        .catch(() => undefined);

      void vt.finished.finally(() => {
        delete document.documentElement.dataset.sosThemeVt;
      });
      return;
    }

    commitTheme();
    themeTransitionRef.current = request;
    setThemeTransition(request);
  };
  const completeThemeTransition = useCallback((token: number) => {
    const current = themeTransitionRef.current;
    if (!current || current.token !== token) return;

    localStorage.setItem("student-os-theme", current.toTheme.id);
    themeTransitionRef.current = null;
    setThemeTransition(null);
  }, []);

  async function addTask(event: FormEvent) {
    event.preventDefault(); setTaskError("");
    const title = taskTitle.trim();
    if (!title) return;
    setTasks((current) => [...current, { id: crypto.randomUUID(), title, subject: taskSubject.trim() || "General", dueDate: taskDate || null, priority: taskPriority, completed: false }]);
    setTaskTitle(""); setTaskDate("");
  }

  async function toggleTask(task: Task) {
    const completed = !task.completed;
    setTasks((current) => current.map((row) => row.id === task.id ? { ...row, completed } : row));
    if (completed) {
      const key = new Date().toISOString().slice(0, 10);
      setCompletedTaskHistory((history) => ({ ...history, [key]: (history[key] || 0) + 1 }));
    }
  }

  async function removeTask(id: string) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  async function importFlashcards(
    cards: { q: string; a: string }[],
    deckId: string,
    newDeck?: FlashcardImportDeck,
  ) {
    const now = Date.now();
    const nextFlashcards = [
      ...flashcards,
      ...cards.map((card) => ({
        ...card,
        id: crypto.randomUUID(),
        dueAt: now,
        interval: 1,
        deckId,
      })),
    ];
    const nextDecks = newDeck ? [...flashcardDecks, newDeck] : flashcardDecks;
    await replaceRecordsAtomically({
      flashcards: nextFlashcards,
      flashcardDecks: nextDecks,
    });
    setFlashcards(nextFlashcards);
    setFlashcardDecks(nextDecks);
    setStatus(`${cards.length} flashcards imported and saved on this device.`);
  }

  async function addFlashcard(event: FormEvent) {
    event.preventDefault();
    const q = flashQ.trim();
    const a = flashA.trim();
    if (!q || !a) return;
    const nextFlashcards = [
      ...flashcards,
      {
        id: crypto.randomUUID(),
        q,
        a,
        dueAt: Date.now(),
        interval: 1,
        ...(flashcardDeckFilter === "all" ? {} : { deckId: flashcardDeckFilter }),
      },
    ];
    try {
      await replaceRecords("flashcards", nextFlashcards);
      setFlashcards(nextFlashcards);
      setFlashQ("");
      setFlashA("");
      setStatus("Card added and saved on this device.");
    } catch (error) {
      setStatus(error instanceof Error ? `Could not save this flashcard: ${error.message}` : "Could not save this flashcard.");
    }
  }

  async function clearFlashcards() {
    if (!window.confirm("Clear your flashcards on this device?")) return;
    try {
      await replaceRecords("flashcards", []);
      setFlashcards([]);
      setStatus("Flashcards cleared from this device.");
    } catch (error) {
      setStatus(error instanceof Error ? `Could not clear flashcards: ${error.message}` : "Could not clear flashcards.");
    }
  }

  function recordFlashcardReview() {
    const key = new Date().toISOString().slice(0, 10);
    setFlashcardReviewHistory((history) => ({ ...history, [key]: (history[key] || 0) + 1 }));
  }

  async function runAI(event: FormEvent) {
    event.preventDefault();
    setAiError(""); setAiAnswer(""); setStatus("");
    if (!navigator.onLine) {
      setAiError(OFFLINE_AI_MESSAGE);
      return;
    }
    setAiBusy(true);
    if (aiFile) {
      const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowedTypes.includes(aiFile.type)) {
        setAiBusy(false); setAiError("The uploaded file could not be processed. Choose a PDF or supported image.");
        return;
      }
      if (aiFile.size > 15 * 1024 * 1024) {
        setAiBusy(false); setAiError("The uploaded file could not be processed. Choose a file smaller than 15 MB.");
        return;
      }
    }
    let finalPrompt = aiPrompt;
    const effectiveLang = getLanguageAiName(getSavedAppLanguage());
    if (view === "AI Question Generator") {
      finalPrompt = `[Format: ${qCount} questions, Type: ${qType}, Difficulty: ${qDifficulty}, Language: ${effectiveLang}]\n${aiPrompt}`;
    } else if (view === "AI Summarizer") {
      finalPrompt = `[Structure: ${summaryFormat}, Output language: ${effectiveLang}]\n${aiPrompt}`;
    } else if (view === "Ask My Notes" && selectedNoteIds.length) {
      const ctx = items.filter((item) => selectedNoteIds.includes(item.id)).map((item) => `--- ${item.title} ---\n${item.content.slice(0, 1800)}`).join("\n\n");
      finalPrompt = `Answer strictly using these selected notes (say clearly if the answer is not in them):\n${ctx}\n\nQuestion: ${aiPrompt}`;
    }
    if (effectiveLang !== "English" && view !== "AI Question Generator" && view !== "AI Summarizer") {
      finalPrompt = `[Reply language: ${effectiveLang}]\n${finalPrompt}`;
    }
    if (aiVisualMode === "auto") {
      const trimmedQ = aiPrompt.trim();
      const wantsVisual = /\b(diagram|mind ?map|flowchart|graph|plot|chart|draw|visuali[sz]e|cycle|process|anatomy|structure)\b/i.test(trimmedQ);
      if (wantsVisual) {
        finalPrompt += "\n\nKeep the explanation clear and structured with `# <Topic Title>` and concise `## <Step or Branch>` headings plus short `- bullet` points so the requested visual renders cleanly. Only add a 2-column numeric Markdown table if the topic is genuinely quantitative/mathematical.";
      } else {
        finalPrompt += "\n\nMatch answer length strictly to the question:\n- If this is a casual greeting (like hi/hello/hey), reply warmly in 1–2 short sentences with NO headings, NO bullets, and NO filler.\n- If this is a simple factual question (like who is the richest person, what is Minecraft, a date, or a quick definition), answer directly in 2–4 concise sentences.\n- Only write a longer structured breakdown with headings if the user explicitly asks to explain in depth, teach step-by-step, compare, summarize, or solve a complex problem.";
      }
    } else if (aiVisualMode === "mindmap") {
      finalPrompt += "\n\nOnly format a hierarchical mind map (`# Topic`, `## Branch`, bullets) if this topic genuinely benefits from branching concepts. For simple facts, greetings, or single-answer questions, just reply concisely in plain text — do NOT invent fake branches.";
    } else if (aiVisualMode === "diagram") {
      finalPrompt += "\n\nOnly include `## Step` flow sections if this topic is genuinely a process, cycle, or system. For simple facts or greetings, answer directly in plain text without forcing a diagram.";
    } else if (aiVisualMode === "graph") {
      finalPrompt += "\n\nONLY include a 2-column Markdown table of real numeric x and y data points (`| x | y |`) if the topic is genuinely quantitative/mathematical. If not, answer plainly and state briefly that no graph applies — NEVER invent numbers or fake charts.";
    } else if (aiVisualMode === "summary") {
      finalPrompt += "\n\nFormat as a clean `## Cheat Sheet` with Core Idea, Key Terms, Formulas, and Quick Recall bullets.";
    }
    if (view === "AI Personal Tutor" && tutorChat.length > 0) {
      const recent = tutorChat
        .slice(-6)
        .map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${m.text.slice(0, 500)}`)
        .join("\n");
      finalPrompt = `Recent conversation (use for follow-up context):\n${recent}\n\nStudent: ${finalPrompt}`;
    }
    const form = new FormData(); form.set("feature", aiFeature); form.set("prompt", finalPrompt); form.set("provider", aiProvider); if (aiFile) form.set("file", aiFile);
    try {
      const response = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const result = await readAPIResponse<{ answer: string; provider: string; model: string; monthlyRemaining?: number; monthlyLimit?: number }>(response);
      if (!result.ok) { setAiError(result.error); return; }
      const submittedPrompt = aiPrompt;
      const userMsg = { id: `u-${Date.now()}`, role: "user" as const, text: submittedPrompt || (aiFile ? `Attached ${aiFile.name}` : "Question") };
      const assistantMsg = { id: `a-${Date.now() + 1}`, role: "assistant" as const, text: result.data.answer, visualPrompt: submittedPrompt };
      setLastAiPrompt(submittedPrompt);
      setAiAnswer(result.data.answer);
      const sessionKey = view === "AI Personal Tutor" ? "tutor" : aiFeature;
      const sessionId = activeAiSessionId || `ai-${Date.now()}`;
      if (!activeAiSessionId) setActiveAiSessionId(sessionId);
      const nextMsgs = view === "AI Personal Tutor"
        ? [...tutorChat.slice(-58), userMsg, assistantMsg]
        : [userMsg, assistantMsg];
      if (view === "AI Personal Tutor") setTutorChat(nextMsgs);
      const cleanTitle = (userMsg.text || "Saved chat").trim().slice(0, 44);
      setAiSessions((curr) => {
        const existing = curr.find((s) => s.id === sessionId);
        const updated: SavedAiSession = {
          id: sessionId,
          feature: sessionKey,
          title: existing?.title || cleanTitle,
          updatedAt: new Date().toISOString(),
          messages: nextMsgs.slice(-60),
        };
        return [updated, ...curr.filter((s) => s.id !== sessionId)].slice(0, 40);
      });
      setAiPrompt("");
      setAiFile(null);
      if (fileRef.current) fileRef.current.value = "";
      window.setTimeout(() => {
        answerRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 60);
      setAnswerProvider("PrepRig AI");
      if (result.data.monthlyRemaining !== undefined) setAiMonthlyRemaining(result.data.monthlyRemaining);
      if (result.data.monthlyLimit !== undefined) setAiMonthlyLimit(result.data.monthlyLimit);
    } catch (error) {
      setAiError(aiNetworkErrorMessage(error, navigator.onLine));
    } finally {
      setAiBusy(false);
    }
  }

  async function saveAnswer() {
    const title = aiFile?.name || `${view} · ${new Date().toLocaleDateString()}`;
    setItems((current) => [{ id: crypto.randomUUID(), title, kind: aiFeature, content: aiAnswer, createdAt: new Date().toISOString() }, ...current]);
    setStatus("Saved to this device’s private library.");
  }

  async function clearLocalData() {
    if (!window.confirm("Permanently remove this device’s tasks, notes, flashcards and focus history? This cannot be undone.")) return;
    try {
      await clearAllLocalData();
      setTasks([]); setItems([]); setFlashcards([]); setFlashcardDecks([]); setFocusTotal(0); setFocusHistory({});
      setCompletedTaskHistory({}); setFlashcardReviewHistory({});
      setStatus("Study data removed from this browser.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not clear local data.");
    }
  }

  function listenToAnswer() {
    if (!aiAnswer) return;
    setTtsActive(true);
    setTtsPaused(false);
    void naturalVoiceEngine.speak(aiAnswer, undefined, (msg) => setStatus(msg));
  }

  function stopListening() {
    naturalVoiceEngine.stop();
    setTtsActive(false);
    setTtsPaused(false);
  }

  function pauseListening() {
    naturalVoiceEngine.pause();
    setTtsPaused(true);
  }

  function resumeListening() {
    naturalVoiceEngine.resume();
    setTtsPaused(false);
  }

  useEffect(() => naturalVoiceEngine.subscribe((st) => {
    setTtsActive(st === "speaking" || st === "loading" || st === "paused");
    setTtsPaused(st === "paused");
  }), []);

  const deckCards = flashcardDeckFilter === "all"
    ? flashcards
    : flashcards.filter((card) => (card.deckId || "my-cards") === flashcardDeckFilter);
  const deckDueCards = deckCards.filter((card) => clockNow > 0 && card.dueAt <= clockNow);
  const activeCard = deckDueCards.length ? deckDueCards[cardIndex % deckDueCards.length] : null;
  const upcomingTasks = tasks.filter((task) => !task.completed).slice(0, 4);
  const completeCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? Math.round(completeCount / tasks.length * 100) : 0;
  const weekActivity = Array.from({ length: 7 }, (_, index) => { const date = new Date(); date.setDate(date.getDate() - (6 - index)); const key = date.toISOString().slice(0, 10); return { key, label: new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date), minutes: focusHistory[key] || 0 }; });
  const chartMax = Math.max(60, ...weekActivity.map((day) => day.minutes));
  const chartTicks = chartMax <= 60
    ? ["60m", "45m", "30m", "15m", "0"]
    : [1, 0.75, 0.5, 0.25, 0].map((fraction) => {
        const value = Math.round((chartMax / 60) * fraction * 2) / 2;
        return value === 0 ? "0" : `${value}h`;
      });
  const activeTheme = themes.find((item) => item.id === theme) || themes[0];
  const isArmyTheme = theme.startsWith("army");
  const hasBtsStickers = hasBtsThemeStickers(theme);
  const platform = Capacitor.getPlatform() === "android" ? "android" : "web";
  const isLightLikeTheme = activeTheme.category === "light" || activeTheme.category === "neutral";
  const isMinecraftTheme = theme === "minecraft" || theme === "minecraft-nether" || theme === "minecraft-end";
  const filteredTasks = tasks.filter((task) => taskFilter === "all" ? true : taskFilter === "open" ? !task.completed : task.completed);

  useEffect(() => {
    const title = view === "Dashboard" ? "PrepRig — Build Your Study Setup." : `${view} | PrepRig`;
    const description = pageDescriptions[view];
    document.title = title;
    for (const [selector, content] of [
      ['meta[name="description"]', description],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', description],
    ]) {
      document.querySelector(selector)?.setAttribute("content", content);
    }
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", activeTheme.colors.background);
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute("content", isLightLikeTheme ? "default" : "black");
  }, [activeTheme.colors.background, isLightLikeTheme, view]);

  useEffect(() => {
    if (platform !== "android") return;
    void StatusBar.setStyle({
      style: isLightLikeTheme ? Style.Light : Style.Dark,
    }).catch((error: unknown) => {
      setStatus(error instanceof Error
        ? `Could not match the Android status bar to this theme: ${error.message}`
        : "Could not match the Android status bar to this theme.");
    });
  }, [isLightLikeTheme, platform]);

  useEffect(() => {
    const activeTheme = themes.find((item) => item.id === theme);
    if (!activeTheme) return;
    void syncNativeNotificationTheme(activeTheme.colors.accent, activeTheme.name, {
      surface: activeTheme.colors.surface,
      text: activeTheme.colors.text,
    });
  }, [theme]);

  const feature = featureFor[view] || (view === "Exam Mode" ? "questions" : view === "Revision Centre" ? "questions" : "tutor");
  const aiTitle: Record<string, string> = { tutor: "Your personal tutor", explain: "Explain this material", summarize: "A clearer set of notes", questions: "Practice that sticks", notes: "Answers from your notes", doubt: "Let’s solve this together" };
  const aiDesc: Record<string, string> = { tutor: "Ask anything. We’ll take it one step at a time.", explain: "Upload a page, diagram or worksheet to unpack it together.", summarize: "Turn a dense chapter into focused revision notes.", questions: "Build a practice set from your class material.", notes: "Ask a question and get a grounded answer from the document you share.", doubt: "Show us where you got stuck. We’ll work through it together." };
  const isAiView = ["AI Personal Tutor", "AI Question Generator", "AI Summarizer", "Ask My Notes", "AI Doubt Solver", "Exam Mode", "Revision Centre"].includes(view);
  const [authUserOffline, setAuthUserOffline] = useState(false);
  useEffect(() => {
    // Always restore cached non-secret profile immediately on mount so the user's
    // identity is present instantaneously offline AND before Supabase responds.
    const cached = loadOfflineProfile();
    if (cached) {
      setAuthUser({ id: cached.id, email: cached.email, displayName: cached.displayName });
      setAuthUserOffline(typeof navigator !== "undefined" && !navigator.onLine);
    }

    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createSupabaseBrowserClient();

    async function hydrateUser(user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null) {
      if (!active) return;
      if (!user) {
        const fallback = loadOfflineProfile();
        if (fallback) {
          setAuthUser({ id: fallback.id, email: fallback.email, displayName: fallback.displayName });
          setAuthUserOffline(true);
          return;
        }
        setAuthUser(null);
        setAuthUserOffline(false);
        return;
      }
      const metaName =
        (typeof user.user_metadata?.display_name === "string" && user.user_metadata.display_name.trim()) ||
        (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
        (user.email ? user.email.split("@")[0] : "Student");

      setAuthUserOffline(false);
      setAuthUser({
        id: user.id,
        email: user.email || "",
        displayName: metaName,
      });
      saveOfflineProfile({ id: user.id, email: user.email || "", displayName: metaName });

      const { data: profileRow } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      if (active && profileRow?.display_name) {
        setAuthUser((prev) =>
          prev && prev.id === user.id ? { ...prev, displayName: profileRow.display_name } : prev,
        );
        saveOfflineProfile({ id: user.id, email: user.email || "", displayName: profileRow.display_name });
      }
    }

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        // Keep cached profile on any network/offline error — Android WebView often
        // reports navigator.onLine=true even when offline.
        const fallback = loadOfflineProfile();
        if (fallback) {
          setAuthUser({ id: fallback.id, email: fallback.email, displayName: fallback.displayName });
          setAuthUserOffline(true);
        }
        return;
      }
      void hydrateUser(data.user);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearOfflineProfile();
        setAuthUser(null);
        setAuthUserOffline(false);
        return;
      }
      void hydrateUser(session?.user ?? null);
    });

    const onOnline = () => {
      void supabase.auth.getUser().then(({ data }) => {
        void hydrateUser(data.user);
      });
    };
    const onOffline = () => {
      const fallback = loadOfflineProfile();
      if (fallback && active) {
        setAuthUser({ id: fallback.id, email: fallback.email, displayName: fallback.displayName });
        setAuthUserOffline(true);
      }
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const detachNativeAuth = attachNativeAuthCallbackListener(() => {
      void supabase.auth.getUser().then(({ data }) => {
        void hydrateUser(data.user);
      });
      setStatus("Signed in with Google!");
    });

    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      detachNativeAuth();
      authSub.subscription.unsubscribe();
    };
  }, []);

  if (!localStateLoaded) {
    if (localStateError) {
      return <main className={`app-shell ${theme}`}>
        <section className="page-content tool-page">
          <div className="surface module-placeholder">
            <div className="section-kicker">PRIVATE DEVICE STORAGE</div>
            <h2>Your local workspace could not be opened</h2>
            <p>{`${localStateError} Existing data has not been replaced.`}</p>
            <button className="primary-btn" onClick={() => setLocalStateAttempt((attempt) => attempt + 1)}>
              Try again <Icon name="refresh" size={15}/>
            </button>
          </div>
        </section>
      </main>;
    }
    return <main className={`app-shell ${theme}`} aria-busy="true" />;
  }

  const activeDisplayName = authUser?.displayName || studentProfile?.username || "";
  const activeFirstName = activeDisplayName.split(/\s+/)[0] || "";
  const avatarInitial = (activeDisplayName || "S").slice(0, 1).toUpperCase();

  return <MotionConfig reducedMotion="user"><div className={`app-shell ${theme}${isLightLikeTheme ? " light" : ""}`} data-platform={platform}>
    <AmbientMotionBg />
    <ThemeMouseTrail themeKey={theme} />
    <StudyDuelNotifier
      userId={authUser?.id}
      activeView={view}
      onOpenChat={(roomCode) => {
        if (roomCode) setDuelTargetRoom(roomCode.trim().toUpperCase());
        setView("Student Community");
      }}
    />
    <SmartReminderEngine
      tasks={tasks}
      inFocusMode={view === "Focus Mode" && Boolean(focusSession)}
    />
    <AppUpdateBanner userId={authUser?.id} />
    <DesktopUpdateBanner userId={authUser?.id} />
    {appIconPageOpen && (
      <AppIconPickerCard
        activeThemeId={theme}
        activeIconId={activeAppIconId}
        onIconChange={setActiveAppIconId}
        onClose={() => setAppIconPageOpen(false)}
      />
    )}
    {iconToast && (
      <div className="duel-toast-alert" role="status" aria-live="polite" style={{ cursor: "pointer" }} onClick={() => { setIconToast(null); setAppIconPageOpen(true); }}>
        <span className="duel-toast-dot" aria-hidden="true" />
        <span className="duel-toast-body">
          <b>Match app icon?</b>
          <small>Switch your icon to match {iconToast.themeName}</small>
        </span>
        <button
          type="button"
          className="duel-toast-cta"
          style={{ border: 0, cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            const target = iconToast.iconId;
            setIconToast(null);
            setActiveAppIconId(target);
            void switchAppIcon(target);
          }}
        >
          Match icon
        </button>
      </div>
    )}
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <div className="side-brand"><span className="brand-mark preprig-brand-mark"><img src="/branding/app-icon.png?v=preprig-sunset" alt="" className="preprig-mark-img" /></span><span className="preprig-wordmark">Prep<b>Rig</b></span><button className="mobile-close icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><Icon name="close"/></button></div>
      <div className="workspace-label">YOUR WORKSPACE <span className="workspace-dot"/></div>
      <label className="nav-search"><Icon name="search" size={16}/><input placeholder="Find a tool…" value={query} onChange={(e) => setQuery(e.target.value)}/><kbd>⌘ K</kbd></label>
      <nav className="main-nav" aria-label="PrepRig navigation">{[...new Set(visibleNav.map((item) => item.group))].map((group) => <div className="nav-group" key={group}><div className="nav-caption">{group}</div>{visibleNav.filter((item) => item.group === group).map((item) => <button key={item.title} className={`nav-link ${view === item.title ? "active" : ""}`} data-tooltip={item.title} aria-label={item.title} aria-current={view === item.title ? "page" : undefined} onClick={() => { setView(item.title); const nextFeature=featureFor[item.title]; if(nextFeature)setAiFeature(nextFeature); if(item.title==="Exam Mode"||item.title==="Revision Centre")setAiFeature("questions"); setMenuOpen(false); setStatus(""); }}>{view === item.title && <i/>}<Icon name={item.icon}/><span>{item.title}</span>{["AI Question Generator", "Focus Mode"].includes(item.title) && <span className="nav-shortcut">↵</span>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom">
        <DownloadApkButton variant="sidebar" />
        <button className="profile-chip" onClick={() => setView("Profile and Settings")}><span className="avatar">{avatarInitial}</span><span className="profile-text"><b>{activeDisplayName || "This device"}</b><small>{authUser ? authUser.email : "Private workspace"}</small></span><Icon name="settings" size={16}/></button></div>
    </aside>
    <main className="main-area">
      <header className="studio-topbar">
        <div className="topbar-left">
          <button className="mobile-menu icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Icon name="menu"/></button>
          <button type="button" className="studio-brand" onClick={() => { setView("Dashboard"); setNavDropdown(null); }}>
            <span className="brand-mark preprig-brand-mark"><img src="/branding/app-icon.png?v=preprig-sunset" alt="" className="preprig-mark-img" /></span>
            <span className="preprig-wordmark">Prep<b>Rig</b></span>
          </button>
        </div>

        <nav className="studio-nav" aria-label="Primary navigation">
          {([
            ["Dashboard", "Home"],
            ["Study Planner", "Timetable"],
            ["To-do List", "Tasks"],
            ["Focus Mode", "Focus"],
            ["Notes Editor", "Notes"],
          ] as [View, string][]).map(([target, label]) => {
            const active = view === target;
            return (
              <button key={target} type="button" className={`studio-nav-btn${active ? " active" : ""}`} onClick={() => { setView(target); setNavDropdown(null); }}>
                {active && (
                  <motion.span
                    layoutId="sos-nav-pill"
                    className="sos-nav-pill"
                    transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.7 }}
                    aria-hidden="true"
                  />
                )}
                <span className="sos-nav-label">{label}</span>
              </button>
            );
          })}
          <div className="studio-nav-group">
            <button type="button" className={`studio-nav-btn${isAiView ? " active" : ""}`} aria-expanded={navDropdown === "ai"} onClick={() => setNavDropdown((curr) => curr === "ai" ? null : "ai")}>
              {isAiView && (
                <motion.span
                  layoutId="sos-nav-pill"
                  className="sos-nav-pill"
                  transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.7 }}
                  aria-hidden="true"
                />
              )}
              <span className="sos-nav-label">AI Tools ▾</span>
            </button>
            {navDropdown === "ai" && (
              <div className="studio-popover" role="menu">
                <div className="studio-popover-caption">AI Study Tools</div>
                {(["AI Personal Tutor", "AI Question Generator", "AI Summarizer", "Ask My Notes", "AI Doubt Solver", "Exam Mode", "Revision Centre"] as View[]).map((target) => (
                  <button key={target} type="button" className={view === target ? "active" : ""} onClick={() => { setView(target); const nf = featureFor[target]; if (nf) setAiFeature(nf); if (target === "Exam Mode" || target === "Revision Centre") setAiFeature("questions"); setNavDropdown(null); }}>
                    <Icon name={nav.find((n) => n.title === target)?.icon || "spark"} size={15}/>
                    {target}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="studio-nav-group">
            {(() => {
              const isMoreActive = ["Smart Flashcards", "Vocabulary Builder", "Mistake Notebook", "Syllabus Tracker", "Performance Analytics", "Scholarship Finder", "Document Library", "Student Community"].includes(view);
              return (
                <button type="button" className={`studio-nav-btn${isMoreActive ? " active" : ""}`} aria-expanded={navDropdown === "more"} onClick={() => setNavDropdown((curr) => curr === "more" ? null : "more")}>
                  {isMoreActive && (
                    <motion.span
                      layoutId="sos-nav-pill"
                      className="sos-nav-pill"
                      transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.7 }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="sos-nav-label">More ▾</span>
                </button>
              );
            })()}
            {navDropdown === "more" && (
              <div className="studio-popover" role="menu">
                <div className="studio-popover-caption">Study &amp; Library</div>
                {(["Smart Flashcards", "Vocabulary Builder", "Mistake Notebook", "Syllabus Tracker", "Performance Analytics", "Scholarship Finder", "Document Library", "Student Community"] as View[]).map((target) => (
                  <button key={target} type="button" className={view === target ? "active" : ""} onClick={() => { setView(target); setNavDropdown(null); }}>
                    <Icon name={nav.find((n) => n.title === target)?.icon || "folder"} size={15}/>
                    {target}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        <div className="studio-actions">
          <button type="button" className="studio-search-trigger" onClick={() => setCmdOpen(true)} aria-label="Search tools">
            <Icon name="search" size={14}/> Find <kbd>⌘K</kbd>
          </button>
          <button
            className="icon-btn theme-btn"
            onClick={() => selectTheme(themes.find((item) => item.id === theme)?.category === "dark" ? "edukids" : "sunset")}
            aria-label={themes.find((item) => item.id === theme)?.category === "dark" ? "Switch to Warm Studio (light)" : "Switch to Sunset (dark)"}
            title={themes.find((item) => item.id === theme)?.category === "dark" ? "Switch to Warm Studio" : "Switch to Sunset"}
          >
            {themes.find((item) => item.id === theme)?.category === "dark" ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <button className="icon-btn notification-btn" onClick={() => setView("Notifications")} aria-label="Notifications" title="Notifications"><Icon name="bell"/></button>
          <DownloadApkButton variant="topbar" />
          {authUser ? (
            <button type="button" className="studio-login-btn" onClick={() => setView("Profile and Settings")} title={authUserOffline ? `Offline profile (${authUser.email}) — reconnect to sync` : `Signed in as ${authUser.email} — open Settings`}>
              {authUser.displayName}{authUserOffline ? " · Offline" : ""}
            </button>
          ) : (
            <Link
              href="/login"
              className="studio-login-btn"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}
              onClick={(e) => {
                if (typeof window !== "undefined" && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)) {
                  e.preventDefault();
                  window.location.assign("/login.html");
                }
              }}
            >
              Sign in
            </Link>
          )}
          <button className="top-avatar" onClick={() => setView("Profile and Settings")} aria-label={activeDisplayName ? `Open Settings for ${activeDisplayName}` : "Open Settings"} title={authUser ? `${authUser.displayName} (${authUser.email})` : "Open Settings"}>{avatarInitial}</button>
        </div>
      </header>
      {cmdOpen && (
        <div className="studio-cmd-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setCmdOpen(false); }}>
          <div className="studio-cmd-dialog" role="dialog" aria-modal="true" aria-label="Find a PrepRig tool">
            <div className="studio-cmd-input-row">
              <Icon name="search" size={16}/>
              <input placeholder="Jump to any tool or module…" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
              <button type="button" className="icon-btn" onClick={() => setCmdOpen(false)} aria-label="Close search">×</button>
            </div>
            <div className="studio-cmd-results">
              {visibleNav.map((item) => (
                <button key={item.title} type="button" onClick={() => { setView(item.title); const nf = featureFor[item.title]; if (nf) setAiFeature(nf); setCmdOpen(false); setQuery(""); }}>
                  <Icon name={item.icon} size={16}/>
                  <span>{item.title}</span>
                  <small>{item.group}</small>
                </button>
              ))}
              {query.trim() && (() => {
                const q = query.trim().toLowerCase();
                const matchedTasks = tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.subject || "").toLowerCase().includes(q)).slice(0, 5);
                const matchedCards = flashcards.filter((c) => String(c.front || "").toLowerCase().includes(q) || String(c.back || "").toLowerCase().includes(q)).slice(0, 4);
                const matchedDocs = items.filter((d) => String(d.title || "").toLowerCase().includes(q) || String(d.content || "").toLowerCase().includes(q)).slice(0, 4);
                return (
                  <>
                    {matchedTasks.length > 0 && <div className="studio-cmd-group-label">Tasks</div>}
                    {matchedTasks.map((t) => (
                      <button key={`task-${t.id}`} type="button" onClick={() => { setView("To-do List"); setCmdOpen(false); setQuery(""); }}>
                        <Icon name="check" size={16}/>
                        <span>{t.title}</span>
                        <small>{t.completed ? "Done" : t.subject || "Task"}</small>
                      </button>
                    ))}
                    {matchedCards.length > 0 && <div className="studio-cmd-group-label">Flashcards</div>}
                    {matchedCards.map((c) => (
                      <button key={`card-${c.id}`} type="button" onClick={() => { setView("Smart Flashcards"); setCmdOpen(false); setQuery(""); }}>
                        <Icon name="layers" size={16}/>
                        <span>{String(c.front || "")}</span>
                        <small>Flashcard</small>
                      </button>
                    ))}
                    {matchedDocs.length > 0 && <div className="studio-cmd-group-label">Documents</div>}
                    {matchedDocs.map((d) => (
                      <button key={`doc-${d.id}`} type="button" onClick={() => { setView("Document Library"); setCmdOpen(false); setQuery(""); }}>
                        <Icon name="folder" size={16}/>
                        <span>{d.title}</span>
                        <small>{d.kind}</small>
                      </button>
                    ))}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      <div className="studio-toolstrip-wrap">
        <button
          type="button"
          className={`studio-toolstrip-arrow is-left${stripScroll.canLeft ? " is-visible" : ""}`}
          aria-label="Scroll tools left"
          onClick={() => toolstripRef.current?.scrollBy({ left: -280, behavior: "smooth" })}
        >
          ‹
        </button>
        <nav
          ref={toolstripRef}
          className="studio-toolstrip"
          aria-label="All tools"
          onScroll={syncStripScroll}
        >
          {nav.map((item) => (
            <button
              key={item.title}
              type="button"
              className={`studio-tool-pill${view === item.title ? " active" : ""}`}
              aria-current={view === item.title ? "page" : undefined}
              onClick={() => {
                setView(item.title);
                const nf = featureFor[item.title];
                if (nf) setAiFeature(nf);
                if (item.title === "Exam Mode" || item.title === "Revision Centre") setAiFeature("questions");
                setNavDropdown(null);
              }}
            >
              <Icon name={item.icon} size={14}/>
              <span>{item.title.replace("AI ", "").replace(" and Settings", "").replace("Performance ", "")}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className={`studio-toolstrip-arrow is-right${stripScroll.canRight ? " is-visible" : ""}`}
          aria-label="Scroll tools right"
          onClick={() => toolstripRef.current?.scrollBy({ left: 280, behavior: "smooth" })}
        >
          ›
        </button>
        <div className="studio-toolstrip-progress" aria-hidden="true">
          <span
            className="studio-toolstrip-thumb"
            style={{ transform: `translate3d(${stripScroll.progress * 300}%, 0, 0)` }}
          />
        </div>
      </div>
      <div
        className="page-scroll"
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          const delta = top - lastScrollTopRef.current;
          if (top < 24) setDockCompact(false);
          else if (delta > 12) setDockCompact(true);
          else if (delta < -10) setDockCompact(false);
          lastScrollTopRef.current = top;
        }}
      >
        {isOffline && (
          <div className="sos-offline-banner" role="status">
            <strong>You&apos;re offline</strong> — your Notes, Tasks, Flashcards, and Timetable still work on this device.
          </div>
        )}
        {status && <div className="status-toast"><Icon name="check" size={15}/>{status}<button onClick={() => setStatus("")} aria-label="Dismiss"><Icon name="close" size={14}/></button></div>}
        <motion.div
          className="sos-view-stage"
          key={view}
          initial={
            navDirRef.current === 0
              ? { opacity: 0, y: 12, scale: 0.988 }
              : { opacity: 0, x: navDirRef.current * 22, scale: 0.992 }
          }
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
        {view === "Dashboard" && <GsapReveal className="page-content dashboard-page">
          <div className="dash-v2-header gsap-item">
            <div className="dash-v2-greeting">
              <div>
                <div className="dash-v2-date">{dayLabel()}</div>
                <h1>{(() => {
                  const specialGreeting: Record<string, string> = {
                    "demon-slayer-tanjiro": "Stay sharp, Slayer",
                    aot: "Dedicate your heart, Scout",
                    naruto: "Believe it, Shinobi",
                    "one-piece": "Set sail, Pirate",
                    bleach: "Ready your blade, Soul Reaper",
                    minecraft: "Welcome, Crafter",
                    "minecraft-nether": "Enter the Nether, Crafter",
                    "minecraft-end": "Welcome to The End, Crafter",
                    cyberpunk: "Wake up, Edgerunner",
                    spiderverse: "Swing in, Hero",
                    "gotham-noir": "Welcome to the night, Detective",
                  };
                  if (isArmyTheme) return "Welcome, ARMY";
                  if (specialGreeting[theme]) return specialGreeting[theme];
                  return activeFirstName ? `Good morning, ${activeFirstName}` : "Good morning, Student";
                })()}</h1>
                <p>{(() => {
                  const specialSubtitle: Record<string, string> = {
                    spiderverse: "Even Spider-Man earned his degree — swing through your notes.",
                    "gotham-noir": "Every detective solves the toughest problem by studying the clues.",
                    minecraft: "Mine one chapter at a time. Your diamond grade won't craft itself.",
                    "minecraft-nether": "Survive the fire — forge focus stronger than Netherite.",
                    "minecraft-end": "Face the final boss of exams — calm mind, sharp aim.",
                    cyberpunk: "Upgrade your neural deck — real edgerunners master the fundamentals.",
                    naruto: "Hard work beats talent. Your ninja way starts with today's revision.",
                    "one-piece": "Chart your study course — every great voyage starts with one page.",
                    bleach: "Sharpen your focus like Zangetsu — one clean session at a time.",
                    aot: "Push past the wall of distraction. Your future self is counting on you.",
                    "demon-slayer-tanjiro": "Total Concentration Breathing — calm mind, steady pages.",
                  };
                  if (isArmyTheme) return "Stay consistent and love yourself — one small study step today.";
                  return specialSubtitle[theme] || "Your classes, notes, and focus timer in one place.";
                })()}</p>
              </div>
              {hasBtsStickers && (
                <div className="bts-header-badge" aria-hidden="true">
                  <BtsThemeStickers themeId={theme}/>
                </div>
              )}
              {theme === "aot" && (
                <div className="aot-header-badge" aria-hidden="true">
                  <img
                    className="aot-header-wings"
                    src="/images/aot/aot-wings.png"
                    alt=""
                    width={369}
                    height={491}
                  />
                  <AotThemeStickers themeId={theme} placement="theme-eren"/>
                </div>
              )}
              {theme === "demon-slayer-tanjiro" && (
                <div className="demon-slayer-header-badge" aria-hidden="true">
                  <img
                    src="/images/demon-slayer/ds-logo.png"
                    alt=""
                    width={694}
                    height={660}
                  />
                </div>
              )}
              {isNewAnimeTheme(theme) && (
                <AnimeThemeStickers themeId={theme} placement="header-badge" />
              )}
            </div>
            <div className="heading-actions">
              <button type="button" className="subtle-button" onClick={() => setView("Focus Mode")}><Icon name="timer" size={15}/> Start focus</button>
              <button type="button" className="primary-btn" onClick={() => setView("Study Planner")}><Icon name="plus" size={16}/> Plan day</button>
              {theme === "spiderverse" && (
                <img
                  src="/images/comics/spidey-gwen.png"
                  alt=""
                  aria-hidden="true"
                  className="spidey-gwen-drop"
                />
              )}
            </div>
          </div>

          <div className="dash-v2-grid">
            <div className="dash-v2-main">
              <MagicSpotlight className="dashboard-hero-wrap gsap-item">
                <DashboardHeroAnalytics
                  themeId={theme}
                  history={{
                    focusMinutes: focusHistory,
                    completedTasks: completedTaskHistory,
                    flashcardsReviewed: flashcardReviewHistory,
                  }}
                  completedCount={completeCount}
                  taskCount={tasks.length}
                  focusTotal={focusTotal}
                  dueCardsCount={deckDueCards.length}
                  totalCardsCount={flashcards.length}
                  dailyGoalMinutes={dailyGoalMinutes}
                  isArmyTheme={isArmyTheme}
                  onStartFocus={() => setView("Focus Mode")}
                  onOpenAnalytics={() => setView("Performance Analytics")}
                />
              </MagicSpotlight>

              {localStateLoaded && !onboardingDismissed && tasks.length === 0 && focusTotal === 0 && (
                <section className="surface sos-onboard-card" aria-label="Quick start setup">
                  <div className="sos-onboard-head">
                    <div>
                      <div className="eyebrow">QUICK START · 2 STEPS</div>
                      <b>Set up today in 20 seconds</b>
                    </div>
                    <button type="button" className="text-button" onClick={dismissOnboarding}>Skip</button>
                  </div>
                  <div className="sos-onboard-steps">
                    <div className="sos-onboard-step">
                      <small>1. Daily focus goal</small>
                      <div className="sos-onboard-goals">
                        {[30, 60, 120].map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            className={dailyGoalMinutes === mins ? "active" : ""}
                            onClick={() => {
                              setDailyGoalMinutes(mins);
                              try {
                                localStorage.setItem("student-os-daily-goal-v1", String(mins));
                              } catch {
                                // Ignore storage errors.
                              }
                            }}
                          >
                            {mins === 120 ? "2h" : `${mins}m`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <form
                      className="sos-onboard-step"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const title = onboardTask.trim();
                        if (!title) return;
                        setTasks((curr) => [
                          { id: `${Date.now()}`, title, subject: "General", priority: "Medium", completed: false, dueDate: new Date().toISOString().slice(0, 10) },
                          ...curr,
                        ]);
                        setOnboardTask("");
                        dismissOnboarding();
                        setStatus("First task added — you're ready to study.");
                      }}
                    >
                      <small>2. Add your first task</small>
                      <div className="sos-onboard-input-row">
                        <input
                          value={onboardTask}
                          onChange={(e) => setOnboardTask(e.target.value)}
                          placeholder="e.g. Finish Chapter 4 notes"
                        />
                        <button type="submit" className="primary-btn" disabled={!onboardTask.trim()}>Add</button>
                      </div>
                    </form>
                  </div>
                </section>
              )}

              <div className="dash-v2-kpis gsap-item">
                <button type="button" className="dash-v2-kpi" onClick={() => setView("To-do List")}>
                  <span>Tasks</span>
                  <strong>{completeCount}/{tasks.length}</strong>
                  <small>{tasks.length ? `${progress}% complete` : "Add first task"}</small>
                  {isMinecraftTheme && <img src="/images/gaming/mc-pickaxe.png" alt="" aria-hidden="true" className="mc-kpi-sticker mc-kpi-sticker--pickaxe" />}
                </button>
                <button type="button" className="dash-v2-kpi" onClick={() => setView("Focus Mode")}>
                  <span>Focus</span>
                  <strong>{Math.floor(focusTotal / 60)}h {focusTotal % 60}m</strong>
                  <small>Goal {dailyGoalMinutes}m / day</small>
                  {isMinecraftTheme && <img src="/images/gaming/mc-heart.png" alt="" aria-hidden="true" className="mc-kpi-sticker mc-kpi-sticker--heart" />}
                </button>
                <button type="button" className="dash-v2-kpi" onClick={() => setView("Smart Flashcards")}>
                  <span>Cards due</span>
                  <strong>{deckDueCards.length}</strong>
                  <small>{flashcards.length} total saved</small>
                  {isMinecraftTheme && <img src="/images/gaming/mc-sword.png" alt="" aria-hidden="true" className="mc-kpi-sticker mc-kpi-sticker--sword" />}
                </button>
                <button type="button" className="dash-v2-kpi" onClick={() => setView("Document Library")}>
                  <span>Library</span>
                  <strong>{items.length}</strong>
                  <small>Saved items</small>
                  {isMinecraftTheme && <img src="/images/gaming/mc-bookshelf.png" alt="" aria-hidden="true" className="mc-kpi-sticker mc-kpi-sticker--bookshelf" />}
                </button>
              </div>

              <div className="dash-v2-launcher gsap-item">
                <button type="button" className="dash-v2-tool" onClick={() => openAI("tutor", "AI Personal Tutor")}>
                  <span className="dvt-icon"><Icon name="spark" size={18}/></span>
                  <span className="dvt-copy"><b>Personal Tutor</b><small>Step-by-step concept help</small></span>
                  <span className="dvt-arrow" aria-hidden="true">→</span>
                </button>
                <button type="button" className="dash-v2-tool" onClick={() => openAI("summarize", "AI Summarizer")}>
                  <span className="dvt-icon"><Icon name="file" size={18}/></span>
                  <span className="dvt-copy"><b>Summarizer</b><small>Condense chapters fast</small></span>
                  <span className="dvt-arrow" aria-hidden="true">→</span>
                </button>
                <button type="button" className="dash-v2-tool" onClick={() => openAI("questions", "AI Question Generator")}>
                  <span className="dvt-icon"><Icon name="brain" size={18}/></span>
                  <span className="dvt-copy"><b>Quiz Generator</b><small>Practice MCQs &amp; short Qs</small></span>
                  <span className="dvt-arrow" aria-hidden="true">→</span>
                </button>
                <button type="button" className="dash-v2-tool" onClick={() => openAI("notes", "Ask My Notes")}>
                  <span className="dvt-icon"><Icon name="search" size={18}/></span>
                  <span className="dvt-copy"><b>Ask My Notes</b><small>Source-grounded answers</small></span>
                  <span className="dvt-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            <aside className="dash-v2-rail">
              <section className="dash-v2-panel">
                <div className="dash-v2-panel-head">
                  <h3>Today&apos;s Tasks</h3>
                  <button type="button" className="text-button" onClick={() => setView("To-do List")}>View all →</button>
                </div>
                <form
                  className="dash-v2-quickadd"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = quickTaskTitle.trim();
                    if (!title) return;
                    setTasks((current) => [...current, { id: crypto.randomUUID(), title, subject: "General", dueDate: null, priority: "Medium", completed: false }]);
                    setQuickTaskTitle("");
                  }}
                >
                  <input
                    value={quickTaskTitle}
                    onChange={(e) => setQuickTaskTitle(e.target.value)}
                    placeholder="Add a quick task…"
                    aria-label="Quick add task"
                  />
                  <button type="submit">Add</button>
                </form>
                {upcomingTasks.length ? (
                  <div>
                    {upcomingTasks.map((task) => (
                      <button key={task.id} type="button" className="dash-v2-task-row" onClick={() => void toggleTask(task)}>
                        <span className="unchecked-circle"/>
                        <span>
                          <b>{task.title}</b>
                          <TaskDeadline dueDate={task.dueDate} subject={task.subject} important={task.priority === "High"}/>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="dash-v2-empty">Nothing open — add your first task above.</div>
                )}
              </section>

              <section className="dash-v2-panel">
                <div className="dash-v2-panel-head">
                  <h3>Weekly Rhythm</h3>
                  <span className="range-label">7 days</span>
                </div>
                <div className="chart-area">
                  <div className="chart-y">{chartTicks.map((tick) => <span key={tick}>{tick}</span>)}</div>
                  <div className="chart-bars">
                    <div className="grid-line one"/><div className="grid-line two"/><div className="grid-line three"/>
                    {weekActivity.map((day) => <div className="bar-day" key={day.key} title={`${day.minutes} focus minutes`}><div className="bar-pair"><i style={{ height: `${day.minutes ? Math.max(4, day.minutes / chartMax * 100) : 0}%` }}/></div><span>{day.label}</span></div>)}
                  </div>
                </div>
              </section>

              <section className="dash-v2-panel dash-theme-panel">
                <div className="dash-v2-panel-head">
                  <div>
                    <div className="section-kicker">APPEARANCE</div>
                    <h3>{activeTheme.name}</h3>
                  </div>
                  <button type="button" className="text-button" onClick={openThemeStudio}>All {themes.length} →</button>
                </div>
                <div className="dash-theme-grid" role="group" aria-label="Featured workspace themes">
                  {[
                    { id: "edukids", label: "Warm Studio", bg: "#faf6ee", card: "#2e1e16", accent: "#ea580c", text: "#fffdf9" },
                    { id: "sage-glass", label: "Sage Glass", bg: "#eef6f3", card: "#ffffff", accent: "#127a68", text: "#142620" },
                    { id: "purple", label: "Purple Dark", bg: "#0c0e15", card: "#191c29", accent: "#a78bfa", text: "#f1f1f7" },
                    { id: "midnight", label: "Midnight", bg: "#07111f", card: "#101d31", accent: "#70a7ff", text: "#edf4ff" },
                    { id: "army-dynamite", label: "Dynamite", bg: "#211a31", card: "#342544", accent: "#ffc37b", text: "#fff8f1" },
                    { id: "demon-slayer-tanjiro", label: "Tanjiro", bg: "#111315", card: "#1a1d20", accent: "#1b8a75", text: "#f8f9fa" },
                  ].map((preview) => (
                    <button
                      key={preview.id}
                      type="button"
                      className={`dash-theme-mini${theme === preview.id ? " active" : ""}`}
                      onClick={() => selectTheme(preview.id)}
                      aria-pressed={theme === preview.id}
                    >
                      <span className="dash-theme-mini-ui" style={{ background: preview.bg }} aria-hidden="true">
                        <i className="dtm-bar" style={{ background: preview.accent }} />
                        <span className="dtm-card" style={{ background: preview.card }}>
                          <b style={{ background: preview.text }} />
                          <small style={{ background: preview.accent }} />
                        </span>
                      </span>
                      <span className="dash-theme-mini-name">{preview.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            </aside>
          </div>
          <footer className="page-footer">
            {theme === "spiderverse" && (
              <img
                src="/images/comics/spidey-miles.png"
                alt=""
                aria-hidden="true"
                className="spidey-miles-footer"
              />
            )}
            {theme === "minecraft-nether" && (
              <>
                <img
                  src="/images/gaming/mc-ghast.png"
                  alt=""
                  aria-hidden="true"
                  className="mc-nether-footer-ghast"
                />
                <div className="mc-dim-footer-mobs" aria-hidden="true">
                  <img src="/images/gaming/mc-wither.png" alt="" className="mc-dim-mob mc-dim-mob--wither" />
                </div>
              </>
            )}
            {theme === "minecraft-end" && (
              <div className="mc-dim-footer-mobs" aria-hidden="true">
                <img src="/images/gaming/mc-shulker.png" alt="" className="mc-dim-mob mc-dim-mob--shulker" />
              </div>
            )}
            <span>PREPRIG <i>·</i> PRIVATE &amp; LOCAL-FIRST</span><span className="footer-links"><button onClick={() => setView("Privacy Policy")}>Privacy Policy</button><button onClick={() => setView("Terms and Conditions")}>Terms</button><button onClick={() => setView("Profile and Settings")}>Settings &amp; backup</button></span><DemonSlayerThemeStickers themeId={theme} placement="giyu"/>{isArmyTheme && <img src="/images/bts/bts-chibi-ot7.png" alt="" aria-hidden="true" className="bts-footer-orbit" width={528} height={807} />}{theme === "one-piece" && <img src="/images/one-piece/op-hat-clean.png" alt="" aria-hidden="true" className="op-footer-merry" width={735} height={507} />}{theme === "naruto" && <img src="/images/naruto/naruto-hug-kurama.png" alt="" aria-hidden="true" className="naruto-footer-hug" width={529} height={440} />}</footer>
        </GsapReveal>}

        {isAiView && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow"><span className="live-dot"/> AI STUDY SPACE</div><h1>{view}</h1><p>{aiDesc[feature] || "A little support for the next step in your learning."}</p></div></div>
          <div className="ai-layout"><div className="ai-main-col"><section className="surface ai-panel"><div className="panel-top"><div className="panel-avatar"><Icon name="spark" size={18}/></div><div><b>{aiTitle[aiFeature]}</b><small>Grounded in what you share</small></div></div>
            {view === "AI Personal Tutor" && <AotThemeStickers themeId={theme} placement="tutor-levi"/>}
            {(view === "Exam Mode" || view === "Revision Centre") && <AotThemeStickers themeId={theme} placement="exam-eren"/>}
            <form onSubmit={runAI} className="ai-form">
              {view === "AI Question Generator" && (
                <div className="ai-options-bar">
                  <label>Count<select value={qCount} onChange={(e) => setQCount(e.target.value)}><option value="5">5</option><option value="8">8</option><option value="10">10</option><option value="15">15</option></select></label>
                  <label>Type<select value={qType} onChange={(e) => setQType(e.target.value)}><option>Mixed</option><option>MCQ</option><option>Short Answer</option><option>Long Answer</option><option>True / False</option><option>Fill in the blanks</option></select></label>
                  <label>Difficulty<select value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
                  <label>Language<select value={aiLanguage} onChange={(e) => setAiLanguage(e.target.value)}><option>English</option><option>Bengali</option><option>Banglish</option><option>Hindi</option><option>Hinglish</option></select></label>
                </div>
              )}
              {view === "AI Summarizer" && (
                <div className="ai-options-bar">
                  <label>Output format<select value={summaryFormat} onChange={(e) => setSummaryFormat(e.target.value)}><option>Bullet Summary</option><option>Detailed Notes</option><option>Key Concepts</option><option>Revision Sheet</option><option>Formula Sheet</option><option>Glossary</option></select></label>
                  <label>Language<select value={aiLanguage} onChange={(e) => setAiLanguage(e.target.value)}><option>English</option><option>Bengali</option><option>Banglish</option><option>Hindi</option><option>Hinglish</option></select></label>
                </div>
              )}
              {view === "Ask My Notes" && items.length > 0 && (
                <div className="ai-source-chips">
                  <small>Ground answer in saved items:</small>
                  {items.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={selectedNoteIds.includes(item.id) ? "active" : ""}
                      onClick={() => setSelectedNoteIds((curr) => curr.includes(item.id) ? curr.filter((x) => x !== item.id) : [...curr, item.id])}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
              <div className="ai-visual-strip" role="group" aria-label="Output format">
                {(["auto", "text", "diagram", "mindmap", "graph", "summary"] as const).map((vm) => (
                  <button
                    key={vm}
                    type="button"
                    className={aiVisualMode === vm ? "active" : ""}
                    onClick={() => setAiVisualMode(vm)}
                  >
                    {vm === "auto" ? "All visuals" : vm === "text" ? "Text" : vm === "diagram" ? "Diagram" : vm === "mindmap" ? "Mind map" : vm === "graph" ? "Graph" : "Cheat sheet"}
                  </button>
                ))}
              </div>
              <div
                className="ai-command-box"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const selected = e.dataTransfer.files[0];
                  if (selected) setAiFile(selected);
                }}
              >
                <div className="ai-command-label">{aiFeature === "questions" ? "What should we practice?" : aiFeature === "summarize" ? "What should we summarize?" : aiFeature === "notes" ? "Ask a question about your notes" : aiFeature === "explain" ? "What should we explain?" : "What’s on your mind?"}</div>
                <textarea
                  className="ai-command-input"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={aiFeature === "questions" ? "e.g. Make 8 practice questions about photosynthesis, with an answer key…" : aiFeature === "summarize" ? "e.g. Summarize chapter 4 and highlight the formulas I should remember…" : aiFeature === "notes" ? "e.g. What does the author mean by natural selection?" : "e.g. Explain how quadratic equations work step by step…"}
                  rows={4}
                />
                <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif,.pdf,.jpg,.jpeg,.png,.webp,.gif" className="file-input" onChange={(e) => setAiFile(e.target.files?.[0] || null)}/>
                {aiFile && (
                  <div className="attached-file ai-command-file">
                    <span className="attached-icon"><Icon name={aiFile.type === "application/pdf" ? "file" : "upload"} size={15}/></span>
                    <span><b>{aiFile.name}</b><small>{(aiFile.size / 1024 / 1024).toFixed(2)} MB · attached</small></span>
                    <button type="button" className="icon-btn" onClick={() => { setAiFile(null); if (fileRef.current) fileRef.current.value = ""; }} aria-label="Remove file"><Icon name="close" size={14}/></button>
                  </div>
                )}
                <div className="ai-command-dock">
                  <div className="ai-command-tools">
                    <VoiceInput value={aiPrompt} onChange={setAiPrompt}/>
                    <button type="button" className="ai-attach-pill" onClick={() => fileRef.current?.click()} title="Attach PDF or photo (up to 15 MB)">
                      <Icon name="upload" size={14}/>
                      <span>{aiFile ? "Replace file" : "Attach PDF / photo"}</span>
                    </button>
                  </div>
                  <button className="primary-btn ai-submit-pill" title={!aiPrompt.trim() && !aiFile ? "Type a prompt or attach a file first" : undefined} disabled={aiBusy || (!aiPrompt.trim() && !aiFile)}>
                    {aiBusy ? <><span className="spinner"/> Thinking…</> : <>Ask AI <Icon name="arrow" size={14}/></>}
                  </button>
                </div>
              </div>
              {!aiPrompt.trim() && !aiFile && (
                <div className="ai-starter-chips" aria-label="Quick prompts">
                  {(aiFeature === "questions"
                    ? ["5 MCQs with answer key", "Short exam revision quiz", "Hard challenge problems"]
                    : aiFeature === "summarize"
                      ? ["3-bullet TL;DR summary", "Formula & definition sheet", "Exam key takeaways"]
                      : ["Explain simply", "Step-by-step walkthrough", "Make a cheat sheet", "Quiz me on this"]
                  ).map((starter) => (
                    <button key={starter} type="button" onClick={() => setAiPrompt(starter)}>
                      {starter}
                    </button>
                  ))}
                </div>
              )}
              {aiError && <div className="inline-error">{aiError}</div>}
              <div className="ai-command-footnote">
                <Icon name="settings" size={13}/>
                <span>{!aiPrompt.trim() && !aiFile ? "Drop a PDF/photo anywhere inside the box, speak, or type a prompt." : "Files are used only for this request unless you save the output."}</span>
              </div>
            </form>
          </section>{view === "AI Personal Tutor" && tutorChat.length > 0 && (
            <section ref={answerRef} className="surface tutor-chat-thread" aria-label="AI Tutor conversation">
              <div className="tutor-chat-head">
                <b>Conversation</b>
                <button
                  type="button"
                  className="subtle-button"
                  onClick={() => {
                    setTutorChat([]);
                    setAiAnswer("");
                    setLastAiPrompt("");
                  }}
                >
                  New chat
                </button>
              </div>
              <div className="tutor-chat-list">
                {tutorChat.map((msg) => {
                  const hasRealTable = /\|.*\|.*\|/.test(msg.text) && /\|\s*-?\d+(\.\d+)?\s*\|/.test(msg.text);
                  const branchCount = (msg.text.match(/^##\s+/gm) || []).length;
                  const explicitVisualAllowed =
                    (aiVisualMode === "graph" && hasRealTable) ||
                    ((aiVisualMode === "mindmap" || aiVisualMode === "diagram") && branchCount >= 2) ||
                    (aiVisualMode === "summary" && branchCount >= 1);
                  const autoVisualWarranted =
                    aiVisualMode === "auto" &&
                    branchCount >= 2 &&
                    /\b(diagram|mind ?map|flowchart|graph|plot|chart|draw|visuali[sz]e|cycle|process|anatomy|structure)\b/i.test(msg.visualPrompt || "");
                  const showMsgVisuals = msg.role === "assistant" && (explicitVisualAllowed || autoVisualWarranted);
                  return (
                    <div key={msg.id} className={`tutor-bubble tutor-bubble--${msg.role}`}>
                      {msg.role === "assistant" ? (
                        <>
                          <AIAnswer content={msg.text}/>
                          {showMsgVisuals && <LazyStudyDiagram content={msg.text} prompt={msg.visualPrompt || ""} enabled={aiVisualMode === "diagram" || autoVisualWarranted}/>}
                          {showMsgVisuals && <VisualStudyOutput content={msg.text} visualMode={aiVisualMode}/>}
                        </>
                      ) : (
                        <span>{msg.text}</span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="tutor-chat-foot">
                <button className="text-button" onClick={ttsActive ? stopListening : listenToAnswer}>
                  {ttsActive ? "Stop reading" : "Listen to latest"}
                </button>
              </div>
            </section>
          )}{view !== "AI Personal Tutor" && aiAnswer && (() => {
            const hasRealTable = /\|.*\|.*\|/.test(aiAnswer) && /\|\s*-?\d+(\.\d+)?\s*\|/.test(aiAnswer);
            const branchCount = (aiAnswer.match(/^##\s+/gm) || []).length;
            const explicitVisualAllowed =
              (aiVisualMode === "graph" && hasRealTable) ||
              ((aiVisualMode === "mindmap" || aiVisualMode === "diagram") && branchCount >= 2) ||
              (aiVisualMode === "summary" && branchCount >= 1);
            const autoVisualWarranted =
              aiVisualMode === "auto" &&
              branchCount >= 2 &&
              /\b(diagram|mind ?map|flowchart|graph|plot|chart|draw|visuali[sz]e|cycle|process|anatomy|structure)\b/i.test(lastAiPrompt);
            const showVisuals = explicitVisualAllowed || autoVisualWarranted;
            return (
              <section ref={answerRef} className="surface answer-panel"><div className="section-head"><div><div className="section-kicker">YOUR STUDY NOTES</div><h3>Here’s a place to start</h3></div><button className="save-button" onClick={saveAnswer}><Icon name="folder" size={15}/> Save to library</button></div><div className="answer-content"><AIAnswer content={aiAnswer}/>{(() => { const lab = detectInteractiveLab(`${lastAiPrompt}\n${aiAnswer.slice(0, 240)}`); return lab ? <InlineInteractiveLab labId={lab}/> : null; })()}{showVisuals && <LazyStudyDiagram content={aiAnswer} prompt={lastAiPrompt} enabled={aiVisualMode === "diagram" || autoVisualWarranted}/>}{showVisuals && <VisualStudyOutput content={aiAnswer} visualMode={aiVisualMode}/>}</div><div className="answer-foot"><span><Icon name="spark" size={14}/> {answerProvider}</span><div className="tts-actions"><button className="text-button" onClick={listenToAnswer}>Listen</button>{ttsActive&&<button className="text-button" onClick={ttsPaused?resumeListening:pauseListening}>{ttsPaused?"Resume":"Pause"}</button>}<button className="text-button" onClick={ttsActive ? stopListening : listenToAnswer}>{ttsActive ? "Stop" : "Replay"}</button></div></div></section>
            );
          })()}</div><aside className="ai-side">{(() => {
            const currentKey = view === "AI Personal Tutor" ? "tutor" : aiFeature;
            const visibleSessions = aiSessions.filter((s) => s.feature === currentKey);
            return (
              <div className="surface ai-history-card">
                <div className="ai-history-head">
                  <div className="section-kicker">SAVED CHATS</div>
                  <button type="button" className="ai-history-new" onClick={startNewAiChat}>+ New</button>
                </div>
                {visibleSessions.length === 0 ? (
                  <p className="ai-history-empty">Your past chats &amp; summaries stay saved locally on this device.</p>
                ) : (
                  <div className="ai-history-list">
                    {visibleSessions.slice(0, 12).map((s) => {
                      const active = s.id === activeAiSessionId;
                      return (
                        <div key={s.id} className={`ai-history-row${active ? " is-active" : ""}`}>
                          <button type="button" className="ai-history-item" onClick={() => loadAiSession(s)}>
                            <b>{s.title}</b>
                            <small>{Math.ceil(s.messages.length / 2)} turn{Math.ceil(s.messages.length / 2) === 1 ? "" : "s"} · {new Date(s.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>
                          </button>
                          <button type="button" className="ai-history-del" onClick={() => deleteAiSession(s.id)} aria-label={`Delete ${s.title}`} title="Delete chat">×</button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}<div className="surface ai-tip"><span className="tip-icon"><Icon name="spark" size={17}/></span><div className="section-kicker">A USEFUL LITTLE TIP</div><h3>Share what you’re looking at.</h3><p>A photo of a problem, a page from your notes, or a quick description all make a great starting point.</p><div className="tip-divider"/><div className="tip-trust"><Icon name="settings" size={15}/><span>AI responses can make mistakes. Double-check important details.</span></div>{view === "AI Personal Tutor" && <AotThemeStickers themeId={theme} placement="tutor-eren"/>}</div><div className="surface ai-mode-list"><div className="section-kicker">JUMP TO A TOOL</div>{[["tutor","Personal tutor","book"],["explain","Explain a page","book"],["summarize","Summarize notes","file"],["questions","Practice questions","brain"],["doubt","Solve a doubt","help"]].map(([id,label,icon])=><button key={id} className={aiFeature===id?"selected":""} onClick={()=>openAI(id, id==="tutor"||id==="explain"?"AI Personal Tutor":id==="summarize"?"AI Summarizer":id==="questions"?"AI Question Generator":"AI Doubt Solver")}><Icon name={icon} size={16}/>{label}<Icon name="arrow" size={14}/></button>)}</div></aside></div>
        </div>}

        {view === "Study Planner" && <Timetable/>}
        {view === "Notes Editor" && <NotesEditor/>}
        {view === "Syllabus Tracker" && <SyllabusTracker/>}
        {view === "Attendance Tracker" && <AttendanceTracker/>}
        {view === "Formula Vault" && <FormulaVault/>}
        {view === "Exam Countdown" && <ExamCountdown/>}
        {view === "Screen Time" && <ScreenTimeTracker currentView={view} />}
        {view === "Mistake Notebook" && <MistakeNotebook/>}
        {view === "Vocabulary Builder" && <VocabularyBuilder/>}
        {view === "Privacy Policy" && <PrivacyPolicy onBack={() => setView("Dashboard")}/>}
        {view === "Terms and Conditions" && <TermsOfService onBack={() => setView("Dashboard")}/>}
        {view === "Student Community" && (
          <StudyDuel
            authUser={authUser}
            myName={activeDisplayName || "Student"}
            focusMinutes={focusTotal}
            tasksDone={completeCount}
            cardsReviewed={Object.values(flashcardReviewHistory).reduce((sum, v) => sum + (Number.isFinite(v) ? Math.max(0, v) : 0), 0)}
            initialRoomCode={duelTargetRoom}
            onStatus={setStatus}
          />
        )}

        {view === "To-do List" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> YOUR WEEK, IN VIEW</div>
                <h1>A list that feels doable</h1>
                <p>Keep the next step in sight. Your list stays private on this device.</p>
              </div>
              <span className="count-pill large-count">{tasks.filter((t)=>!t.completed).length} open</span>
            </div>
            <div className="planner-layout">
              <section className="surface task-manager">
                <div className="section-head">
                  <div><div className="section-kicker">A FRESH START</div><h3>Add a study task</h3></div>
                </div>
                <form className="task-form" onSubmit={addTask}>
                  <label>What would you like to do?<input value={taskTitle} onChange={(e)=>setTaskTitle(e.target.value)} placeholder="e.g. Review biology chapter 3" required maxLength={180}/></label>
                  <div className="task-form-row">
                    <label>Subject<input value={taskSubject} onChange={(e)=>setTaskSubject(e.target.value)} placeholder="e.g. Biology" maxLength={60}/></label>
                    <label>Due date<input type="date" value={taskDate} onChange={(e)=>setTaskDate(e.target.value)}/></label>
                    <label>Priority<select value={taskPriority} onChange={(e)=>setTaskPriority(e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></label>
                  </div>
                  {taskError && <div className="inline-error">{taskError}</div>}
                  <button className="primary-btn" type="submit"><Icon name="plus" size={16}/> Add to my plan</button>
                </form>
              </section>
              <section className="surface all-tasks">
                <div className="section-head">
                  <div><div className="section-kicker">YOUR TASKS</div><h3>In your plan</h3></div>
                  <div className="task-filter-tabs" role="tablist" aria-label="Filter tasks">
                    <button type="button" role="tab" aria-selected={taskFilter === "all"} className={taskFilter === "all" ? "active" : ""} onClick={() => setTaskFilter("all")}>All ({tasks.length})</button>
                    <button type="button" role="tab" aria-selected={taskFilter === "open"} className={taskFilter === "open" ? "active" : ""} onClick={() => setTaskFilter("open")}>Open ({tasks.length - completeCount})</button>
                    <button type="button" role="tab" aria-selected={taskFilter === "done"} className={taskFilter === "done" ? "active" : ""} onClick={() => setTaskFilter("done")}>Done ({completeCount})</button>
                  </div>
                </div>
                {filteredTasks.length ? (
                  <div className="full-task-list">
                    {filteredTasks.map((task)=>(
                      <div key={task.id} className={`full-task ${task.completed?"done":""}`}>
                        <button className={`task-check ${task.completed?"checked":""}`} onClick={()=>toggleTask(task)} aria-label={task.completed?"Mark incomplete":"Complete task"}>{task.completed&&<Icon name="check" size={14}/>}</button>
                        <div className="full-task-copy">
                          <b>{task.title}</b>
                          <TaskDeadline dueDate={task.dueDate} subject={task.subject}/>
                        </div>
                        <span className={`priority-label pr-${task.priority.toLowerCase()}`}>{task.priority}</span>
                        <button className="icon-btn task-delete" onClick={()=>removeTask(task.id)} aria-label="Delete task"><Icon name="trash" size={15}/></button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon"><Icon name="check"/></span>
                    <b>Your plan is ready when you are</b>
                    <span>Add the first task above and it will show up here.</span>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {view === "Focus Mode" && <div className="page-content tool-page focus-page">
          <div className="page-heading tool-heading">
            <div><div className="eyebrow"><span className="live-dot"/> FOCUS MODE</div><h1>Make space to focus</h1><p>Choose how long to study, then begin when you’re ready.</p></div>
          </div>
          <section className={`surface focus-panel${timerRunning ? " focus-panel-active" : ""}`}>
            <div className="focus-orbit">
              <div className="focus-ring">
                <div className="focus-inner">
                  <span>{isBreak ? "BREAK TIME" : timerRunning ? "FOCUS SESSION" : "READY WHEN YOU ARE"}</span>
                  <strong>{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</strong>
                  <small>{isBreak ? "TIME TO RESET" : timerRunning ? `${focusSession?.durationMinutes ?? focusMinutes} MINUTES` : "MINUTES OF FOCUS"}</small>
                </div>
              </div>
            </div>
            <div className="focus-controls">
              <div className="section-kicker">{timerRunning ? "YOU’RE DOING GREAT" : "HOW LONG WOULD YOU LIKE TO STUDY?"}</div>
              {timerRunning ? (
                <p className="focus-active-copy">
                  Your {focusSession?.durationMinutes ?? focusMinutes}-minute session is underway. Stay with one thing at a time.
                </p>
              ) : (
                <>
                  <div className="duration-choices">
                    {[25, 50].map((minutes) => (
                      <button
                        key={minutes}
                        className={focusMinutes === minutes ? "picked" : ""}
                        onClick={() => chooseFocusDuration(minutes)}
                      >
                        {minutes}<small>min</small>
                      </button>
                    ))}
                  </div>
                  <label className="custom-focus">
                    Custom
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={focusMinutes}
                      onChange={(event) => {
                        const minutes = Math.max(1, Math.min(180, Number(event.target.value) || 1));
                        chooseFocusDuration(minutes);
                      }}
                    />
                    <span>min</span>
                  </label>
                  <div className="break-setting">
                    <span>Break after session</span>
                    <select
                      value={breakMinutes}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (focusSession?.phase === "break" && Capacitor.getPlatform() === "android") {
                          void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
                            setStatus(error instanceof Error ? `Could not stop Android focus protections: ${error.message}` : "Could not stop Android focus protections.");
                          });
                          setFocusSession(null);
                        }
                        setBreakMinutes(value);
                        if (isBreak) setSeconds(value * 60);
                      }}
                    >
                      <option value={5}>5 minutes</option>
                      <option value={10}>10 minutes</option>
                      <option value={15}>15 minutes</option>
                    </select>
                  </div>
                </>
              )}
              <button className="primary-btn focus-start" onClick={() => void toggleFocusTimer()}>
              {timerRunning ? `Pause ${isBreak ? "break" : "session"}` : isBreak ? "Start break" : focusSession ? "Resume focusing" : "Start Focusing"}
                <Icon name={timerRunning ? "check" : "arrow"} size={16}/>
              </button>
              {focusSession && <button className="focus-end-session" onClick={() => void stopFocusTimer()}>End Session</button>}
            </div>
          </section>
          <FocusDeviceControls
            sessionId={focusSession?.id || null}
            setupPrompt={focusSetupPrompt}
            onSessionEnded={handleNativeSessionEnded}
            onDismissPrompt={() => setFocusSetupPrompt(null)}
            onDndReady={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipDndPrompt: true });
            }}
            onContinueWithoutDnd={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipDndPrompt: true });
            }}
          />
          <div className="focus-summary">
            <span><Icon name="chart" size={16}/> <b>{Math.floor(focusTotal / 60)}h {focusTotal % 60}m</b> focused on this device</span>
            <span><Icon name="spark" size={16}/> A good place to start: <button onClick={() => setView("To-do List")}>{tasks.filter((task) => !task.completed)[0]?.title || "add one small task"}</button></span>
            <FocusStoryCardButton
              todayMinutes={focusMinutes}
              totalMinutes={focusTotal}
              dailyGoalMinutes={dailyGoalMinutes}
              tasksDone={tasks.filter((task) => task.completed).length}
              displayName={activeFirstName}
            />
            {theme === "aot" && (
              <img
                src="/images/aot/aot-levi-tea.png"
                alt=""
                aria-hidden="true"
                className="aot-focus-levi"
              />
            )}
          </div>
        </div>}

        {view === "Smart Flashcards" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading flash-page-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> LITTLE AND OFTEN</div>
                <h1>Smart flashcards</h1>
                <p>A focused review space for the ideas you want to remember.</p>
              </div>
              <div className="flash-page-actions">
                <button type="button" className="flash-import-trigger" onClick={() => setFlashcardImportOpen(true)}>
                  <Icon name="upload" size={15}/> Import cards
                </button>
                <span className="count-pill large-count">{flashcards.length} cards</span>
              </div>
            </div>
            <div className="flash-overview">
              <div><span>IN YOUR LIBRARY</span><b>{flashcards.length}<small> cards</small></b></div>
              <div><span>READY TO REVIEW</span><b>{deckDueCards.length}<small> due</small></b></div>
              <div><span>STUDY DECKS</span><b>{flashcardDecks.length + (flashcards.some((card) => !card.deckId || card.deckId === "my-cards") ? 1 : 0)}<small> decks</small></b></div>
            </div>
            <div className="flash-layout">
              <section className="surface flash-study">
                <div className="section-head flash-study-heading">
                  <div>
                    <div className="section-kicker">REVIEW SESSION</div>
                    <h3>{activeCard ? `Card ${cardIndex % deckDueCards.length + 1} of ${deckDueCards.length}` : "Your study queue"}</h3>
                  </div>
                  <label className="flash-deck-control">
                    <span>Deck</span>
                    <select
                      className="flash-deck-select"
                      value={flashcardDeckFilter}
                      onChange={(event) => {
                        setFlashcardDeckFilter(event.target.value);
                        setCardIndex(0);
                        setCardRevealed(false);
                      }}
                      aria-label="Filter flashcards by deck"
                    >
                      <option value="all">All decks ({flashcards.length})</option>
                      <option value="my-cards">My cards ({flashcards.filter((card) => !card.deckId || card.deckId === "my-cards").length})</option>
                      {flashcardDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name} ({flashcards.filter((card) => card.deckId === deck.id).length})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {activeCard ? (
                  <>
                    <button
                      type="button"
                      className={`flash-card ${cardRevealed ? "revealed" : ""}`}
                      onClick={() => setCardRevealed(!cardRevealed)}
                      aria-label={cardRevealed ? "Show question" : "Reveal answer"}
                      aria-pressed={cardRevealed}
                    >
                      <span className="section-kicker">{cardRevealed ? "ANSWER" : "QUESTION"}</span>
                      <strong>{cardRevealed ? activeCard.a : activeCard.q}</strong>
                      <small>{cardRevealed ? "Select to return to the question" : "Think it through, then reveal the answer"}</small>
                    </button>
                    {cardRevealed && (
                      <div className="review-buttons">
                        <button onClick={() => {
                          recordFlashcardReview();
                          setFlashcards((cards) => cards.map((card) => card.id === activeCard.id
                            ? { ...card, dueAt: Date.now() + 86400000, interval: 1 }
                            : card));
                          setCardIndex((index) => index + 1);
                          setCardRevealed(false);
                        }}>Needs another look <small>Tomorrow</small></button>
                        <button onClick={() => {
                          recordFlashcardReview();
                          setFlashcards((cards) => cards.map((card) => card.id === activeCard.id
                            ? { ...card, dueAt: Date.now() + Math.max(4, card.interval * 2) * 86400000, interval: Math.max(4, card.interval * 2) }
                            : card));
                          setCardIndex((index) => index + 1);
                          setCardRevealed(false);
                        }}>I remembered <small>In a few days</small></button>
                      </div>
                    )}
                    <button className="text-button" onClick={() => { setCardIndex((index) => index + 1); setCardRevealed(false); }}>
                      Skip this card <Icon name="arrow" size={13}/>
                    </button>
                  </>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon"><Icon name="layers"/></span>
                    <b>{deckCards.length ? "You’re all caught up" : "Your library is ready for its first card"}</b>
                    <span>{deckCards.length
                      ? `Next review ${new Date(Math.min(...deckCards.map((card) => card.dueAt))).toLocaleDateString()}.`
                      : "Add a card or import a study set to begin a review."}</span>
                  </div>
                )}
              </section>
              <section className="surface flash-create">
                <div className="flash-create-heading">
                  <div className="section-kicker">CREATE A CARD</div>
                  <h3>Capture an idea</h3>
                  <p>Keep the prompt clear and the answer easy to review.</p>
                </div>
                <form className="auth-form" onSubmit={(event) => void addFlashcard(event)}>
                  <label><span>FRONT · QUESTION</span><textarea rows={3} value={flashQ} onChange={(event) => setFlashQ(event.target.value)} placeholder="What should you remember?" maxLength={2000} required/></label>
                  <label><span>BACK · ANSWER</span><textarea rows={4} value={flashA} onChange={(event) => setFlashA(event.target.value)} placeholder="The key idea, definition or formula…" maxLength={5000} required/></label>
                  <button className="primary-btn"><Icon name="plus" size={15}/> Add to {flashcardDeckFilter === "all" ? "My cards" : flashcardDecks.find((deck) => deck.id === flashcardDeckFilter)?.name || "deck"}</button>
                </form>
                {flashcards.length > 0 && (
                  <button className="text-button clear-cards" onClick={() => void clearFlashcards()}>
                    Clear this stack <Icon name="trash" size={13}/>
                  </button>
                )}
              </section>
            </div>
            <div className="tool-footnote flashcard-footnote">Cards stay on this device. Imported study sets are available offline.</div>
          </div>
        )}

        {view === "Scholarship Finder" && <ScholarshipFinder/>}

        {view === "Document Library" && <DocumentLibrary
          items={items}
          onReadSavedNote={(item) => { setAiAnswer(item.content); setStatus(""); }}
          onDeleteSavedNote={(id) => setItems((current) => current.filter((item) => item.id !== id))}
          onUseForAI={(file) => {
            setAiFile(file);
            setAiFeature("notes");
            setAiPrompt("");
            setAiAnswer("");
            setAiError("");
            setView("Ask My Notes");
          }}
          savedNoteContent={aiAnswer}
          onCloseSavedNote={() => setAiAnswer("")}
        />}

        {view === "Performance Analytics" && (
          <>
            <ProgressAnalytics
              completedCount={completeCount}
              taskCount={tasks.length}
              focusTotal={focusTotal}
              notesCount={items.length}
              history={{
                focusMinutes: focusHistory,
                completedTasks: completedTaskHistory,
                flashcardsReviewed: flashcardReviewHistory,
              }}
              onStartFocus={() => setView("Focus Mode")}
            />
            <div className="page-content tool-page" style={{ paddingTop: 0 }}>
              <StudyShareCard
                displayName={activeDisplayName || "Student"}
                focusMinutesWeek={Object.values(focusHistory).reduce((s, v) => s + (Number.isFinite(v) ? Math.max(0, v) : 0), 0)}
                streakDays={Object.values(focusHistory).filter((v) => Number(v) > 0).length}
                completedTasks={completeCount}
              />
            </div>
          </>
        )}

        {view === "Profile and Settings" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> WORKSPACE PREFERENCES</div>
                <h1>Settings &amp; privacy</h1>
                <p>Manage your account, appearance, Sujo voice, backups, and legal policies in one clean view.</p>
              </div>
            </div>

            <div className="settings-grid-cards">
              <section className="surface settings-card">
                <div className="section-head">
                  <div><div className="section-kicker">01 · ACCOUNT</div><h3>Profile &amp; daily goal</h3></div>
                </div>
                <div className="settings-profile">
                  <span className="avatar large-avatar">{avatarInitial}</span>
                  <div>
                    <b>{authUser ? authUser.displayName : studentProfile ? `@${studentProfile.username}` : "Guest workspace"}</b>
                    <small>{authUser ? `${authUser.email} · synced to your account` : "Saved locally on this device"}</small>
                  </div>
                  <button type="button" className="subtle-button" style={{ marginLeft: "auto" }} onClick={() => setProfileModalOpen(true)}>
                    {authUser ? "Change name" : studentProfile ? "Change username" : "Set username"}
                  </button>
                </div>
                <AotThemeStickers themeId={theme} placement="profile-eren"/>
                <div className="settings-row">
                  <span><b>Daily focus goal</b><small>Used by your dashboard rings and Progress Tracker.</small></span>
                  <div className="goal-pill-group" role="group" aria-label="Daily focus goal">
                    {[60, 90, 120, 180].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={dailyGoalMinutes === mins ? "active" : ""}
                        onClick={() => {
                          setDailyGoalMinutes(mins);
                          try { localStorage.setItem("student-os-daily-goal", String(mins)); } catch { /* ignore */ }
                          setStatus(`Daily focus goal set to ${mins / 60}h.`);
                        }}
                      >
                        {mins % 60 === 0 ? `${mins / 60}h` : `${mins}m`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="settings-row">
                  <span><b>Account &amp; sessions</b><small>{authUser ? `Signed in as ${authUser.email}.` : "Sign in with Google to unlock live Study Duels and Drive backup."}</small></span>
                  <div className="demon-slayer-alert-actions">
                    {!authUser && (
                      <Link
                        href="/login"
                        className="primary-btn"
                        style={{ textDecoration: "none" }}
                        onClick={(e) => {
                          if (typeof window !== "undefined" && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)) {
                            e.preventDefault();
                            window.location.assign("/login.html");
                          }
                        }}
                      >
                        Sign in
                      </Link>
                    )}
                    <SignOutAllDevicesButton onStatus={setStatus} />
                  </div>
                </div>
                <AppIconSettingsRow
                  activeIconId={activeAppIconId}
                  onOpen={() => setAppIconPageOpen(true)}
                />
                <div className="settings-row">
                  <span>
                    <b>Home screen widgets</b>
                    <small>Match your app theme or pick a separate Liquid Glass style.</small>
                  </span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {WIDGET_THEME_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={widgetPreset === p.id ? "primary-btn" : "subtle-button"}
                        style={{ padding: "6px 10px", fontSize: 12 }}
                        onClick={() => {
                          setWidgetPreset(p.id);
                          saveWidgetPreset(p.id);
                          void syncAndroidWidgets({
                            focusMinutes: focusTotal,
                            tasksOpen: tasks.filter((t) => !t.completed).length,
                            streakDays: Object.values(focusHistory).filter((v) => Number(v) > 0).length,
                            presetOverride: p.id,
                          });
                          setStatus(`Widgets updated to ${p.label}.`);
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="surface settings-card">
                <div className="section-head">
                  <div><div className="section-kicker">02 · APPEARANCE</div><h3>Theme Studio</h3></div>
                </div>
                <ThemeStudio
                  themes={themes}
                  selectedId={selectedThemeId}
                  category={themeCategory}
                  onCategoryChange={setThemeCategory}
                  onSelect={selectTheme}
                />
                <AotThemeStickers themeId={theme} placement="theme-eren"/>
              </section>

              <section className="surface settings-card">
                <div className="section-head">
                  <div><div className="section-kicker">03 · VOICE</div><h3>Sujo speech settings</h3></div>
                </div>
                <VoiceSettingsCard onStatus={setStatus} />
              </section>

              <section className="surface settings-card">
                <div className="section-head">
                  <div><div className="section-kicker">04 · DATA &amp; LEGAL</div><h3>Backups &amp; policies</h3></div>
                </div>
                <div className="settings-stats-row">
                  <div className="settings-mini-stat">
                    <small>Saved notes</small>
                    <b>{items.length} items</b>
                  </div>
                </div>
                <BackupManager onStatus={setStatus} authUser={authUser} />
                <div className="settings-row">
                  <span><b>Share PrepRig</b><small>Send your friends the free web app and Android APK link.</small></span>
                  <div className="demon-slayer-alert-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        const shareText = "Check out PrepRig — a free all-in-one study tool with AI tutor, offline notes, timetable, flashcards & interactive labs: https://preprig.vercel.app";
                        if (typeof navigator !== "undefined" && navigator.share) {
                          void navigator.share({ title: "PrepRig", text: shareText, url: "https://preprig.vercel.app" }).catch(() => undefined);
                        } else if (typeof navigator !== "undefined" && navigator.clipboard) {
                          void navigator.clipboard.writeText(shareText).then(() => setStatus("PrepRig share link copied — paste it into WhatsApp or chat!")).catch(() => undefined);
                        }
                      }}
                    >
                      Share link
                    </button>
                  </div>
                </div>
                <div className="settings-row">
                  <span><b>Legal policies</b><small>Review how PrepRig protects your data and terms of use.</small></span>
                  <div className="demon-slayer-alert-actions">
                    <button type="button" className="subtle-button" onClick={() => setView("Privacy Policy")}>Privacy Policy</button>
                    <button type="button" className="subtle-button" onClick={() => setView("Terms and Conditions")}>Terms &amp; Conditions</button>
                  </div>
                </div>
                <div className="settings-row danger-row">
                  <span><b>Clear this device</b><small>Permanently remove local study data from this browser.</small></span>
                  <div className="demon-slayer-alert-actions">
                    <DemonSlayerThemeStickers themeId={theme} placement="nezuko"/>
                  <div className="mc-clear-data-wrap">
                    {theme === "minecraft-nether" && (
                      <img src="/images/gaming/mc-blaze.png" alt="" aria-hidden="true" className="mc-clear-mob mc-clear-mob--blaze" />
                    )}
                    {theme === "minecraft-end" && (
                      <img src="/images/gaming/mc-ender-dragon.png" alt="" aria-hidden="true" className="mc-clear-mob mc-clear-mob--dragon" />
                    )}
                    {theme === "aot" && (
                      <img src="/images/aot/aot-mikasa-sparkle.png" alt="" aria-hidden="true" className="aot-clear-mikasa" />
                    )}
                    {isArmyTheme && (
                      <img src="/images/bts/bts-finger-heart.png" alt="" aria-hidden="true" className="bts-clear-heart" />
                    )}
                    {theme === "one-piece" && (
                      <img src="/images/one-piece/op-hat-clean.png" alt="" aria-hidden="true" className="op-clear-hat" />
                    )}
                    <button className="danger-button" onClick={clearLocalData}>Clear data</button>
                  </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
        {view === "Student Wellness" && (
          <StudentWellness onStatus={setStatus} />
        )}
        {view === "Student Resources Centre" && (
          <StudentResourcesCentre
            onOpenScholarships={() => setView("Scholarship Finder")}
            onOpenCareers={() => setView("Career Explorer")}
          />
        )}
        {view === "Interactive Labs" && <InteractiveLabsHub/>}
        {view === "Career Explorer" && (
          <CareerExplorer
            onOpenResources={() => setView("Student Resources Centre")}
            onOpenScholarships={() => setView("Scholarship Finder")}
          />
        )}
        {view === "Notifications" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> WORKSPACE ALERTS</div>
                <h1 className="editorial-heading">Notifications</h1>
                <p>Generated locally from your tasks and flashcards. Configure Sujo Smart Notifications below.</p>
              </div>
            </div>
            <section className="surface all-tasks">
              <div className="mistake-list">
                {tasks.filter((t) => !t.completed).length > 0 && (
                  <article className="mistake-card">
                    <div className="mistake-top"><b>{tasks.filter((t) => !t.completed).length} open task{tasks.filter((t) => !t.completed).length === 1 ? "" : "s"}</b><button type="button" className="subtle-button" onClick={() => setView("To-do List")}>Open tasks</button></div>
                    <p>Next up: {tasks.find((t) => !t.completed)?.title}</p>
                  </article>
                )}
                {deckDueCards.length > 0 && (
                  <article className="mistake-card">
                    <div className="mistake-top"><b>{deckDueCards.length} flashcard{deckDueCards.length === 1 ? "" : "s"} due for review</b><button type="button" className="subtle-button" onClick={() => setView("Smart Flashcards")}>Review now</button></div>
                    <p>A quick spaced-repetition session keeps memory sharp.</p>
                  </article>
                )}
                <article className="mistake-card">
                  <div className="mistake-top"><b>Local-first backup reminder</b><button type="button" className="subtle-button" onClick={() => setView("Profile and Settings")}>Open Backup</button></div>
                  <p>Export a backup occasionally so your notes, tasks, and timetable stay safe.</p>
                </article>
              </div>
            </section>
            <section className="surface settings-card" style={{ marginTop: 14 }}>
              <SmartNotificationSettings onStatus={setStatus} />
            </section>
            {theme === "minecraft-nether" && (
              <div style={{ marginTop: 14, position: "relative" }}>
                <img src="/images/gaming/mc-ghast.png" alt="" aria-hidden="true" className="mc-settings-ghast" />
              </div>
            )}
          </div>
        )}
        {!["Dashboard","Notes Editor","Syllabus Tracker","Mistake Notebook","Vocabulary Builder","Student Community","Student Wellness","Student Resources Centre","Career Explorer","Interactive Labs","Privacy Policy","Terms and Conditions","Notifications","To-do List","Study Planner","Focus Mode","Smart Flashcards","Document Library","Performance Analytics","Profile and Settings",...Object.keys(featureFor),"Exam Mode","Revision Centre"].includes(view) && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow">YOUR STUDENT SPACE</div><h1>{view}</h1><p>A thoughtful place to keep your academic life moving.</p></div></div><section className="surface module-placeholder"><span className="quick-icon qi-purple"><Icon name="users" size={20}/></span><div className="section-kicker">IN YOUR PREPRIG</div><h2>Ready to study</h2><div className="placeholder-actions"><button className="primary-btn" onClick={()=>setView("Study Planner")}>Open your planner <Icon name="arrow" size={15}/></button><button className="subtle-button" onClick={()=>setView("Dashboard")}>Back to dashboard</button></div></section></div>}
        </motion.div>
        <div className={`mobile-bottom-nav mobile-bottom-nav--five${dockCompact ? " is-compact" : ""}`} role="navigation" aria-label="Quick navigation">
          {([
            ["To-do List", "check", "Tasks"],
            ["Focus Mode", "timer", "Focus Mode"],
            ["Dashboard", "grid", "Dashboard"],
            ["Notes Editor", "file", "Notes"],
          ] as [View, string, string][]).map(([v, icon, label]) => {
            const active = view === v;
            const isCenter = v === "Dashboard";
            return (
              <button
                className={`${active ? "on" : ""}${isCenter ? " is-center-home" : ""}`}
                aria-current={active ? "page" : undefined}
                key={v}
                onClick={() => setView(v, { replace: v === "Dashboard" || view !== "Dashboard" })}
              >
                {active && !isCenter && (
                  <motion.span layoutId="sos-dock-pill" className="sos-dock-pill" transition={{ type: "spring", stiffness: 500, damping: 36, mass: 0.7 }} aria-hidden="true" />
                )}
                <Icon name={icon} size={isCenter ? 21 : 19} />
                <span>{label}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="More tools">
            <Icon name="menu" size={19} />
            <span>More</span>
          </button>
        </div>
      </div>
    </main>
    {flashcardImportOpen && view === "Smart Flashcards" && (
      <FlashcardImport
        existingCards={flashcards}
        decks={flashcardDecks}
        onClose={() => setFlashcardImportOpen(false)}
        onImport={importFlashcards}
      />
    )}
    {view === "Dashboard" && <DemonSlayerThemeStickers themeId={theme} placement="peeking"/>}
    {view !== "Dashboard" && <AotThemeStickers themeId={theme} placement="footer"/>}
    {theme === "aot" && (
      <div
        className="anime-theme-sticker anime-theme-sticker--footer-left anime-theme-sticker--aot-wall is-fx-trigger"
        role="button"
        tabIndex={0}
        aria-label="Tap Wall Titan for effect"
        onClick={() => triggerStickerFx("aot")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerStickerFx("aot");
          }
        }}
      >
        <img
          className="anime-theme-sticker-img"
          src="/images/aot/aot-wall-titan.png"
          alt=""
          width={368}
          height={544}
        />
      </div>
    )}
    {isNewAnimeTheme(theme) && <AnimeThemeStickers themeId={theme} placement="footer-left" />}
    {isArmyTheme && (
      <div
        className="anime-theme-sticker anime-theme-sticker--footer-left anime-theme-sticker--bts-whale is-fx-trigger"
        role="button"
        tabIndex={0}
        aria-label="Tap Whalien 52 for BTS effect"
        onClick={() => triggerStickerFx(theme)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerStickerFx(theme);
          }
        }}
      >
        <img
          className="anime-theme-sticker-img"
          src="/images/bts/bts-whale.png"
          alt=""
          width={505}
          height={444}
        />
      </div>
    )}
    <ThemeStickerFxLayer />
    {menuOpen && <button aria-label="Close menu overlay" className="menu-scrim" onClick={()=>setMenuOpen(false)}/>}
    <SujoRobot isOpen={sujoOpen} onOpen={() => openSujo()} />
    <SujoAssistant
      isOpen={sujoOpen}
      onClose={() => setSujoOpen(false)}
      initialPrompt={sujoInitialPrompt}
      onConsumeInitialPrompt={() => setSujoInitialPrompt("")}
      onSaveToLibrary={(title, content, kind) => {
        setItems((current) => [{ id: crypto.randomUUID(), title, kind, content, createdAt: new Date().toISOString() }, ...current]);
        setStatus("Saved Sujo's note to your private library.");
      }}
      onStatus={setStatus}
    />
    {profileModalOpen && (
      <StudentProfileModal
        profile={studentProfile}
        authUser={authUser}
        onClose={() => setProfileModalOpen(false)}
        onSave={(next) => {
          setStudentProfile(next);
          setStatus(`Username set to @${next.username}.`);
        }}
        onAuthNameSaved={(displayName) => {
          setAuthUser((prev) => {
            if (!prev) return prev;
            const next = { ...prev, displayName };
            saveOfflineProfile({ id: next.id, email: next.email, displayName: next.displayName });
            return next;
          });
          setStatus(`Display name updated to ${displayName}.`);
        }}
        onSignedOut={() => {
          clearOfflineProfile();
          setAuthUser(null);
          setAuthUserOffline(false);
          setStatus("Signed out of this device.");
        }}
      />
    )}
    {themeTransition && (
      <ThemeTransitionOverlay
        key={themeTransition.token}
        transition={themeTransition}
        onComplete={completeThemeTransition}
      />
    )}
  </div></MotionConfig>;
}
