export type AppLanguage = "en" | "bn" | "hi" | "banglish" | "hinglish";

export const APP_LANGUAGE_KEY = "student-os-app-language";
export const APP_LANGUAGE_EVENT = "student-os-language-change";

export type AppLanguageOption = {
  id: AppLanguage;
  label: string;
  nativeLabel: string;
  aiName: string;
};

export const APP_LANGUAGES: AppLanguageOption[] = [
  { id: "en", label: "English", nativeLabel: "English (default)", aiName: "English" },
  { id: "bn", label: "Bangla", nativeLabel: "বাংলা", aiName: "Bengali" },
  { id: "hi", label: "Hindi", nativeLabel: "हिन्दी", aiName: "Hindi" },
  { id: "banglish", label: "Banglish", nativeLabel: "Banglish", aiName: "Banglish" },
  { id: "hinglish", label: "Hinglish", nativeLabel: "Hinglish", aiName: "Hinglish" },
];

export function getSavedAppLanguage(): AppLanguage {
  if (typeof window === "undefined") return "en";
  try {
    const raw = localStorage.getItem(APP_LANGUAGE_KEY);
    if (raw === "bn" || raw === "hi" || raw === "banglish" || raw === "hinglish" || raw === "en") {
      return raw;
    }
  } catch {
    // Ignore storage errors.
  }
  return "en";
}

export function setSavedAppLanguage(lang: AppLanguage) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(APP_LANGUAGE_KEY, lang);
  } catch {
    // Ignore storage errors.
  }
  document.documentElement.lang = lang === "bn" ? "bn" : lang === "hi" ? "hi" : "en";
  window.dispatchEvent(new CustomEvent(APP_LANGUAGE_EVENT, { detail: lang }));
}

export function getLanguageAiName(lang: AppLanguage): string {
  return APP_LANGUAGES.find((l) => l.id === lang)?.aiName ?? "English";
}
