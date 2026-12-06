import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { StudentLayout, AuthLayout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { ExamsList } from './pages/ExamsList';
import { ExamInstructions } from './pages/ExamInstructions';
import { ExamInterface } from './pages/ExamInterface';
import { ExamResult } from './pages/ExamResult';
import { ExamHistory } from './pages/ExamHistory';
import { Analytics } from './pages/Analytics';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <StudentLayout>
        {children}
      </StudentLayout>
    </AuthProvider>
  );
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthLayout>
        {children}
      </AuthLayout>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={
        <PublicRoute>
          <Login />
        </PublicRoute>
      } />
      <Route path="/register" element={
        <PublicRoute>
          <Register />
        </PublicRoute>
      } />
      <Route path="/forgot-password" element={
        <PublicRoute>
          <div className="card-white p-6 text-center">
            <h2 className="text-xl font-bold text-charcoal mb-4">Forgot Password</h2>
            <p className="text-muted-gray">Forgot password page - coming soon</p>
          </div>
        </PublicRoute>
      } />
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      } />
      <Route path="/exams" element={
        <ProtectedRoute>
          <ExamsList />
        </ProtectedRoute>
      } />
      <Route path="/exam/:id/instructions" element={
        <ProtectedRoute>
          <ExamInstructions />
        </ProtectedRoute>
      } />
      <Route path="/exam/:id" element={
        <ProtectedRoute>
          <ExamInterface />
        </ProtectedRoute>
      } />
      <Route path="/exam/:id/result" element={
        <ProtectedRoute>
          <ExamResult />
        </ProtectedRoute>
      } />
      <Route path="/history" element={
        <ProtectedRoute>
          <ExamHistory />
        </ProtectedRoute>
      } />
      <Route path="/analytics" element={
        <ProtectedRoute>
          <Analytics />
        </ProtectedRoute>
      } />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}