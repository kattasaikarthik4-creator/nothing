import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { api } from '../services/api';
import type { PerformanceDashboard, TopicPerformance } from '../types';

export function Analytics() {
  const [dashboard, setDashboard] = useState<PerformanceDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const data = await api.getPerformanceDashboard();
        setDashboard(data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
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
      <div className="card-white p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!dashboard) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal">Performance Analytics</h1>
        <p className="text-muted-gray mt-1">Detailed insights into your examination performance</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Exams Completed"
          value={dashboard.overview.total_exams_completed}
          icon={<ExamIcon />}
        />
        <StatCard
          title="Questions Attempted"
          value={dashboard.overview.total_questions_attempted}
          icon={<QuestionIcon />}
        />
        <StatCard
          title="Overall Accuracy"
          value={`${dashboard.overview.overall_accuracy.toFixed(1)}%`}
          icon={<AccuracyIcon />}
        />
        <StatCard
          title="Best Score"
          value={`${dashboard.overview.best_exam_score.toFixed(1)}%`}
          icon={<TrophyIcon />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Score Improvement Over Time" className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dashboard.score_improvement}>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F26345" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#F26345" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="date" tickFormatter={(date) => new Date(date).toLocaleDateString()} stroke="#8A8A8A" fontSize={11} />
              <YAxis stroke="#8A8A8A" fontSize={11} domain={[0, 100]} />
              <Tooltip formatter={(value: number) => [`${value.toFixed(1)}%`, 'Score']} />
              <Area
                type="monotone"
                dataKey="percentage"
                stroke="#F26345"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorScore)"
              />
              <Line
                type="monotone"
                dataKey="percentage"
                stroke="#F26345"
                strokeWidth={2}
                dot={{ fill: '#F26345', strokeWidth: 2 }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Accuracy Trend" className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dashboard.accuracy_chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="date" tickFormatter={(date) => new Date(date).toLocaleDateString()} stroke="#8A8A8A" fontSize={11} />
              <YAxis stroke="#8A8A8A" fontSize={11} domain={[0, 100]} />
              <Tooltip formatter={(value: number) => [`${value.toFixed(1)}%`, 'Accuracy']} />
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Subject-wise Performance">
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
                  {subject.avg_time > 0 && ` • Avg: ${Math.round(subject.avg_time)}s`}
                </p>
              </div>
            ))}
            {dashboard.subject_performance.length === 0 && (
              <p className="text-muted-gray text-center py-8">No subject data available yet</p>
            )}
          </div>
        </Card>

        <Card title="Correct vs Incorrect Answers">
          <ResponsiveContainer width="100%" height="300">
            <PieChart>
              <Pie
                data={[
                  { name: 'Correct', value: dashboard.overview.correct_answers || 0, fill: '#22c55e' },
                  { name: 'Incorrect', value: dashboard.overview.incorrect_answers || 0, fill: '#ef4444' },
                  { name: 'Unanswered', value: dashboard.overview.unanswered_questions || 0, fill: '#9ca3af' },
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
              <Tooltip formatter={(value: number) => [value, 'Questions']} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Time Spent per Exam">
          <ResponsiveContainer width="100%" height="300">
            <BarChart data={dashboard.time_spent_chart.map((d, i) => ({
              exam: `Exam ${i + 1}`,
              time: d.time_taken_seconds || 0,
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
              <XAxis dataKey="exam" stroke="#8A8A8A" fontSize={11} />
              <YAxis stroke="#8A8A8A" fontSize={11} />
              <Tooltip formatter={(value: number) => [`${Math.floor(value / 60)}m ${value % 60}s`, 'Time']} />
              <Bar dataKey="time" fill="#061744" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Weak Topics (Need Revision)">
          <TopicList topics={dashboard.weak_topics} color="red" emptyMessage="Excellent! No weak topics identified." />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Strong Topics">
          <TopicList topics={dashboard.strong_topics} color="green" emptyMessage="No strong topics yet. Keep practicing!" />
        </Card>
        <Card title="Time-Consuming Topics">
          <TopicList topics={dashboard.time_consuming_topics} color="orange" emptyMessage="No time-consuming topics." />
        </Card>
        <Card title="All Topic Performance">
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {dashboard.topic_performance.map((topic) => (
              <div key={topic.topic_id} className="p-3 bg-white rounded-lg border border-gray-100">
                <div className="flex justify-between items-start mb-1">
                  <div>
                    <p className="font-medium text-charcoal text-sm">{topic.topic_name}</p>
                    <p className="text-xs text-muted-gray">{topic.subject_name}</p>
                  </div>
                  <span className={`status-badge ${
                    topic.classification === 'strong' ? 'bg-green-100 text-green-800' :
                    topic.classification === 'weak' ? 'bg-red-100 text-red-800' :
                    topic.classification === 'time_consuming' ? 'bg-orange-100 text-orange-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {topic.classification}
                  </span>
                </div>
                <div className="flex gap-4 text-xs text-muted-gray">
                  <span>Accuracy: {topic.accuracy.toFixed(1)}%</span>
                  <span>Avg Time: {Math.round(topic.avg_time_per_question)}s</span>
                  <span>Q: {topic.questions_attempted}</span>
                </div>
              </div>
            ))}
            {dashboard.topic_performance.length === 0 && (
              <p className="text-muted-gray text-center py-8">No topic data available yet</p>
            )}
          </div>
        </Card>
      </div>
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

function TopicList({ topics, color, emptyMessage }: { topics: TopicPerformance[]; color: 'green' | 'red' | 'orange'; emptyMessage: string }) {
  const colorClasses = {
    green: 'bg-green-100 text-green-800',
    red: 'bg-red-100 text-red-800',
    orange: 'bg-orange-100 text-orange-800',
  };

  if (!topics.length) {
    return <p className="text-muted-gray text-center py-8">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3">
      {topics.slice(0, 8).map((topic) => (
        <div key={topic.topic_id} className="p-3 bg-white rounded-lg border border-gray-100">
          <div className="flex justify-between items-center mb-1">
            <p className="font-medium text-charcoal text-sm">{topic.topic_name}</p>
            <span className={`status-badge ${colorClasses[color]}`}>
              {topic.accuracy.toFixed(1)}%
            </span>
          </div>
          <p className="text-xs text-muted-gray">{topic.subject_name} • {topic.questions_attempted} questions</p>
        </div>
      ))}
    </div>
  );
}

function ExamIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>;
}

function QuestionIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function AccuracyIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
}

function TrophyIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
}