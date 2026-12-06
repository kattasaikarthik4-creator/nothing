import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { TopicResponse, SubjectResponse } from '../types';

export function Topics() {
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [subjects, setSubjects] = useState<SubjectResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTopic, setEditingTopic] = useState<TopicResponse | null>(null);
  const [formData, setFormData] = useState({ name: '', subject_id: '', description: '' });
  const [filterSubject, setFilterSubject] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSubjects();
    fetchTopics();
  }, []);

  const fetchSubjects = async () => {
    try {
      const data = await api.getSubjects();
      setSubjects(data);
    } catch (err) {
      console.error('Failed to load subjects');
    }
  };

  const fetchTopics = async () => {
    setLoading(true);
    try {
      const data = await api.getTopics(filterSubject ? parseInt(filterSubject) : undefined);
      setTopics(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load topics');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    try {
      if (editingTopic) {
        await api.updateTopic(editingTopic.id, formData);
      } else {
        await api.createTopic(formData);
      }
      setShowModal(false);
      setFormData({ name: '', subject_id: '', description: '' });
      setEditingTopic(null);
      fetchTopics();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save topic');
    }
  };

  const handleEdit = (topic: TopicResponse) => {
    setEditingTopic(topic);
    setFormData({ 
      name: topic.name, 
      subject_id: topic.subject_id.toString(), 
      description: topic.description || '' 
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this topic?')) return;
    
    try {
      await api.deleteTopic(id);
      fetchTopics();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete topic');
    }
  };

  const handleNew = () => {
    setEditingTopic(null);
    setFormData({ name: '', subject_id: '', description: '' });
    setShowModal(true);
  };

  const handleClose = () => {
    setShowModal(false);
    setFormData({ name: '', subject_id: '', description: '' });
    setEditingTopic(null);
    setError('');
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Topics</h1>
          <p className="text-muted-gray mt-1">Manage examination topics</p>
        </div>
        <button onClick={handleNew} className="btn-primary">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Topic
        </button>
      </div>

      <div className="card-white p-4 mb-6">
        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-charcoal mb-1">Filter by Subject</label>
            <select
              value={filterSubject}
              onChange={(e) => {
                setFilterSubject(e.target.value);
                fetchTopics();
              }}
              className="input-field"
            >
              <option value="">All Subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id.toString()}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      <div className="card-white overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="text-left text-sm text-muted-gray border-b border-gray-100 bg-gray-50">
              <th className="p-4 font-medium">Name</th>
              <th className="p-4 font-medium">Subject</th>
              <th className="p-4 font-medium">Description</th>
              <th className="p-4 font-medium">Created</th>
              <th className="p-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((topic) => (
              <tr key={topic.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="p-4 font-medium text-charcoal">{topic.name}</td>
                <td className="p-4 text-muted-gray">
                  {subjects.find(s => s.id === topic.subject_id)?.name || 'Unknown'}
                </td>
                <td className="p-4 text-muted-gray">{topic.description || '-'}</td>
                <td className="p-4 text-muted-gray">{new Date(topic.created_at).toLocaleDateString()}</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(topic)}
                      className="p-2 text-muted-gray hover:text-coral hover:bg-coral/10 rounded-lg transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(topic.id)}
                      className="p-2 text-muted-gray hover:text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {topics.length === 0 && (
          <div className="p-12 text-center">
            <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <h3 className="text-lg font-medium text-charcoal mb-2">No Topics</h3>
            <p className="text-muted-gray mb-4">Create topics to organize your questions</p>
            <button onClick={handleNew} className="btn-primary">
              Add Topic
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <Modal isOpen={showModal} onClose={handleClose} title={editingTopic ? 'Edit Topic' : 'Add Topic'}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="input-field"
                required
                placeholder="Topic name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Subject *</label>
              <select
                value={formData.subject_id}
                onChange={(e) => setFormData(prev => ({ ...prev, subject_id: e.target.value }))}
                className="input-field"
                required
              >
                <option value="">Select Subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id.toString()}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="input-field"
                rows={3}
                placeholder="Topic description"
              />
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <div className="flex gap-3 pt-4">
              <button type="button" onClick={handleClose} className="btn-outline flex-1">Cancel</button>
              <button type="submit" className="btn-primary flex-1">
                {editingTopic ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-charcoal mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}