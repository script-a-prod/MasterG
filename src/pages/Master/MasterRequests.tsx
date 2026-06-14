import React from 'react';
import { useApp } from '@/src/store/AppContext';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Card, CardContent } from '@/src/components/ui/card';
import { FileEdit, Clock, CheckCircle2, XCircle, FileQuestion } from 'lucide-react';

export default function MasterRequests() {
  const { currentUser, changeRequests } = useApp();

  if (!currentUser) return null;

  const myRequests = changeRequests
    .filter(req => req.userId === currentUser.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <div className="flex items-center text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded text-xs font-bold uppercase"><CheckCircle2 className="w-3 h-3 mr-1" /> Одобрено</div>;
      case 'rejected':
        return <div className="flex items-center text-red-700 bg-red-50 border border-red-200 px-2 py-1 rounded text-xs font-bold uppercase"><XCircle className="w-3 h-3 mr-1" /> Отклонено</div>;
      default:
        return <div className="flex items-center text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded text-xs font-bold uppercase"><Clock className="w-3 h-3 mr-1" /> На согласовании</div>;
    }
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
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Мои заявки</h1>
          <p className="text-slate-500">
            История заявок на изменение графика
          </p>
        </div>
      </header>

      {myRequests.length === 0 ? (
        <div className="text-center py-12 p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-slate-500">
          <FileQuestion className="w-8 h-8 mb-4 text-slate-400" />
          Вы еще не подавали ни одной заявки.
        </div>
      ) : (
        <div className="grid gap-4">
          {myRequests.map((req) => (
            <Card key={req.id} className="shadow-sm">
              <CardContent className="p-4 flex flex-col md:flex-row gap-4 justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="font-bold text-slate-800 text-lg">
                      {format(parseISO(req.date), 'd MMMM yyyy', { locale: ru })}
                    </span>
                    {getStatusBadge(req.status)}
                  </div>
                  <div className="flex items-center text-slate-600 gap-2 text-sm font-medium">
                    <FileEdit className="w-4 h-4 text-slate-400" />
                    {getTypeName(req.type)}
                  </div>
                  
                  <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                    {req.currentValue && (
                      <div>
                        <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Текущее по плану</div>
                        <div className="font-mono">{req.currentValue}</div>
                      </div>
                    )}
                    {req.proposedValue && (
                      <div>
                        <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Предложенное</div>
                        <div className="font-mono text-indigo-600 font-medium">{req.proposedValue}</div>
                      </div>
                    )}
                    <div className="col-span-2 mt-2">
                      <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Причина</div>
                      <div className="bg-slate-50 rounded p-2 mt-1 border border-slate-100 text-slate-700">{req.reason}</div>
                    </div>
                  </div>

                  {req.adminComment && (
                    <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-sm text-indigo-900 border-l-4 border-l-indigo-500">
                      <strong>Комментарий администратора:</strong> {req.adminComment}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
