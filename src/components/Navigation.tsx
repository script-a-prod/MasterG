import React from 'react';
import { useApp } from '@/src/store/AppContext';
import { Button } from './ui/button';
import { Calendar, CheckSquare, LogOut, LayoutDashboard, Users, Map, FileStack, ListTodo, Box } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

export default function Navigation() {
  const { currentUser, logout, changeRequests, plans } = useApp();
  const location = useLocation();

  if (!currentUser) return null;

  const isMaster = currentUser.role === 'master';
  const isAdmin = currentUser.role === 'admin';
  const isChiefEngineer = currentUser.role === 'chief_engineer';

  const pendingRequestsCount = changeRequests.filter(r => r.status === 'pending').length;
  const pendingPlansCount = plans.filter(p => p.status === 'pending').length;

  const NavItemContent = ({ icon, label, active, badge }: { icon: React.ReactNode, label: string, active: boolean, badge?: number }) => (
    <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 relative">
      <div className={`p-1.5 sm:p-0 rounded-full transition-colors ${active ? 'bg-indigo-100 sm:bg-transparent text-indigo-600' : 'text-slate-500'}`}>
        {icon}
      </div>
      <span className={`text-[10px] sm:text-sm font-medium ${active ? 'text-indigo-600' : 'text-slate-500'}`}>{label}</span>
      {badge ? (
        <span className="absolute -top-1 -right-2 sm:-top-2 sm:-right-3 bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center border border-white">
          {badge}
        </span>
      ) : null}
    </div>
  );

  const NavItem = ({ to, icon, label, badge }: { to: string, icon: React.ReactNode, label: string, badge?: number }) => {
    const active = location.pathname.startsWith(to);
    return (
      <Link 
        to={to} 
        className="flex-1 sm:flex-none flex items-center justify-center sm:justify-start px-1 py-2 sm:py-5 relative group"
      >
        <NavItemContent icon={icon} label={label} active={active} badge={badge} />
        {active && (
          <motion.div 
            layoutId="navTab" 
            className="absolute -top-[1px] sm:-bottom-[2px] sm:top-auto left-0 right-0 h-1 bg-indigo-600 rounded-b sm:rounded-t" 
          />
        )}
      </Link>
    );
  };

  return (
    <>
      <nav className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 shrink-0 z-50 relative">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xs">МГ</span>
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900 hidden sm:block">Мастер График</span>
          </div>
          <div className="hidden sm:flex items-center gap-6">
            {isMaster && (
              <>
                <NavItem to="/master/home" icon={<LayoutDashboard className="w-4 h-4"/>} label="Главная" />
                <NavItem to="/master/plan" icon={<Calendar className="w-4 h-4"/>} label="План" />
                <NavItem to="/master/fact" icon={<CheckSquare className="w-4 h-4"/>} label="Факт" />
                <NavItem to="/master/requests" icon={<FileStack className="w-4 h-4"/>} label="Заявки" />
              </>
            )}
            {isAdmin && (
              <>
                <NavItem to="/admin/dashboard" icon={<LayoutDashboard className="w-4 h-4"/>} label="Обзор" />
                <NavItem to="/admin/projects" icon={<Box className="w-4 h-4"/>} label="Проекты" />
                <NavItem to="/admin/requests" icon={<CheckSquare className="w-4 h-4"/>} label="Заявки" badge={pendingRequestsCount > 0 ? pendingRequestsCount : undefined} />
                <NavItem to="/admin/plans" icon={<ListTodo className="w-4 h-4"/>} label="Планы" badge={pendingPlansCount > 0 ? pendingPlansCount : undefined} />
                <NavItem to="/admin/users" icon={<Users className="w-4 h-4"/>} label="Мастера" />
                <NavItem to="/admin/workplaces" icon={<Map className="w-4 h-4"/>} label="Рабочие места" />
              </>
            )}
            {isChiefEngineer && (
              <>
                <NavItem to="/chief/projects" icon={<Box className="w-4 h-4"/>} label="Проекты" />
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-slate-400">Пользователь</p>
            {isMaster ? (
              <Link to="/master/profile"><p className="text-sm font-semibold text-slate-700 hover:text-indigo-600 transition-colors">{currentUser.name}</p></Link>
            ) : (
              <p className="text-sm font-semibold text-slate-700">{currentUser.name}</p>
            )}
          </div>
          <Link to={isMaster ? "/master/profile" : "#"} className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold uppercase overflow-hidden text-xs sm:text-base hover:bg-slate-200 transition-colors">
            {currentUser.name.charAt(0)}
          </Link>
          <Button variant="ghost" size="icon" onClick={logout} className="text-slate-500 w-8 h-8 sm:w-10 sm:h-10">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </nav>

      {/* Mobile Bottom Navigation */}
      <AnimatePresence>
        <motion.nav 
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex items-center overflow-x-auto scrollbar-hide px-2 pb-safe pt-1 z-50 h-16 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] justify-start min-w-full"
        >
          <div className="flex w-full justify-around min-w-max">
          {isMaster && (
            <>
              <NavItem to="/master/home" icon={<LayoutDashboard className="w-5 h-5"/>} label="Главная" />
              <NavItem to="/master/plan" icon={<Calendar className="w-5 h-5"/>} label="План" />
              <NavItem to="/master/fact" icon={<CheckSquare className="w-5 h-5"/>} label="Факт" />
              <NavItem to="/master/requests" icon={<FileStack className="w-5 h-5"/>} label="Заявки" />
            </>
          )}
          {isAdmin && (
            <>
              <NavItem to="/admin/dashboard" icon={<LayoutDashboard className="w-5 h-5"/>} label="Домой" />
              <NavItem to="/admin/projects" icon={<Box className="w-5 h-5"/>} label="Проекты" />
              <NavItem to="/admin/requests" icon={<CheckSquare className="w-5 h-5"/>} label="Заявки" badge={pendingRequestsCount > 0 ? pendingRequestsCount : undefined} />
              <NavItem to="/admin/users" icon={<Users className="w-5 h-5"/>} label="Люди" />
            </>
          )}
          {isChiefEngineer && (
            <>
              <NavItem to="/chief/projects" icon={<Box className="w-5 h-5"/>} label="Проекты" />
            </>
          )}
          </div>
        </motion.nav>
      </AnimatePresence>
    </>
  );
}
