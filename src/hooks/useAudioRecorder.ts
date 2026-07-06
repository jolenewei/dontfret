import { useRef, useState } from 'react';

interface RecordingResult {
  blob: Blob;
  durationSeconds: number;
}

export function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      recorder.start();
      setRecording(true);
    } catch {
      setError("couldn't access your microphone.");
    }
  }

  function stop(): Promise<RecordingResult | null> {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder) {
        resolve(null);
        return;
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        const durationSeconds = (Date.now() - startedAtRef.current) / 1000;
        streamRef.current?.getTracks().forEach((t) => t.stop());
        setRecording(false);
        resolve({ blob, durationSeconds });
      };
      recorder.stop();
    });
  }

  return { recording, error, start, stop };
}
