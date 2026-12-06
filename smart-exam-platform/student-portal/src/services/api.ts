import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { Token, User, AvailableExam, ExamInstructions, ExamAttempt, ExamResult, ExamAnalysis, TimeAnalysis, PerformanceDashboard, ExamHistoryItem, PaginatedResponse, AnswerSubmit } from '../types';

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
  async register(data: { email: string; full_name: string; password: string }): Promise<User> {
    const response = await this.client.post('/auth/register', data);
    return response.data;
  }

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

  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await this.client.post('/auth/forgot-password', { email });
    return response.data;
  }

  async resetPassword(token: string, new_password: string): Promise<{ message: string }> {
    const response = await this.client.post('/auth/reset-password', { token, new_password });
    return response.data;
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get('/auth/me');
    return response.data;
  }

  async updateProfile(data: { full_name?: string; email?: string }): Promise<User> {
    const response = await this.client.put('/auth/me', data);
    return response.data;
  }

  async changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
    const response = await this.client.put('/auth/change-password', { current_password, new_password });
    return response.data;
  }

  // Student endpoints
  async getDashboard(): Promise<{
    welcome_message: string;
    total_exams_completed: number;
    available_exams_count: number;
    avg_percentage: number;
    overall_accuracy: number;
    total_exam_time: number;
    strong_topics: any[];
    weak_topics: any[];
    recent_results: ExamAttempt[];
    performance_improvement: any[];
  }> {
    const response = await this.client.get('/student/dashboard');
    return response.data;
  }

  async getAvailableExams(): Promise<AvailableExam[]> {
    const response = await this.client.get('/student/exams');
    return response.data;
  }

  async getExamInstructions(examId: number): Promise<ExamInstructions> {
    const response = await this.client.get(`/student/exams/${examId}/instructions`);
    return response.data;
  }

  async startExamAttempt(examId: number): Promise<{
    attempt_id: number;
    exam: any;
    time_remaining_seconds: number;
    questions: any[];
  }> {
    const response = await this.client.post('/student/attempts/start', { exam_id: examId });
    return response.data;
  }

  async getExamAttempt(attemptId: number): Promise<ExamAttempt> {
    const response = await this.client.get(`/student/attempts/${attemptId}`);
    return response.data;
  }

  async saveAnswers(attemptId: number, answers: AnswerSubmit[]): Promise<{ message: string }> {
    const response = await this.client.post(`/student/attempts/${attemptId}/answers`, { answers });
    return response.data;
  }

  async updateQuestionTime(attemptId: number, questionId: number, timeSpentSeconds: number): Promise<{ message: string; time_spent_seconds: number }> {
    const response = await this.client.post(`/student/attempts/${attemptId}/time`, {
      question_id: questionId,
      time_spent_seconds: timeSpentSeconds,
    });
    return response.data;
  }

  async submitExam(attemptId: number, answers?: AnswerSubmit[]): Promise<ExamResult> {
    const response = await this.client.post(`/student/attempts/${attemptId}/submit`, { answers });
    return response.data;
  }

  async getExamResult(attemptId: number): Promise<ExamResult> {
    const response = await this.client.get(`/student/attempts/${attemptId}/result`);
    return response.data;
  }

  async getExamAnalysis(attemptId: number): Promise<ExamAnalysis> {
    const response = await this.client.get(`/student/attempts/${attemptId}/analysis`);
    return response.data;
  }

  async getTimeAnalysis(attemptId: number): Promise<TimeAnalysis> {
    const response = await this.client.get(`/student/attempts/${attemptId}/time-analysis`);
    return response.data;
  }

  async getPerformanceDashboard(): Promise<PerformanceDashboard> {
    const response = await this.client.get('/student/analytics/overview');
    return response.data;
  }

  async getSubjectAnalytics(): Promise<any[]> {
    const response = await this.client.get('/student/analytics/subjects');
    return response.data;
  }

  async getTopicAnalytics(): Promise<any[]> {
    const response = await this.client.get('/student/analytics/topics');
    return response.data;
  }

  async getExamHistory(params?: {
    subject_id?: number;
    start_date?: string;
    end_date?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<ExamHistoryItem>> {
    const response = await this.client.get('/student/history', { params });
    return response.data;
  }
}

export const api = new ApiService();