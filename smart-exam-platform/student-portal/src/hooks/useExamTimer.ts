import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';

interface UseExamTimerOptions {
  attemptId: number;
  initialTimeRemaining: number;
  onTimeExpired: () => void;
  onWarning5Min?: () => void;
  onWarning1Min?: () => void;
}

export function useExamTimer({
  attemptId,
  initialTimeRemaining,
  onTimeExpired,
  onWarning5Min,
  onWarning1Min,
}: UseExamTimerOptions) {
  const [timeRemaining, setTimeRemaining] = useState(initialTimeRemaining);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSyncedRef = useRef(Date.now());
  const warning5MinTriggered = useRef(false);
  const warning1MinTriggered = useRef(false);

  const syncWithServer = useCallback(async () => {
    try {
      const attempt = await api.getExamAttempt(attemptId);
      if (attempt.time_remaining_seconds !== undefined && attempt.time_remaining_seconds !== null) {
        setTimeRemaining(attempt.time_remaining_seconds);
        lastSyncedRef.current = Date.now();
      }
    } catch (error) {
      console.error('Failed to sync timer with server:', error);
    }
  }, [attemptId]);

  const saveTimeToServer = useCallback(async (_time: number) => {
    try {
      await api.updateQuestionTime(attemptId, 0, 0); // This will update exam time via the backend
    } catch (error) {
      console.error('Failed to save time to server:', error);
    }
  }, [attemptId]);

  const tick = useCallback(() => {
    setTimeRemaining((prev) => {
      const newTime = prev - 1;
      
      if (newTime <= 0) {
        stop();
        onTimeExpired();
        return 0;
      }
      
      if (newTime === 300 && !warning5MinTriggered.current) {
        warning5MinTriggered.current = true;
        onWarning5Min?.();
      }
      
      if (newTime === 60 && !warning1MinTriggered.current) {
        warning1MinTriggered.current = true;
        onWarning1Min?.();
      }
      
      if (Date.now() - lastSyncedRef.current > 30000) {
        saveTimeToServer(newTime);
      }
      
      return newTime;
    });
  }, [onTimeExpired, onWarning5Min, onWarning1Min, saveTimeToServer]);

  const start = useCallback(() => {
    if (!isRunning && timeRemaining > 0) {
      setIsRunning(true);
      intervalRef.current = setInterval(tick, 1000);
    }
  }, [isRunning, timeRemaining, tick]);

  const stop = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const pause = useCallback(() => {
    stop();
  }, [stop]);

  const resume = useCallback(() => {
    start();
  }, [start]);

  const reset = useCallback((newTime: number) => {
    stop();
    setTimeRemaining(newTime);
    warning5MinTriggered.current = false;
    warning1MinTriggered.current = false;
    lastSyncedRef.current = Date.now();
  }, [stop]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(tick, 1000);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, tick]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        pause();
      } else {
        syncWithServer();
        resume();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pause, resume, syncWithServer]);

  const formatTime = useCallback((seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }, []);

  return {
    timeRemaining,
    isRunning,
    start,
    stop,
    pause,
    resume,
    reset,
    syncWithServer,
    formatTime,
    formattedTime: formatTime(timeRemaining),
    isWarning: timeRemaining <= 300,
    isDanger: timeRemaining <= 60,
  };
}