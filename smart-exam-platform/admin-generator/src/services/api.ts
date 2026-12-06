import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { Token, User, PaginatedResponse, SubjectResponse, TopicResponse, QuestionResponse, QuestionListResponse, ExamResponse, ExamListResponse, ExamAttemptResponse, AdminStatsResponse, QuestionPaperUploadResponse, ExtractedQuestionResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

class ApiService {
  private client: AxiosInstance;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true,
    });

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.accessToken && config.headers) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          
          try {
            await this.refreshAccessToken();
            originalRequest.headers.Authorization = `Bearer ${this.accessToken}`;
            return this.client(originalRequest);
          } catch (refreshError) {
            this.clearTokens();
            window.location.href = '/login';
            return Promise.reject(refreshError);
          }
        }
        
        return Promise.reject(error);
      }
    );

    this.loadTokensFromStorage();
  }

  private loadTokensFromStorage() {
    this.accessToken = localStorage.getItem('access_token');
    this.refreshToken = localStorage.getItem('refresh_token');
  }

  private saveTokensToStorage(tokens: Token) {
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
  }

  private clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  }

  async refreshAccessToken(): Promise<void> {
    if (!this.refreshToken) throw new Error('No refresh token');
    
    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, null, {
      params: { refresh_token: this.refreshToken },
      withCredentials: true,
    });
    
    this.saveTokensToStorage(response.data);
  }

  setTokens(tokens: Token) {
    this.saveTokensToStorage(tokens);
  }

  clearAuth() {
    this.clearTokens();
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<Token> {
    const response = await this.client.post('/auth/login', { email, password });
    this.saveTokensToStorage(response.data);
    return response.data;
  }

  async logout(): Promise<void> {
    if (this.refreshToken) {
      try {
        await this.client.post('/auth/logout', null, { params: { refresh_token: this.refreshToken } });
      } catch (e) {
        console.error('Logout error:', e);
      }
    }
    this.clearAuth();
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get('/auth/me');
    return response.data;
  }

  // Admin endpoints
  async getAdminStats(): Promise<AdminStatsResponse> {
    const response = await this.client.get('/admin/stats');
    return response.data;
  }

  // Subject Management
  async createSubject(data: { name: string; description?: string }): Promise<SubjectResponse> {
    const response = await this.client.post('/admin/subjects', data);
    return response.data;
  }

  async getSubjects(): Promise<SubjectResponse[]> {
    const response = await this.client.get('/admin/subjects');
    return response.data;
  }

  async getSubject(id: number): Promise<SubjectResponse> {
    const response = await this.client.get(`/admin/subjects/${id}`);
    return response.data;
  }

  async updateSubject(id: number, data: { name?: string; description?: string }): Promise<SubjectResponse> {
    const response = await this.client.put(`/admin/subjects/${id}`, data);
    return response.data;
  }

  async deleteSubject(id: number): Promise<{ message: string }> {
    const response = await this.client.delete(`/admin/subjects/${id}`);
    return response.data;
  }

  // Topic Management
  async createTopic(data: { name: string; subject_id: number; description?: string }): Promise<TopicResponse> {
    const response = await this.client.post('/admin/topics', data);
    return response.data;
  }

  async getTopics(subjectId?: number): Promise<TopicResponse[]> {
    const response = await this.client.get('/admin/topics', { params: { subject_id: subjectId } });
    return response.data;
  }

  async updateTopic(id: number, data: { name?: string; subject_id?: number; description?: string }): Promise<TopicResponse> {
    const response = await this.client.put(`/admin/topics/${id}`, data);
    return response.data;
  }

  async deleteTopic(id: number): Promise<{ message: string }> {
    const response = await this.client.delete(`/admin/topics/${id}`);
    return response.data;
  }

  // Question Management
  async createQuestion(data: any): Promise<QuestionResponse> {
    const response = await this.client.post('/admin/questions', data);
    return response.data;
  }

  async getQuestions(params?: { subject_id?: number; topic_id?: number; difficulty?: string; page?: number; page_size?: number }): Promise<QuestionListResponse[]> {
    const response = await this.client.get('/admin/questions', { params });
    return response.data;
  }

  async getQuestion(id: number): Promise<QuestionResponse> {
    const response = await this.client.get(`/admin/questions/${id}`);
    return response.data;
  }

  async updateQuestion(id: number, data: any): Promise<QuestionResponse> {
    const response = await this.client.put(`/admin/questions/${id}`, data);
    return response.data;
  }

  async deleteQuestion(id: number): Promise<{ message: string }> {
    const response = await this.client.delete(`/admin/questions/${id}`);
    return response.data;
  }

  // Exam Management
  async createExam(data: any): Promise<ExamResponse> {
    const response = await this.client.post('/admin/exams', data);
    return response.data;
  }

  async getExams(availability?: string): Promise<ExamListResponse[]> {
    const response = await this.client.get('/admin/exams', { params: { availability } });
    return response.data;
  }

  async getExam(id: number): Promise<ExamResponse> {
    const response = await this.client.get(`/admin/exams/${id}`);
    return response.data;
  }

  async updateExam(id: number, data: any): Promise<ExamResponse> {
    const response = await this.client.put(`/admin/exams/${id}`, data);
    return response.data;
  }

  async deleteExam(id: number): Promise<{ message: string }> {
    const response = await this.client.delete(`/admin/exams/${id}`);
    return response.data;
  }

  async publishExam(id: number): Promise<{ message: string }> {
    const response = await this.client.post(`/admin/exams/${id}/publish`);
    return response.data;
  }

  async unpublishExam(id: number): Promise<{ message: string }> {
    const response = await this.client.post(`/admin/exams/${id}/unpublish`);
    return response.data;
  }

  async getExamAttempts(examId: number): Promise<ExamAttemptResponse[]> {
    const response = await this.client.get(`/admin/exams/${examId}/attempts`);
    return response.data;
  }

  // Question Paper Upload
  async uploadQuestionPaper(file: File): Promise<QuestionPaperUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await this.client.post('/admin/question-papers/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async processQuestionPaper(uploadId: number): Promise<QuestionPaperUploadResponse> {
    const response = await this.client.post(`/admin/question-papers/${uploadId}/process`);
    return response.data;
  }

  async getUploadStatus(uploadId: number): Promise<QuestionPaperUploadResponse> {
    const response = await this.client.get(`/admin/question-papers/${uploadId}`);
    return response.data;
  }

  async getExtractedQuestions(uploadId: number): Promise<ExtractedQuestionResponse[]> {
    const response = await this.client.get(`/admin/question-papers/${uploadId}/questions`);
    return response.data;
  }

  async updateExtractedQuestion(uploadId: number, questionId: number, data: any): Promise<ExtractedQuestionResponse> {
    const response = await this.client.put(`/admin/question-papers/${uploadId}/questions/${questionId}`, data);
    return response.data;
  }

  async deleteExtractedQuestion(uploadId: number, questionId: number): Promise<{ message: string }> {
    const response = await this.client.delete(`/admin/question-papers/${uploadId}/questions/${questionId}`);
    return response.data;
  }

  async saveToQuestionBank(uploadId: number, questionIds: number[]): Promise<QuestionResponse[]> {
    const response = await this.client.post(`/admin/question-papers/${uploadId}/save-to-bank`, { question_ids: questionIds });
    return response.data;
  }

  async createExamFromUpload(uploadId: number, data: any): Promise<ExamResponse> {
    const response = await this.client.post(`/admin/question-papers/${uploadId}/create-exam`, data);
    return response.data;
  }

  async getQuestionPapers(): Promise<QuestionPaperUploadResponse[]> {
    const response = await this.client.get('/admin/question-papers');
    return response.data;
  }
}

export const api = new ApiService();