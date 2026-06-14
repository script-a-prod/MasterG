import React, { useState } from 'react';
import { Card, CardContent } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Users as UsersIcon, Plus, Edit2, Phone, Wand2, Activity, Download, FileText } from 'lucide-react';
import { useApp } from '@/src/store/AppContext';
import { Modal } from '@/src/components/ui/modal';
import { User, Project } from '@/src/types';
import { format } from 'date-fns';
import { ContractGeneratorModal } from '@/src/components/ContractGeneratorModal';

export default function UsersList() {
  const { users, saveUser, actuals, projects } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<User>>({ role: 'master', isActive: true });
  const [isEditing, setIsEditing] = useState(false);

  const calculateStats = (userId: string) => {
    // Quality stats (QC status)
    const userActuals = actuals.filter(a => a.userId === userId);
    const qcTotal = userActuals.filter(a => a.qcStatus).length;
    const qcFailed = userActuals.filter(a => a.qcStatus === 'failed').length;
    const qcRate = qcTotal > 0 ? ((qcTotal - qcFailed) / qcTotal * 100).toFixed(0) : '-';

    // Completed orders/projects
    const completedProjectsCount = projects ? projects.filter(p => p.assignedUserIds?.includes(userId) && p.status === 'completed').length : 0;
    
    // Average points per hour
    let totalPoints = 0;
    let totalHours = 0;

    userActuals.forEach(actual => {
      if (actual.arrivalTime && actual.departureTime) {
        const [h1, m1] = actual.arrivalTime.split(':').map(Number);
        const [h2, m2] = actual.departureTime.split(':').map(Number);
        const hours = Math.max(0, (h2 * 60 + m2 - (h1 * 60 + m1)) / 60);
        if (hours > 0) {
          totalHours += hours;
        }

        // Add points from devices matching projects
        const devices = actual.devices || [];
        devices.forEach(d => {
           const projectMatch = projects.find(p => p.number === d.number);
           if (projectMatch && d.quantity) {
             totalPoints += projectMatch.points * d.quantity;
           } else if (d.quantity) {
             // Fallback assumption: 1 device = 1 point if project not found
             totalPoints += d.quantity;
           }
        });
      }
    });

    const pointsPerHour = totalHours > 0 ? (totalPoints / totalHours).toFixed(1) : '-';

    return { qcRate, completedProjectsCount, pointsPerHour };
  };

  const handleSave = () => {
    if (!editingUser.id || !editingUser.name) return;
    saveUser(editingUser as User);
    setIsModalOpen(false);
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setEditingUser({ id: '', name: '', role: 'master', isActive: true });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setIsEditing(true);
    setEditingUser({ ...user });
    setIsModalOpen(true);
  };

  const [selectedContractUser, setSelectedContractUser] = useState<User | null>(null);
  
  const handleOpenContractsModal = (user: User) => {
    const userProjects = projects.filter(p => p.assignedUserIds?.includes(user.id));
    if (userProjects.length === 0) {
      alert("У данного мастера нет назначенных проектов.");
      return;
    }
    if (!user.documentDetails) {
      alert("Внимание: У мастера не заполнены паспортные данные, в договоре будут пропуски!");
    }
    setSelectedContractUser(user);
  };

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Пользователи</h1>
          <p className="text-slate-500">
            Управление мастерами и администраторами
          </p>
        </div>
        <Button onClick={handleOpenAdd}>
          <Plus className="w-4 h-4 mr-2" /> Добавить
        </Button>
      </header>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm text-left min-w-max">
            <thead className="bg-slate-50 text-slate-500 uppercase text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-3 py-3 font-bold">ФИО</th>
                <th className="px-3 py-3 font-bold">Роль и Задачи</th>
                <th className="px-3 py-3 font-bold">Статистика</th>
                <th className="px-3 py-3 font-bold hidden md:table-cell">Телефон</th>
                <th className="px-3 py-3 font-bold hidden lg:table-cell">ID в системе</th>
                <th className="px-3 py-3 font-bold">Статус</th>
                <th className="px-3 py-3 font-bold text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map(u => {
                const stats = calculateStats(u.id);
                return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-3 py-3 font-medium text-slate-900 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">{u.name.charAt(0).toUpperCase()}</div>
                    {u.name}
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    <div className="font-medium text-slate-900 mb-1.5">
                      {u.role === 'admin' ? 'Администратор' : u.role === 'chief_engineer' ? 'Гл. инженер' : 'Мастер'}
                    </div>
                    {u.role === 'master' && (() => {
                      const activeProjects = projects?.filter(p => p.assignedUserIds?.includes(u.id) && (p.status === 'in_progress' || p.status === 'planning')) || [];
                      if (activeProjects.length === 0) {
                        return <div className="text-[10px] text-slate-400 bg-slate-100 rounded px-2 py-0.5 inline-block font-bold uppercase tracking-wider">Свободен</div>;
                      }
                      return (
                        <div className="space-y-1">
                           <div className="text-[10px] text-indigo-700 bg-indigo-50 rounded px-2 py-0.5 w-fit font-bold uppercase tracking-wider">В работе: {activeProjects[0].name}</div>
                           {activeProjects.length > 1 && (
                             <div className="text-[10px] text-amber-700 bg-amber-50 rounded px-2 py-0.5 w-fit font-bold uppercase tracking-wider">В очереди: {activeProjects.slice(1).map(p => p.name).join(', ')}</div>
                           )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-3 text-slate-600 space-y-1">
                    {u.role === 'master' ? (
                      <>
                        <div className="text-xs flex items-center gap-1.5"><Activity className="w-3 h-3 text-emerald-500"/> Качество: <b>{stats.qcRate}%</b></div>
                        <div className="text-xs text-slate-500">Заказов: <b>{stats.completedProjectsCount}</b></div>
                        <div className="text-xs text-indigo-600">Скор: <b>{stats.pointsPerHour}</b> т/ч</div>
                      </>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-3 text-slate-600 hidden md:table-cell">
                    {u.phone ? (
                      <div className="flex items-center gap-2">
                        <span>{u.phone}</span>
                        <a href={`tel:${u.phone}`} className="text-indigo-600 hover:text-indigo-700 bg-indigo-50 p-1.5 rounded-full inline-flex md:-mr-4" title="Позвонить">
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-3 font-mono text-slate-500 text-xs hidden lg:table-cell">{u.id}</td>
                  <td className="px-3 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${u.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                      {u.isActive ? 'Активен' : 'Отключен'}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    {u.role === 'master' && (
                      <Button variant="ghost" size="icon" onClick={() => handleOpenContractsModal(u)} title="Договоры (DOC)" className="mr-1">
                        <FileText className="w-4 h-4 text-indigo-500" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(u)}>
                      <Edit2 className="w-4 h-4 text-slate-500" />
                    </Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isEditing ? 'Редактировать пользователя' : 'Новый пользователь'}>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">ID Пользователя (логин)</label>
            <div className="flex gap-2">
              <input 
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                value={editingUser.id || ''}
                onChange={e => setEditingUser(p => ({ ...p, id: e.target.value }))}
                disabled={isEditing}
              />
              {!isEditing && (
                <Button 
                  variant="outline" 
                  type="button" 
                  onClick={() => {
                    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                    let result = '';
                    for (let i = 0; i < 20; i++) {
                      result += chars.charAt(Math.floor(Math.random() * chars.length));
                    }
                    setEditingUser(p => ({ ...p, id: result }));
                  }}
                  title="Сгенерировать ID"
                >
                  <Wand2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">ФИО</label>
            <input 
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={editingUser.name || ''}
              onChange={e => setEditingUser(p => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Телефон</label>
            <input 
              type="tel"
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={editingUser.phone || ''}
              onChange={e => setEditingUser(p => ({ ...p, phone: e.target.value }))}
              placeholder="+7 (999) 000-00-00"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Роль</label>
            <select 
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={editingUser.role}
              onChange={e => setEditingUser(p => ({ ...p, role: e.target.value as any }))}
            >
              <option value="master">Мастер</option>
              <option value="chief_engineer">Главный инженер</option>
              <option value="admin">Администратор</option>
            </select>
          </div>
          <div className="space-y-2 pt-2 flex items-center gap-2">
            <input 
              type="checkbox"
              id="isActive"
              checked={editingUser.isActive}
              onChange={e => setEditingUser(p => ({ ...p, isActive: e.target.checked }))}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-slate-700 cursor-pointer">Пользователь активен</label>
          </div>
          <div className="pt-4 flex justify-end items-center border-t border-slate-100 mt-4">
            <Button onClick={handleSave} disabled={!editingUser.id || !editingUser.name}>Сохранить</Button>
          </div>
        </div>
      </Modal>

      {selectedContractUser && (
        <ContractGeneratorModal
          user={selectedContractUser}
          projects={projects.filter(p => p.assignedUserIds?.includes(selectedContractUser.id))}
          isOpen={!!selectedContractUser}
          onClose={() => setSelectedContractUser(null)}
        />
      )}
    </div>
  );
}
