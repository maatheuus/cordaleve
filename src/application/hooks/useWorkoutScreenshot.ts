import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ThemeMode } from '../../domain/settings/AppSettings';
import { WorkoutSession } from '../../domain/workout/entities/WorkoutSession';
import {
  buildWorkoutCaptureFilename,
  buildWorkoutCaptureViewModel,
  CaptureAspectRatio,
} from '../../domain/workout/value-objects/WorkoutCaptureSpec';
import { renderWorkoutCardBlob } from '../../infrastructure/export/workoutCanvasRenderer';
import {
  canCopyImageToClipboard,
  canNativeShareImage,
  copyWorkoutImageBlob,
  downloadWorkoutImageBlob,
  shareWorkoutImageBlob,
} from '../../infrastructure/export/workoutImageShareAdapter';

export type ScreenshotFeedback = 'idle' | 'downloaded' | 'copied' | 'shared' | 'error';

interface UseWorkoutScreenshotOptions {
  open: boolean;
  session: WorkoutSession;
  draftNote: string;
  aspectRatio: CaptureAspectRatio;
  cardTheme: ThemeMode;
  estimatedKcal: number | null;
  hasPersonalRecord: boolean;
}

export function useWorkoutScreenshot({
  open,
  session,
  draftNote,
  aspectRatio,
  cardTheme,
  estimatedKcal,
  hasPersonalRecord,
}: UseWorkoutScreenshotOptions) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [feedback, setFeedback] = useState<ScreenshotFeedback>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const blobRef = useRef<Blob | null>(null);
  const feedbackTimerRef = useRef<number>(0);

  const canShare = useMemo(() => canNativeShareImage(), []);
  const canCopy = useMemo(() => canCopyImageToClipboard(), []);

  const flashFeedback = useCallback((next: ScreenshotFeedback, errMsg?: string) => {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setFeedback(next);
    setErrorMessage(errMsg ?? null);
    if (next !== 'error') {
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback('idle');
      }, 2400);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let generatedUrl: string | null = null;
    setIsRendering(true);
    setErrorMessage(null);

    const generate = async () => {
      try {
        const vm = buildWorkoutCaptureViewModel(session, draftNote, {
          estimatedKcal,
          hasPersonalRecord,
        });
        const blob = await renderWorkoutCardBlob(vm, {
          aspectRatio,
          theme: cardTheme,
        });
        if (cancelled) return;
        blobRef.current = blob;
        generatedUrl = URL.createObjectURL(blob);
        setPreviewUrl(generatedUrl);
      } catch (err) {
        if (cancelled) return;
        flashFeedback(
          'error',
          err instanceof Error ? err.message : 'Não foi possível gerar a captura.'
        );
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    void generate();

    return () => {
      cancelled = true;
      if (generatedUrl) {
        URL.revokeObjectURL(generatedUrl);
      }
    };
  }, [aspectRatio, cardTheme, draftNote, estimatedKcal, flashFeedback, hasPersonalRecord, open, session]);

  const filename = useMemo(
    () => buildWorkoutCaptureFilename(session.startedAt, aspectRatio),
    [aspectRatio, session.startedAt]
  );

  const handleDownload = useCallback(() => {
    if (!blobRef.current) return;
    downloadWorkoutImageBlob(blobRef.current, filename);
    flashFeedback('downloaded');
  }, [filename, flashFeedback]);

  const handleCopyImage = useCallback(async () => {
    if (!blobRef.current) return;
    try {
      await copyWorkoutImageBlob(blobRef.current);
      flashFeedback('copied');
    } catch {
      flashFeedback('error', 'Não foi possível copiar a imagem neste navegador. Use Baixar PNG.');
    }
  }, [flashFeedback]);

  const handleShareImage = useCallback(async () => {
    if (!blobRef.current) return;
    try {
      const outcome = await shareWorkoutImageBlob(
        blobRef.current,
        filename,
        'Treino no CordaLeve'
      );
      if (outcome === 'shared') {
        flashFeedback('shared');
      }
    } catch {
      flashFeedback('error', 'Falha ao abrir o compartilhamento. Use Baixar PNG.');
    }
  }, [filename, flashFeedback]);

  return {
    previewUrl,
    isRendering,
    feedback,
    errorMessage,
    canShare,
    canCopy,
    handleDownload,
    handleCopyImage,
    handleShareImage,
  };
}
