import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './store/AppContext';
import Login from './pages/Auth/Login';
import Navigation from './components/Navigation';
import MasterHome from './pages/Master/Home';
import WeeklyPlanning from './pages/Master/WeeklyPlanning';
import CurrentWeek from './pages/Master/CurrentWeek';
import MasterRequests from './pages/Master/MasterRequests';
import Dashboard from './pages/Admin/Dashboard';
import AdminRequests from './pages/Admin/AdminRequests';
import MasterPlansList from './pages/Admin/MasterPlans';
import UsersList from './pages/Admin/UsersList';
import WorkplacesList from './pages/Admin/WorkplacesList';
import AdminProjects from './pages/Admin/Projects';
import ChiefProjects from './pages/ChiefEngineer/Projects';
import MasterProfile from './pages/Master/Profile';
import Splash from './components/Splash';

function ProtectedRoute({ children, role }: { children: React.ReactNode, role?: 'master' | 'admin' | 'chief_engineer' }) {
  const { currentUser } = useApp();
  
  if (!currentUser) return <Navigate to="/login" replace />;
  if (role && currentUser.role !== role) {
    if (currentUser.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    if (currentUser.role === 'chief_engineer') return <Navigate to="/chief/projects" replace />;
    return <Navigate to="/master/plan" replace />;
  }
  
  return <>{children}</>;
}

function DefaultRedirect() {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (currentUser.role === 'chief_engineer') return <Navigate to="/chief/projects" replace />;
  return <Navigate to="/master/home" replace />;
}

function AppRoutes() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      <Navigation />
      <main className="flex-1 p-2 sm:p-6 flex flex-col gap-6 max-w-[1200px] w-full mx-auto pb-24 sm:pb-8">
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route path="/master/home" element={<ProtectedRoute role="master"><MasterHome /></ProtectedRoute>} />
          <Route path="/master/plan" element={<ProtectedRoute role="master"><WeeklyPlanning /></ProtectedRoute>} />
          <Route path="/master/fact" element={<ProtectedRoute role="master"><CurrentWeek /></ProtectedRoute>} />
          <Route path="/master/requests" element={<ProtectedRoute role="master"><MasterRequests /></ProtectedRoute>} />
          <Route path="/master/profile" element={<ProtectedRoute role="master"><MasterProfile /></ProtectedRoute>} />
          
          <Route path="/admin/dashboard" element={<ProtectedRoute role="admin"><Dashboard /></ProtectedRoute>} />
          <Route path="/admin/requests" element={<ProtectedRoute role="admin"><AdminRequests /></ProtectedRoute>} />
          <Route path="/admin/plans" element={<ProtectedRoute role="admin"><MasterPlansList /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute role="admin"><UsersList /></ProtectedRoute>} />
          <Route path="/admin/workplaces" element={<ProtectedRoute role="admin"><WorkplacesList /></ProtectedRoute>} />
          <Route path="/admin/projects" element={<ProtectedRoute role="admin"><AdminProjects /></ProtectedRoute>} />
          
          <Route path="/chief/projects" element={<ProtectedRoute role="chief_engineer"><ChiefProjects /></ProtectedRoute>} />
          
          <Route path="/" element={<DefaultRedirect />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
