import React, { useState } from 'react';
import { Card, CardContent } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Map, Plus, Edit2, Trash2 } from 'lucide-react';
import { useApp } from '@/src/store/AppContext';
import { Modal } from '@/src/components/ui/modal';
import { Workplace } from '@/src/types';

export default function WorkplacesList() {
  const { workplaces, saveWorkplace, deleteWorkplace } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWp, setEditingWp] = useState<Partial<Workplace>>({ status: 'active', capacity: 1 });
  const [isEditing, setIsEditing] = useState(false);

  const handleSave = () => {
    if (!editingWp.name) return;
    saveWorkplace(editingWp as Workplace);
    setIsModalOpen(false);
  };

  const handleDelete = () => {
    if (!editingWp.id) return;
    deleteWorkplace(editingWp.id);
    setIsModalOpen(false);
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setEditingWp({ id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(7), name: '', status: 'active', capacity: 1 });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (wp: Workplace) => {
    setIsEditing(true);
    setEditingWp({ ...wp });
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Рабочие места</h1>
          <p className="text-slate-500">
            Создание и распределение рабочих зон
          </p>
        </div>
        <Button onClick={handleOpenAdd}>
          <Plus className="w-4 h-4 mr-2" /> Добавить
        </Button>
      </header>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {workplaces.map(w => (
          <Card key={w.id}>
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                  <Map className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${w.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                    {w.status === 'active' ? 'Активно' : 'Неактивно'}
                  </span>
                  <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(w)} className="-mr-2 h-8 w-8">
                    <Edit2 className="w-4 h-4 text-slate-500" />
                  </Button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">{w.name}</h3>
              <p className="text-sm text-slate-500 mb-4">Вместимость: {w.capacity} мастера</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isEditing ? 'Редактировать рабочее место' : 'Новое рабочее место'}>
        <div className="space-y-4">
          <div className="space-y-2 hidden">
            <label className="text-sm font-medium text-slate-700">ID Места (уник.)</label>
            <input 
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              value={editingWp.id || ''}
              onChange={e => setEditingWp(p => ({ ...p, id: e.target.value }))}
              disabled={true}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Название</label>
            <input 
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={editingWp.name || ''}
              onChange={e => setEditingWp(p => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Вместимость (чел.)</label>
            <input 
              type="number"
              min="1"
              className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={editingWp.capacity || ''}
              onChange={e => setEditingWp(p => ({ ...p, capacity: parseInt(e.target.value, 10) || 1 }))}
            />
          </div>
          <div className="space-y-2 pt-2 flex items-center gap-2">
            <input 
              type="checkbox"
              id="wpActive"
              checked={editingWp.status === 'active'}
              onChange={e => setEditingWp(p => ({ ...p, status: e.target.checked ? 'active' : 'inactive' }))}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4"
            />
            <label htmlFor="wpActive" className="text-sm font-medium text-slate-700 cursor-pointer">Рабочее место активно</label>
          </div>
          <div className="pt-4 flex justify-between items-center">
            {isEditing && (
               <Button variant="ghost" className="text-red-500 hover:bg-red-50 hover:text-red-600" onClick={handleDelete}>
                 <Trash2 className="w-4 h-4 mr-2" /> Удалить
               </Button>
            )}
            <div className={`flex justify-end ${!isEditing ? 'w-full' : ''}`}>
              <Button onClick={handleSave} disabled={!editingWp.id || !editingWp.name}>Сохранить</Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
