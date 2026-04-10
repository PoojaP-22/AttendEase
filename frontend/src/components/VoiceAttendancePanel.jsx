import { Mic } from "lucide-react";

export default function VoiceAttendancePanel({ onVoiceMark }) {
  const startVoiceRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      onVoiceMark(transcript);
    };

    recognition.start();
  };

  return (
    <button className="small-btn" onClick={startVoiceRecognition} type="button">
      <Mic size={16} /> Voice Mark
    </button>
  );
}
