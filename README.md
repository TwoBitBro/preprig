# PrepRig — Build Your Study Setup

[![Live Website](https://img.shields.io/badge/Website-preprig.vercel.app-f97316?style=for-the-badge)](https://preprig.vercel.app)
[![Android APK](https://img.shields.io/badge/Android-Download%20v2.3.1%20APK-fb7185?style=for-the-badge)](https://github.com/TwoBitBro/preprig/releases/latest)

**PrepRig** is a free, calm, offline-first **all-in-one study tool & AI workspace** for students — available on **Web, Android (phone & tablet), and Windows**.

👉 **Use PrepRig now:** **[https://preprig.vercel.app](https://preprig.vercel.app)**

---

## Core Features

- **AI Personal Tutor & Sujo Live Voice** — Step-by-step explanations, saved chats, doubt solver, PDF summarizer, question generator, and natural voice study chat.
- **Interactive Labs + AI Visual Generator** — 10 offline physics, math, and chemistry simulations (*Projectile Motion, Ohm's Law, Waves & SHM, Simple Pendulum, Thin Lens Optics, Ideal Gas Law, Quadratic Parabola, Unit Circle, Linear Systems, Compound Interest*) plus an AI visual generator that builds custom interactive graphs saved offline on your device.
- **Smart Planner & Focus Tools** — Weekly timetable, Pomodoro Focus Mode, Attendance Tracker (75% calculator), Exam Countdown, Screen Time / Digital Wellbeing, To-do List, and Performance Analytics with shareable weekly study cards.
- **Offline Notes & Flashcards** — Local-first IndexedDB storage with CSV/TSV/JSON/Anki flashcard imports, ZIP backups, and optional Google Drive sync.
- **Theme Studio & Custom App Icons** — Starts in **Sunset** (dark) with one-tap **Warm Studio** (light), Slate Gray, Light Minimal, and selectable Anime/Special Edition themes & native Android Adaptive Icons.
- **1v1 Study Duels & Resources** — Private 6-character study duel rooms, Career Explorer, Scholarship Finder, and Student Wellness.

## Downloads

- **Web App:** [https://preprig.vercel.app](https://preprig.vercel.app)
- **Android APK (Phone & Tablet):** [Latest Release on GitHub](https://github.com/TwoBitBro/preprig/releases/latest)
- **Direct APK Link:** [https://preprig.vercel.app/api/download-apk](https://preprig.vercel.app/api/download-apk)

## Run Locally

Requirements: Node.js 22+ and npm.

1. Copy `.env.example` to `.env.local`.
2. Add your Supabase URL/keys and AI provider keys (`GEMINI_API_KEY` and/or `OPENROUTER_API_KEY`). Non-AI study tools work offline even without keys.
3. Run `npm install`, then `npm run dev` and open `http://localhost:3000`.

## Privacy

Your notes, tasks, timetable, flashcards, focus history, attendance, exam countdowns, screen time, and custom interactive labs stay **locally on your device** in IndexedDB by default, with optional Google Drive backup under your own account.

---

Built with Next.js, React, Capacitor, Tauri, and Supabase.
