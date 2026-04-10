import { useCallback, useMemo, useRef, useState } from "react";

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function normalize(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0B80-\u0BFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isStrictCommandPhrase(text) {
  const strict = new Set([
    "present",
    "absent",
    "late",
    "excused",
    "next",
    "previous",
    "submit",
    "mark all present",
    "வருகை",
    "இல்லை",
    "தாமதம்",
    "விடுப்பு",
    "மன்னிப்பு",
    "அடுத்த",
    "முந்தைய",
    "சமர்ப்பிக்க",
    "அனைவரும் வருகை",
  ]);
  return strict.has(text);
}

export default function useVoice({ onCommand, onError } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef(null);
  const activeLangRef = useRef("en-IN");
  const shouldKeepListeningRef = useRef(false);
  const lastHandledRef = useRef({ key: "", at: 0 });
  const pendingPhraseRef = useRef("");
  const pendingPhraseAtRef = useRef(0);

  const supported = Boolean(SpeechRecognition);

  const bindHandlers = useCallback(
    (recognition, lang) => {
      recognition.interimResults = true;
      recognition.continuous = true;

      recognition.onresult = (event) => {
        const latestResult = event.results[event.results.length - 1];
        const latest = (latestResult?.[0]?.transcript || "").trim();

        setTranscript(latest);

        const normalized = normalize(latest);
        if (!normalized) return;

        const isFinal = Boolean(latestResult?.isFinal);
        if (!isFinal && !isStrictCommandPhrase(normalized)) {
          return;
        }

        const map = [
          { keys: ["present", "வருகை", "இருக்கிறார்"], cmd: "present" },
          { keys: ["absent", "இல்லை", "வரவில்லை"], cmd: "absent" },
          { keys: ["late", "தாமதம்"], cmd: "late" },
          { keys: ["excused", "மன்னிப்பு", "விடுப்பு"], cmd: "excused" },
          { keys: ["next", "அடுத்த"], cmd: "next" },
          { keys: ["previous", "முந்தைய"], cmd: "previous" },
          { keys: ["mark all present", "அனைவரும் வருகை"], cmd: "mark_all_present" },
          { keys: ["submit", "சமர்ப்பிக்க"], cmd: "submit" },
        ];

        for (const item of map) {
          if (item.keys.some((key) => normalized.includes(key))) {
            const dedupeKey = `${item.cmd}:${normalized}`;
            const now = Date.now();
            if (
              lastHandledRef.current.key === dedupeKey &&
              now - lastHandledRef.current.at < 800
            ) {
              return;
            }

            lastHandledRef.current = { key: dedupeKey, at: now };
            const pendingValid = now - pendingPhraseAtRef.current < 3500;
            const combinedTranscript = pendingValid
              ? `${pendingPhraseRef.current} ${latest}`.trim()
              : latest;
            pendingPhraseRef.current = "";
            pendingPhraseAtRef.current = 0;
            onCommand?.(item.cmd, combinedTranscript || latest);
            break;
          }
        }

        // Keep the last phrase as context in case name and status are recognized separately.
        if (!map.some((item) => item.keys.some((key) => normalized.includes(key)))) {
          pendingPhraseRef.current = latest;
          pendingPhraseAtRef.current = Date.now();
        }
      };

      recognition.onerror = (event) => {
        const errorCode = event?.error || "unknown";
        onError?.(errorCode);

        if (["network", "not-allowed", "service-not-allowed"].includes(errorCode)) {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          return;
        }

        // Keep trying while user has mic enabled.
        if (shouldKeepListeningRef.current) {
          setTimeout(() => {
            try {
              recognition.start();
            } catch {
              // Browser throws if start is called during internal transitions.
            }
          }, 250);
        } else {
          setIsListening(false);
        }
      };

      recognition.onend = () => {
        if (shouldKeepListeningRef.current) {
          setTimeout(() => {
            try {
              recognition.start();
            } catch {
              // Browser throws if start is called during internal transitions.
            }
          }, 250);
        } else {
          setIsListening(false);
        }
      };
    },
    [onCommand, onError]
  );

  const createRecognition = useCallback(
    (lang) => {
      const recognition = new SpeechRecognition();
      recognition.lang = lang;
      bindHandlers(recognition, lang);
      return recognition;
    },
    [bindHandlers]
  );

  const start = useCallback(() => {
    if (!supported) return false;

    shouldKeepListeningRef.current = true;
    const recognition = createRecognition(activeLangRef.current);
    recognitionRef.current = recognition;
    recognition.maxAlternatives = 1;
    recognition.start();
    setIsListening(true);
    return true;
  }, [createRecognition, supported]);

  const stop = useCallback(() => {
    shouldKeepListeningRef.current = false;
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else start();
  }, [isListening, start, stop]);

  return useMemo(
    () => ({
      supported,
      isListening,
      transcript,
      start,
      stop,
      toggle,
    }),
    [supported, isListening, transcript, start, stop, toggle]
  );
}
