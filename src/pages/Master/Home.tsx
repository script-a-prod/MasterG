import React, { useState, useEffect } from 'react';
import { useApp } from '@/src/store/AppContext';
import { format, isToday, parseISO, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import { ru } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Clock, CalendarDays, Bell, X, Box, Coins, AlertTriangle } from 'lucide-react';
import { ActualTime, Project } from '@/src/types';
import { Input } from '@/src/components/ui/input';
import { generateId } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/button';

export default function MasterHome() {
  const { currentUser, actuals, saveActual, plans, workplaces, changeRequests, projects, saveProject } = useApp();
  const [arrivalTimeInput, setArrivalTimeInput] = useState('');
  const [departureTimeInput, setDepartureTimeInput] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [hideNotifications, setHideNotifications] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (!currentUser) return null;

  const todayIso = format(currentTime, 'yyyy-MM-dd');
  
  let assignedWorkplace = '';
  let todayPlanObj = null;
  const myPlan = plans.find(p => p.userId === currentUser.id);
  if (myPlan) {
    const tp = myPlan.days.find(d => d.date.split('T')[0] === todayIso && d.isWorkingDay);
    if (tp) {
      todayPlanObj = tp;
      if (tp.workplaceId) {
        const wp = workplaces.find(w => w.id === tp.workplaceId);
        if (wp) {
          assignedWorkplace = wp.name;
        }
      }
    }
  }

  const todayActual = actuals.find(a => 
    a.userId === currentUser.id && a.date.split('T')[0] === todayIso
  );

  const hasArrived = !!todayActual?.arrivalTime;
  const hasDeparted = !!todayActual?.departureTime;

  useEffect(() => {
    if (!hasArrived && !arrivalTimeInput) {
      setArrivalTimeInput(format(currentTime, 'HH:mm'));
    }
    if (hasArrived && !hasDeparted && !departureTimeInput) {
      setDepartureTimeInput(format(currentTime, 'HH:mm'));
    }
  }, [hasArrived, hasDeparted, currentTime, arrivalTimeInput, departureTimeInput]);

  const handleCheckIn = () => {
    if (!arrivalTimeInput) return;
    const actual: ActualTime = todayActual ? {
      ...todayActual,
      arrivalTime: arrivalTimeInput
    } : {
      id: generateId(),
      userId: currentUser.id,
      date: new Date().toISOString(),
      arrivalTime: arrivalTimeInput,
      qcStatus: 'checking',
      deviceName: 'Device-1'
    };
    saveActual(actual);
  };

  const handleCheckOut = () => {
    if (!todayActual || !departureTimeInput) return;
    saveActual({
      ...todayActual,
      departureTime: departureTimeInput
    });
  };

  // Calculate current month stats
  let monthPlanDays = 0;
  let monthPlanHours = 0;
  let monthFactDays = 0;
  let monthFactHours = 0;

  const currentMonthStartIso = format(startOfMonth(currentTime), 'yyyy-MM-dd');
  const currentMonthEndIso = format(endOfMonth(currentTime), 'yyyy-MM-dd');

  if (myPlan) {
    myPlan.days.forEach(day => {
      const dayIso = day.date.split('T')[0];
      if (dayIso >= currentMonthStartIso && dayIso <= currentMonthEndIso && day.isWorkingDay && day.startTime && day.endTime) {
        monthPlanDays += 1;
        const [sh, sm] = day.startTime.split(':').map(Number);
        const [eh, em] = day.endTime.split(':').map(Number);
        const startMins = sh * 60 + sm;
        let endMins = eh * 60 + em;
        if (endMins < startMins) endMins += 24 * 60; // next day
        monthPlanHours += (endMins - startMins) / 60;
      }
    });
  }

  const userActuals = actuals.filter(a => {
      try {
          const aIso = format(parseISO(a.date), 'yyyy-MM-dd');
          return a.userId === currentUser.id && aIso >= currentMonthStartIso && aIso <= currentMonthEndIso;
      } catch {
          return a.userId === currentUser.id && a.date >= currentMonthStartIso && a.date <= currentMonthEndIso;
      }
  });

  userActuals.forEach(a => {
    if (a.arrivalTime && a.departureTime) {
      monthFactDays += 1;
      const [sh, sm] = a.arrivalTime.split(':').map(Number);
      const [eh, em] = a.departureTime.split(':').map(Number);
      const startMins = sh * 60 + sm;
      let endMins = eh * 60 + em;
      if (endMins < startMins) endMins += 24 * 60; // next day
      monthFactHours += (endMins - startMins) / 60;
    }
  });

  const recentResolvedRequests = changeRequests.filter(r => r.userId === currentUser.id && (r.status === 'approved' || r.status === 'rejected'));
  const notifications: string[] = [];
  
  if (!currentUser.documentDetails || !currentUser.documentDetails.inn) notifications.push('Пожалуйста, заполните паспортные данные и реквизиты в вашем Профиле для формирования договоров по проектам.');
  if (myPlan?.status === 'approved') notifications.push('Ваш график на текущую неделю утвержден администратором.');
  if (myPlan?.status === 'rejected') notifications.push('Ваш график был отклонен. Пожалуйста, внесите изменения и отправьте повторно.');
  
  recentResolvedRequests.forEach(r => {
    if (r.status === 'approved') notifications.push(`Заявка от ${format(parseISO(r.date), 'dd.MM')} согласована.`);
    if (r.status === 'rejected') notifications.push(`Заявка от ${format(parseISO(r.date), 'dd.MM')} отклонена (${r.adminComment || 'без комментария'}).`);
  });

  // Project Metrics & Queue
  const myProjects = projects.filter(p => p.assignedUserIds?.includes(currentUser.id));
  let totalProjectsDone = 0;
  let totalEarned = 0;
  let monthEarned = 0;
  
  myProjects.forEach(p => {
    if (p.status === 'accepted' || p.status === 'completed') {
      totalProjectsDone++;
      totalEarned += p.price || 0;
      if (p.deadline >= currentMonthStartIso && p.deadline <= currentMonthEndIso) {
        monthEarned += p.price || 0;
      }
    }
    
    // Check for recent assignments
    if ((p.status === 'planning' || p.status === 'in_progress' || p.status === 'rework') && p.assignedAt?.[currentUser.id]) {
      const daysSince = differenceInDays(currentTime, parseISO(p.assignedAt[currentUser.id]));
      if (daysSince <= 3) {
        notifications.push(`Новый проект: ${p.name} (до ${format(parseISO(p.deadline), 'dd.MM')}). ${p.assignmentConditions ? 'Условия: ' + p.assignmentConditions : ''}`);
      }
    }
  });

  const queueProjects = myProjects.filter(p => p.status === 'planning' || p.status === 'in_progress' || p.status === 'rework');
  
  // Rework has highest priority
  let currentActiveProject = queueProjects.find(p => p.status === 'rework');
  if (!currentActiveProject) {
     currentActiveProject = queueProjects.find(p => p.status === 'in_progress' || p.status === 'planning');
     if (currentActiveProject && currentActiveProject.status === 'planning') {
        const startedAt = { ...(currentActiveProject.startedAt || {}), [currentUser.id]: new Date().toISOString() };
        // We do not save state in render, so we just treat it as active but we'll update status later when possible or leave as 'planning' until they check in? Actually, the logic usually transitions it to in_progress. Let's just treat it as active.
     }
  }
  
  const inQcProjects = myProjects.filter(p => p.status === 'in_qc');
  
  const handleSetInQc = (proj: Project) => {
    saveProject({ ...proj, status: 'in_qc' });

    // Advance queue for the master
    const remainingQueue = myProjects.filter(p => p.id !== proj.id && (p.status === 'planning' || p.status === 'in_progress' || p.status === 'rework'));
    const nextProj = remainingQueue.find(p => p.status === 'rework') || remainingQueue.find(p => p.status === 'planning' || p.status === 'in_progress');
    
    if (nextProj && nextProj.status === 'planning') {
       saveProject({ ...nextProj, status: 'in_progress', startedAt: { ...(nextProj.startedAt || {}), [currentUser.id]: new Date().toISOString() } });
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] py-8 w-full max-w-md mx-auto relative">
      
      {/* Notifications Panel */}
      <AnimatePresence>
        {!hideNotifications && notifications.length > 0 && (
          <motion.div 
             initial={{ y: -20, opacity: 0 }}
             animate={{ y: 0, opacity: 1 }}
             exit={{ opacity: 0, scale: 0.95, height: 0, marginBottom: 0 }}
             className="w-full mb-6 bg-slate-800 text-slate-100 rounded-2xl p-4 shadow-xl border border-slate-700/50 relative overflow-hidden"
          >
             <button onClick={() => setHideNotifications(true)} className="absolute top-3 right-3 text-slate-400 hover:text-white transition-colors">
               <X className="w-4 h-4" />
             </button>
             <div className="flex items-center gap-2 font-bold mb-3 text-indigo-400">
               <Bell className="w-5 h-5" /> Уведомления ({notifications.length})
             </div>
             <ul className="space-y-2 text-sm text-slate-300">
                {notifications.map((n, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-indigo-500">•</span>
                    <span>{n}</span>
                  </li>
                ))}
             </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full bg-white rounded-3xl p-6 md:p-8 text-center shadow-xl shadow-slate-200/50 border border-slate-100 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-2 bg-indigo-500"></div>
        
        <p className="text-slate-500 font-medium mb-1 capitalize">
          {format(currentTime, 'EEEE, d MMMM', { locale: ru })}
        </p>
        <h1 className="text-5xl font-extrabold text-slate-900 tracking-tighter mb-8 tabular-nums">
          {format(currentTime, 'HH:mm')}
        </h1>

        {assignedWorkplace && (
          <div className="bg-slate-50 rounded-xl p-3 mb-6 border border-slate-100 flex flex-col gap-2">
            <div className="flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-slate-400" />
              <span className="text-sm text-slate-600 font-medium">Смена: {assignedWorkplace.split('-')[0].trim()}</span>
            </div>
            {todayPlanObj && todayPlanObj.startTime && todayPlanObj.endTime && (
              <div className="flex items-center justify-center gap-4 text-sm font-medium text-slate-500">
                <span>План приход: <strong className="text-slate-700">{todayPlanObj.startTime}</strong></span>
                <span>План уход: <strong className="text-slate-700">{todayPlanObj.endTime}</strong></span>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col gap-4">
          {!hasArrived ? (
            <motion.div className="space-y-4">
              <div className="flex flex-col text-left space-y-2">
                <label className="text-sm font-medium text-slate-700">Фактическое время прихода</label>
                <Input 
                  type="time" 
                  value={arrivalTimeInput} 
                  onChange={e => setArrivalTimeInput(e.target.value)}
                  className="text-center font-bold text-xl h-14 bg-slate-50 border-slate-200 rounded-xl" 
                />
              </div>
              <motion.button
                disabled={currentTime.getHours() < 7}
                whileHover={{ scale: currentTime.getHours() >= 7 ? 1.02 : 1 }}
                whileTap={{ scale: currentTime.getHours() >= 7 ? 0.98 : 1 }}
                onClick={handleCheckIn}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-colors shadow-lg ${currentTime.getHours() >= 7 ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                 {currentTime.getHours() < 7 ? 'Доступно после 07:00' : 'Отметить приход'}
              </motion.button>
            </motion.div>
          ) : !hasDeparted ? (
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl border border-emerald-100 text-emerald-800">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="font-bold">Приход</span>
                </div>
                <span className="font-mono font-bold text-lg">{todayActual.arrivalTime}</span>
              </div>
              
              <div className="flex flex-col text-left space-y-2 border-t border-slate-100 pt-6">
                <label className="text-sm font-medium text-slate-700">Фактическое время ухода</label>
                <Input 
                  type="time" 
                  value={departureTimeInput} 
                  onChange={e => setDepartureTimeInput(e.target.value)}
                  className="text-center font-bold text-xl h-14 bg-slate-50 border-slate-200 rounded-xl" 
                />
              </div>

              <motion.button
                disabled={currentTime.getHours() < 17}
                whileHover={{ scale: currentTime.getHours() >= 17 ? 1.02 : 1 }}
                whileTap={{ scale: currentTime.getHours() >= 17 ? 0.98 : 1 }}
                onClick={handleCheckOut}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-colors shadow-lg ${currentTime.getHours() >= 17 ? 'bg-slate-800 hover:bg-slate-900 text-white shadow-slate-800/20' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                {currentTime.getHours() < 17 ? 'Доступно после 17:00' : 'Отметить уход'}
              </motion.button>
            </motion.div>
          ) : (
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl border border-emerald-100 text-emerald-800">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="font-bold">Приход</span>
                </div>
                <span className="font-mono font-bold text-lg">{todayActual.arrivalTime}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-100 rounded-xl border border-slate-200 text-slate-700">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-slate-500" />
                  <span className="font-bold">Уход</span>
                </div>
                <span className="font-mono font-bold text-lg">{todayActual.departureTime}</span>
              </div>
              <p className="text-sm text-slate-500 mt-4">
                Отличная работа сегодня! Отдыхайте.
              </p>
            </motion.div>
          )}
        </div>
      </motion.div>

      {/* Current Month Stats */}
      {myPlan && (
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="w-full bg-white rounded-3xl p-6 mt-6 shadow-sm border border-slate-200 text-left"
        >
          <div className="flex items-center gap-2 mb-4">
            <CalendarDays className="w-5 h-5 text-indigo-500" />
            <h3 className="font-bold text-slate-800 capitalize">Статистика за {format(currentTime, 'LLLL', { locale: ru })}</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col gap-1">
              <div className="text-sm text-slate-500 mb-1">Отработано дней</div>
              <div className="text-2xl font-black text-slate-900">{monthFactDays} <span className="text-sm font-medium text-slate-400">/ {monthPlanDays}</span></div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col gap-1">
              <div className="text-sm text-slate-500 mb-1">Отработано часов</div>
              <div className="text-2xl font-black text-slate-900">{monthFactHours.toFixed(0)} <span className="text-sm font-medium text-slate-400">/ {monthPlanHours.toFixed(0)}</span></div>
            </div>
            <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 flex flex-col gap-1">
              <div className="text-sm text-emerald-700 mb-1">Заработано (за месяц)</div>
              <div className="text-xl font-black text-emerald-900">{monthEarned.toLocaleString()} ₽</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col gap-1">
              <div className="text-sm text-slate-500 mb-1">Всего заработано</div>
              <div className="text-xl font-black text-slate-900">{totalEarned.toLocaleString()} ₽</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col gap-1 col-span-2 text-center">
              <div className="text-sm text-slate-500 mb-1">Всего собрано изделий</div>
              <div className="text-2xl font-black text-slate-900">{totalProjectsDone} шт</div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Projects and Queue */}
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="w-full bg-white rounded-3xl p-6 mt-6 shadow-sm border border-slate-200 text-left"
      >
        <div className="flex items-center gap-2 mb-4">
          <Box className="w-5 h-5 text-indigo-500" />
          <h3 className="font-bold text-slate-800">Проекты в работе</h3>
        </div>

        {currentActiveProject ? (
           <div className="mb-6 p-4 bg-indigo-50 border border-indigo-100 rounded-2xl">
              <div className="flex justify-between items-start mb-2">
                 <h4 className="font-bold text-indigo-900 text-lg">{currentActiveProject.name}</h4>
                 {currentActiveProject.status === 'rework' && (
                    <span className="bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded text-xs uppercase tracking-wider">Переделка</span>
                 )}
                 {currentActiveProject.status !== 'rework' && (
                    <span className="bg-indigo-200 text-indigo-800 font-bold px-2 py-0.5 rounded text-xs uppercase tracking-wider">Текущий</span>
                 )}
              </div>
              <p className="text-sm text-indigo-700 opacity-80 mb-4 tracking-tight">Дедлайн: <span className="font-bold">{format(parseISO(currentActiveProject.deadline), 'dd.MM')}</span> • Точек: {currentActiveProject.points}</p>
              
              <Button onClick={() => handleSetInQc(currentActiveProject!)} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-12 rounded-xl">
                 Передать на ОТК
              </Button>
           </div>
        ) : (
           <div className="mb-6 p-6 text-center border-2 border-dashed border-slate-100 rounded-2xl text-slate-400 font-medium">
             Нет текущих проектов в работе
           </div>
        )}

        {inQcProjects.length > 0 && (
           <div className="mb-6 space-y-2">
              <h4 className="font-bold text-slate-700 text-sm mb-2">На проверке ОТК ({inQcProjects.length})</h4>
              {inQcProjects.map(p => (
                 <div key={p.id} className="flex justify-between items-center bg-amber-50 rounded-xl p-3 border border-amber-100">
                    <span className="font-bold text-amber-900">{p.name}</span>
                    <span className="text-xs font-bold bg-amber-200 text-amber-800 px-2 py-0.5 rounded">В ОТК</span>
                 </div>
              ))}
           </div>
        )}

        <div className="flex items-center gap-2 mb-3 mt-4">
          <h4 className="font-bold text-slate-700 text-sm">Очередь проектов</h4>
          <span className="bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded text-xs">{queueProjects.length > 0 ? (currentActiveProject ? queueProjects.length - 1 : queueProjects.length) : 0}</span>
        </div>
        
        <div className="space-y-2">
           {queueProjects.filter(p => p.id !== currentActiveProject?.id).map(p => (
              <div key={p.id} className="flex flex-col bg-slate-50 rounded-xl p-3 border border-slate-100">
                 <div className="flex justify-between items-center">
                   <span className="font-bold text-slate-800">{p.name}</span>
                   <span className="font-medium text-emerald-600 text-sm">{p.price.toLocaleString()} ₽</span>
                 </div>
                 <div className="text-xs text-slate-500 mt-1">Дедлайн: {format(parseISO(p.deadline), 'dd.MM')}</div>
              </div>
           ))}
           {queueProjects.length <= (currentActiveProject ? 1 : 0) && (
              <div className="text-sm text-slate-400 italic">Очередь пуста</div>
           )}
        </div>

      </motion.div>
    </div>
  );
}
