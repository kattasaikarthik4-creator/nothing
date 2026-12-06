import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import type { QuestionPaperUploadResponse, ExtractedQuestionResponse } from '../types';

export function Upload() {
  const [uploads, setUploads] = useState<QuestionPaperUploadResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentUpload, setCurrentUpload] = useState<QuestionPaperUploadResponse | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [extractedQuestions, setExtractedQuestions] = useState<ExtractedQuestionResponse[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchUploads();
  }, []);

  const fetchUploads = async () => {
    try {
      const data = await api.getQuestionPapers();
      setUploads(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load uploads');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateFile(file);
    }
  };

  const validateFile = (file: File) => {
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/csv'];
    const allowedExtensions = ['.pdf', '.docx', '.txt', '.csv'];
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    
    if (!allowedTypes.includes(file.type) || !allowedExtensions.includes(extension)) {
      setError('Unsupported file format. Please use PDF, DOCX, TXT, or CSV.');
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setError('File size exceeds 10MB limit.');
      return;
    }
    
    setSelectedFile(file);
    setError('');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    if (file) {
      validateFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    
    setUploading(true);
    setUploadProgress(0);
    setError('');
    
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);
      
      const upload = await api.uploadQuestionPaper(selectedFile);
      clearInterval(progressInterval);
      setUploadProgress(100);
      
      setCurrentUpload(upload);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      
      // Auto-process
      await processUpload(upload.id);
      
      fetchUploads();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const processUpload = async (uploadId: number) => {
    setReviewLoading(true);
    try {
      const upload = await api.processQuestionPaper(uploadId);
      setCurrentUpload(upload);
      
      if (upload.status === 'needs_review' || upload.status === 'completed') {
        const questions = await api.getExtractedQuestions(uploadId);
        setExtractedQuestions(questions);
        setShowReview(true);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Processing failed');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleRetry = async (uploadId: number) => {
    await processUpload(uploadId);
  };

  const handleUpdateQuestion = async (question: ExtractedQuestionResponse) => {
    try {
      await api.updateExtractedQuestion(currentUpload!.id, question.id, question);
      // Update local state
      setExtractedQuestions(prev => prev.map(q => q.id === question.id ? question : q));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update question');
    }
  };

  const handleDeleteQuestion = async (questionId: number) => {
    if (!confirm('Delete this question?')) return;
    
    try {
      await api.deleteExtractedQuestion(currentUpload!.id, questionId);
      setExtractedQuestions(prev => prev.filter(q => q.id !== questionId));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete question');
    }
  };

  const handleSaveToBank = async () => {
    const selectedIds = extractedQuestions.filter(q => q.is_selected).map(q => q.id);
    if (selectedIds.length === 0) {
      setError('No questions selected');
      return;
    }
    
    try {
      await api.saveToQuestionBank(currentUpload!.id, selectedIds);
      alert(`${selectedIds.length} questions saved to question bank`);
      fetchUploads();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save to bank');
    }
  };

  const handleCreateExam = async () => {
    const selectedIds = extractedQuestions.filter(q => q.is_selected).map(q => q.id);
    if (selectedIds.length === 0) {
      setError('No questions selected');
      return;
    }
    
    // Navigate to exam creation with pre-selected questions
    // For now, just alert
    alert(`Create exam with ${selectedIds.length} questions - navigate to exam creation`);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'needs_review': return 'bg-yellow-100 text-yellow-800';
      case 'processing': return 'bg-blue-100 text-blue-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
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
          <h1 className="text-2xl font-bold text-charcoal">Upload Question Paper</h1>
          <p className="text-muted-gray mt-1">Upload PDF, DOCX, TXT, or CSV files to extract questions automatically</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-white">
            <h3 className="text-lg font-semibold text-charcoal mb-4">Upload New Question Paper</h3>
            
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                selectedFile ? 'border-coral bg-coral/5' : 'border-gray-200 hover:border-coral'
              }`}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelect}
                className="hidden"
                accept=".pdf,.docx,.txt,.csv"
                disabled={uploading}
              />
              
              {selectedFile ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-4 p-4 bg-white rounded-lg border">
                    <svg className="w-12 h-12 text-coral" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <div className="text-left">
                      <p className="font-medium text-charcoal">{selectedFile.name}</p>
                      <p className="text-sm text-muted-gray">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                    <button
                      onClick={() => setSelectedFile(null)}
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  
                  {uploading && (
                    <div className="space-y-2">
                      <div className="h-2 bg-light-gray rounded-full overflow-hidden">
                        <div
                          className="h-full bg-coral transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <p className="text-sm text-muted-gray">Uploading... {uploadProgress}%</p>
                    </div>
                  )}
                  
                  {!uploading && !selectedFile && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-primary inline-block"
                    >
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Browse Files
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <svg className="w-16 h-16 mx-auto text-muted-gray mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <p className="text-charcoal mb-2">Drag & drop your question paper here</p>
                  <p className="text-muted-gray mb-4">or click to browse</p>
                  <p className="text-xs text-muted-gray">Supported: PDF, DOCX, TXT, CSV (max 10MB)</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary inline-block mt-4"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Browse Files
                  </button>
                </div>
              )}
            </div>

            {selectedFile && !uploading && (
              <button
                onClick={handleUpload}
                className="btn-primary w-full mt-4"
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Upload and Extract'}
              </button>
            )}

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 mt-4">
                {error}
              </div>
            )}
          </div>

          {currentUpload && (
            <div className="card-white">
              <h3 className="text-lg font-semibold text-charcoal mb-4">Extraction Status</h3>
              <div className="grid grid-cols-4 gap-4 mb-4">
                <div className="bg-white p-4 rounded-lg border">
                  <p className="text-2xl font-bold text-charcoal">{currentUpload.total_questions_detected}</p>
                  <p className="text-sm text-muted-gray">Total Detected</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <p className="text-2xl font-bold text-green-600">{currentUpload.valid_questions}</p>
                  <p className="text-sm text-muted-gray">Valid Questions</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <p className="text-2xl font-bold text-yellow-600">{currentUpload.questions_needing_review}</p>
                  <p className="text-sm text-muted-gray">Need Review</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <span className={`status-badge ${getStatusColor(currentUpload.status)}`}>
                    {currentUpload.status.replace('_', ' ')}
                  </span>
                </div>
              </div>

              {currentUpload.status === 'failed' && currentUpload.error_message && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 mb-4">
                  {currentUpload.error_message}
                  <button
                    onClick={() => handleRetry(currentUpload.id)}
                    className="btn-outline mt-2"
                  >
                    Retry
                  </button>
                </div>
              )}

              {reviewLoading && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-coral border-t-transparent"></div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card-white">
            <h3 className="text-lg font-semibold text-charcoal mb-4">Recent Uploads</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {uploads.length === 0 ? (
                <p className="text-muted-gray text-center py-8">No uploads yet</p>
              ) : (
                uploads.map((upload) => (
                  <div key={upload.id} className="p-3 bg-white rounded-lg border border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-charcoal truncate">{upload.original_filename}</p>
                        <p className="text-xs text-muted-gray">
                          {(upload.file_size / 1024).toFixed(1)} KB • {new Date(upload.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`status-badge ${getStatusColor(upload.status)}`}>
                        {upload.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-gray mt-2">
                      <span>{upload.total_questions_detected} questions</span>
                      <span>{upload.valid_questions} valid</span>
                      <span>{upload.questions_needing_review} need review</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {showReview && currentUpload && (
        <ReviewModal
          isOpen={showReview}
          onClose={() => setShowReview(false)}
          upload={currentUpload}
          questions={extractedQuestions}
          onUpdateQuestion={handleUpdateQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onSaveToBank={handleSaveToBank}
          onCreateExam={handleCreateExam}
        />
      )}
    </div>
  );
}

function ReviewModal({
  isOpen,
  onClose,
  upload,
  questions,
  onUpdateQuestion,
  onDeleteQuestion,
  onSaveToBank,
  onCreateExam,
}: any) {
  if (!isOpen) return null;

  const selectedCount = questions.filter((q: any) => q.is_selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-5xl w-full p-6 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-4">
          <h2 className="text-xl font-bold text-charcoal">Review Extracted Questions</h2>
          <button onClick={onClose} className="p-2 text-muted-gray hover:text-charcoal">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-4 p-4 bg-light-gray rounded-xl">
          <div className="text-center">
            <p className="text-2xl font-bold text-charcoal">{questions.length}</p>
            <p className="text-sm text-muted-gray">Total Questions</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">{questions.filter((q: any) => !q.needs_review).length}</p>
            <p className="text-sm text-muted-gray">Valid</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-yellow-600">{questions.filter((q: any) => q.needs_review).length}</p>
            <p className="text-sm text-muted-gray">Need Review</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-coral">{selectedCount}</p>
            <p className="text-sm text-muted-gray">Selected</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 mb-4">
          {questions.map((question: any) => (
            <QuestionReviewCard
              key={question.id}
              question={question}
              onUpdate={onUpdateQuestion}
              onDelete={() => onDeleteQuestion(question.id)}
            />
          ))}
        </div>

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <button onClick={onClose} className="btn-outline flex-1">Cancel</button>
          <button onClick={onSaveToBank} className="btn-secondary flex-1" disabled={selectedCount === 0}>
            Save {selectedCount} to Question Bank
          </button>
          <button onClick={onCreateExam} className="btn-primary flex-1" disabled={selectedCount === 0}>
            Create Exam from Selected
          </button>
        </div>
      </div>
    </div>
  );
}

function QuestionReviewCard({ question, onUpdate, onDelete }: any) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`border rounded-xl p-4 ${question.needs_review ? 'border-yellow-300 bg-yellow-50' : 'border-gray-200'}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={question.is_selected}
                onChange={(e) => onUpdate({ ...question, is_selected: e.target.checked })}
                className="w-5 h-5 text-coral border-gray-300 rounded focus:ring-coral focus:ring-2"
              />
              <span className="font-medium text-charcoal">Q{question.id}</span>
              {question.needs_review && (
                <span className="status-badge bg-yellow-100 text-yellow-800 text-xs">Needs Review</span>
              )}
            </label>
            <span className={`status-badge ${
              question.question_type === 'multiple_select' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
            }`}>
              {question.question_type.replace('_', ' ')}
            </span>
          </div>
          <p className="text-charcoal mb-3">{question.question_text}</p>
          
          {expanded && (
            <div className="space-y-2 pt-3 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-muted-gray mb-1">Subject</label>
                  <input
                    type="text"
                    value={question.subject || ''}
                    onChange={(e) => onUpdate({ ...question, subject: e.target.value })}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-gray mb-1">Topic</label>
                  <input
                    type="text"
                    value={question.topic || ''}
                    onChange={(e) => onUpdate({ ...question, topic: e.target.value })}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-gray mb-1">Difficulty</label>
                  <select
                    value={question.difficulty}
                    onChange={(e) => onUpdate({ ...question, difficulty: e.target.value })}
                    className="input-field text-sm"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-gray mb-1">Marks</label>
                  <input
                    type="number"
                    value={question.marks}
                    onChange={(e) => onUpdate({ ...question, marks: parseFloat(e.target.value) })}
                    className="input-field text-sm"
                    min="0"
                    step="0.5"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs text-muted-gray mb-1">Explanation</label>
                <textarea
                  value={question.explanation || ''}
                  onChange={(e) => onUpdate({ ...question, explanation: e.target.value })}
                  className="input-field text-sm"
                  rows={2}
                />
              </div>
              
              <div>
                <label className="block text-xs text-muted-gray mb-1">Options</label>
                <div className="space-y-2">
                  {question.options.map((option: any, index: number) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type={question.question_type === 'single_select' ? 'radio' : 'checkbox'}
                        name={`correct_${question.id}`}
                        checked={option.is_correct}
                        onChange={() => onUpdate({
                          ...question,
                          options: question.options.map((opt: any, i: number) => ({
                            ...opt,
                            is_correct: question.question_type === 'single_select' ? i === index : !opt.is_correct,
                          })),
                        })}
                        className="w-4 h-4 text-coral border-gray-300 rounded"
                      />
                      <input
                        type="text"
                        value={option.option_text}
                        onChange={(e) => onUpdate({
                          ...question,
                          options: question.options.map((opt: any, i: number) =>
                            i === index ? { ...opt, option_text: e.target.value } : opt
                          ),
                        })}
                        className="input-field text-sm flex-1"
                        placeholder={`Option ${index + 1}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
              
              {question.review_reason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  ⚠ {question.review_reason}
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-2 text-muted-gray hover:text-charcoal hover:bg-gray-100 rounded-lg"
          >
            <svg className={`w-5 h-5 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="p-2 text-red-600 hover:bg-red-100 rounded-lg"
            title="Delete"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}