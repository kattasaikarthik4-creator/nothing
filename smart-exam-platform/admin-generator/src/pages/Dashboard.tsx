import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import type { AdminStatsResponse } from '../types';

export function Dashboard() {
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await api.getAdminStats();
        setStats(data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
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

  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Admin Dashboard</h1>
          <p className="text-muted-gray mt-1">Overview of your examination platform</p>
        </div>
        <div className="flex gap-3">
          <Link to="/exams/new" className="btn-primary">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Create Exam
          </Link>
          <Link to="/upload" className="btn-secondary">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Upload Paper
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-6">
        <StatCard
          title="Total Exams"
          value={stats.total_exams}
          icon={<ExamIcon />}
          color="navy"
        />
        <StatCard
          title="Published"
          value={stats.published_exams}
          icon={<CheckIcon />}
          color="green"
        />
        <StatCard
          title="Drafts"
          value={stats.draft_exams}
          icon={<EditIcon />}
          color="yellow"
        />
        <StatCard
          title="Questions"
          value={stats.total_questions}
          icon={<QuestionIcon />}
          color="blue"
        />
        <StatCard
          title="Total Attempts"
          value={stats.total_attempts}
          icon={<AttemptIcon />}
          color="purple"
        />
        <StatCard
          title="Recent Activity"
          value={stats.recent_activity.length}
          icon={<ActivityIcon />}
          color="coral"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Quick Actions">
          <div className="grid grid-cols-2 gap-4">
            <Link to="/exams/new" className="p-4 bg-white border border-gray-200 rounded-xl hover:border-coral hover:shadow-md transition-all text-center">
              <svg className="w-10 h-10 mx-auto text-coral mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <p className="font-medium text-charcoal">Create Exam</p>
              <p className="text-sm text-muted-gray mt-1">Build a new examination</p>
            </Link>
            <Link to="/upload" className="p-4 bg-white border border-gray-200 rounded-xl hover:border-coral hover:shadow-md transition-all text-center">
              <svg className="w-10 h-10 mx-auto text-coral mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <p className="font-medium text-charcoal">Upload Paper</p>
              <p className="text-sm text-muted-gray mt-1">Extract questions from file</p>
            </Link>
            <Link to="/questions" className="p-4 bg-white border border-gray-200 rounded-xl hover:border-coral hover:shadow-md transition-all text-center">
              <svg className="w-10 h-10 mx-auto text-coral mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="font-medium text-charcoal">Question Bank</p>
              <p className="text-sm text-muted-gray mt-1">Manage questions</p>
            </Link>
            <Link to="/subjects" className="p-4 bg-white border border-gray-200 rounded-xl hover:border-coral hover:shadow-md transition-all text-center">
              <svg className="w-10 h-10 mx-auto text-coral mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2" />
              </svg>
              <p className="font-medium text-charcoal">Subjects</p>
              <p className="text-sm text-muted-gray mt-1">Manage subjects</p>
            </Link>
          </div>
        </Card>

        <Card title="Recent Examination Activity">
          <div className="space-y-3">
            {stats.recent_activity.length === 0 ? (
              <p className="text-muted-gray text-center py-8">No recent activity</p>
            ) : (
              stats.recent_activity.map((activity) => (
                <div key={activity.id} className="p-3 bg-white rounded-lg border border-gray-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-charcoal">{activity.exam_title}</p>
                      <p className="text-sm text-muted-gray">{activity.student_name}</p>
                    </div>
                    <div className="text-right">
                      <span className={`status-badge ${
                        activity.status === 'submitted' ? 'bg-green-100 text-green-800' :
                        activity.status === 'auto_submitted' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {activity.status.replace('_', ' ')}
                      </span>
                      <p className="text-sm font-medium text-coral mt-1">{activity.percentage.toFixed(1)}%</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-gray mt-1">{new Date(activity.date).toLocaleString()}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: number; icon: React.ReactNode; color: string }) {
  const colors = {
    navy: 'bg-navy text-white',
    green: 'bg-green-500 text-white',
    yellow: 'bg-yellow-500 text-white',
    blue: 'bg-blue-500 text-white',
    purple: 'bg-purple-500 text-white',
    coral: 'bg-coral text-white',
  };

  return (
    <div className="card-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-gray">{title}</p>
          <p className="text-3xl font-bold text-charcoal mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${colors[color as keyof typeof colors] || colors.navy}`}>
          {icon}
        </div>
      </div>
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

function ExamIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>;
}

function CheckIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
}

function EditIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}

function QuestionIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function AttemptIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>;
}

function ActivityIcon() {
  return <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}