import type { Metadata } from "next";
import type { Viewport } from "next";
import StartupBranding from "@/components/StartupBranding";
import "./globals.css";
import "./redesign.css";
import "./craft.css";
import "./rebuild.css";
import "./editorial.css";
import "./studio-final.css";
import "./edukids-peak.css";
import "./polish-final.css";
import "./workspace-remaster.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://sakaluosstudent.vercel.app"),
  title: {
    default: "Student OS — Free All-in-One Study Tool & AI Workspace for Students",
    template: "%s | Student OS — All-in-One Study Tool",
  },
  description: "Free all-in-one study tool for students: AI Personal Tutor, Sujo Live voice chat, Pomodoro focus timer, weekly timetable, offline notes, smart flashcards, PDF summarizer, mind maps, and 1v1 Study Duels — on web, Android, and Windows.",
  keywords: [
    "study tool",
    "all in one study tool",
    "all-in-one study tool",
    "free study tool",
    "free study app",
    "best study tool for students",
    "AI study tool",
    "AI study assistant",
    "Student OS",
    "student productivity app",
    "student workspace",
    "all in one student app",
    "free AI tutor for students",
    "AI doubt solver",
    "AI PDF summarizer for students",
    "AI question generator",
    "study planner app",
    "weekly timetable maker for students",
    "offline notes app for students",
    "Pomodoro focus timer for students",
    "smart flashcards spaced repetition",
    "exam preparation tool",
    "syllabus tracker",
    "revision planner",
    "mistake notebook",
    "study tracker",
    "student wellness tracker",
    "career explorer for students",
    "scholarship finder for students",
    "free Notion alternative for students",
    "student companion Android APK",
    "college study tool",
    "school study app",
  ],
  applicationName: "Student OS",
  category: "education",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Student OS", statusBarStyle: "default" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  verification: {
    google: [
      "reUsvrG6lFf33oo_WVhvoxtI8KQR9fXN6qAyw0ceCz4",
      "9v4mBuiITQl-Om1kJaK2G8rdpOYEA-epfWwBtkq8MFE",
    ],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Student OS",
    title: "Student OS — One platform. Every student’s academic life.",
    description: "Plan your study, find your focus, and learn with AI in a calm, private academic workspace.",
    images: [{
      url: "/opengraph-image",
      width: 1200,
      height: 630,
      alt: "Student OS, your calm academic workspace",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Student OS — One platform. Every student’s academic life.",
    description: "Plan your study, find your focus, and learn with AI in a calm, private academic workspace.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [{ url: "/branding/app-icon.png", type: "image/png", sizes: "1024x1024" }],
    apple: [{ url: "/apple-icon" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0e15",
  viewportFit: "cover",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Student OS",
      alternateName: "All-in-One Study Tool",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, Android, Windows",
      url: "https://sakaluosstudent.vercel.app/",
      image: "https://sakaluosstudent.vercel.app/opengraph-image",
      description:
        "Free all-in-one study tool for students with AI Personal Tutor, Sujo Live real-time voice chat, Pomodoro focus timer, weekly timetable, smart flashcards, mind maps, Student Wellness, Career Explorer, and 1v1 Study Duels.",
      keywords:
        "study tool, all in one study tool, free study app, AI tutor, timetable, Pomodoro timer, flashcards, notes, exam prep",
      featureList: [
        "All-in-one study workspace on Web, Android, and Windows",
        "AI Personal Tutor & AI Doubt Solver",
        "Sujo Live real-time voice study companion",
        "AI Summarizer, Question Generator & Ask My Notes",
        "Offline Notes Editor with math formulas",
        "Pomodoro Focus Mode & Weekly Study Planner",
        "Smart Flashcards with spaced repetition",
        "Student Wellness, Resources Centre & Career Explorer",
        "1v1 private Study Duels & Google Drive Backup",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
    {
      "@type": "WebSite",
      name: "Student OS",
      alternateName: ["studentOS", "Student OS Study Tool", "All-in-One Study Tool", "SakaluOS Student"],
      url: "https://sakaluosstudent.vercel.app/",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is the best free all-in-one study tool for students?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Student OS combines an AI Personal Tutor, weekly timetable, Pomodoro focus timer, offline notes, spaced-repetition flashcards, PDF summarizer, syllabus tracker, exam mode, and 1v1 Study Duels in one free workspace.",
          },
        },
        {
          "@type": "Question",
          name: "Is Student OS free for students?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Student OS is free to use on web, Android, and Windows with no paid subscription required.",
          },
        },
        {
          "@type": "Question",
          name: "Does Student OS work offline?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Notes, tasks, timetable, flashcards, focus history, wellness routines, and theme stickers are stored locally on your device and work offline.",
          },
        },
        {
          "@type": "Question",
          name: "Is my study data private?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Your personal study workspace stays stored locally on your device by default, with optional Google Drive backup under your own account.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <StartupBranding />
        {children}
      </body>
    </html>
  );
}
