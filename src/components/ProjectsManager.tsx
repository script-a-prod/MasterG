import React, { useState } from 'react';
import { useApp } from '@/src/store/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Plus, Edit2, Box, Users, Calendar, Coins, Settings, AlertTriangle } from 'lucide-react';
import { Modal } from '@/src/components/ui/modal';
import { Project } from '@/src/types';
import { generateId } from '@/src/lib/utils';
import { format, parseISO } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function ProjectsManager() {
  const { projects, saveProject, users, currentUser } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingProject, setEditingProject] = useState<Partial<Project>>({});
  const [statusFilter, setStatusFilter] = useState<Project['status'] | 'all'>('all');

  const masters = users.filter(u => u.role === 'master' && u.isActive);

  const filteredProjects = statusFilter === 'all' 
     ? projects 
     : projects.filter(p => p.status === statusFilter);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setEditingProject({
      id: generateId(),
      name: '',
      number: '',
      deadline: new Date().toISOString().split('T')[0],
      points: 0,
      price: 0,
      assignedUserIds: [],
      status: 'planning',
      createdBy: currentUser?.id,
      createdAt: new Date().toISOString()
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: Project) => {
    setIsEditing(true);
    setEditingProject({ ...p });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingProject.name || !editingProject.number || !editingProject.deadline) return;
    saveProject(editingProject as Project);
    setIsModalOpen(false);
  };

  const handleStatusChange = (p: Project, newStatus: Project['status']) => {
    const updated = { ...p, status: newStatus };
    saveProject(updated);
    
    if (newStatus === 'accepted' || newStatus === 'completed') {
       // Check if we need to advance any masters queue
       p.assignedUserIds.forEach(uid => {
          const masterProjects = projects.filter(proj => proj.assignedUserIds?.includes(uid) && proj.id !== p.id && (proj.status === 'planning' || proj.status === 'in_progress'));
          if (masterProjects.length > 0) {
             const nextProj = masterProjects[0];
             if (nextProj.status === 'planning') {
                saveProject({ ...nextProj, status: 'in_progress', startedAt: { ...(nextProj.startedAt || {}), [uid]: new Date().toISOString() } });
             }
          }
       });
    }
  };

  const toggleAssignedMaster = (masterId: string) => {
    setEditingProject(prev => {
      const current = prev.assignedUserIds || [];
      const assignedAt = { ...(prev.assignedAt || {}) };
      
      if (current.includes(masterId)) {
        // Removing
        delete assignedAt[masterId];
        return { 
          ...prev, 
          assignedUserIds: current.filter(id => id !== masterId),
          assignedAt
        };
      }
      
      // Adding
      assignedAt[masterId] = new Date().toISOString();
      return { 
        ...prev, 
        assignedUserIds: [...current, masterId],
        assignedAt,
        assignedBy: currentUser?.name
      };
    });
  };

  return (
    <div className="space-y-8 pb-24">
      <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between border-b border-slate-200 pb-6 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2 flex items-center gap-3">
            <Box className="w-8 h-8 text-indigo-600" />
            Проекты и Изделия
          </h1>
          <p className="text-slate-500">Управление проектами, сроками и исполнителями</p>
        </div>
        <Button onClick={handleOpenAdd} size="lg">
          <Plus className="w-5 h-5 mr-2" /> Добавить проект
        </Button>
      </header>

      <div className="flex flex-wrap gap-2 mb-6">
        <button onClick={() => setStatusFilter('all')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
           Все ({projects.length})
        </button>
        <button onClick={() => setStatusFilter('in_progress')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'in_progress' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
           В работе ({projects.filter(p => p.status === 'in_progress').length})
        </button>
        <button onClick={() => setStatusFilter('in_qc')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'in_qc' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}>
           На ОТК ({projects.filter(p => p.status === 'in_qc').length})
        </button>
        <button onClick={() => setStatusFilter('rework')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'rework' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'}`}>
           Переделки ({projects.filter(p => p.status === 'rework').length})
        </button>
        <button onClick={() => setStatusFilter('accepted')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'accepted' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>
           Выполненные (Приняты) ({projects.filter(p => p.status === 'accepted').length})
        </button>
        <button onClick={() => setStatusFilter('completed')} className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${statusFilter === 'completed' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
           Завершены ({projects.filter(p => p.status === 'completed').length})
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        <AnimatePresence>
          {filteredProjects.map(p => {
            const assignedCount = p.assignedUserIds.length;
            const statusConfig = {
              'planning': { label: 'Планирование', color: 'bg-slate-100 text-slate-600 border-slate-200' },
              'in_progress': { label: 'В работе', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
              'in_qc': { label: 'ОТК (Проверка)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
              'accepted': { label: 'Принят', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
              'rework': { label: 'Переделка', color: 'bg-rose-100 text-rose-800 border-rose-300' },
              'completed': { label: 'Завершён', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              'cancelled': { label: 'Отменён', color: 'bg-rose-50 text-rose-700 border-rose-200' },
            }[p.status] || { label: p.status, color: 'bg-slate-100 text-slate-600 border-slate-200' };

            return (
              <motion.div 
                key={p.id} 
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.3 }}
              >
                <div className="group relative bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/90 shadow-sm border border-slate-100 text-indigo-600" onClick={() => handleOpenEdit(p)}>
                      <Settings className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <div className="h-16 w-16 bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl mb-4 flex items-center justify-center border border-indigo-100/50 shadow-inner">
                    <Box className="w-8 h-8 text-indigo-500" />
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border mb-3 ${statusConfig.color}`}>
                        {statusConfig.label}
                      </span>
                      <h3 className="font-bold text-lg text-slate-900 leading-tight">{p.name}</h3>
                      <p className="font-mono text-xs text-slate-400 mt-1"># {p.number}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1"><Calendar className="w-3 h-3"/> Дедлайн</span>
                        <p className="text-sm font-medium text-slate-700">{format(parseISO(p.deadline), 'dd.MM.yyyy')}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1"><Box className="w-3 h-3"/> Точек</span>
                        <p className="text-sm font-medium text-slate-700">{p.points} шт</p>
                      </div>
                      <div className="space-y-1 text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex justify-end gap-1"><Coins className="w-3 h-3"/> Бюджет</span>
                        <p className="text-sm font-bold text-emerald-600">{p.price.toLocaleString()} ₽</p>
                      </div>
                    </div>

                    {p.assignedUserIds.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Исполнители</span>
                        {p.assignedUserIds.map((uid) => {
                          const u = users.find(u => u.id === uid);
                          const assignedDate = p.assignedAt?.[uid] ? format(parseISO(p.assignedAt[uid]), 'dd.MM.yyyy') : '';
                          const startedDate = p.startedAt?.[uid] ? format(parseISO(p.startedAt[uid]), 'dd.MM.yyyy') : '';
                          return (
                            <div key={uid} className="flex flex-col px-2 py-1.5 bg-slate-50 border border-slate-100 rounded">
                              <span className="text-xs font-bold text-slate-800 leading-tight">{u?.name || 'Неизвестно'}</span>
                              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                                {assignedDate ? <span>Назначен: {assignedDate}</span> : <span></span>}
                                {startedDate ? <span className="text-indigo-600 font-medium">В работе: {startedDate}</span> : <span></span>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium italic">Нет исполнителей</span>
                    )}

                    {p.status === 'in_qc' && currentUser?.role !== 'master' && (
                      <div className="flex gap-2 mt-4 pt-4 border-t border-slate-100">
                         <Button onClick={() => handleStatusChange(p, 'accepted')} className="flex-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold border border-emerald-300 h-10">
                            Принять
                         </Button>
                         <Button onClick={() => handleStatusChange(p, 'rework')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold border border-rose-300 h-10">
                            В переделку
                         </Button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {projects.length === 0 && (
          <div className="col-span-full py-20 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-3xl">
            <Box className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p className="font-medium text-lg text-slate-500">Нет добавленных проектов</p>
            <p className="text-sm mt-1 mb-4">Создайте свой первый проект для отслеживания сборки.</p>
            <Button onClick={handleOpenAdd} variant="outline" className="border-slate-300">Создать проект</Button>
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isEditing ? 'Редактировать проект' : 'Новый проект'}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium text-slate-700">Название изделия/проекта</label>
              <input 
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={editingProject.name || ''}
                onChange={e => setEditingProject(p => ({ ...p, name: e.target.value }))}
                placeholder="Сборка ЩО-70..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Внутренний номер</label>
              <input 
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                value={editingProject.number || ''}
                onChange={e => setEditingProject(p => ({ ...p, number: e.target.value }))}
                placeholder="PRJ-1024"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Статус</label>
              <select 
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={editingProject.status || 'planning'}
                onChange={e => setEditingProject(p => ({...p, status: e.target.value as any}))}
              >
                <option value="planning">Планирование</option>
                <option value="in_progress">В работе</option>
                <option value="completed">Завершён</option>
                <option value="cancelled">Отменён</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Срок до</label>
              <input 
                type="date"
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={editingProject.deadline ? editingProject.deadline.split('T')[0] : ''}
                onChange={e => setEditingProject(p => ({ ...p, deadline: e.target.value + 'T00:00:00.000Z' }))}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Сумма (₽)</label>
              <input 
                type="number"
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-emerald-600 font-bold"
                value={editingProject.price || 0}
                onChange={e => setEditingProject(p => ({ ...p, price: parseFloat(e.target.value) }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-1 col-span-2">
              <label className="text-sm font-medium text-slate-700">Кол-во точек</label>
              <input 
                type="number"
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={editingProject.points || 0}
                onChange={e => setEditingProject(p => ({ ...p, points: parseInt(e.target.value, 10) }))}
              />
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-100">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-bold text-slate-700">Назначенные мастера</label>
              <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded font-medium">{editingProject.assignedUserIds?.length || 0} выбрано</span>
            </div>
            
            {(() => {
              const assignedWithMultiple = editingProject.assignedUserIds?.filter(uid => {
                 const otherActive = projects.filter(p => 
                    p.id !== editingProject.id && 
                    p.assignedUserIds?.includes(uid) && 
                    (p.status === 'in_progress' || p.status === 'planning')
                 ).length;
                 return otherActive > 0;
              }) || [];
              
              if (assignedWithMultiple.length > 0) {
                 return (
                   <div className="mb-3 p-3 bg-amber-50 rounded-lg flex gap-3 text-sm text-amber-800 border border-amber-200">
                     <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                     <p>Некоторые мастера уже заняты на других проектах. Этот проект будет добавлен им в очередь и отобразится в их карточках и на графике.</p>
                   </div>
                 );
              }
              return null;
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
              {masters.map(master => {
                const isSelected = editingProject.assignedUserIds?.includes(master.id);
                const otherProjects = projects.filter(p => 
                   p.id !== editingProject.id && 
                   p.assignedUserIds?.includes(master.id) && 
                   (p.status === 'in_progress' || p.status === 'planning')
                );
                
                return (
                  <div 
                    key={master.id} 
                    onClick={() => toggleAssignedMaster(master.id)}
                    className={`flex flex-col gap-1.5 p-3 rounded-xl border cursor-pointer transition-all duration-200 select-none
                      ${isSelected ? 'bg-indigo-50 border-indigo-200 ring-1 ring-indigo-500 shadow-sm' : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        {master.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm tracking-tight truncate ${isSelected ? 'font-bold text-indigo-900' : 'font-medium text-slate-700'}`}>{master.name}</p>
                      </div>
                    </div>
                    {otherProjects.length > 0 && (
                      <div className="mt-1 pl-11">
                         <div className="text-[10px] uppercase font-bold text-amber-600 tracking-wider">В очереди: {otherProjects.length}</div>
                         <div className="text-[10px] text-slate-500 truncate">{otherProjects.map(p => p.name).join(', ')}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-6 flex justify-end gap-3">
             <Button variant="outline" onClick={() => setIsModalOpen(false)}>Отмена</Button>
             <Button onClick={handleSave} disabled={!editingProject.name || !editingProject.number || !editingProject.deadline}>
               Сохранить проект
             </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
