"use client";

import { useEffect, useState } from "react";
import {
  APP_LANGUAGES,
  APP_LANGUAGE_EVENT,
  getSavedAppLanguage,
  setSavedAppLanguage,
  type AppLanguage,
} from "@/lib/app-language";

export default function AppLanguageCard({
  onChange,
}: {
  onChange?: (lang: AppLanguage) => void;
}) {
  const [lang, setLang] = useState<AppLanguage>("en");

  useEffect(() => {
    setLang(getSavedAppLanguage());
    const handler = (event: Event) => {
      const next = (event as CustomEvent<AppLanguage>).detail;
      if (next) setLang(next);
    };
    window.addEventListener(APP_LANGUAGE_EVENT, handler);
    return () => window.removeEventListener(APP_LANGUAGE_EVENT, handler);
  }, []);

  function pick(next: AppLanguage) {
    setLang(next);
    setSavedAppLanguage(next);
    onChange?.(next);
  }

  return (
    <section className="surface settings-card app-lang-card" aria-labelledby="app-lang-heading">
      <div className="section-head">
        <div>
          <div className="section-kicker">LANGUAGE</div>
          <h3 id="app-lang-heading">App &amp; AI Language</h3>
        </div>
        <small className="app-lang-current">
          {APP_LANGUAGES.find((l) => l.id === lang)?.label ?? "English"}
        </small>
      </div>
      <p className="app-lang-desc">
        Applies to AI Tutor, summaries, practice questions, and core greetings across this device.
      </p>
      <div className="app-lang-pills" role="radiogroup" aria-label="Select app language">
        {APP_LANGUAGES.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={lang === opt.id}
            className={lang === opt.id ? "active" : ""}
            onClick={() => pick(opt.id)}
          >
            <b>{opt.nativeLabel}</b>
            {opt.id !== "en" && <small>{opt.label}</small>}
          </button>
        ))}
      </div>
    </section>
  );
}
