import React, { useState } from 'react';
import { useApp } from '@/src/store/AppContext';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { KeyRound } from 'lucide-react';
import { Navigate } from 'react-router-dom';

export default function Login() {
  const [userId, setUserId] = useState('');
  const [error, setError] = useState('');
  const { login, currentUser } = useApp();

  if (currentUser) {
    return currentUser.role === 'admin' ? <Navigate to="/admin/dashboard" replace /> : <Navigate to="/master/plan" replace />;
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!userId.trim()) {
      setError('Введите ID пользователя');
      return;
    }
    const success = login(userId.trim());
    if (!success) {
      setError('Аккаунт заблокирован или недоступен.');
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md shadow-lg border-slate-200">
        <CardHeader className="space-y-2 text-center pb-8 border-b border-slate-100">
          <div className="flex justify-center mb-4">
            <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm ring-1 ring-indigo-100">
              <KeyRound className="h-8 w-8 text-indigo-600" />
            </div>
          </div>
          <CardTitle className="text-2xl font-extrabold text-slate-900">Вход в систему</CardTitle>
          <CardDescription className="text-slate-500 text-sm">
            Мастер График — Планирование и Контроль
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-8">
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-3">
              <Label htmlFor="userId" className="text-slate-700 font-semibold text-sm">Ваш ID (user_id)</Label>
              <Input
                id="userId"
                placeholder="ID сотрудника"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="bg-slate-50 border-slate-200 focus-visible:ring-indigo-600"
              />
              {error && <p className="text-sm font-medium text-red-500">{error}</p>}
            </div>
            <Button type="submit" className="w-full font-bold">
              Войти в систему
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
