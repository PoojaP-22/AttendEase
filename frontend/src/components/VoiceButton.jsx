import { Mic, MicOff } from "lucide-react";

export default function VoiceButton({ isListening, onToggle }) {
  return (
    <div className="group fixed bottom-24 right-4 z-40">
      <button
        type="button"
        className={`inline-flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-sm font-semibold text-slate-800 shadow-lg backdrop-blur-md transition duration-200 ${
          isListening ? "voice-pulse voice-ring border-emerald-300 bg-emerald-100" : "hover:-translate-y-0.5 hover:bg-white"
        }`}
        onClick={onToggle}
        aria-label="Voice attendance command"
        aria-pressed={isListening}
      >
        <span className="sr-only">{isListening ? "Stop voice command" : "Start voice command"}</span>
        {isListening ? <Mic size={22} aria-hidden /> : <MicOff size={22} aria-hidden />}
      </button>
      <div className="pointer-events-none absolute bottom-20 right-0 rounded-lg border border-slate-200 bg-white/95 px-2 py-1 text-xs font-medium text-slate-600 opacity-0 shadow-sm transition group-hover:opacity-100">
        {isListening ? "Listening... tap to stop" : "Tap for voice command"}
      </div>
    </div>
  );
}
