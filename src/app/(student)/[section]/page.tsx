import type { Metadata } from "next";
import { studentSectionParams, studentViewFromPath } from "@/lib/student-routes";

const SECTION_TITLES: Record<string, string> = {
  "AI Personal Tutor": "Free AI Personal Tutor for Students",
  "Study Planner": "Free Weekly Timetable & Study Planner",
  "To-do List": "Student To-do List & Homework Tracker",
  "Focus Mode": "Pomodoro Focus Timer for Students",
  "Notes Editor": "Offline Markdown Notes App for Students",
  "AI Question Generator": "AI Question & Quiz Generator for Exams",
  "AI Summarizer": "AI PDF & Notes Summarizer for Students",
  "Ask My Notes": "Ask My Notes — AI Study Assistant",
  "Smart Flashcards": "Spaced Repetition Smart Flashcards",
  "Vocabulary Builder": "Academic Vocabulary Builder Tool",
  "Mistake Notebook": "Exam Mistake Notebook & Error Log",
  "Exam Mode": "Timed Exam Practice & Mock Test Mode",
  "Syllabus Tracker": "Chapter & Syllabus Progress Tracker",
  "Attendance Tracker": "Student Attendance Tracker & 75% Calculator",
  "Exam Countdown": "Exam Countdown & Daily Chapter Target Planner",
  "Screen Time": "Student Screen Time & Digital Wellbeing Tracker",
  "Performance Analytics": "Study Analytics & Focus Streak Tracker",
  "Scholarship Finder": "Student Scholarship Finder & Guide",
  "AI Doubt Solver": "Free AI Doubt Solver (Photo & Text)",
  "Revision Centre": "All-in-One Revision Centre",
  "Student Community": "1v1 Study Duels & Peer Quiz Battles",
  "Document Library": "Offline Study Document & PDF Library",
  "Student Wellness": "Student Wellness, Sleep & Stress Tracker",
  "Student Resources Centre": "Free Student Resources & Study Tools",
  "Career Explorer": "Student Career Explorer & Path Guide",
  "Privacy Policy": "Privacy Policy",
  "Terms and Conditions": "Terms and Conditions",
  "Profile and Settings": "Themes, App Icon & Backup Settings",
};

const SECTION_DESCRIPTIONS: Record<string, string> = {
  "AI Personal Tutor": "Free AI personal tutor for students with step-by-step explanations, voice chat, diagrams, and multilingual support (English, Bengali, Hindi).",
  "Study Planner": "Smart weekly timetable and study planner for students — organize classes, breaks, and study blocks offline on web, Android, and Windows.",
  "To-do List": "Simple, private student to-do list to track homework, assignments, and daily study tasks offline.",
  "Focus Mode": "Distraction-free Pomodoro focus timer for students with daily goals, streak tracking, and Android Do Not Disturb support.",
  "Notes Editor": "Fast Markdown notes editor for students with local-first privacy, instant search, math formulas, and offline access.",
  "AI Question Generator": "Generate practice MCQs, short questions, and exam-ready quizzes from your notes or syllabus with AI.",
  "AI Summarizer": "Turn dense chapters, PDFs, and class notes into clear summaries, mind maps, and cheat sheets.",
  "Ask My Notes": "Ask questions directly from your uploaded PDFs and study notes with grounded AI answers.",
  "Smart Flashcards": "Spaced-repetition flashcards for students to review definitions, formulas, and exam concepts faster.",
  "Vocabulary Builder": "Build academic and exam vocabulary with meanings, examples, and quick daily review.",
  "Mistake Notebook": "Log wrong exam and quiz answers to review weak areas before test day.",
  "Exam Mode": "Timed exam practice workspace with AI-generated mock questions and focused review.",
  "Syllabus Tracker": "Track chapters, topics, and completion percentage across every subject.",
  "Attendance Tracker": "Track college and school attendance offline with an instant 75% bunk calculator showing safe skips and classes needed.",
  "Exam Countdown": "Pin exam dates and automatically calculate daily chapter targets to finish your syllabus on time.",
  "Screen Time": "Track active study screen time inside Student OS with daily goals, 7-day charts, and top tools — privately offline.",
  "Performance Analytics": "Real study analytics showing focus minutes, task completion, streaks, and flashcard progress.",
  "Scholarship Finder": "Explore scholarship guidance and prepare requirements inside your study workspace.",
  "AI Doubt Solver": "Upload a tough question or photo and get step-by-step doubt solving from Sujo AI.",
  "Revision Centre": "Focused revision hub combining flashcards, practice questions, and key cheat sheets.",
  "Student Community": "Private 1v1 Study Duels — connect with a friend using a 6-character code, chat live, and battle with Question Pairing.",
  "Document Library": "Private local-first library for your saved notes, AI answers, and study PDFs.",
  "Student Wellness": "Track study-life balance, hydration, breaks, mood, and breathing exercises inside your all-in-one study tool.",
  "Student Resources Centre": "Curated free study resources, formula sheets, guides, and productivity links for students.",
  "Career Explorer": "Explore career paths, required skills, and study roadmaps tailored for students.",
  "Privacy Policy": "Read how Student OS protects student data with local-first storage, optional Google Drive backup, and strict privacy.",
  "Terms and Conditions": "Read the Student OS Terms & Conditions for web, Android, and Windows.",
  "Profile and Settings": "Customize Student OS with 40 themes, custom app icons, Sujo natural voice settings, local backups, and Google Drive backup.",
};

export const dynamicParams = false;

export function generateStaticParams() {
  return studentSectionParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const view = studentViewFromPath(`/${section}`);
  const title = SECTION_TITLES[view] || view;
  const description =
    SECTION_DESCRIPTIONS[view] ||
    "Plan your study, find your focus, and learn with AI in a free all-in-one study tool for students.";
  const canonical = `/${section}`;

  return {
    title,
    description,
    keywords: [
      view.toLowerCase(),
      `${view.toLowerCase()} for students`,
      "study tool",
      "all in one study tool",
      "free study app",
      "Student OS",
    ],
    alternates: { canonical },
    openGraph: {
      title: `${title} | Student OS`,
      description,
      url: canonical,
      siteName: "Student OS",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Student OS`,
      description,
    },
  };
}

export default function StudentSectionPage() {
  return null;
}
