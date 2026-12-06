import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { ExamAttemptResponse, ExamListResponse } from '../types';

export function Results() {
  const [exams, setExams] = useState<ExamListResponse[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<ExamAttemptResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const data = await api.getExams();
      setExams(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  const fetchAttempts = async (examId: number) => {
    setAttemptsLoading(true);
    try {
      const data = await api.getExamAttempts(examId);
      setAttempts(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load attempts');
    } finally {
      setAttemptsLoading(false);
    }
  };

  const handleExamChange = (examId: number) => {
    setSelectedExamId(examId);
    fetchAttempts(examId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-coral border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal">Results / Attempts</h1>
        <p className="text-muted-gray mt-1">View student examination attempts and results</p>
      </div>

      <div className="card-white p-4">
        <label className="block text-sm font-medium text-charcoal mb-2">Select Exam</label>
        <select
          value={selectedExamId || ''}
          onChange={(e) => handleExamChange(parseInt(e.target.value))}
          className="input-field w-full md:w-1/2"
        >
          <option value="">Select an exam...</option>
          {exams.map((exam) => (
            <option key={exam.id} value={exam.id.toString()}>
              {exam.title} ({exam.subject_name}) - {exam.availability}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {selectedExamId && (
        <div className="card-white">
          {attemptsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-coral border-t-transparent"></div>
            </div>
          ) : attempts.length === 0 ? (
            <div className="p-12 text-center">
              <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <h3 className="text-lg font-medium text-charcoal mb-2">No Attempts</h3>
              <p className="text-muted-gray">No students have attempted this exam yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-muted-gray border-b border-gray-100 bg-gray-50">
                    <th className="p-4 font-medium">Student</th>
                    <th className="p-4 font-medium">Status</th>
                    <th className="p-4 font-medium">Score</th>
                    <th className="p-4 font-medium">Percentage</th>
                    <th className="p-4 font-medium">Accuracy</th>
                    <th className="p-4 font-medium">Time Taken</th>
                    <th className="p-4 font-medium">Started</th>
                    <th className="p-4 font-medium">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="p-4 font-medium text-charcoal">
                        {attempt.student?.full_name || `Student ${attempt.student_id}`}
                      </td>
                      <td className="p-4">
                        <span className={`status-badge ${
                          attempt.status === 'submitted' ? 'bg-green-100 text-green-800' :
                          attempt.status === 'auto_submitted' ? 'bg-yellow-100 text-yellow-800' :
                          attempt.status === 'time_expired' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {attempt.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="p-4 text-charcoal">{attempt.total_score.toFixed(1)}</td>
                      <td className="p-4 font-medium text-coral">{attempt.percentage.toFixed(1)}%</td>
                      <td className="p-4 text-charcoal">{attempt.accuracy.toFixed(1)}%</td>
                      <td className="p-4 text-muted-gray">
                        {attempt.time_remaining_seconds !== null && attempt.time_remaining_seconds !== undefined
                          ? `${Math.floor((attempt.exam?.duration_minutes * 60 || 0 - attempt.time_remaining_seconds) / 60)}m`
                          : '-'
                        }
                      </td>
                      <td className="p-4 text-muted-gray">
                        {attempt.started_at ? new Date(attempt.started_at).toLocaleString() : '-'}
                      </td>
                      <td className="p-4 text-muted-gray">
                        {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}