import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useExamTimer } from '../hooks/useExamTimer';
import { useQuestionTimeTracker } from '../hooks/useQuestionTimeTracker';
import { useAutoSubmit } from '../hooks/useAutoSubmit';
import type { AnswerSubmit } from '../types';

interface ExamQuestion {
  id: number;
  question_text: string;
  question_type: 'single_select' | 'multiple_select';
  explanation: string | null;
  marks: number;
  negative_marks: number;
  options: {
    id: number;
    option_text: string;
    option_order: number;
  }[];
}

interface ExamData {
  attempt_id: number;
  exam: {
    id: number;
    title: string;
    duration_minutes: number;
    marks_per_question: number;
    negative_marking: number;
  };
  time_remaining_seconds: number;
  questions: ExamQuestion[];
}

export function ExamInterface() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const [examData, setExamData] = useState<ExamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [markedQuestions, setMarkedQuestions] = useState<Set<number>>(new Set());
  const [visitedQuestions, setVisitedQuestions] = useState<Set<number>>(new Set());
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [examCompleted, setExamCompleted] = useState(false);

  const currentQuestion = examData?.questions[currentQuestionIndex];
  const answeredCount = Object.keys(answers).filter(qId => answers[parseInt(qId)].length > 0).length;
  const markedCount = markedQuestions.size;
  const unansweredCount = examData ? examData.questions.length - answeredCount : 0;

  const saveAnswersToServerCb = useCallback(async () => {
    if (!examData) return;
    
    const answerList: AnswerSubmit[] = Object.entries(answers).map(([qId, opts]) => ({
      question_id: parseInt(qId),
      selected_options: opts,
    }));
    
    try {
      await api.saveAnswers(examData.attempt_id, answerList);
    } catch (err) {
      console.error('Failed to save answers:', err);
    }
  }, [examData, answers]);

  const questionTracker = useQuestionTimeTracker(parseInt(id!));

  const saveQuestionTimesToServerCb = useCallback(async () => {
    await questionTracker.flushPendingUpdates();
  }, [questionTracker]);

  const handleTimeExpiredCb = useCallback(async () => {
    setExamCompleted(true);
  }, []);

  const handleAutoSubmitCb = useCallback(async (_reason: string) => {
    setExamCompleted(true);
  }, []);

  const timer = useExamTimer({
    attemptId: parseInt(id!),
    initialTimeRemaining: examData?.time_remaining_seconds || 0,
    onTimeExpired: handleTimeExpiredCb,
    onWarning5Min: () => console.warn('5 minutes remaining'),
    onWarning1Min: () => console.warn('1 minute remaining'),
  });

  useAutoSubmit({
    attemptId: parseInt(id!),
    isExamActive: !examCompleted,
    onAutoSubmit: handleAutoSubmitCb,
    saveAnswers: saveAnswersToServerCb,
    saveQuestionTimes: saveQuestionTimesToServerCb,
  });

  // When exam is marked completed, do the final submit
  useEffect(() => {
    if (!examCompleted || !examData) return;
    const doSubmit = async () => {
      timer.stop();
      await saveAnswersToServerCb();
      await saveQuestionTimesToServerCb();
      try {
        await api.submitExam(examData.attempt_id);
        navigate(`/exam/${examData.attempt_id}/result`);
      } catch (err) {
        console.error('Submit failed:', err);
      }
    };
    doSubmit();
  }, [examCompleted]);

  useEffect(() => {
    const fetchExam = async () => {
      try {
        const data = await api.startExamAttempt(parseInt(id!));
        setExamData(data);
        timer.reset(data.time_remaining_seconds);
        timer.start();
      } catch (err: any) {
        const detail = err.response?.data?.detail;
        setError(typeof detail === 'string' ? detail : 'Failed to load exam');
      } finally {
        setLoading(false);
      }
    };
    fetchExam();
  }, [id]);

  useEffect(() => {
    if (currentQuestion) {
      setVisitedQuestions(prev => new Set(prev).add(currentQuestion.id));
      questionTracker.startTracking(currentQuestion.id);
    }
    
    return () => {
      questionTracker.stopTracking();
    };
  }, [currentQuestionIndex, currentQuestion]);

  const handleAnswerChange = (optionId: number) => {
    if (!currentQuestion) return;
    
    setAnswers(prev => {
      const newAnswers = { ...prev };
      if (currentQuestion.question_type === 'single_select') {
        newAnswers[currentQuestion.id] = [optionId];
      } else {
        const current = newAnswers[currentQuestion.id] || [];
        if (current.includes(optionId)) {
          newAnswers[currentQuestion.id] = current.filter(id => id !== optionId);
        } else {
          newAnswers[currentQuestion.id] = [...current, optionId];
        }
      }
      return newAnswers;
    });
  };

  const handleClearAnswer = () => {
    if (!currentQuestion) return;
    setAnswers(prev => {
      const newAnswers = { ...prev };
      delete newAnswers[currentQuestion.id];
      return newAnswers;
    });
  };

  const handleMarkForReview = () => {
    if (!currentQuestion) return;
    setMarkedQuestions(prev => {
      const newMarked = new Set(prev);
      if (newMarked.has(currentQuestion.id)) {
        newMarked.delete(currentQuestion.id);
      } else {
        newMarked.add(currentQuestion.id);
      }
      return newMarked;
    });
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < (examData?.questions.length || 0) - 1) {
      questionTracker.stopTracking();
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      questionTracker.stopTracking();
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleQuestionJump = (index: number) => {
    questionTracker.stopTracking();
    setCurrentQuestionIndex(index);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await saveAnswersToServerCb();
      await saveQuestionTimesToServerCb();
      await api.submitExam(examData!.attempt_id);
      navigate(`/exam/${examData!.attempt_id}/result`);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to submit exam');
    } finally {
      setSubmitting(false);
      setShowSubmitModal(false);
    }
  };

  const getQuestionStatus = (index: number) => {
    if (!examData) return 'not-visited';
    const question = examData.questions[index];
    const answered = answers[question.id]?.length > 0;
    const marked = markedQuestions.has(question.id);
    const visited = visitedQuestions.has(question.id);
    
    if (answered && marked) return 'answered-marked';
    if (answered) return 'answered';
    if (marked) return 'marked';
    if (visited) return 'visited';
    return 'not-visited';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-coral border-t-transparent"></div>
      </div>
    );
  }

  if (error && !examData) {
    return (
      <div className="card-white p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!examData || examCompleted) return null;

  const totalQuestions = examData.questions.length;
  const progress = ((currentQuestionIndex + 1) / totalQuestions) * 100;

  return (
    <div className="h-screen flex flex-col">
      <header className="bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-charcoal truncate">{examData.exam.title}</h1>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-lg bg-light-gray">
              <span className="text-sm text-charcoal">Q</span>
              <span className="text-sm font-medium text-charcoal">{currentQuestionIndex + 1}</span>
              <span className="text-muted-gray">/</span>
              <span className="text-sm text-muted-gray">{totalQuestions}</span>
            </div>
          </div>
          
          <div className={`flex items-center gap-4 ${timer.isDanger ? 'timer-danger' : timer.isWarning ? 'timer-warning' : ''}`}>
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-navy text-white">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="font-mono text-lg font-bold tabular-nums">{timer.formattedTime}</span>
            </div>
            
            <div className="hidden sm:flex items-center gap-4 text-sm text-muted-gray">
              <span>Answered: <span className="text-charcoal font-medium">{answeredCount}</span></span>
              <span>Marked: <span className="text-charcoal font-medium">{markedCount}</span></span>
              <span>Remaining: <span className="text-charcoal font-medium">{unansweredCount}</span></span>
            </div>
          </div>
        </div>
        
        <div className="max-w-7xl mx-auto mt-3 h-2 bg-light-gray rounded-full overflow-hidden">
          <div
            className="h-full bg-coral transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      <main className="flex-1 overflow-auto p-4 lg:p-6">
        <div className="max-w-4xl mx-auto">
          {currentQuestion && (
            <div className="card-white mb-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm text-muted-gray">
                  Question {currentQuestionIndex + 1} of {totalQuestions}
                </span>
                <span className="text-sm font-medium text-charcoal">
                  {currentQuestion.marks} marks
                </span>
              </div>
              
              <p className="text-lg text-charcoal mb-6">{currentQuestion.question_text}</p>
              
              <div className="space-y-3">
                {currentQuestion.options.map((option) => (
                  <label
                    key={option.id}
                    className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                      answers[currentQuestion.id]?.includes(option.id)
                        ? 'border-coral bg-coral/5'
                        : 'border-gray-200 hover:border-coral/50 hover:bg-coral/5'
                    }`}
                  >
                    <input
                      type={currentQuestion.question_type === 'single_select' ? 'radio' : 'checkbox'}
                      name={`question-${currentQuestion.id}`}
                      checked={answers[currentQuestion.id]?.includes(option.id)}
                      onChange={() => handleAnswerChange(option.id)}
                      className="w-5 h-5 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
                    />
                    <span className="text-charcoal">{option.option_text}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <button
              onClick={handlePrevQuestion}
              disabled={currentQuestionIndex === 0}
              className="btn-outline disabled:opacity-50"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Previous
            </button>

            <div className="flex-1 flex justify-center">
              <div className="flex items-center gap-2 flex-wrap">
                {examData.questions.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => handleQuestionJump(index)}
                    className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                      getQuestionStatus(index) === 'answered' ? 'bg-green-100 text-green-800' :
                      getQuestionStatus(index) === 'marked' ? 'bg-yellow-100 text-yellow-800' :
                      getQuestionStatus(index) === 'answered-marked' ? 'bg-green-100 text-green-800 border-2 border-yellow-500' :
                      getQuestionStatus(index) === 'visited' ? 'bg-gray-100 text-gray-600' :
                      'bg-white text-gray-400 border border-gray-200'
                    } ${index === currentQuestionIndex ? 'ring-2 ring-coral' : ''}`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleClearAnswer}
                disabled={!currentQuestion || !answers[currentQuestion.id]?.length}
                className="btn-outline disabled:opacity-50 text-sm"
              >
                Clear
              </button>
              <button
                onClick={handleMarkForReview}
                className={`btn-outline ${currentQuestion && markedQuestions.has(currentQuestion.id) ? 'bg-yellow-100 text-yellow-800 border-yellow-300' : ''}`}
              >
                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
                Mark
              </button>
              <button
                onClick={handleNextQuestion}
                disabled={currentQuestionIndex === totalQuestions - 1}
                className="btn-primary"
              >
                Next
                <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-gray-200 px-4 py-3 sticky bottom-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm text-muted-gray">
            <span>Answered: <span className="text-charcoal font-medium">{answeredCount}</span></span>
            <span>Marked: <span className="text-charcoal font-medium">{markedCount}</span></span>
            <span>Remaining: <span className="text-charcoal font-medium">{unansweredCount}</span></span>
          </div>
          <button
            onClick={() => setShowSubmitModal(true)}
            className="btn-danger"
            disabled={submitting}
          >
            Submit Exam
          </button>
        </div>
      </footer>

      {showSubmitModal && (
        <SubmitConfirmModal
          isOpen={showSubmitModal}
          onClose={() => setShowSubmitModal(false)}
          onConfirm={handleSubmit}
          loading={submitting}
          answeredCount={answeredCount}
          unansweredCount={unansweredCount}
          markedCount={markedCount}
          totalQuestions={totalQuestions}
        />
      )}
    </div>
  );
}

function SubmitConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  loading,
  answeredCount,
  unansweredCount,
  markedCount,
  totalQuestions,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
  answeredCount: number;
  unansweredCount: number;
  markedCount: number;
  totalQuestions: number;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-charcoal mb-4">Submit Exam?</h2>
        
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-green-800">{answeredCount}</p>
            <p className="text-sm text-green-700">Answered</p>
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-gray-800">{unansweredCount}</p>
            <p className="text-sm text-gray-700">Unanswered</p>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-yellow-800">{markedCount}</p>
            <p className="text-sm text-yellow-700">Marked</p>
          </div>
        </div>

        <p className="text-sm text-muted-gray mb-6">
          Total: {totalQuestions} questions. Once submitted, you cannot change your answers.
        </p>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="btn-outline flex-1"
            disabled={loading}
          >
            Return to Exam
          </button>
          <button
            onClick={onConfirm}
            className="btn-danger flex-1"
            disabled={loading}
          >
            {loading ? 'Submitting...' : 'Confirm Submit'}
          </button>
        </div>
      </div>
    </div>
  );
}