import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { QuestionListResponse, SubjectResponse, TopicResponse } from '../types';

export function Questions() {
  const [questions, setQuestions] = useState<QuestionListResponse[]>([]);
  const [subjects, setSubjects] = useState<SubjectResponse[]>([]);
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionListResponse | null>(null);
  const [formData, setFormData] = useState({
    question_text: '',
    question_type: 'single_select',
    explanation: '',
    subject_id: '',
    topic_id: '',
    difficulty: 'medium',
    marks: 4,
    negative_marks: 1,
    options: [
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
    ],
  });
  const [filters, setFilters] = useState({ subject_id: '', topic_id: '', difficulty: '', page: 1 });
  const [pagination, setPagination] = useState({ total: 0, page: 1, page_size: 20, total_pages: 1 });
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSubjects();
    fetchQuestions();
  }, []);

  const fetchSubjects = async () => {
    try {
      const data = await api.getSubjects();
      setSubjects(data);
    } catch (err) {
      console.error('Failed to load subjects');
    }
  };

  useEffect(() => {
    if (filters.subject_id) {
      api.getTopics(parseInt(filters.subject_id)).then(setTopics).catch(() => setTopics([]));
    } else {
      setTopics([]);
    }
  }, [filters.subject_id]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const params: any = { page: filters.page, page_size: 20 };
      if (filters.subject_id) params.subject_id = parseInt(filters.subject_id);
      if (filters.topic_id) params.topic_id = parseInt(filters.topic_id);
      if (filters.difficulty) params.difficulty = filters.difficulty;
      
      const data = await api.getQuestions(params);
      setQuestions(data);
      setPagination(prev => ({ ...prev, page: filters.page }));
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    // Validate at least 2 options and at least one correct for single select
    const validOptions = formData.options.filter(o => o.option_text.trim());
    if (validOptions.length < 2) {
      setError('At least 2 options are required');
      return;
    }
    
    if (formData.question_type === 'single_select' && !validOptions.some(o => o.is_correct)) {
      setError('At least one correct answer is required');
      return;
    }
    
    if (formData.question_type === 'multiple_select' && validOptions.filter(o => o.is_correct).length < 2) {
      setError('At least 2 correct answers required for multiple select');
      return;
    }
    
    try {
      const payload = {
        ...formData,
        subject_id: parseInt(formData.subject_id),
        topic_id: formData.topic_id ? parseInt(formData.topic_id) : null,
        options: validOptions.map((opt, idx) => ({
          ...opt,
          option_order: idx,
        })),
      };
      
      if (editingQuestion) {
        await api.updateQuestion(editingQuestion.id, payload);
      } else {
        await api.createQuestion(payload);
      }
      setShowModal(false);
      resetForm();
      fetchQuestions();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to save question');
    }
  };

  const handleEdit = async (question: QuestionListResponse) => {
    try {
      const fullQuestion = await api.getQuestion(question.id);
      setEditingQuestion(question);
      setFormData({
        question_text: fullQuestion.question_text,
        question_type: fullQuestion.question_type,
        explanation: fullQuestion.explanation || '',
        subject_id: fullQuestion.subject_id.toString(),
        topic_id: fullQuestion.topic_id?.toString() || '',
        difficulty: fullQuestion.difficulty,
        marks: fullQuestion.marks,
        negative_marks: fullQuestion.negative_marks,
        options: fullQuestion.options.map(opt => ({
          option_text: opt.option_text,
          is_correct: opt.is_correct,
        })),
      });
      setShowModal(true);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to load question details');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    
    try {
      await api.deleteQuestion(id);
      fetchQuestions();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to delete question');
    }
  };

  const handleNew = () => {
    setEditingQuestion(null);
    resetForm();
    setShowModal(true);
  };

  const handleClose = () => {
    setShowModal(false);
    resetForm();
    setEditingQuestion(null);
    setError('');
  };

  const resetForm = () => {
    setFormData({
      question_text: '',
      question_type: 'single_select',
      explanation: '',
      subject_id: '',
      topic_id: '',
      difficulty: 'medium',
      marks: 4,
      negative_marks: 1,
      options: [
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
      ],
    });
  };

  const addOption = () => {
    if (formData.options.length < 6) {
      setFormData(prev => ({
        ...prev,
        options: [...prev.options, { option_text: '', is_correct: false }],
      }));
    }
  };

  const removeOption = (index: number) => {
    if (formData.options.length > 2) {
      setFormData(prev => ({
        ...prev,
        options: prev.options.filter((_, i) => i !== index),
      }));
    }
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
          <h1 className="text-2xl font-bold text-charcoal">Question Bank</h1>
          <p className="text-muted-gray mt-1">Manage examination questions</p>
        </div>
        <button onClick={handleNew} className="btn-primary">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Question
        </button>
      </div>

      <div className="card-white p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">Subject</label>
            <select
              value={filters.subject_id}
              onChange={(e) => setFilters(prev => ({ ...prev, subject_id: e.target.value, topic_id: '', page: 1 }))}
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
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">Topic</label>
            <select
              value={filters.topic_id}
              onChange={(e) => setFilters(prev => ({ ...prev, topic_id: e.target.value, page: 1 }))}
              className="input-field"
            >
              <option value="">All Topics</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id.toString()}>
                  {topic.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">Difficulty</label>
            <select
              value={filters.difficulty}
              onChange={(e) => setFilters(prev => ({ ...prev, difficulty: e.target.value, page: 1 }))}
              className="input-field"
            >
              <option value="">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ subject_id: '', topic_id: '', difficulty: '', page: 1 })}
              className="btn-outline w-full"
            >
              Clear Filters
            </button>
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
              <th className="p-4 font-medium">Question</th>
              <th className="p-4 font-medium">Subject</th>
              <th className="p-4 font-medium">Topic</th>
              <th className="p-4 font-medium">Type</th>
              <th className="p-4 font-medium">Difficulty</th>
              <th className="p-4 font-medium">Marks</th>
              <th className="p-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((question) => (
              <tr key={question.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="p-4">
                  <p className="font-medium text-charcoal line-clamp-1 max-w-xs">
                    {question.question_text}
                  </p>
                </td>
                <td className="p-4 text-muted-gray">
                  {subjects.find(s => s.id === question.subject_id)?.name || 'Unknown'}
                </td>
                <td className="p-4 text-muted-gray">
                  {topics.find(t => t.id === question.topic_id)?.name || '-'}
                </td>
                <td className="p-4">
                  <span className="status-badge bg-blue-100 text-blue-800">
                    {question.question_type.replace('_', ' ')}
                  </span>
                </td>
                <td className="p-4">
                  <span className={`status-badge ${
                    question.difficulty === 'easy' ? 'bg-green-100 text-green-800' :
                    question.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {question.difficulty}
                  </span>
                </td>
                <td className="p-4 text-charcoal">{question.marks}</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(question)}
                      className="p-2 text-muted-gray hover:text-coral hover:bg-coral/10 rounded-lg transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(question.id)}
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
        
        {questions.length === 0 && (
          <div className="p-12 text-center">
            <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="text-lg font-medium text-charcoal mb-2">No Questions</h3>
            <p className="text-muted-gray mb-4">Add questions to build your question bank</p>
            <button onClick={handleNew} className="btn-primary">
              Add Question
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <QuestionModal
          isOpen={showModal}
          onClose={handleClose}
          title={editingQuestion ? 'Edit Question' : 'Add Question'}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          error={error}
          addOption={addOption}
          removeOption={removeOption}
          subjects={subjects}
          topics={topics}
        />
      )}
    </div>
  );
}

function QuestionModal({
  isOpen,
  onClose,
  title,
  formData,
  setFormData,
  onSubmit,
  error,
  addOption,
  removeOption,
  subjects,
  topics,
}: any) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button onClick={onClose} className="p-2 text-muted-gray hover:text-charcoal">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Question Text *</label>
            <textarea
              value={formData.question_text}
              onChange={(e) => setFormData(prev => ({ ...prev, question_text: e.target.value }))}
              className="input-field"
              rows={3}
              required
              placeholder="Enter question text"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Question Type *</label>
              <select
                value={formData.question_type}
                onChange={(e) => setFormData(prev => ({ ...prev, question_type: e.target.value }))}
                className="input-field"
              >
                <option value="single_select">Single Select</option>
                <option value="multiple_select">Multiple Select</option>
              </select>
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
                {subjects.map((subject: any) => (
                  <option key={subject.id} value={subject.id.toString()}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Topic</label>
              <select
                value={formData.topic_id}
                onChange={(e) => setFormData(prev => ({ ...prev, topic_id: e.target.value }))}
                className="input-field"
              >
                <option value="">Select Topic (Optional)</option>
                {topics.map((topic: any) => (
                  <option key={topic.id} value={topic.id.toString()}>
                    {topic.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Difficulty *</label>
              <select
                value={formData.difficulty}
                onChange={(e) => setFormData(prev => ({ ...prev, difficulty: e.target.value }))}
                className="input-field"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Marks *</label>
              <input
                type="number"
                value={formData.marks}
                onChange={(e) => setFormData(prev => ({ ...prev, marks: parseFloat(e.target.value) }))}
                className="input-field"
                min="0"
                step="0.5"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Negative Marks *</label>
              <input
                type="number"
                value={formData.negative_marks}
                onChange={(e) => setFormData(prev => ({ ...prev, negative_marks: parseFloat(e.target.value) }))}
                className="input-field"
                min="0"
                step="0.5"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Explanation</label>
            <textarea
              value={formData.explanation}
              onChange={(e) => setFormData(prev => ({ ...prev, explanation: e.target.value }))}
              className="input-field"
              rows={2}
              placeholder="Explanation for the correct answer"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Options * (minimum 2, maximum 6)</label>
            <div className="space-y-3">
              {formData.options.map((option: any, index: number) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type={formData.question_type === 'single_select' ? 'radio' : 'checkbox'}
                    name="correct_option"
                    checked={option.is_correct}
                    onChange={() => setFormData(prev => ({
                      ...prev,
                      options: prev.options.map((opt: any, i: number) => ({
                        ...opt,
                        is_correct: formData.question_type === 'single_select' ? i === index : !opt.is_correct,
                      })),
                    }))}
                    className="w-5 h-5 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
                  />
                  <input
                    type="text"
                    value={option.option_text}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      options: prev.options.map((opt: any, i: number) => 
                        i === index ? { ...opt, option_text: e.target.value } : opt
                      ),
                    }))}
                    className="input-field flex-1"
                    placeholder={`Option ${index + 1}`}
                  />
                  {formData.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
              {formData.options.length < 6 && (
                <button
                  type="button"
                  onClick={addOption}
                  className="btn-outline w-full justify-center"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Add Option
                </button>
              )}
            </div>
          </div>
          
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} className="btn-outline flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">
              {title === 'Edit Question' ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}