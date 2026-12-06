import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../services/api';
import type { ExamAnalysis, QuestionAnalysis } from '../types';

export function ExamResult() {
  const { id } = useParams<{ id: string }>();
  const [analysis, setAnalysis] = useState<ExamAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered' | 'marked'>('all');

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        const data = await api.getExamAnalysis(parseInt(id!));
        setAnalysis(data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to load exam results');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalysis();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-coral border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card-white p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  const filteredQuestions = analysis.question_analysis.filter(q => {
    if (filter === 'all') return true;
    if (filter === 'correct') return q.is_correct === true;
    if (filter === 'incorrect') return q.is_correct === false && q.selected_options.length > 0;
    if (filter === 'unanswered') return q.selected_options.length === 0;
    if (filter === 'marked') return false; // Would need marked data from API
    return true;
  });

  const stats = [
    { label: 'Total Score', value: `${analysis.total_score.toFixed(1)} / ${analysis.max_score.toFixed(1)}` },
    { label: 'Percentage', value: `${analysis.percentage.toFixed(1)}%` },
    { label: 'Correct', value: analysis.correct_count },
    { label: 'Incorrect', value: analysis.incorrect_count },
    { label: 'Unanswered', value: analysis.unanswered_count },
    { label: 'Accuracy', value: `${analysis.accuracy.toFixed(1)}%` },
    { label: 'Time Taken', value: formatTime(analysis.time_taken_seconds) },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">{analysis.exam_title}</h1>
          <p className="text-muted-gray">Exam completed on {new Date().toLocaleDateString()}</p>
        </div>
        <Link to="/history" className="btn-outline">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to History
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {stats.map((stat, index) => (
          <div key={index} className="card-white text-center">
            <p className="text-sm text-muted-gray">{stat.label}</p>
            <p className="text-2xl font-bold text-charcoal mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="card-white">
        <div className="flex flex-wrap gap-2 mb-6">
          {(['all', 'correct', 'incorrect', 'unanswered'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-navy text-white'
                  : 'bg-light-gray text-charcoal hover:bg-gray-200'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              <span className="ml-2 px-2 py-0.5 bg-white/50 rounded-full text-xs">
                {getFilterCount(f)}
              </span>
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q, index) => (
            <QuestionResultCard key={q.question_id} question={q} index={index} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Time Spent per Question">
          <ResponsiveContainer width="100%" height="300">
            <BarChart data={analysis.question_analysis.map((q, i) => ({
              question: `Q${i + 1}`,
              time: q.time_spent_seconds,
              status: q.is_correct === true ? 'correct' : q.is_correct === false ? 'incorrect' : 'unanswered'
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="question" stroke="#8A8A8A" fontSize={12} />
              <YAxis stroke="#8A8A8A" fontSize={12} />
              <Tooltip formatter={(value: number) => [`${value}s`, 'Time']} />
              <Bar dataKey="time" fill="#061744" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Question Status Distribution">
          <ResponsiveContainer width="100%" height="300">
            <PieChart>
              <Pie
                data={[
                  { name: 'Correct', value: analysis.correct_count, fill: '#22c55e' },
                  { name: 'Incorrect', value: analysis.incorrect_count, fill: '#ef4444' },
                  { name: 'Unanswered', value: analysis.unanswered_count, fill: '#9ca3af' },
                ]}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {['#22c55e', '#ef4444', '#9ca3af'].map((color, index) => (
                  <Cell key={`cell-${index}`} fill={color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function QuestionResultCard({ question, index: _index }: { question: QuestionAnalysis; index: number }) {
  const getStatusColor = () => {
    if (question.is_correct === true) return 'bg-green-100 text-green-800 border-green-200';
    if (question.is_correct === false) return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getStatusLabel = () => {
    if (question.is_correct === true) return 'Correct';
    if (question.is_correct === false) return 'Incorrect';
    return 'Unanswered';
  };

  return (
    <div className={`border rounded-xl p-4 ${getStatusColor().replace('bg-', 'border-').replace('text-', '')} bg-white`}>
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-sm font-medium text-charcoal">Question {question.question_number}</span>
            <span className={`status-badge ${getStatusColor()}`}>{getStatusLabel()}</span>
            {question.topic && (
              <span className="text-xs text-muted-gray px-2 py-1 bg-light-gray rounded">{question.topic}</span>
            )}
          </div>
          <p className="text-charcoal">{question.question_text}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-gray">Marks: {question.marks_obtained.toFixed(1)}</p>
          <p className="text-sm text-muted-gray">Time: {formatTime(question.time_spent_seconds)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
        <div className="bg-light-gray rounded-lg p-3">
          <p className="text-xs text-muted-gray">Your Answer</p>
          <p className="font-medium text-charcoal">
            {question.selected_options.length > 0
              ? question.options.filter(o => question.selected_options.includes(o.id)).map(o => o.option_text).join(', ')
              : 'Not answered'}
          </p>
        </div>
        <div className="bg-light-gray rounded-lg p-3">
          <p className="text-xs text-muted-gray">Correct Answer</p>
          <p className="font-medium text-green-800">
            {question.options.filter(o => question.correct_options.includes(o.id)).map(o => o.option_text).join(', ')}
          </p>
        </div>
        <div className="bg-light-gray rounded-lg p-3">
          <p className="text-xs text-muted-gray">Difficulty</p>
          <p className="font-medium text-charcoal capitalize">{question.difficulty}</p>
        </div>
      </div>

      {question.explanation && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <p className="text-sm font-medium text-blue-800 mb-1">Explanation</p>
          <p className="text-sm text-blue-700">{question.explanation}</p>
        </div>
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card-white">
      <h3 className="text-lg font-semibold text-charcoal mb-4">{title}</h3>
      {children}
    </div>
  );
}

function getFilterCount(_filter: string) {
  // This would need access to analysis, simplified for now
  return 0;
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m ${secs}s`;
  }
  return `${mins}m ${secs}s`;
}