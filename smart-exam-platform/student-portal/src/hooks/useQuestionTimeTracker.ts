import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';

export function useQuestionTimeTracker(attemptId: number) {
  const [questionTimes, setQuestionTimes] = useState<Record<number, number>>({});
  const activeQuestionRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingUpdatesRef = useRef<Record<number, number>>({});

  const startTracking = useCallback((questionId: number) => {
    if (activeQuestionRef.current === questionId) return;
    
    stopTracking();
    
    activeQuestionRef.current = questionId;
    startTimeRef.current = Date.now();
    
    intervalRef.current = setInterval(() => {
      if (activeQuestionRef.current && startTimeRef.current) {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setQuestionTimes(prev => ({
          ...prev,
          [activeQuestionRef.current!]: (prev[activeQuestionRef.current!] || 0) + elapsed
        }));
        startTimeRef.current = Date.now();
      }
    }, 1000);
  }, []);

  const stopTracking = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    if (activeQuestionRef.current && startTimeRef.current) {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const questionId = activeQuestionRef.current;
      
      pendingUpdatesRef.current[questionId] = 
        (pendingUpdatesRef.current[questionId] || 0) + elapsed;
      
      setQuestionTimes(prev => ({
        ...prev,
        [questionId]: (prev[questionId] || 0) + elapsed
      }));
    }
    
    activeQuestionRef.current = null;
    startTimeRef.current = null;
  }, []);

  const flushPendingUpdates = useCallback(async () => {
    const updates = { ...pendingUpdatesRef.current };
    pendingUpdatesRef.current = {};
    
    for (const [questionId, timeSpent] of Object.entries(updates)) {
      if (timeSpent > 0) {
        try {
          await api.updateQuestionTime(attemptId, parseInt(questionId), timeSpent);
        } catch (error) {
          console.error('Failed to save question time:', error);
          pendingUpdatesRef.current[parseInt(questionId)] = 
            (pendingUpdatesRef.current[parseInt(questionId)] || 0) + timeSpent;
        }
      }
    }
  }, [attemptId]);

  const getTimeSpent = useCallback((questionId: number) => {
    return questionTimes[questionId] || 0;
  }, [questionTimes]);

  const formatTime = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  useEffect(() => {
    const flushInterval = setInterval(flushPendingUpdates, 10000);
    return () => {
      clearInterval(flushInterval);
      stopTracking();
      flushPendingUpdates();
    };
  }, [flushPendingUpdates, stopTracking]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      stopTracking();
      flushPendingUpdates();
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [stopTracking, flushPendingUpdates]);

  return {
    questionTimes,
    startTracking,
    stopTracking,
    getTimeSpent,
    formatTime,
    flushPendingUpdates,
    activeQuestionId: activeQuestionRef.current,
  };
}