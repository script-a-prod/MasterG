import React, { useState } from 'react';
import { useApp } from '@/src/store/AppContext';
import { ChangeRequest } from '@/src/types';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Card, CardContent } from '@/src/components/ui/card';
import { FileEdit, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Modal } from '@/src/components/ui/modal';
import { Textarea } from '@/src/components/ui/textarea';

export default function AdminRequests() {
  const { changeRequests, submitChangeRequest, plans, savePlan, currentUser, workplaces, users } = useApp();
  const [selectedReq, setSelectedReq] = useState<ChangeRequest | null>(null);
  const [modalType, setModalType] = useState<'approve' | 'reject'>('approve');
  const [comment, setComment] = useState('');

  const pendingRequests = changeRequests
    .filter(req => req.status === 'pending')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const handleOpenModal = (req: ChangeRequest, type: 'approve' | 'reject') => {
    setSelectedReq(req);
    setModalType(type);
    setComment('');
  };

  const handleSubmit = () => {
    if (!selectedReq || !currentUser) return;

    const updatedReq: ChangeRequest = {
      ...selectedReq,
      status: modalType === 'approve' ? 'approved' : 'rejected',
      adminComment: comment,
      approvedAt: new Date().toISOString(),
      approvedBy: currentUser.id
    };

    submitChangeRequest(updatedReq);

    // If approved, strictly update the plan
    if (modalType === 'approve') {
      const planToUpdate = plans.find(p => p.userId === selectedReq.userId && p.days.some(d => d.date === selectedReq.date));
      if (planToUpdate) {
        const updatedDays = planToUpdate.days.map(d => {
          if (d.date !== selectedReq.date) return d;
          
          let newD = { ...d, hasApprovedChange: true };
          if (selectedReq.type === 'change_start') newD.startTime = selectedReq.proposedValue;
          if (selectedReq.type === 'change_end') newD.endTime = selectedReq.proposedValue;
          if (selectedReq.type === 'change_workplace') {
            const wp = workplaces.find(w => w.name === selectedReq.proposedValue);
            if (wp) newD.workplaceId = wp.id;
          }
          if (selectedReq.type === 'full_day_off') {
            newD.isWorkingDay = false;
            newD.startTime = '';
            newD.endTime = '';
            newD.workplaceId = '';
          }
          return newD;
        });

        savePlan({ ...planToUpdate, days: updatedDays });
      }
    }

    setSelectedReq(null);
  };

  const getTypeName = (type: string) => {
    switch (type) {
      case 'change_start': return 'Изменение времени прихода';
      case 'change_end': return 'Изменение времени ухода';
      case 'full_day_off': return 'Полный выходной (Отгул)';
      case 'change_workplace': return 'Изменение рабочего места';
      case 'other': return 'Другое';
      default: return type;
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Заявки на согласование</h1>
          <p className="text-slate-500">
            Обработка запросов мастеров на изменение заблокированных планов
          </p>
        </div>
      </header>

      {pendingRequests.length === 0 ? (
        <div className="text-center py-12 p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-slate-500 text-lg">
          Новых заявок нет. Все планы соблюдаются.
        </div>
      ) : (
        <div className="grid gap-4">
          {pendingRequests.map((req) => {
            const user = users.find(u => u.id === req.userId);
            return (
            <Card key={req.id} className="shadow-sm border-amber-200 ring-1 ring-amber-100">
              <CardContent className="p-5 flex flex-col lg:flex-row gap-6">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="font-bold text-slate-800 text-lg">
                      {user ? user.name : req.userId}
                    </span>
                    <span className="text-slate-400 font-medium text-sm">
                      на {format(parseISO(req.date), 'd MMMM yyyy (EEEE)', { locale: ru })}
                    </span>
                  </div>
                  <div className="flex items-center text-slate-600 gap-2 mb-4 font-medium text-sm bg-slate-50 w-fit px-2 py-1 rounded">
                    <FileEdit className="w-4 h-4 text-slate-400" />
                    {getTypeName(req.type)}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
                    {req.currentValue && (
                      <div>
                        <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Текущее по плану</div>
                        <div className="font-mono text-slate-700">{req.currentValue}</div>
                      </div>
                    )}
                    {req.proposedValue && (
                      <div>
                        <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Предложенное</div>
                        <div className="font-mono font-bold text-indigo-600">{req.proposedValue}</div>
                      </div>
                    )}
                    <div className="col-span-2 mt-2 pt-3 border-t border-slate-100">
                      <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Причина</div>
                      <div className="text-slate-700 mt-1">{req.reason}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row lg:flex-col items-start gap-3 w-full lg:w-48 shrink-0">
                  <Button onClick={() => handleOpenModal(req, 'approve')} className="w-full bg-green-600 hover:bg-green-700 text-white">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Одобрить
                  </Button>
                  <Button onClick={() => handleOpenModal(req, 'reject')} variant="outline" className="w-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700">
                    <XCircle className="w-4 h-4 mr-2" />
                    Отклонить
                  </Button>
                </div>
              </CardContent>
            </Card>
          )})}
        </div>
      )}

      {selectedReq && (
        <Modal 
          isOpen={!!selectedReq} 
          onClose={() => setSelectedReq(null)} 
          title={modalType === 'approve' ? 'Одобрить заявку' : 'Отклонить заявку'}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Вы собираетесь {modalType === 'approve' ? <strong className="text-green-600">одобрить</strong> : <strong className="text-red-600">отклонить</strong>} заявку
              мастера {users.find(u => u.id === selectedReq.userId)?.name || selectedReq.userId} на {format(parseISO(selectedReq.date), 'd.MM', { locale: ru })}.
            </p>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Комментарий (опционально)</label>
              <Textarea 
                placeholder="Напишите комментарий для мастера..."
                value={comment}
                onChange={e => setComment(e.target.value)}
              />
            </div>
            
            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setSelectedReq(null)}>Отмена</Button>
              <Button onClick={handleSubmit} className={modalType === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}>
                Подтвердить
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
