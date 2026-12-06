import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../services/api';
import type { PerformanceDashboard, TopicPerformance } from '../types';

export function Dashboard() {
  const [dashboard, setDashboard] = useState<PerformanceDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const data = await api.getPerformanceDashboard();
        setDashboard(data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-coral border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-red-700">
        {error}
      </div>
    );
  }

  if (!dashboard) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Dashboard</h1>
          <p className="text-muted-gray mt-1">Welcome back! Here's your performance overview.</p>
        </div>
        <Link to="/exams" className="btn-primary">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Start New Exam
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Exams Completed"
          value={dashboard.overview.total_exams_completed}
          icon={<ExamIcon />}
        />
        <StatCard
          title="Overall Accuracy"
          value={`${dashboard.overview.overall_accuracy.toFixed(1)}%`}
          icon={<AccuracyIcon />}
        />
        <StatCard
          title="Avg Score"
          value={`${dashboard.overview.avg_exam_score.toFixed(1)}%`}
          icon={<ScoreIcon />}
        />
        <StatCard
          title="Total Time"
          value={`${Math.floor(dashboard.overview.total_exam_time / 3600)}h ${Math.floor((dashboard.overview.total_exam_time % 3600) / 60)}m`}
          icon={<TimeIcon />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Score Improvement" className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dashboard.score_improvement}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="date" tickFormatter={(date) => new Date(date).toLocaleDateString()} stroke="#8A8A8A" fontSize={12} />
              <YAxis stroke="#8A8A8A" fontSize={12} domain={[0, 100]} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="percentage"
                stroke="#F26345"
                strokeWidth={2}
                dot={{ fill: '#F26345', strokeWidth: 2 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Accuracy Trend" className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dashboard.accuracy_chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="date" tickFormatter={(date) => new Date(date).toLocaleDateString()} stroke="#8A8A8A" fontSize={12} />
              <YAxis stroke="#8A8A8A" fontSize={12} domain={[0, 100]} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="accuracy"
                stroke="#061744"
                strokeWidth={2}
                dot={{ fill: '#061744', strokeWidth: 2 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Subject Performance" className="lg:col-span-2">
          <div className="space-y-4">
            {dashboard.subject_performance.map((subject) => (
              <div key={subject.subject_id} className="p-4 bg-white rounded-lg border border-gray-100">
                <div className="flex justify-between items-center mb-2">
                  <h4 className="font-medium text-charcoal">{subject.subject_name}</h4>
                  <span className="font-bold text-coral">{subject.accuracy.toFixed(1)}%</span>
                </div>
                <div className="h-2 bg-light-gray rounded-full overflow-hidden">
                  <div
                    className="h-full bg-coral transition-all"
                    style={{ width: `${subject.accuracy}%` }}
                  />
                </div>
                <p className="text-xs text-muted-gray mt-1">
                  {subject.total_questions} questions • {subject.correct_answers} correct • {subject.incorrect_answers} incorrect
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Correct vs Incorrect">
          <ResponsiveContainer width="100%" height="200">
            <PieChart>
              <Pie
                data={[
                  { name: 'Correct', value: dashboard.overview.correct_answers || 0 },
                  { name: 'Incorrect', value: dashboard.overview.incorrect_answers || 0 },
                ]}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {[
                  { name: 'Correct', value: dashboard.overview.correct_answers || 0, fill: '#22c55e' },
                  { name: 'Incorrect', value: dashboard.overview.incorrect_answers || 0, fill: '#ef4444' },
                ].map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Strong Topics">
          <TopicList topics={dashboard.strong_topics} color="green" emptyMessage="No strong topics yet. Keep practicing!" />
        </Card>
        <Card title="Weak Topics">
          <TopicList topics={dashboard.weak_topics} color="red" emptyMessage="Great! No weak topics identified." />
        </Card>
      </div>

      <Card title="Recent Exam Results">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm text-muted-gray border-b border-gray-100">
                <th className="pb-3 font-medium">Exam</th>
                <th className="pb-3 font-medium">Subject</th>
                <th className="pb-3 font-medium">Date</th>
                <th className="pb-3 font-medium">Score</th>
                <th className="pb-3 font-medium">Accuracy</th>
                <th className="pb-3 font-medium">Time</th>
                <th className="pb-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {dashboard.overview.recent_results.map((result) => (
                <tr key={result.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-4 font-medium text-charcoal">{result.exam_title}</td>
                  <td className="py-4 text-muted-gray">{result.subject_name}</td>
                  <td className="py-4 text-muted-gray">{result.date ? new Date(result.date).toLocaleDateString() : '-'}</td>
                  <td className="py-4 font-medium text-coral">{result.percentage.toFixed(1)}%</td>
                  <td className="py-4 text-charcoal">{result.accuracy.toFixed(1)}%</td>
                  <td className="py-4 text-muted-gray">
                    {Math.floor((result.time_taken_seconds || 0) / 60)}m {(result.time_taken_seconds || 0) % 60}s
                  </td>
                  <td className="py-4">
                    <Link to={`/exam/${result.id}/result`} className="text-coral hover:underline text-sm">
                      View Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="card-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-gray">{title}</p>
          <p className="text-3xl font-bold text-charcoal mt-1">{value}</p>
        </div>
        <div className="p-3 bg-light-gray rounded-xl text-coral">
          {icon}
        </div>
      </div>
    </div>
  );
}

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card-white ${className || ''}`}>
      <h3 className="text-lg font-semibold text-charcoal mb-4">{title}</h3>
      {children}
    </div>
  );
}

function TopicList({ topics, color, emptyMessage }: { topics: TopicPerformance[]; color: 'green' | 'red'; emptyMessage: string }) {
  const colorClasses = {
    green: 'bg-green-100 text-green-800',
    red: 'bg-red-100 text-red-800',
  };

  if (!topics.length) {
    return <p className="text-muted-gray text-center py-8">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3">
      {topics.slice(0, 5).map((topic) => (
        <div key={topic.topic_id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-100">
          <div>
            <p className="font-medium text-charcoal">{topic.topic_name}</p>
            <p className="text-xs text-muted-gray">{topic.subject_name}</p>
          </div>
          <div className="text-right">
            <span className={`status-badge ${colorClasses[color]}`}>
              {topic.accuracy.toFixed(1)}%
            </span>
            <p className="text-xs text-muted-gray mt-1">{topic.questions_attempted} questions</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ExamIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>;
}

function AccuracyIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
}

function ScoreIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>;
}

function TimeIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}