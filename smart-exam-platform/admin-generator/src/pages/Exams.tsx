import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import type { ExamListResponse, ExamResponse, QuestionResponse, SubjectResponse } from '../types';

export function Exams() {
  const [exams, setExams] = useState<ExamListResponse[]>([]);
  const [subjects, setSubjects] = useState<SubjectResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamResponse | null>(null);
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([]);
  const [availableQuestions, setAvailableQuestions] = useState<QuestionResponse[]>([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    subject_id: '',
    duration_minutes: 60,
    marks_per_question: 4,
    negative_marking: 1,
    availability: 'draft',
    randomize_questions: false,
    randomize_options: false,
    question_selection_method: 'manual',
  });
  const [filterAvailability, setFilterAvailability] = useState('');
  const [error, setError] = useState('');
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [questionFilters, setQuestionFilters] = useState({ subject_id: '', topic_id: '', difficulty: '', search: '' });
  const [questionModalQuestions, setQuestionModalQuestions] = useState<QuestionResponse[]>([]);

  useEffect(() => {
    fetchSubjects();
    fetchExams();
  }, []);

  const fetchSubjects = async () => {
    try {
      const data = await api.getSubjects();
      setSubjects(data);
    } catch (err) {
      console.error('Failed to load subjects');
    }
  };

  const fetchExams = async () => {
    setLoading(true);
    try {
      const data = await api.getExams(filterAvailability || undefined);
      setExams(data);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!formData.subject_id) {
      setError('Subject is required');
      return;
    }
    
    // Allow creating exam without questions (saved as draft, questions can be added later)
    
    try {
      const payload = {
        ...formData,
        subject_id: parseInt(formData.subject_id),
        duration_minutes: parseInt(formData.duration_minutes.toString()),
        marks_per_question: parseFloat(formData.marks_per_question.toString()),
        negative_marking: parseFloat(formData.negative_marking.toString()),
        question_ids: selectedQuestions,
      };
      
      if (editingExam) {
        await api.updateExam(editingExam.id, payload);
      } else {
        await api.createExam(payload);
      }
      setShowModal(false);
      resetForm();
      fetchExams();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save exam');
    }
  };

  const handleEdit = async (exam: ExamListResponse) => {
    try {
      const fullExam = await api.getExam(exam.id);
      setEditingExam(fullExam);
      setFormData({
        title: fullExam.title,
        description: fullExam.description || '',
        subject_id: fullExam.subject_id.toString(),
        duration_minutes: fullExam.duration_minutes,
        marks_per_question: fullExam.marks_per_question,
        negative_marking: fullExam.negative_marking,
        availability: fullExam.availability,
        randomize_questions: fullExam.randomize_questions,
        randomize_options: fullExam.randomize_options,
        question_selection_method: fullExam.question_selection_method,
      });
      setSelectedQuestions(fullExam.questions.map(q => q.question_id));
      setShowModal(true);
    } catch (err) {
      setError('Failed to load exam details');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this exam?')) return;
    
    try {
      await api.deleteExam(id);
      fetchExams();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete exam');
    }
  };

  const handlePublish = async (id: number) => {
    try {
      await api.publishExam(id);
      fetchExams();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to publish exam');
    }
  };

  const handleUnpublish = async (id: number) => {
    try {
      await api.unpublishExam(id);
      fetchExams();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to unpublish exam');
    }
  };

  const handleNew = () => {
    setEditingExam(null);
    resetForm();
    setShowModal(true);
  };

  const handleClose = () => {
    setShowModal(false);
    resetForm();
    setEditingExam(null);
    setError('');
    setQuestionModalOpen(false);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      subject_id: '',
      duration_minutes: 60,
      marks_per_question: 4,
      negative_marking: 1,
      availability: 'draft',
      randomize_questions: false,
      randomize_options: false,
      question_selection_method: 'manual',
    });
    setSelectedQuestions([]);
  };

  const handleQuestionSelect = (questionId: number) => {
    setSelectedQuestions(prev => 
      prev.includes(questionId) 
        ? prev.filter(id => id !== questionId)
        : [...prev, questionId]
    );
  };

  const openQuestionSelector = async () => {
    setQuestionModalOpen(true);
    try {
      const questions = await api.getQuestions({ subject_id: formData.subject_id || undefined });
      setQuestionModalQuestions(questions);
    } catch (err) {
      setError('Failed to load questions');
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
          <h1 className="text-2xl font-bold text-charcoal">Manage Exams</h1>
          <p className="text-muted-gray mt-1">Create and manage examinations</p>
        </div>
        <button onClick={handleNew} className="btn-primary">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Create Exam
        </button>
      </div>

      <div className="card-white p-4 mb-6">
        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-charcoal mb-1">Filter by Status</label>
            <select
              value={filterAvailability}
              onChange={(e) => setFilterAvailability(e.target.value)}
              className="input-field"
            >
              <option value="">All Status</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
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
              <th className="p-4 font-medium">Title</th>
              <th className="p-4 font-medium">Subject</th>
              <th className="p-4 font-medium">Duration</th>
              <th className="p-4 font-medium">Questions</th>
              <th className="p-4 font-medium">Total Marks</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Created</th>
              <th className="p-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {exams.map((exam) => (
              <tr key={exam.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="p-4 font-medium text-charcoal">{exam.title}</td>
                <td className="p-4 text-muted-gray">{exam.subject_name}</td>
                <td className="p-4 text-charcoal">{exam.duration_minutes} min</td>
                <td className="p-4 text-charcoal">{exam.question_count}</td>
                <td className="p-4 text-charcoal">{exam.total_marks}</td>
                <td className="p-4">
                  <span className={`status-badge ${
                    exam.availability === 'published' ? 'bg-green-100 text-green-800' :
                    exam.availability === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {exam.availability}
                  </span>
                </td>
                <td className="p-4 text-muted-gray">{new Date(exam.created_at).toLocaleDateString()}</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(exam)}
                      className="p-2 text-muted-gray hover:text-coral hover:bg-coral/10 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    {exam.availability === 'draft' && (
                      <button
                        onClick={() => handlePublish(exam.id)}
                        className="p-2 text-muted-gray hover:text-green-600 hover:bg-green-100 rounded-lg transition-colors"
                        title="Publish"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                      </button>
                    )}
                    {exam.availability === 'published' && (
                      <button
                        onClick={() => handleUnpublish(exam.id)}
                        className="p-2 text-muted-gray hover:text-yellow-600 hover:bg-yellow-100 rounded-lg transition-colors"
                        title="Unpublish"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                        </svg>
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(exam.id)}
                      className="p-2 text-muted-gray hover:text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      title="Delete"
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
        
        {exams.length === 0 && (
          <div className="p-12 text-center">
            <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <h3 className="text-lg font-medium text-charcoal mb-2">No Exams</h3>
            <p className="text-muted-gray mb-4">Create your first examination</p>
            <button onClick={handleNew} className="btn-primary">
              Create Exam
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <ExamModal
          isOpen={showModal}
          onClose={handleClose}
          title={editingExam ? 'Edit Exam' : 'Create Exam'}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          error={error}
          subjects={subjects}
          selectedQuestions={selectedQuestions}
          setSelectedQuestions={setSelectedQuestions}
          openQuestionSelector={openQuestionSelector}
          questionModalOpen={questionModalOpen}
          setQuestionModalOpen={setQuestionModalOpen}
          questionModalQuestions={questionModalQuestions}
          questionFilters={questionFilters}
          setQuestionFilters={setQuestionFilters}
          handleQuestionSelect={handleQuestionSelect}
        />
      )}
    </div>
  );
}

function ExamModal({
  isOpen,
  onClose,
  title,
  formData,
  setFormData,
  onSubmit,
  error,
  subjects,
  selectedQuestions,
  setSelectedQuestions,
  openQuestionSelector,
  questionModalOpen,
  setQuestionModalOpen,
  questionModalQuestions,
  questionFilters,
  setQuestionFilters,
  handleQuestionSelect,
}: any) {
  if (!isOpen) return null;

  const totalMarks = selectedQuestions.length * (formData.marks_per_question || 4);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button onClick={onClose} className="p-2 text-muted-gray hover:text-charcoal">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Exam Title *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                className="input-field"
                required
                placeholder="Exam title"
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
                {subjects.map((subject: any) => (
                  <option key={subject.id} value={subject.id.toString()}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Duration (minutes) *</label>
              <input
                type="number"
                value={formData.duration_minutes}
                onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) }))}
                className="input-field"
                min="1"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Marks per Question *</label>
              <input
                type="number"
                value={formData.marks_per_question}
                onChange={(e) => setFormData(prev => ({ ...prev, marks_per_question: parseFloat(e.target.value) }))}
                className="input-field"
                min="0"
                step="0.5"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Negative Marking *</label>
              <input
                type="number"
                value={formData.negative_marking}
                onChange={(e) => setFormData(prev => ({ ...prev, negative_marking: parseFloat(e.target.value) }))}
                className="input-field"
                min="0"
                step="0.5"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Availability</label>
              <select
                value={formData.availability}
                onChange={(e) => setFormData(prev => ({ ...prev, availability: e.target.value }))}
                className="input-field"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              className="input-field"
              rows={3}
              placeholder="Exam description"
            />
          </div>
          
          <div className="border-t border-gray-100 pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-charcoal">Questions ({selectedQuestions.length} selected)</h3>
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-gray">
                  Total Marks: <span className="font-bold text-coral">{totalMarks}</span>
                </span>
                <button
                  type="button"
                  onClick={openQuestionSelector}
                  className="btn-secondary"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Add Questions
                </button>
              </div>
            </div>
            
            {selectedQuestions.length === 0 ? (
              <p className="text-muted-gray text-center py-8">No questions selected. Click "Add Questions" to select from the question bank.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {questionModalQuestions
                  .filter((q: any) => selectedQuestions.includes(q.id))
                  .map((question: any) => (
                    <div key={question.id} className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-charcoal text-sm line-clamp-1">{question.question_text}</p>
                        <p className="text-xs text-muted-gray">
                          {question.question_type.replace('_', ' ')} • {question.marks} marks • {question.difficulty}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuestionSelect(question.id)}
                        className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-100">
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.randomize_questions}
                  onChange={(e) => setFormData(prev => ({ ...prev, randomize_questions: e.target.checked }))}
                  className="w-4 h-4 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
                />
                <span className="text-sm text-charcoal">Randomize question order</span>
              </label>
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.randomize_options}
                  onChange={(e) => setFormData(prev => ({ ...prev, randomize_options: e.target.checked }))}
                  className="w-4 h-4 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
                />
                <span className="text-sm text-charcoal">Randomize options order</span>
              </label>
            </div>
          </div>
          
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} className="btn-outline flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">
              {title === 'Edit Exam' ? 'Update' : 'Create'}
            </button>
          </div>
        </form>

        {questionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white rounded-xl max-w-3xl w-full p-6 max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-charcoal">Select Questions</h3>
                <button onClick={() => setQuestionModalOpen(false)} className="p-2 text-muted-gray hover:text-charcoal">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="card-white p-4 mb-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <input
                      type="text"
                      placeholder="Search questions..."
                      value={questionFilters.search}
                      onChange={(e) => setQuestionFilters(prev => ({ ...prev, search: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-charcoal mb-1">Subject</label>
                    <select
                      value={questionFilters.subject_id}
                      onChange={(e) => setQuestionFilters(prev => ({ ...prev, subject_id: e.target.value, topic_id: '' }))}
                      className="input-field"
                    >
                      <option value="">All Subjects</option>
                      {subjects.map((subject: any) => (
                        <option key={subject.id} value={subject.id.toString()}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-charcoal mb-1">Difficulty</label>
                    <select
                      value={questionFilters.difficulty}
                      onChange={(e) => setQuestionFilters(prev => ({ ...prev, difficulty: e.target.value }))}
                      className="input-field"
                    >
                      <option value="">All Difficulties</option>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-2">
                {questionModalQuestions
                  .filter((q: any) => !questionFilters.search || q.question_text.toLowerCase().includes(questionFilters.search.toLowerCase()))
                  .filter((q: any) => !questionFilters.difficulty || q.difficulty === questionFilters.difficulty)
                  .map((question: any) => (
                    <label key={question.id} className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                      selectedQuestions.includes(question.id)
                        ? 'border-coral bg-coral/5'
                        : 'border-gray-200 hover:border-coral/50 hover:bg-coral/5'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedQuestions.includes(question.id)}
                        onChange={() => handleQuestionSelect(question.id)}
                        className="w-5 h-5 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-charcoal text-sm truncate">{question.question_text}</p>
                        <p className="text-xs text-muted-gray">
                          {question.question_type.replace('_', ' ')} • {question.marks} marks • {question.difficulty}
                        </p>
                      </div>
                    </label>
                  ))}
              </div>
              
              <div className="flex gap-3 pt-4 border-t border-gray-100">
                <button onClick={() => setQuestionModalOpen(false)} className="btn-primary flex-1">
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}