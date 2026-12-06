import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import type { ExamHistoryItem, PaginatedResponse } from '../types';

export function ExamHistory() {
  const [history, setHistory] = useState<PaginatedResponse<ExamHistoryItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    subject_id: '',
    start_date: '',
    end_date: '',
    sort: 'latest',
    page: 1,
  });

  useEffect(() => {
    fetchHistory();
  }, [filters]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const params: any = { page: filters.page, page_size: 10 };
      if (filters.subject_id) params.subject_id = filters.subject_id;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      
      const data = await api.getExamHistory(params);
      setHistory(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load exam history');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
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
      <div className="card-white p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!history) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Exam History</h1>
          <p className="text-muted-gray mt-1">View your past examination attempts and results</p>
        </div>
      </div>

      <div className="card-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">Subject</label>
            <select
              value={filters.subject_id}
              onChange={(e) => handleFilterChange('subject_id', e.target.value)}
              className="input-field"
            >
              <option value="">All Subjects</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">From Date</label>
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) => handleFilterChange('start_date', e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">To Date</label>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) => handleFilterChange('end_date', e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">Sort By</label>
            <select
              value={filters.sort}
              onChange={(e) => handleFilterChange('sort', e.target.value)}
              className="input-field"
            >
              <option value="latest">Latest First</option>
              <option value="oldest">Oldest First</option>
              <option value="score_high">Highest Score</option>
              <option value="score_low">Lowest Score</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ subject_id: '', start_date: '', end_date: '', sort: 'latest', page: 1 })}
              className="btn-outline w-full"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {history.items.length === 0 ? (
        <div className="card-white text-center py-16">
          <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h3 className="text-lg font-medium text-charcoal mb-2">No Exam History</h3>
          <p className="text-muted-gray">You haven't completed any exams yet.</p>
          <Link to="/exams" className="btn-primary mt-4 inline-block">
            Browse Exams
          </Link>
        </div>
      ) : (
        <>
          <div className="card-white overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-muted-gray border-b border-gray-100 bg-gray-50">
                  <th className="p-4 font-medium">Exam</th>
                  <th className="p-4 font-medium">Subject</th>
                  <th className="p-4 font-medium">Date</th>
                  <th className="p-4 font-medium">Questions</th>
                  <th className="p-4 font-medium">Score</th>
                  <th className="p-4 font-medium">Percentage</th>
                  <th className="p-4 font-medium">Accuracy</th>
                  <th className="p-4 font-medium">Time</th>
                  <th className="p-4 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((item) => (
                  <tr key={item.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="p-4 font-medium text-charcoal">{item.exam_title}</td>
                    <td className="p-4 text-muted-gray">{item.subject_name}</td>
                    <td className="p-4 text-muted-gray">{new Date(item.date).toLocaleDateString()}</td>
                    <td className="p-4 text-charcoal">{item.total_questions}</td>
                    <td className="p-4 font-medium text-coral">{item.score.toFixed(1)}</td>
                    <td className="p-4 font-medium text-charcoal">{item.percentage.toFixed(1)}%</td>
                    <td className="p-4 text-charcoal">{item.accuracy.toFixed(1)}%</td>
                    <td className="p-4 text-muted-gray">
                      {Math.floor(item.time_taken_seconds / 60)}m {item.time_taken_seconds % 60}s
                    </td>
                    <td className="p-4">
                      <Link to={`/exam/${item.id}/result`} className="text-coral hover:underline text-sm">
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {history.total_pages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setFilters(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={history.page === 1}
                className="btn-outline disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-muted-gray px-4">
                Page {history.page} of {history.total_pages}
              </span>
              <button
                onClick={() => setFilters(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={history.page === history.total_pages}
                className="btn-outline disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}