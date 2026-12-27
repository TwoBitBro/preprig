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
        {state === "recording"
          ? "● Stop & transcribe"
          : state === "transcribing"
            ? "Transcribing…"
            : "🎤 Voice input"}
      </button>

      {status && (
        <small className="voice-status" role="status" aria-live="polite">
          {status}
        </small>
      )}
    </div>
  );
}
