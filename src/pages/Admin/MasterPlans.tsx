import React, { useState } from 'react';
import { useApp } from '@/src/store/AppContext';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Card, CardContent } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Lock, Unlock, AlertCircle } from 'lucide-react';
import { Modal } from '@/src/components/ui/modal';
import { WeeklyPlan } from '@/src/types';

export default function MasterPlans() {
  const { plans, users, workplaces, savePlan } = useApp();
  const [selectedPlan, setSelectedPlan] = useState<WeeklyPlan | null>(null);

  const pendingPlans = plans.filter(p => p.status === 'pending');
  // Sort approved plans by start date descending
  const historyPlans = plans.filter(p => p.status !== 'pending').sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

  const getStatusBadge = (plan: WeeklyPlan) => {
    if (plan.status === 'approved') {
      const hasChanges = plan.days.some(d => d.hasApprovedChange);
      if (hasChanges) {
        return <span className="flex items-center w-fit px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-bold uppercase"><AlertCircle className="w-3 h-3 mr-1" /> Изменен</span>;
      }
      return <span className="flex items-center w-fit px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-bold uppercase"><Lock className="w-3 h-3 mr-1" /> Утвержден</span>;
    }
    if (plan.status === 'pending') {
      return <span className="flex items-center w-fit px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs font-bold uppercase"><AlertCircle className="w-3 h-3 mr-1" /> На согласовании</span>;
    }
    return <span className="flex items-center w-fit px-2 py-1 bg-slate-100 text-slate-500 rounded text-xs font-bold uppercase"><Unlock className="w-3 h-3 mr-1" /> Черновик</span>;
  };

  const getWorkplaceName = (id?: string) => {
    if (!id) return 'Не назначено';
    return workplaces.find(w => w.id === id)?.name || id;
  };

  const renderPlansTable = (title: string, list: WeeklyPlan[]) => (
    <div className="space-y-4 pt-6">
      <h2 className="text-xl font-bold text-slate-800">{title} ({list.length})</h2>
      {list.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-500">
           Нет планов в данной категории.
        </div>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-left min-w-max">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 font-bold">Сборщик</th>
                  <th className="px-3 py-3 font-bold">Период</th>
                  <th className="px-3 py-3 font-bold">Статус</th>
                  <th className="px-3 py-3 font-bold">Дней</th>
                  <th className="px-3 py-3 font-bold text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map(plan => {
                  const workingDaysCount = plan.days.filter(d => d.isWorkingDay).length;
                  const totalDays = plan.days.length;
                  const user = users.find(u => u.id === plan.userId);
                  const endD = plan.days[plan.days.length - 1]?.date;
                  const dateRange = `${format(new Date(plan.startDate), 'd MMM', { locale: ru })} — ${endD ? format(new Date(endD), 'd MMM', { locale: ru }) : '?'}`;
                  
                  return (
                    <tr key={plan.id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 font-medium text-slate-900 font-mono text-sm">{user ? user.name : plan.userId}</td>
                      <td className="px-3 py-3 text-slate-600">{dateRange}</td>
                      <td className="px-3 py-3">{getStatusBadge(plan)}</td>
                      <td className="px-3 py-3 font-medium">{workingDaysCount} / {totalDays}</td>
                      <td className="px-3 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelectedPlan(plan)}>Подробнее</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-col border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Планы мастеров</h1>
        <p className="text-slate-500">
          Утверждение рабочих графиков и просмотр истории
        </p>
      </header>

      {renderPlansTable('Новые графики (на согласовании)', pendingPlans)}
      {renderPlansTable('История и утвержденные', historyPlans)}

      {selectedPlan && (
        <Modal 
          isOpen={!!selectedPlan} 
          onClose={() => setSelectedPlan(null)} 
          title={`Детали плана: ${users.find(u => u.id === selectedPlan.userId)?.name || selectedPlan.userId}`}
        >
          <div className="space-y-4">
            <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-2">
              {selectedPlan.days.map((day, i) => (
                <div key={i} className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border ${day.isWorkingDay ? 'bg-white shadow-sm border-slate-200' : 'bg-slate-50 border-dashed border-slate-200 opacity-70'}`}>
                  <div className="font-bold text-slate-800 w-24">
                    {format(parseISO(day.date), 'dd MMM (EEEE)', { locale: ru })}
                  </div>
                  {day.isWorkingDay ? (
                    <div className="flex-1 flex flex-col md:flex-row gap-2 md:gap-4 md:items-center mt-2 sm:mt-0">
                      <div className="font-mono bg-slate-50 border border-slate-200 px-2 py-1 rounded text-sm text-slate-600 inline-block w-fit">
                        {day.startTime} — {day.endTime}
                      </div>
                      <div className="text-sm font-medium text-slate-500">
                        {getWorkplaceName(day.workplaceId)}
                      </div>
                      {day.hasApprovedChange && (
                        <div className="text-xs text-indigo-600 font-bold flex items-center bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 md:ml-auto w-fit">
                           Изменено админом
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 text-slate-400 text-sm font-medium mt-2 sm:mt-0">Выходной</div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setSelectedPlan(null)}>Закрыть</Button>
              {selectedPlan.status === 'pending' && (
                <Button 
                  onClick={() => {
                    const approvedPlan = { ...selectedPlan, status: 'approved' as const, isLocked: true };
                    
                    // Auto-assign workplaces
                    approvedPlan.days = approvedPlan.days.map(day => {
                       if (!day.isWorkingDay || day.workplaceId) return day;
                       
                       const dateStr = day.date.split('T')[0];
                       const activeWps = workplaces.filter(w => w.status === 'active');
                       
                       for (const wp of activeWps) {
                          // count occupied spots
                          let occupied = 0;
                          for (const p of plans) {
                             if (p.id === selectedPlan.id) continue;
                             if (p.status !== 'approved' && !p.isLocked) continue;
                             const isOccupied = p.days.some(d => {
                               try { return d.workplaceId === wp.id && d.isWorkingDay && d.date.includes(dateStr); }
                               catch { return false; }
                             });
                             if (isOccupied) occupied++;
                          }
                          if (occupied < wp.capacity) {
                             return { ...day, workplaceId: wp.id };
                          }
                       }
                       return day;
                    });
                    
                    savePlan(approvedPlan);
                    setSelectedPlan(null);
                  }} 
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  Утвердить график
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
