import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { AdminLayout, AuthLayout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Subjects } from './pages/Subjects';
import { Topics } from './pages/Topics';
import { Questions } from './pages/Questions';
import { Exams } from './pages/Exams';
import { Upload } from './pages/Upload';
import { Results } from './pages/Results';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AdminLayout>
        {children}
      </AdminLayout>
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
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      } />
      <Route path="/subjects" element={
        <ProtectedRoute>
          <Subjects />
        </ProtectedRoute>
      } />
      <Route path="/topics" element={
        <ProtectedRoute>
          <Topics />
        </ProtectedRoute>
      } />
      <Route path="/questions" element={
        <ProtectedRoute>
          <Questions />
        </ProtectedRoute>
      } />
      <Route path="/exams" element={
        <ProtectedRoute>
          <Exams />
        </ProtectedRoute>
      } />
      <Route path="/exams/new" element={
        <ProtectedRoute>
          <Exams />
        </ProtectedRoute>
      } />
      <Route path="/upload" element={
        <ProtectedRoute>
          <Upload />
        </ProtectedRoute>
      } />
      <Route path="/results" element={
        <ProtectedRoute>
          <Results />
        </ProtectedRoute>
      } />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}