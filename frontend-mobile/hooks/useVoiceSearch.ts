import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type VoiceSearchStatus = 'idle' | 'listening' | 'unsupported' | 'denied' | 'error';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * Platform-honest voice search hook.
 * Uses browser Web Speech API when available (requires connectivity/mic permission)
 * and reports clear fallback status on unsupported native runtimes.
 */
export function useVoiceSearch(onTranscript: (text: string) => void) {
  const [status, setStatus] = useState<VoiceSearchStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const isSupported =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setStatus('idle');
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported) {
      setStatus('unsupported');
      setMessage('Voice search is unavailable on this runtime. Type to search instead.');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setStatus('unsupported');
      setMessage('Voice recognition is unavailable. Type to search instead.');
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
        if (transcript) {
          onTranscript(transcript);
          setMessage(null);
        }
        setStatus('idle');
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setStatus('denied');
          setMessage('Microphone permission denied. Please type your search query.');
        } else {
          setStatus('error');
          setMessage('Could not capture voice input. Type to search instead.');
        }
      };

      recognition.onend = () => {
        setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
      };

      recognitionRef.current = recognition;
      setMessage('Listening...');
      setStatus('listening');
      recognition.start();
    } catch {
      setStatus('error');
      setMessage('Voice search failed to start. Type to search instead.');
    }
  }, [isSupported, onTranscript]);

  return {
    isSupported,
    status,
    message,
    startListening,
    stopListening,
    clearMessage: () => setMessage(null),
  };
}
