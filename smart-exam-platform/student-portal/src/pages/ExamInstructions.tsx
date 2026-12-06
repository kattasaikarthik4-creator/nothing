import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { ExamInstructions } from '../types';

export function ExamInstructions() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [instructions, setInstructions] = useState<ExamInstructions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    const fetchInstructions = async () => {
      try {
        const data = await api.getExamInstructions(parseInt(id!));
        setInstructions(data);
      } catch (err: any) {
        const detail = err.response?.data?.detail;
        setError(typeof detail === 'string' ? detail : 'Failed to load exam instructions');
      } finally {
        setLoading(false);
      }
    };
    fetchInstructions();
  }, [id]);

  const handleStartExam = async () => {
    if (!confirmed) return;
    
    setStarting(true);
    try {
      const response = await api.startExamAttempt(parseInt(id!));
      navigate(`/exam/${response.attempt_id}`);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to start exam');
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-coral border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card-white">
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!instructions) return null;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="card-white mb-6">
        <div className="border-b border-gray-100 pb-4 mb-4">
          <h1 className="text-2xl font-bold text-charcoal">{instructions.exam_title}</h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <InfoItem label="Questions" value={instructions.total_questions} />
          <InfoItem label="Duration" value={`${instructions.duration_minutes} minutes`} />
          <InfoItem label="Total Marks" value={instructions.total_marks} />
          <InfoItem label="Negative Marking" value={instructions.negative_marking} />
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold text-charcoal mb-3">Instructions</h3>
          <div className="prose text-muted-gray bg-light-gray p-4 rounded-lg">
            <p>{instructions.instructions}</p>
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold text-charcoal mb-3">Marking Scheme</h3>
          <div className="grid grid-cols-3 gap-4">
            <MarkingItem label="Correct Answer" value={`+${instructions.marking_scheme.correct_answer}`} color="green" />
            <MarkingItem label="Incorrect Answer" value={`${instructions.marking_scheme.incorrect_answer}`} color="red" />
            <MarkingItem label="Unanswered" value={`${instructions.marking_scheme.unanswered}`} color="gray" />
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4 mb-6">
          <h3 className="text-lg font-semibold text-charcoal mb-3">Important Security Notice</h3>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div className="text-sm text-amber-800">
                <p className="font-medium mb-1">IMPORTANT: Auto-Submission on Tab Switch</p>
                <p>
                  Once you start the examination, switching to another browser tab or leaving the examination page 
                  will automatically submit your examination. Please remain on this page until you finish.
                </p>
              </div>
            </div>
          </div>
        </div>

        <label className="flex items-start gap-3 cursor-pointer mb-6">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="w-4 h-4 mt-0.5 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
            required
          />
          <div className="text-sm text-charcoal">
            I understand and acknowledge the auto-submission policy. I confirm that I will not switch tabs 
            or leave the exam page once started.
          </div>
        </label>

        <button
          onClick={handleStartExam}
          disabled={!confirmed || starting}
          className="btn-primary w-full disabled:opacity-50 py-4 text-lg"
        >
          {starting ? 'Starting Exam...' : 'Start Examination'}
        </button>
      </div>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-light-gray rounded-xl p-4 text-center">
      <p className="text-xs text-muted-gray uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-charcoal mt-1">{value}</p>
    </div>
  );
}

function MarkingItem({ label, value, color }: { label: string; value: string; color: 'green' | 'red' | 'gray' }) {
  const colors = {
    green: 'bg-green-100 text-green-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className={`p-4 rounded-xl text-center ${colors[color]}`}>
      <p className="text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}