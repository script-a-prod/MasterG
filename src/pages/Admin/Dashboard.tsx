import React, { useState } from 'react';
import { useApp } from '@/src/store/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Users, FileStack, CheckCircle2, Map, Calendar as CalendarIcon, Plus, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { startOfWeek, addDays, format, parseISO, isToday, startOfMonth } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { Modal } from '@/src/components/ui/modal';
import { Label } from '@/src/components/ui/label';
import { Input } from '@/src/components/ui/input';
import { WeeklyPlan, PlanDay } from '@/src/types';
import { generateId } from '@/src/lib/utils';

export default function Dashboard() {
  const { changeRequests, plans, users, workplaces, savePlan, saveUser, actuals, projects } = useApp();
  const [showReserve, setShowReserve] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignData, setAssignData] = useState<{ userId?: string; wpId?: string; date: Date } | null>(null);
  const [assignWp, setAssignWp] = useState('');
  const [assignUser, setAssignUser] = useState('');
  const [assignStart, setAssignStart] = useState('08:00');
  const [assignEnd, setAssignEnd] = useState('17:00');
  const [weekOffset, setWeekOffset] = useState(0);

  const pendingRequests = changeRequests.filter(req => req.status === 'pending').length;
  const lockedPlans = plans.filter(p => p.isLocked).length;

  // Calculate workplaces capacity
  const totalCapacity = workplaces.filter(w => w.status === 'active').reduce((sum, w) => sum + w.capacity, 0);
  const occupiedToday = plans.reduce((count, p) => {
    const user = users.find(u => u.id === p.userId);
    if (!user || !user.isActive) return count;
    const todayPlan = p.days.find(d => isToday(parseISO(d.date)) && d.isWorkingDay);
    return todayPlan ? count + 1 : count;
  }, 0);
  const freeSpots = Math.max(0, totalCapacity - occupiedToday);

  // Calculate active and reserve masters
  const activeMastersCount = users.filter(u => u.role === 'master' && u.isActive).length;
  const reserveMastersCount = users.filter(u => u.role === 'master' && !u.isActive).length;

  // Project Metrics
  const projectsInProgress = projects.filter(p => p.status === 'in_progress' || p.status === 'rework');
  const inProgressAmount = projectsInProgress.reduce((sum, p) => sum + (p.price || 0), 0);
  const acceptedProjects = projects.filter(p => p.status === 'accepted' || p.status === 'completed');
  const acceptedAmount = acceptedProjects.reduce((sum, p) => sum + (p.price || 0), 0);
  const reworksCount = projects.filter(p => p.status === 'rework').length;
  const queueCount = projects.filter(p => p.status === 'planning').length;

  // Discipline Today
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const plannedTodayList = plans.filter(p => (p.status === 'approved' || p.isLocked) && p.days.some(d => d.isWorkingDay && d.date.includes(todayStr)));
  const plannedTodayCount = plannedTodayList.length;
  const checkedInTodayCount = (actuals || []).filter(a => a.date.includes(todayStr) && a.arrivalTime).length;
  const latesTodayCount = (actuals || []).filter(a => {
      if (!a.date.includes(todayStr) || !a.arrivalTime) return false;
      const plan = plans.find(p => p.userId === a.userId && (p.status === 'approved' || p.isLocked));
      if (!plan) return false;
      const dayPlan = plan.days.find(d => d.date.includes(todayStr));
      if (!dayPlan || !dayPlan.startTime) return false;
      return a.arrivalTime > dayPlan.startTime;
  }).length;
  const missingTodayCount = Math.max(0, plannedTodayCount - checkedInTodayCount);

  // Grid logic
  const weekStart = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), weekOffset * 7);
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));
  const activeWorkplaces = workplaces.filter(w => w.status === 'active');

  // Plan vs Fact Data
  const planFactData = Array.from({ length: 7 }).map((_, i) => {
    const day = addDays(weekStart, i);
    const dateStr = format(day, 'yyyy-MM-dd');
    let planHours = 0;
    let factHours = 0;

    // Calculate plan hours
    for (const plan of plans) {
      if (plan.status !== 'approved' && !plan.isLocked) continue;
      const dayPlan = plan.days.find(d => { try { return format(parseISO(d.date), 'yyyy-MM-dd') === dateStr; } catch { return d.date.includes(dateStr); } });
      if (dayPlan && dayPlan.isWorkingDay && dayPlan.startTime && dayPlan.endTime) {
         try {
             // simplified hours logic
             const h1 = parseInt(dayPlan.startTime.split(':')[0]);
             const m1 = parseInt(dayPlan.startTime.split(':')[1]);
             const h2 = parseInt(dayPlan.endTime.split(':')[0]);
             const m2 = parseInt(dayPlan.endTime.split(':')[1]);
             planHours += (h2 + m2/60) - (h1 + m1/60);
         } catch(e) {}
      }
    }

    // Calculate fact hours
    for (const actual of actuals || []) {
       if (actual.date.includes(dateStr) && actual.arrivalTime && actual.departureTime) {
         try {
             const h1 = parseInt(actual.arrivalTime.split(':')[0]);
             const m1 = parseInt(actual.arrivalTime.split(':')[1]);
             const h2 = parseInt(actual.departureTime.split(':')[0]);
             const m2 = parseInt(actual.departureTime.split(':')[1]);
             const diff = (h2 + m2/60) - (h1 + m1/60);
             if (diff > 0) factHours += diff;
         } catch(e) {}
       }
    }

    return {
       name: format(day, 'EE', { locale: ru }),
       plan: parseFloat(planHours.toFixed(1)),
       fact: parseFloat(factHours.toFixed(1))
    };
  });

  const getWorkplaceDayStatus = (wpId: string, targetDate: Date) => {
    const targetDateStr = format(targetDate, 'yyyy-MM-dd');
    const assignedMasters = [];
    
    for (const plan of plans) {
      if (plan.status !== 'approved' && !plan.isLocked) continue;
      
      const day = plan.days.find(d => {
        try {
          return d.workplaceId === wpId && d.isWorkingDay && format(parseISO(d.date), 'yyyy-MM-dd') === targetDateStr;
        } catch {
          return d.workplaceId === wpId && d.isWorkingDay && d.date.includes(targetDateStr);
        }
      });

      if (day) {
        const user = users.find(u => u.id === plan.userId);
        const actual = actuals?.find(a => {
            try { return a.userId === plan.userId && format(parseISO(a.date), 'yyyy-MM-dd') === targetDateStr; }
            catch { return a.userId === plan.userId && a.date.includes(targetDateStr); }
        });
        const dayIndex = plan.days.findIndex(dl => dl === day);
        let activeProjectName = null;
        let daysWorked = 0;
        let queuedProjectsCount = 0;
        
        if (user) {
           const userProjects = projects?.filter(p => p.assignedUserIds?.includes(user.id) && (p.status === 'in_progress' || p.status === 'planning')) || [];
           if (userProjects.length > 0) {
              activeProjectName = userProjects[0].name;
              // estimate days worked by checking user actuals where this project's devices or just logged days after project creation
              const userWorkedDays = actuals?.filter(a => a.userId === user.id && a.arrivalTime && new Date(a.date) >= new Date(userProjects[0].createdAt || 0)).length || 0;
              daysWorked = userWorkedDays;
              queuedProjectsCount = userProjects.length - 1;
           }
        }

        assignedMasters.push({ user, plan, day, actual, dayIndex, activeProjectName, daysWorked, queuedProjectsCount });
      }
    }
    
    return assignedMasters;
  };

  const handleRemoveAssignment = (e: React.MouseEvent, planId: string, dayIndex: number) => {
    e.stopPropagation();
    if (confirm('Вы уверены, что хотите снять мастера с этого рабочего места?')) {
        const plan = plans.find(p => p.id === planId);
        if (plan) {
            const newPlan = { ...plan };
            newPlan.days = [...newPlan.days];
            newPlan.days[dayIndex] = { ...newPlan.days[dayIndex], isWorkingDay: false, workplaceId: undefined };
            savePlan(newPlan);
        }
    }
  };

  const handleWpCellClick = (wpId: string, date: Date) => {
    setAssignData({ wpId, date });
    setAssignWp(wpId);
    setAssignUser('');
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignData || !assignWp || !assignUser) return;
    
    const targetUserId = assignUser;
    
    // Check if user is in reserve, if so activate them
    const userToAssign = users.find(u => u.id === targetUserId);
    if (userToAssign && !userToAssign.isActive) {
       saveUser({ ...userToAssign, isActive: true });
    }

    const targetDateStr = format(assignData.date, 'yyyy-MM-dd');
    const targetMonth = startOfMonth(assignData.date);
    const startIso = format(targetMonth, 'yyyy-MM-dd');
    
    // find or create plan
    let plan = plans.find(p => p.userId === targetUserId && p.startDate === startIso);
    if (!plan) {
      plan = {
        id: generateId(),
        userId: targetUserId,
        startDate: startIso,
        isLocked: true, 
        status: 'approved',
        days: []
      };
    } else {
      plan = { ...plan, isLocked: true, status: 'approved' }; // copy and approve
      plan.days = [...plan.days]; // copy array
    }

    const dayIndex = plan.days.findIndex(d => {
        try { return format(parseISO(d.date), 'yyyy-MM-dd') === targetDateStr; }
        catch { return d.date.includes(targetDateStr); }
    });
    
    if (dayIndex >= 0) {
      plan.days[dayIndex] = {
        ...plan.days[dayIndex],
        isWorkingDay: true,
        startTime: assignStart,
        endTime: assignEnd,
        workplaceId: assignWp,
      };
    } else {
      plan.days.push({
        date: assignData.date.toISOString(),
        isWorkingDay: true,
        startTime: assignStart,
        endTime: assignEnd,
        workplaceId: assignWp,
      });
    }

    savePlan(plan);
    setAssignModalOpen(false);
    alert('Уведомление мастеру направлено');
  };



  return (
    <div className="space-y-8 pb-10">
      <header className="flex items-end justify-between border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Обзор</h1>
          <p className="text-slate-500">
            Главный дашборд администратора
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="ring-1 ring-emerald-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2 bg-emerald-50/50 rounded-t-xl">
            <CardTitle className="text-sm font-bold text-emerald-700 uppercase tracking-wider">Свободные места</CardTitle>
            <Map className="w-5 h-5 text-emerald-600" />
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-3xl font-bold text-emerald-900">{freeSpots}</div>
            <p className="text-xs text-emerald-600 mt-1 font-medium">Из {totalCapacity} доступных сегодня</p>
          </CardContent>
        </Card>

        <Link to="/admin/users" className="block focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-xl transition-transform hover:-translate-y-1">
          <Card className="h-full hover:shadow-lg transition-shadow border-indigo-100 hover:border-indigo-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 bg-indigo-50/50 rounded-t-xl">
              <CardTitle className="text-sm font-bold text-indigo-700 uppercase tracking-wider">Мастера</CardTitle>
              <Users className="w-5 h-5 text-indigo-600" />
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-3xl font-bold text-slate-900">{activeMastersCount}</div>
              <p className="text-xs text-indigo-600 mt-1 font-medium">Активных мастеров &rarr;</p>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Заявки</CardTitle>
            <FileStack className="w-5 h-5 text-amber-500" />
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-3xl font-bold text-slate-900">{pendingRequests}</div>
            <p className="text-xs text-slate-500 mt-1">Ждут согласования</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Планы</CardTitle>
            <CheckCircle2 className="w-5 h-5 text-indigo-400" />
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-3xl font-bold text-slate-900">{lockedPlans}</div>
            <p className="text-xs text-slate-500 mt-1">Заблокированных планов</p>
          </CardContent>
        </Card>
      </div>

      {/* Resource Grid: Workplaces Availability */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-100 bg-slate-50/50 pb-4 gap-4">
          <div>
            <CardTitle className="font-bold text-slate-800 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-slate-400" />
              График загрузки рабочих мест
            </CardTitle>
            <p className="text-sm text-slate-500 mt-1">
              Отображение мастеров, назначенных на рабочие места. Данные на 2 недели вперед.
            </p>
          </div>
          <div className="flex bg-slate-100 p-1 rounded-lg w-full sm:w-auto">
            <button 
              className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${weekOffset === 0 ? 'bg-white text-slate-900 shadow-sm hover:text-slate-700' : 'text-slate-500 hover:text-slate-700'}`}
              onClick={() => setWeekOffset(0)}
            >
              Эта неделя
            </button>
            <button 
              className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-1.5 text-sm font-medium rounded-md transition-colors ml-1 ${weekOffset === 1 ? 'bg-white text-slate-900 shadow-sm hover:text-slate-700' : 'text-slate-500 hover:text-slate-700'}`}
              onClick={() => setWeekOffset(1)}
            >
              След. неделя
            </button>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {activeWorkplaces.length === 0 ? (
            <div className="p-8 text-center text-slate-500">Нет активных рабочих мест</div>
          ) : (
            <table className="w-full text-xs text-left border-collapse min-w-max">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-2 py-2 font-bold w-24 md:w-40 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">Рабочее место</th>
                  {weekDays.map((d, i) => (
                    <th key={i} className="px-1 py-2 font-bold text-center border-r border-slate-200 last:border-0 min-w-[50px] max-w-[60px]">
                      {format(d, 'EE', { locale: ru })}<br/>
                      <span className="text-slate-400">{format(d, 'dd.MM')}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeWorkplaces.map(wp => (
                  <tr key={wp.id} className="hover:bg-slate-50 items-start">
                    <td className="px-2 py-2 font-medium text-slate-900 sticky left-0 bg-white group-hover:bg-slate-50 border-r border-slate-200 truncate w-24 md:w-40 text-[11px] leading-tight flex-col justify-center h-full break-all whitespace-normal">
                      <div className="line-clamp-2">{wp.name}</div>
                      <div className="text-[9px] text-slate-400 font-normal mt-0.5 truncate">Вмест.: {wp.capacity}</div>
                    </td>
                    {weekDays.map((d, i) => {
                      const masters = getWorkplaceDayStatus(wp.id, d);
                      
                      return (
                        <td key={i} className="p-1 border-r border-slate-100 last:border-0 align-top h-full max-w-[60px]" onClick={() => handleWpCellClick(wp.id, d)}>
                          <div className="flex flex-col gap-0.5 w-full min-h-[36px]">
                            {masters.map((m, idx) => (
                              <div key={idx} className="group relative w-full bg-indigo-50 border border-indigo-200 rounded-[3px] p-0.5 flex flex-col justify-center items-center overflow-hidden" title={`Сборщик: ${m.user?.name}`}>
                                <button 
                                  className="absolute -top-1.5 -right-1.5 bg-red-100 text-red-600 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-200 shadow-sm"
                                  onClick={(e) => handleRemoveAssignment(e, m.plan.id, m.dayIndex)}
                                  title="Снять со смены"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                                <span className="text-[8px] font-bold text-indigo-700 w-full truncate text-center leading-[1.1]">{m.user?.name?.split(' ')[0] || 'Неизвестно'}</span>
                                {m.activeProjectName && (
                                  <div className="w-full text-center mt-0.5">
                                    <div className="text-[7px] font-medium text-slate-500 truncate" title={m.activeProjectName}>🛠 {m.activeProjectName}</div>
                                    <div className="text-[7px] text-slate-400">В раб: {m.daysWorked}д.</div>
                                    {m.queuedProjectsCount > 0 && (
                                      <div className="text-[7px] font-bold text-amber-600">Очер: {m.queuedProjectsCount}</div>
                                    )}
                                  </div>
                                )}
                                {m.actual && m.actual.arrivalTime ? (
                                  <div className="flex justify-center gap-0.5 w-full items-center opacity-80 mt-[1px]">
                                    <span className="text-[7px] font-bold text-emerald-600 tracking-tighter">{m.actual.arrivalTime}</span>
                                    <span className="text-[7px] font-bold text-slate-400">-</span>
                                    <span className="text-[7px] font-bold text-slate-500 tracking-tighter">{m.actual.departureTime || '...'}</span>
                                  </div>
                                ) : (
                                  <span className="text-[7px] font-medium text-slate-400 leading-tight">Нет отм.</span>
                                )}
                              </div>
                            ))}
                            {masters.length === 0 && (
                               <div className="w-full h-8 border border-dashed border-slate-200 rounded-[3px] flex items-center justify-center text-slate-300">
                                   <span className="text-[8px] font-medium uppercase tracking-wider scale-90">Свободно</span>
                               </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1 border-slate-200">
          <CardHeader className="bg-slate-50/50 pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700">Дисциплина (сегодня)</CardTitle>
          </CardHeader>
          <CardContent className="h-72 p-6 flex flex-col justify-center gap-4">
              <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
                 <span className="text-sm font-medium text-slate-600">Запланировано</span>
                 <span className="text-xl font-bold text-slate-900">{plannedTodayCount} <span className="text-xs text-slate-500 font-normal">чел.</span></span>
              </div>
              <div className="flex justify-between items-center bg-emerald-50 p-3 rounded-lg border border-emerald-100">
                 <span className="text-sm font-medium text-emerald-700">На рабочих местах</span>
                 <span className="text-xl font-bold text-emerald-900">{checkedInTodayCount} <span className="text-xs text-emerald-600 font-normal">чел.</span></span>
              </div>
              <div className="flex justify-between items-center bg-amber-50 p-3 rounded-lg border border-amber-100">
                 <span className="text-sm font-medium text-amber-700">Опоздания</span>
                 <span className="text-xl font-bold text-amber-900">{latesTodayCount} <span className="text-xs text-amber-600 font-normal">чел.</span></span>
              </div>
              <div className="flex justify-between items-center bg-rose-50 p-3 rounded-lg border border-rose-100">
                 <span className="text-sm font-medium text-rose-700">Не вышли (прогул)</span>
                 <span className="text-xl font-bold text-rose-900">{missingTodayCount} <span className="text-xs text-rose-600 font-normal">чел.</span></span>
              </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader className="bg-slate-50/50 pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700">План vs Факт (человеко-часы)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%" minHeight={0}>
              <BarChart data={planFactData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                <Bar dataKey="plan" name="План" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fact" name="Факт" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader className="bg-slate-50/50 pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700">Проекты и Производство</CardTitle>
          </CardHeader>
          <CardContent className="h-72 p-4 flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-3 h-full">
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1">В работе</span>
                <span className="text-2xl font-black text-indigo-900">{projectsInProgress.length}</span>
                <span className="text-xs font-medium text-indigo-700 mt-1">{inProgressAmount.toLocaleString()} ₽</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Принято (ОТК)</span>
                <span className="text-2xl font-black text-emerald-900">{acceptedProjects.length}</span>
                <span className="text-xs font-medium text-emerald-700 mt-1">{acceptedAmount.toLocaleString()} ₽</span>
              </div>
              <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider mb-1">Переделки</span>
                <span className="text-2xl font-black text-rose-900">{reworksCount}</span>
                <span className="text-xs font-medium text-rose-700 mt-1">Ожидают испр.</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Мастера</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">
                   {activeMastersCount} <span className="text-xs font-normal text-slate-500">акт.</span> 
                   <span className="mx-1 text-slate-300">/</span> 
                   {reserveMastersCount} <span className="text-xs font-normal text-slate-500">рез.</span>
                </div>
                <span className="text-[10px] font-medium text-slate-500 mt-1">Очередь: {queueCount} проек.</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {assignData && (
        <Modal isOpen={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Назначение рабочего дня">
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div className="bg-slate-50 p-4 rounded border border-slate-200 mb-4 text-sm flex flex-col gap-2">
              <p>Выбранное место: <strong>{workplaces.find(w => w.id === assignData.wpId)?.name}</strong></p>
              <p>Дата: <strong>{format(assignData.date, 'dd MMMM yyyy (EEEE)', { locale: ru })}</strong></p>
            </div>
            
            <div className="space-y-2">
              <Label>Выберите мастера из резерва</Label>
              <select 
                value={assignUser} onChange={e => setAssignUser(e.target.value)} required
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                <option value="" disabled>Выберите мастера</option>
                {users.filter(u => u.role === 'master').map(u => {
                  let isAssignedElsewhere = false;
                  
                  const targetDateStr = format(assignData.date, 'yyyy-MM-dd');
                  for (const plan of plans) {
                      if (plan.userId !== u.id) continue;
                      if (plan.status !== 'approved' && !plan.isLocked) continue;
                      const hasWork = plan.days.find(d => {
                         try { return d.isWorkingDay && format(parseISO(d.date), 'yyyy-MM-dd') === targetDateStr; }
                         catch { return d.isWorkingDay && d.date.includes(targetDateStr); }
                      });
                      if (hasWork) {
                         isAssignedElsewhere = true;
                         break;
                      }
                  }
                  
                  if (isAssignedElsewhere) return null;

                  return (
                    <option key={u.id} value={u.id}>{u.name} {!u.isActive ? '(в резерве)' : ''}</option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>С</Label>
                <Input type="time" value={assignStart} onChange={e => setAssignStart(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>До</Label>
                <Input type="time" value={assignEnd} onChange={e => setAssignEnd(e.target.value)} required />
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setAssignModalOpen(false)}>Отмена</Button>
              <Button type="submit">Назначить смену</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
