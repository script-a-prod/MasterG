// Adding workplaces to the CurrentWeek options for change request modal
import React, { useState, useEffect } from 'react';
import { useApp } from '@/src/store/AppContext';
import { ActualTime, ChangeRequest, PlanDay, Workplace } from '@/src/types';
import { startOfWeek, addDays, format, parseISO, isBefore, isToday } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Label } from '@/src/components/ui/label';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { Modal } from '@/src/components/ui/modal';
import { Clock, AlertCircle, FileEdit, CheckCircle2 } from 'lucide-react';
import { generateId } from '@/src/lib/utils';

export default function CurrentWeek() {
  const { currentUser, getPlanForWeek, actuals, getActualForDate, saveActualTime, submitChangeRequest, workplaces } = useApp();
  
  const currentWeekStart = React.useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);
  const [planDays, setPlanDays] = useState<PlanDay[]>([]);
  
  const [isFactModalOpen, setIsFactModalOpen] = useState(false);
  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<PlanDay | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const plan = getPlanForWeek(currentUser.id, currentWeekStart);
    if (plan) {
      setPlanDays(plan.days);
    } else {
      setPlanDays(Array.from({ length: 7 }).map((_, i) => ({
        date: addDays(currentWeekStart, i).toISOString(),
        isWorkingDay: false
      })));
    }
  }, [currentUser, actuals, currentWeekStart, getPlanForWeek]);

  const openFactModal = (day: PlanDay) => {
    setSelectedDay(day);
    setIsFactModalOpen(true);
  };

  const openChangeModal = (day: PlanDay) => {
    setSelectedDay(day);
    setIsChangeModalOpen(true);
  };

  const timeToMinutes = (time?: string) => {
    if (!time) return 0;
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  };

  const calculateStatus = (day: PlanDay, actual?: ActualTime) => {
    if (!day.isWorkingDay) return { color: 'bg-slate-100 border-slate-200', text: 'Выходной' };
    
    const dayDate = parseISO(day.date);
    const isPast = isBefore(dayDate, new Date()) && !isToday(dayDate);
    
    if (!actual) {
      if (isPast) return { color: 'bg-red-50 border-red-200 text-red-700', text: 'Не отмечено (Отставание)' };
      return { color: 'bg-slate-50 border-slate-200 text-slate-500', text: 'Ожидается' };
    }

    const planStart = timeToMinutes(day.startTime);
    const planEnd = timeToMinutes(day.endTime);
    const factStart = timeToMinutes(actual.arrivalTime);
    const factEnd = timeToMinutes(actual.departureTime);

    const planDuration = planEnd - planStart;
    const factDuration = factEnd - factStart;
    const diff = factDuration - planDuration;

    if (Math.abs(diff) <= 15) return { color: 'bg-green-50 border-green-200 text-green-700', text: 'По плану' };
    if (diff < -15 && diff >= -60) return { color: 'bg-amber-50 border-amber-200 text-amber-700', text: 'Небольшое расхождение' };
    return { color: 'bg-red-50 border-red-200 text-red-700', text: 'Значительное расхождение' };
  };

  if (!currentUser) return null;

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Моя текущая неделя</h1>
          <p className="text-slate-500">
            {format(currentWeekStart, 'd MMMM', { locale: ru })} — {format(addDays(currentWeekStart, 6), 'd MMMM yyyy', { locale: ru })}
          </p>
        </div>
      </header>

      <div className="grid gap-4">
        {planDays.map((day, i) => {
          const dateObj = parseISO(day.date);
          const dayName = format(dateObj, 'EEEE', { locale: ru });
          const dayDate = format(dateObj, 'd MMM');
          const isPastOrToday = isBefore(dateObj, new Date()) || isToday(dateObj);
          const isPastDay = isBefore(dateObj, new Date()) && !isToday(dateObj);
          
          const actual = getActualForDate(currentUser.id, day.date);
          const status = calculateStatus(day, actual);
          const wpName = workplaces.find(w => w.id === day.workplaceId)?.name || 'Не назначено';
          
          return (
            <Card key={day.date} className={`shadow-sm ${status.color}`}>
              <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-4">
                <div className="w-32 shrink-0">
                  <div className="font-bold text-slate-800 capitalize">{dayName}</div>
                  <div className="text-sm font-mono text-slate-500">{dayDate}</div>
                </div>

                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4 items-center">
                  <div>
                    <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">План</div>
                    <div className="font-mono text-sm">
                      {day.isWorkingDay ? `${day.startTime} — ${day.endTime}` : 'Выходной'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Факт</div>
                    <div className="font-mono text-sm font-bold text-slate-800">
                      {actual ? `${actual.arrivalTime} — ${actual.departureTime}` : '—'}
                    </div>
                  </div>
                  <div className="text-sm font-medium">
                     <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">Место</span>
                     {day.isWorkingDay ? wpName : '—'}
                  </div>
                  <div className="text-sm font-medium">
                    {status.text}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 ml-auto w-full md:w-auto">
                  {day.isWorkingDay && isPastOrToday && !actual && (
                    <Button onClick={() => openFactModal(day)} className="flex-1 md:flex-none" variant="outline">
                      <Clock className="w-4 h-4 mr-2" />
                      Отметить факт
                    </Button>
                  )}
                  {actual && (
                    <div className="flex items-center gap-2 w-full md:w-auto">
                      <div className="flex items-center text-green-600 bg-green-50 px-3 py-2 rounded-lg border border-green-200 text-sm font-bold justify-center flex-1 md:flex-none">
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Факт отмечен
                      </div>
                      <Button onClick={() => openFactModal(day)} variant="ghost" size="icon" title="Редактировать факт">
                        <FileEdit className="w-4 h-4 text-slate-500" />
                      </Button>
                    </div>
                  )}
                  {!isPastDay && (
                    <Button onClick={() => openChangeModal(day)} variant="ghost" size="icon" title="Подать заявку на изменение" className="hidden md:flex">
                      <FileEdit className="w-4 h-4 text-slate-500" />
                    </Button>
                  )}
                </div>
                {/* Mobile request change button */}
                {!isPastDay && (
                  <Button onClick={() => openChangeModal(day)} variant="ghost" className="md:hidden w-full text-sm mt-2 text-slate-500">
                     Подать заявку на изменение плана
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {selectedDay && (
        <FactModal 
          isOpen={isFactModalOpen} 
          onClose={() => setIsFactModalOpen(false)} 
          day={selectedDay}
          userId={currentUser.id}
          existingActual={getActualForDate(currentUser.id, selectedDay.date)}
          onSave={(actual) => {
            saveActualTime(actual);
            setIsFactModalOpen(false);
          }}
        />
      )}

      {selectedDay && (
        <ChangeRequestModal 
          isOpen={isChangeModalOpen} 
          onClose={() => setIsChangeModalOpen(false)} 
          day={selectedDay}
          userId={currentUser.id}
          workplaces={workplaces}
          onSubmit={(req) => {
            submitChangeRequest(req);
            setIsChangeModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

import { Plus, Trash2 } from 'lucide-react';

function FactModal({ isOpen, onClose, day, userId, existingActual, onSave }: { isOpen: boolean, onClose: () => void, day: PlanDay, userId: string, existingActual?: ActualTime, onSave: (a: ActualTime) => void }) {
  const [arrival, setArrival] = useState(existingActual?.arrivalTime || day.startTime || '08:00');
  const [departure, setDeparture] = useState(existingActual?.departureTime || day.endTime || '17:00');
  
  // Backward compatibility: If no `devices` array but there is a `deviceName`, build the initial array
  const initialDevices = existingActual?.devices || (existingActual?.deviceName ? [{ name: existingActual.deviceName, number: existingActual.deviceNumber, quantity: existingActual.quantity }] : [{ name: '', number: '', quantity: undefined }]);
  const [devices, setDevices] = useState(initialDevices);
  
  const [notes, setNotes] = useState(existingActual?.notes || '');

  const handleDeviceChange = (index: number, field: string, value: any) => {
    const newDevices = [...devices];
    newDevices[index] = { ...newDevices[index], [field]: value };
    setDevices(newDevices);
  };

  const addDevice = () => setDevices([...devices, { name: '', number: '', quantity: undefined }]);
  const removeDevice = (index: number) => {
    if (devices.length > 1) {
      setDevices(devices.filter((_, i) => i !== index));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clean up empty devices
    const cleanedDevices = devices.filter(d => Boolean(d.name.trim()));

    const actual: ActualTime = {
      id: existingActual?.id || generateId(),
      userId,
      date: day.date,
      arrivalTime: arrival,
      departureTime: departure,
      devices: cleanedDevices.length > 0 ? cleanedDevices : undefined,
      notes
    };
    onSave(actual);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Фактическое время за ${format(parseISO(day.date), 'd MMMM', { locale: ru })}`}>
      <form onSubmit={handleSave} className="space-y-5">
        {day.isWorkingDay && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm flex gap-4">
            <div>
              <span className="text-slate-500 font-medium text-xs block uppercase">План приход</span>
              <span className="font-mono font-bold text-slate-700">{day.startTime}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium text-xs block uppercase">План уход</span>
              <span className="font-mono font-bold text-slate-700">{day.endTime}</span>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Время прихода</Label>
            <Input type="time" value={arrival} onChange={e => setArrival(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Время ухода</Label>
            <Input type="time" value={departure} onChange={e => setDeparture(e.target.value)} required />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
             <Label>Выполненные устройства (Опционально)</Label>
             <Button type="button" variant="outline" size="sm" onClick={addDevice} className="h-8 shadow-sm">
                <Plus className="w-4 h-4 mr-1" /> Добавить
             </Button>
          </div>
          {devices.map((device, index) => (
            <div key={index} className="p-3 bg-slate-50 border border-slate-200 rounded-lg relative space-y-3">
              {devices.length > 1 && (
                <button type="button" onClick={() => removeDevice(index)} className="absolute top-3 right-3 text-slate-400 hover:text-red-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <div className="space-y-2 pr-6">
                <Label className="text-xs">Название устройства</Label>
                <Input placeholder="Например: Шкаф кухонный ЛДСП" value={device.name} onChange={e => handleDeviceChange(index, 'name', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs">Номер / Серия</Label>
                  <Input placeholder="Опционально" value={device.number || ''} onChange={e => handleDeviceChange(index, 'number', e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Количество</Label>
                  <Input type="number" min="1" placeholder="Шт." value={device.quantity || ''} onChange={e => handleDeviceChange(index, 'quantity', e.target.value ? Number(e.target.value) : undefined)} />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <Label>Примечания</Label>
          <Textarea placeholder="Особые отметки об отклонениях..." value={notes} onChange={e => setNotes(e.target.value)} />
        </div>

        <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={onClose}>Отмена</Button>
          <Button type="submit">Сохранить факт</Button>
        </div>
      </form>
    </Modal>
  );
}

function ChangeRequestModal({ isOpen, onClose, day, userId, onSubmit, workplaces }: { isOpen: boolean, onClose: () => void, day: PlanDay, userId: string, onSubmit: (r: ChangeRequest) => void, workplaces: Workplace[] }) {
  const [type, setType] = useState<'full_day_off' | 'change_start' | 'change_end' | 'change_workplace' | 'other'>('change_start');
  const [proposed, setProposed] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) { alert('Укажите причину изменения'); return; }

    let currentVal = '';
    let currentProp = proposed;
    if (type === 'change_start') {
      currentVal = day.startTime || '';
    } else if (type === 'change_end') {
      currentVal = day.endTime || '';
    } else if (type === 'change_workplace') {
      currentVal = workplaces.find(w => w.id === day.workplaceId)?.name || 'Не назначено';
      currentProp = workplaces.find(w => w.id === proposed)?.name || 'Не выбрано';
    } else if (type === 'full_day_off') {
      currentVal = 'Рабочий день';
      currentProp = 'Выходной (отгул)';
    }

    const req: ChangeRequest = {
      id: generateId(),
      userId,
      date: day.date,
      type,
      currentValue: currentVal,
      proposedValue: currentProp,
      reason,
      status: 'pending'
    };
    onSubmit(req);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Заявка на изменение (${format(parseISO(day.date), 'd MMMM', { locale: ru })})`}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="p-3 bg-amber-50 text-amber-800 rounded-lg text-sm flex items-start gap-2 border border-amber-200">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>Эта заявка будет отправлена администратору. Изменения в план вступят в силу <strong>только после согласования</strong>.</p>
        </div>

        <div className="space-y-2">
          <Label>Что нужно изменить?</Label>
          <select 
            value={type} onChange={e => {
                setType(e.target.value as any);
                setProposed('');
            }}
            className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          >
            <option value="change_start">Изменить время прихода (Опоздание)</option>
            <option value="change_end">Изменить время ухода (Уйти раньше)</option>
            <option value="full_day_off">Взять полный выходной (Отгул)</option>
            <option value="change_workplace">Изменить рабочее место</option>
            <option value="other">Другое / Сообщение администратору</option>
          </select>
        </div>

        {(type === 'change_start' || type === 'change_end') && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Текущее значение по плану</Label>
              <div className="h-10 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-500 font-mono text-sm flex items-center">
                {type === 'change_start' ? day.startTime : day.endTime}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Новое предложенное время</Label>
              <Input type="time" value={proposed} onChange={e => setProposed(e.target.value)} required />
            </div>
          </div>
        )}

        {type === 'change_workplace' && (
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <Label>Текущее место</Label>
                 <div className="h-10 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-500 text-sm flex items-center">
                    {workplaces.find(w => w.id === day.workplaceId)?.name || 'Не назначено'}
                 </div>
               </div>
               <div className="space-y-2">
                 <Label>Новое место</Label>
                 <select 
                    value={proposed} onChange={e => setProposed(e.target.value)} required
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  >
                    <option value="" disabled>Выберите место</option>
                    {workplaces.filter(w => w.status === 'active').map(w => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                 </select>
               </div>
             </div>
        )}

        <div className="space-y-2">
          <Label>Причина (обязательно)</Label>
          <Textarea 
            placeholder="Укажите причину изменения..." 
            value={reason} 
            onChange={e => setReason(e.target.value)} 
            required 
          />
        </div>

        <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={onClose}>Отмена</Button>
          <Button type="submit" disabled={!reason.trim()}>Отправить на согласование</Button>
        </div>
      </form>
    </Modal>
  );
}
