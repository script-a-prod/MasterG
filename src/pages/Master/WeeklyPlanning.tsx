import React, { useState, useEffect } from 'react';
import { useApp } from '@/src/store/AppContext';
import { PlanDay, WeeklyPlan } from '@/src/types';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, parseISO, addDays, isBefore, startOfDay, differenceInDays, startOfWeek, endOfWeek } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Label } from '@/src/components/ui/label';
import { Input } from '@/src/components/ui/input';
import { Lock, Save, Send, Check, AlertCircle, Clock, ChevronDown, ChevronRight } from 'lucide-react';
import { Modal } from '@/src/components/ui/modal';
import { motion, AnimatePresence } from 'motion/react';
import { generateId } from '@/src/lib/utils';

export default function WeeklyPlanning() {
  const { currentUser, savePlan, getPlanForWeek, workplaces, plans } = useApp();
  
  const today = startOfDay(new Date());
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [expandedWeeks, setExpandedWeeks] = useState<string[]>([]);
  const [hasInitializedExpanded, setHasInitializedExpanded] = useState(false);
  
  const [massFillModalOpen, setMassFillModalOpen] = useState(false);
  const [massFillDays, setMassFillDays] = useState<Record<number, boolean>>({ 1: true, 2: true, 3: true, 4: true, 5: true, 6: false, 0: false });
  const [massFillStart, setMassFillStart] = useState('08:00');
  const [massFillEnd, setMassFillEnd] = useState('17:00');
  
  useEffect(() => {
    if (!currentUser) return;
    
    // Find the most relevant current plan from plans context (or create a new one covering 30 days)
    const activePlan = plans.find(p => p.userId === currentUser.id && (p.status === 'pending' || p.status === 'approved' || p.isLocked));
    // Or draft plan
    const draftPlan = plans.find(p => p.userId === currentUser.id && !p.status);
    
    const existing = activePlan || draftPlan;

    if (existing && existing.days && existing.days.length > 0) {
      // Just check if we need to extend it. For simplicity, just use existing plan.
      // But if user has an old plan and opens it today... we probably just show their plan.
      // Wait, we want to create a rolling 30 day plan for planning
      
      // Filter out days in the past? Or at least ensure it goes until 30 days.
      // Let's just load the existing plan for now, but ensure it has 30 days from its last day if we need to edit.
      setPlan(existing);
    } else {
      const defaultWp = workplaces.find(w => w.status === 'active')?.id || '';
      const startIso = format(today, 'yyyy-MM-dd');
      
      const daysOfPlan = Array.from({ length: 30 }).map((_, i) => addDays(today, i));
      
      const days: PlanDay[] = daysOfPlan.map((d) => {
        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        return {
          date: d.toISOString(),
          isWorkingDay: !isWeekend,
          startTime: !isWeekend ? '08:00' : '',
          endTime: !isWeekend ? '17:00' : '',
          workplaceId: '',
        };
      });
      setPlan({
        id: generateId(),
        userId: currentUser.id,
        startDate: startIso,
        isLocked: false,
        days
      });
    }
  }, [currentUser, workplaces, plans]);

  useEffect(() => {
     if (plan && plan.days.length > 0 && !hasInitializedExpanded) {
        // Find the current week if possible, or just the first week of the month
        const currentWeekStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const firstWeekStart = format(startOfWeek(parseISO(plan.days[0].date), { weekStartsOn: 1 }), 'yyyy-MM-dd');
        
        const hasCurrentWeek = plan.days.some(d => format(startOfWeek(parseISO(d.date), { weekStartsOn: 1 }), 'yyyy-MM-dd') === currentWeekStart);
        
        setExpandedWeeks([hasCurrentWeek ? currentWeekStart : firstWeekStart]);
        setHasInitializedExpanded(true);
     }
  }, [plan, today, hasInitializedExpanded]);

  if (!plan) return <div>Загрузка...</div>;

  const checkIsEditable = (dateIso: string) => {
    if (plan.status === 'pending') return false;
    if (!plan.isLocked && plan.status !== 'approved') return true;
    const d = parseISO(dateIso);
    const diff = differenceInDays(d, startOfDay(new Date()));
    return diff >= 7;
  };

  const updateDay = (index: number, updates: Partial<PlanDay>) => {
    const dayDate = plan.days[index].date;
    if (!checkIsEditable(dayDate)) return;
    const newDays = [...plan.days];
    newDays[index] = { ...newDays[index], ...updates };
    setPlan({ ...plan, days: newDays });
  };

  const handleSaveDraft = () => {
    setIsSaving(true);
    savePlan(plan);
    setTimeout(() => {
      setIsSaving(false);
    }, 2000);
  };

  const confirmLockPlan = () => {
    setIsSending(true);

    const activeWorkplaces = workplaces.filter(w => w.status === 'active');
    
    // Auto-assign workplaces
    const newDays = plan.days.map(day => {
      if (!day.isWorkingDay) return day;
      if (!checkIsEditable(day.date)) return day;
      if (day.workplaceId) return day; // Optional: keep already assigned if it was somehow assigned and editable? Actually better to re-assign if empty.

      const dateStr = format(parseISO(day.date), 'yyyy-MM-dd');
      let assignedWorkplaceId = '';

      for (const wp of activeWorkplaces) {
          let occupants = 0;
          plans.forEach(p => {
              if (p.id === plan.id) return;
              if (p.status !== 'approved' && !p.isLocked && p.status !== 'pending') return;
              const pDay = p.days.find(d => {
                  if (!d.date) return false;
                  try { return format(parseISO(d.date), 'yyyy-MM-dd') === dateStr; } 
                  catch (e) { return d.date.includes(dateStr); }
              });
              if (pDay && pDay.isWorkingDay && pDay.workplaceId === wp.id) {
                  occupants++;
              }
          });
          
          if (occupants < wp.capacity) {
              assignedWorkplaceId = wp.id;
              break;
          }
      }

      return {
          ...day,
          workplaceId: assignedWorkplaceId || activeWorkplaces[0]?.id || ''
      };
    });

    const lockedPlan = { ...plan, days: newDays, isLocked: true, status: 'pending' as const, lockedAt: new Date().toISOString() };
    savePlan(lockedPlan);
    setPlan(lockedPlan);
    setConfirmModalOpen(false);
    setTimeout(() => {
      setIsSending(false);
    }, 2000);
  };

  const handleLockPlan = () => {
    setConfirmModalOpen(true);
  };

  const handleMassFill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    const defaultWp = workplaces.find(w => w.status === 'active')?.id || '';
    const newDays = plan.days.map(day => {
      if (!checkIsEditable(day.date)) return day;
      const d = parseISO(day.date);
      const dayOfWeek = d.getDay();
      const isWorkingDay = massFillDays[dayOfWeek] || false;
      return {
        ...day,
        isWorkingDay,
        startTime: isWorkingDay ? massFillStart : '',
        endTime: isWorkingDay ? massFillEnd : '',
        workplaceId: isWorkingDay && !day.workplaceId ? '' : day.workplaceId,
      };
    });
    setPlan({ ...plan, days: newDays });
    setMassFillModalOpen(false);
  };

  const toggleWeek = (weekStart: string) => {
    if (expandedWeeks.includes(weekStart)) {
      setExpandedWeeks(expandedWeeks.filter(w => w !== weekStart));
    } else {
      setExpandedWeeks([...expandedWeeks, weekStart]);
    }
  };

  const groupedWeeks = plan.days.reduce((acc, day, index) => {
     const d = parseISO(day.date);
     const wStart = format(startOfWeek(d, { weekStartsOn: 1 }), 'yyyy-MM-dd');
     let weekObj = acc.find(w => w.weekStart === wStart);
     if (!weekObj) {
         weekObj = { weekStart: wStart, start: startOfWeek(d, { weekStartsOn: 1 }), end: endOfWeek(d, { weekStartsOn: 1 }), days: [] };
         acc.push(weekObj);
     }
     weekObj.days.push({ day, index });
     return acc;
  }, [] as { weekStart: string, start: Date, end: Date, days: {day: PlanDay, index: number}[] }[]);

  return (
    <div className="space-y-4 sm:space-y-8 pb-24">
      {showNotification && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-bold text-amber-900">Подача расписания</h3>
            <p className="text-sm mt-1 mb-2">Напоминаем, что необходимо подать график работы на следующий месяц. Пожалуйста, заполните и отправьте форму ниже.</p>
            <Button size="sm" variant="outline" className="text-amber-800 border-amber-300 hover:bg-amber-100" onClick={() => setShowNotification(false)}>
              Понятно
            </Button>
          </div>
        </div>
      )}

      <header className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 pb-4 sm:pb-6 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">График работы</h1>
          <div className="flex items-center gap-4">
            <p className="text-slate-500 capitalize text-lg">
              Планирование на 30 дней
            </p>
            {(!plan.isLocked && plan.status !== 'pending' && plan.status !== 'approved') && (
              <Button variant="outline" size="sm" onClick={() => setMassFillModalOpen(true)} className="h-8">
                Заполнить расписание
              </Button>
            )}
          </div>
        </div>
        {plan.status === 'approved' ? (
          <div className="flex items-center gap-2 text-green-700 bg-green-50 px-4 py-2 rounded-full text-sm font-bold border border-green-100 self-start sm:self-auto">
            <Check className="w-4 h-4" />
            <span className="uppercase tracking-wider text-xs">График утвержден</span>
          </div>
        ) : plan.status === 'pending' ? (
          <div className="flex items-center gap-2 text-amber-700 bg-amber-50 px-4 py-2 rounded-full text-sm font-bold border border-amber-100 self-start sm:self-auto">
            <Clock className="w-4 h-4" />
            <span className="uppercase tracking-wider text-xs">На согласовании</span>
          </div>
        ) : plan.isLocked ? (
          <div className="flex items-center gap-2 text-indigo-700 bg-indigo-50 px-4 py-2 rounded-full text-sm font-bold border border-indigo-100 self-start sm:self-auto">
            <Lock className="w-4 h-4" />
            <span className="uppercase tracking-wider text-xs">Ближайшие 7 дней заблокированы</span>
          </div>
        ) : null}
      </header>

      <div className="space-y-4">
        {groupedWeeks.map(week => {
          const isExpanded = expandedWeeks.includes(week.weekStart);
          return (
            <div key={week.weekStart} className="bg-white border text-left border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <button 
                onClick={() => toggleWeek(week.weekStart)}
                className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-800 text-lg">Неделя: {format(week.start, 'd MMMM', { locale: ru })} — {format(week.end, 'd MMMM', { locale: ru })}</span>
                  <span className="bg-white border border-slate-200 text-slate-500 text-xs px-2 py-1 rounded-full font-medium">
                    {week.days.filter(d => d.day.isWorkingDay).length} рабочих дней
                  </span>
                </div>
                {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
              </button>
              
              <AnimatePresence>
                {isExpanded && (
                  <motion.div 
                    key={week.weekStart}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="border-t border-slate-200 overflow-hidden"
                  >
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {week.days.map(({ day, index }) => {
                        const dateObj = parseISO(day.date);
                        const dayName = format(dateObj, 'EEEE', { locale: ru });
                        const dayDate = format(dateObj, 'd MMM');
                        const editable = checkIsEditable(day.date);
                        
                        return (
                          <Card key={day.date} className={!day.isWorkingDay ? 'opacity-70 bg-slate-50 border-dashed border-slate-300' : 'shadow-sm'}>
                            <CardContent className="p-4 flex flex-col space-y-4">
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="font-bold text-slate-800 capitalize">{dayName}</div>
                                  <div className="text-sm font-mono text-slate-400">{dayDate}</div>
                                </div>
                                {!editable && <Lock className="w-4 h-4 text-slate-300" title="Заблокировано для редактирования" />}
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="flex items-center bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 gap-3 w-full">
                                  <input 
                                    type="checkbox" 
                                    id={`work-${index}`}
                                    checked={day.isWorkingDay}
                                    disabled={!editable}
                                    onChange={(e) => updateDay(index, { isWorkingDay: e.target.checked })}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 accent-indigo-600 cursor-pointer disabled:opacity-50"
                                  />
                                  <Label htmlFor={`work-${index}`} className={`cursor-pointer select-none text-slate-700 font-medium ${!editable ? 'opacity-50' : ''}`}>Рабочий день</Label>
                                </div>
                              </div>

                              {day.isWorkingDay && (
                                <div className="flex flex-col gap-3">
                                  <div className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 flex items-center">
                                    {day.workplaceId ? workplaces.find(w => w.id === day.workplaceId)?.name || 'Неизвестно' : 'Будет назначено автоматически'}
                                  </div>

                                  <div className="flex items-center gap-2">
                                      <Input 
                                          type="time" 
                                          value={day.startTime || ''} 
                                          disabled={!editable}
                                          onChange={(e) => updateDay(index, { startTime: e.target.value })}
                                          className="flex-1 font-mono font-medium rounded-lg bg-slate-50 focus:bg-white disabled:opacity-50 px-2"
                                      />
                                      <span className="text-slate-300 font-medium">—</span>
                                      <Input 
                                          type="time" 
                                          value={day.endTime || ''} 
                                          disabled={!editable}
                                          onChange={(e) => updateDay(index, { endTime: e.target.value })}
                                          className="flex-1 font-mono font-medium rounded-lg bg-slate-50 focus:bg-white disabled:opacity-50 px-2"
                                      />
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="fixed bottom-16 sm:bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 sm:relative sm:border-none sm:bg-transparent sm:p-0 flex justify-end gap-3 z-40 sm:mt-8">
          <>
            <Button 
              variant="outline" 
              onClick={handleSaveDraft}
              className={`flex-1 sm:flex-none ${isSaving ? "bg-green-50 text-green-700 border-green-200" : ""}`}
            >
              {isSaving ? (
                <>
                  <Check className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Сохранено</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 sm:mr-2 text-slate-400" />
                  <span className="sm:inline">Сохранить</span>
                </>
              )}
            </Button>
            <Button 
              onClick={handleLockPlan} 
              className={`flex-1 sm:flex-none ${plan.status === 'approved' ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : plan.status === 'pending' ? 'bg-amber-100 text-amber-700 hover:bg-amber-100' : isSending ? "bg-green-600 hover:bg-green-700 text-white" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`}
              disabled={isSending || plan.status === 'pending' || plan.status === 'approved' || plan.isLocked}
              title={plan.status === 'approved' ? 'График согласован' : plan.status === 'pending' ? 'На согласовании' : 'Отправить на согласование'}
            >
              {plan.status === 'approved' ? (
                <>
                  <Check className="w-4 h-4 sm:mr-2" />
                  <span>Согласован</span>
                </>
              ) : plan.status === 'pending' ? (
                <>
                  <Clock className="w-4 h-4 sm:mr-2" />
                  <span>На согласовании</span>
                </>
              ) : isSending ? (
                <>
                  <Check className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Отправлено</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 sm:mr-2" />
                  <span className="sm:inline">Отправить</span>
                </>
              )}
            </Button>
          </>
      </div>

      {massFillModalOpen && (
        <Modal isOpen={massFillModalOpen} onClose={() => setMassFillModalOpen(false)} title="Массовое заполнение">
          <form onSubmit={handleMassFill} className="space-y-6">
            <div>
              <Label className="mb-3 block text-sm font-medium">Рабочие дни недели</Label>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map(dayNum => {
                  const dayNames: Record<number, string> = { 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб', 0: 'Вс' };
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => setMassFillDays(prev => ({ ...prev, [dayNum]: !prev[dayNum] }))}
                      className={`w-10 h-10 rounded-full font-bold text-sm transition-colors ${massFillDays[dayNum] ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                    >
                      {dayNames[dayNum]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Время начала</Label>
                <Input type="time" value={massFillStart} onChange={e => setMassFillStart(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Время окончания</Label>
                <Input type="time" value={massFillEnd} onChange={e => setMassFillEnd(e.target.value)} required />
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setMassFillModalOpen(false)}>Отмена</Button>
              <Button type="submit">Применить расписание</Button>
            </div>
          </form>
        </Modal>
      )}

      {confirmModalOpen && (
        <Modal isOpen={confirmModalOpen} onClose={() => setConfirmModalOpen(false)} title="Согласование графика">
          <div className="space-y-4">
            <p className="text-slate-700">После отправки график будет утвержден. Изменить ближайшие 7 дней можно будет только через заявку на согласование.</p>
            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setConfirmModalOpen(false)}>Отмена</Button>
              <Button onClick={confirmLockPlan} className="bg-indigo-600 hover:bg-indigo-700 text-white">Да, отправить график</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
