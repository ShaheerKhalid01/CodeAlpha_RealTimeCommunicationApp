'use client';
import { useState, useRef, useCallback, useEffect } from 'react';

export type RecordingStatus = 'idle' | 'requesting' | 'recording' | 'paused' | 'stopped';

interface UseRecorderReturn {
  status: RecordingStatus;
  duration: number;          // seconds
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
}

// Pick best supported mimeType for the browser
function getSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return ''; // let browser pick default
}

/**
 * useRecorder — records the meeting (screen + mic) using MediaRecorder API
 *
 * Captures via getDisplayMedia (user picks tab/window/screen + can include
 * system audio), mixes in the local microphone track, and produces a
 * downloadable .webm file on stop.
 *
 * Usage:
 *   const { status, duration, startRecording, stopRecording } = useRecorder(micStream);
 */
export function useRecorder(micStream: MediaStream | null): UseRecorderReturn {
  const [status, setStatus]     = useState<RecordingStatus>('idle');
  const [duration, setDuration] = useState(0);
  const [error, setError]       = useState<string | null>(null);

  const recorderRef    = useRef<MediaRecorder | null>(null);
  const chunksRef       = useRef<Blob[]>([]);
  const captureStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef     = useRef<AudioContext | null>(null);
  const timerRef        = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef    = useRef<number>(0);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const cleanupStreams = useCallback(() => {
    captureStreamRef.current?.getTracks().forEach(t => t.stop());
    captureStreamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }, []);

  const downloadRecording = useCallback(() => {
    if (chunksRef.current.length === 0) return;
    const blob = new Blob(chunksRef.current, { type: 'video/webm' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.href = url;
    a.download = `nexmeet-recording-${timestamp}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    chunksRef.current = [];
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    setStatus('requesting');

    try {
      // 1. Capture screen/tab (video + optional system audio)
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true,
      });

      // 2. Mix display audio + mic audio (if mic available) using Web Audio API
      let mixedStream: MediaStream;

      if (micStream && micStream.getAudioTracks().length > 0) {
        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const dest = audioCtx.createMediaStreamDestination();

        // Display audio (system sound, if user granted it)
        if (displayStream.getAudioTracks().length > 0) {
          const displaySource = audioCtx.createMediaStreamSource(
            new MediaStream(displayStream.getAudioTracks())
          );
          displaySource.connect(dest);
        }

        // Mic audio
        const micSource = audioCtx.createMediaStreamSource(
          new MediaStream(micStream.getAudioTracks())
        );
        micSource.connect(dest);

        // Combine: display video + mixed audio
        mixedStream = new MediaStream([
          ...displayStream.getVideoTracks(),
          ...dest.stream.getAudioTracks(),
        ]);
      } else {
        // No mic — just use display stream as-is
        mixedStream = displayStream;
      }

      captureStreamRef.current = mixedStream;

      // 3. Setup MediaRecorder
      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(mixedStream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        downloadRecording();
        cleanupStreams();
        clearTimer();
        setStatus('stopped');
        setDuration(0);
      };

      recorder.onerror = (e) => {
        console.error('[Recorder] Error:', e);
        setError('Recording mein error aaya');
        cleanupStreams();
        clearTimer();
        setStatus('idle');
      };

      // User clicks "Stop sharing" in browser's native UI
      mixedStream.getVideoTracks()[0].onended = () => {
        if (recorderRef.current?.state !== 'inactive') {
          recorderRef.current?.stop();
        }
      };

      recorderRef.current = recorder;
      recorder.start(1000); // collect data every 1s

      // Start timer
      startTimeRef.current = Date.now();
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);

      setStatus('recording');
    } catch (err: any) {
      console.error('[Recorder] Start error:', err);
      if (err.name === 'NotAllowedError') {
        setError('Recording permission denied');
      } else {
        setError('Recording start nahi ho saki');
      }
      cleanupStreams();
      setStatus('idle');
    }
  }, [micStream, cleanupStreams, downloadRecording]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, []);

  const pauseRecording = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause();
      clearTimer();
      setStatus('paused');
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume();
      // Adjust start time so duration continues correctly
      startTimeRef.current = Date.now() - duration * 1000;
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
      setStatus('recording');
    }
  }, [duration]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      cleanupStreams();
      clearTimer();
    };
  }, [cleanupStreams]);

  return { status, duration, error, startRecording, stopRecording, pauseRecording, resumeRecording };
}

// Helper: format seconds → mm:ss
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}