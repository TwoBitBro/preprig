"use client";

import { useEffect, useRef, useState } from "react";
import {
  DICTATION_LANGUAGES,
  insertDictatedText,
  studentOSVoiceDictation,
  type DictationLanguage,
  type DictationMode,
  type DictationState,
} from "@/lib/student-os-voice-dictation";

export default function VoiceInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [state, setState] = useState<DictationState>("idle");
  const [status, setStatus] = useState("");
  const [language, setLanguage] = useState<DictationLanguage>("auto");
  const [mode, setMode] = useState<DictationMode>("smart");
  const latestValueRef = useRef(value);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => () => {
    if (studentOSVoiceDictation.isRecording()) {
      studentOSVoiceDictation.cancel();
    }
  }, []);

  const busy = state === "recording" || state === "transcribing";

  function handleToggle() {
    if (state === "recording") {
      studentOSVoiceDictation.stop();
      return;
    }
    if (state === "transcribing") return;

    const baseValue = latestValueRef.current;
    void studentOSVoiceDictation.start({
      language,
      mode,
      callbacks: {
        onStateChange: setState,
        onStatus: setStatus,
        onInterim: (interim) => {
          onChange(insertDictatedText(baseValue, interim));
        },
        onFinal: (finalText) => {
          onChange(insertDictatedText(baseValue, finalText));
        },
        onError: (msg) => setStatus(msg),
      },
    });
  }

  return (
    <div className="voice-input voice-input--compact">
      <button
        type="button"
        className={`voice-button${state === "recording" ? " active" : ""}`}
        onClick={handleToggle}
        disabled={state === "transcribing"}
        aria-pressed={state === "recording"}
        aria-label="Voice input (auto language, smart punctuation)"
        title="Speak your question — auto-detects language & cleans up punctuation"
      >
        {state === "recording" ? (
          <>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
            <span>Stop &amp; transcribe</span>
          </>
        ) : state === "transcribing" ? (
          <span>Transcribing…</span>
        ) : (
          <>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
            <span>Voice input</span>
          </>
        )}
      </button>

      {status && (
        <small className="voice-status" role="status" aria-live="polite">
          {status}
        </small>
      )}
    </div>
  );
}
