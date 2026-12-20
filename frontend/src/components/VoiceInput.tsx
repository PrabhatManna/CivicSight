import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export function VoiceInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const SpeechCtor =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;
  const supported = Boolean(SpeechCtor);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, []);

  const toggleRecording = () => {
    setErrorMsg(null);
    if (!SpeechCtor) return;

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      setInterimText("");
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || "";
        if (res.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += transcript;
        }
      }
      if (finalChunk.trim()) {
        const existing = valueRef.current.trim();
        const combined = existing
          ? `${existing} ${finalChunk.trim()}`
          : finalChunk.trim();
        onChange(combined);
      }
      setInterimText(interimChunk);
    };

    recognition.onerror = (event) => {
      setErrorMsg(
        event.error === "not-allowed"
          ? "Microphone permission was denied. You can type your description below."
          : "Voice capture stopped. You can retry or edit the description below."
      );
      setIsRecording(false);
      setInterimText("");
    };

    recognition.onend = () => {
      setIsRecording(false);
      setInterimText("");
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecording(true);
    } catch {
      setErrorMsg("Unable to start microphone. Please type your description below.");
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="voice-description"
          className="flex items-center gap-2 text-sm font-semibold text-[#F5F7FA]"
        >
          <Volume2 className="h-4 w-4 text-[#14D8C5]" />
          Voice / Text Description
          <span className="text-xs font-normal text-[#6E849C]">(optional)</span>
        </label>
        {supported && (
          <button
            type="button"
            onClick={toggleRecording}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              isRecording
                ? "recording-pulse bg-[#EF5350] text-white"
                : "border border-[#14D8C5]/35 bg-[#14D8C5]/10 text-[#14D8C5] hover:bg-[#14D8C5]/20"
            }`}
          >
            {isRecording ? (
              <>
                <MicOff className="h-3.5 w-3.5" />
                Stop Dictation
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Speak Description
              </>
            )}
          </button>
        )}
      </div>

      <textarea
        id="voice-description"
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Describe the civic hazard (e.g., deep pothole near the school crossing causing vehicles to swerve)..."
        className="w-full rounded-xl border border-white/[0.12] bg-[#0B192B] px-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] transition-colors focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
      />

      {interimText && (
        <p className="text-xs italic text-[#14D8C5]">Listening: {interimText}...</p>
      )}
      {errorMsg && <p className="text-xs text-[#FF8A88]">{errorMsg}</p>}
      {!supported && (
        <p className="text-xs text-[#6E849C]">
          Browser speech recognition is unavailable here; please type your description.
        </p>
      )}
    </div>
  );
}
