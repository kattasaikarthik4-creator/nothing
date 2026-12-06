import { useEffect, useRef, useCallback } from 'react';

interface UseAutoSubmitOptions {
  attemptId: number;
  isExamActive: boolean;
  onAutoSubmit: (reason: string) => Promise<void>;
  saveAnswers: () => Promise<void>;
  saveQuestionTimes: () => Promise<void>;
}

export function useAutoSubmit({
  attemptId: _attemptId,
  isExamActive,
  onAutoSubmit,
  saveAnswers,
  saveQuestionTimes,
}: UseAutoSubmitOptions) {
  const submittedRef = useRef(false);
  const submittingRef = useRef(false);

  const handleVisibilityChange = useCallback(async () => {
    if (!isExamActive || submittedRef.current || submittingRef.current) return;
    
    if (document.hidden) {
      submittingRef.current = true;
      try {
        await saveAnswers();
        await saveQuestionTimes();
        await onAutoSubmit('tab_switch');
        submittedRef.current = true;
      } catch (error) {
        console.error('Auto-submit failed:', error);
        submittingRef.current = false;
      }
    }
  }, [isExamActive, onAutoSubmit, saveAnswers, saveQuestionTimes]);

  const handleBeforeUnload = useCallback(async (event: BeforeUnloadEvent) => {
    if (!isExamActive || submittedRef.current) return;
    
    event.preventDefault();
    event.returnValue = '';
    
    submittingRef.current = true;
    try {
      await saveAnswers();
      await saveQuestionTimes();
      await onAutoSubmit('page_unload');
      submittedRef.current = true;
    } catch (error) {
      console.error('Auto-submit on unload failed:', error);
    }
  }, [isExamActive, onAutoSubmit, saveAnswers, saveQuestionTimes]);

  const handlePageHide = useCallback(async () => {
    if (!isExamActive || submittedRef.current || submittingRef.current) return;
    
    submittingRef.current = true;
    try {
      await saveAnswers();
      await saveQuestionTimes();
      await onAutoSubmit('page_hide');
      submittedRef.current = true;
    } catch (error) {
      console.error('Auto-submit on page hide failed:', error);
    }
  }, [isExamActive, onAutoSubmit, saveAnswers, saveQuestionTimes]);

  useEffect(() => {
    if (!isExamActive) return;

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isExamActive, handleVisibilityChange, handleBeforeUnload, handlePageHide]);

  const resetSubmissionState = useCallback(() => {
    submittedRef.current = false;
    submittingRef.current = false;
  }, []);

  return { resetSubmissionState };
}