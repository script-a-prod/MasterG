import React, { useState, useEffect } from 'react';
import { useApp } from '@/src/store/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { User, DocumentDetails, BankDetails } from '@/src/types';
import { CheckCircle2, Building, FileText } from 'lucide-react';

const TOP_BANKS = [
  "Сбербанк",
  "ВТБ",
  "Газпромбанк",
  "Альфа-Банк",
  "Т-Банк",
  "Россельхозбанк",
  "Промсвязьбанк"
];

export default function MasterProfile() {
  const { currentUser, saveUser } = useApp();
  const [docs, setDocs] = useState<Partial<DocumentDetails>>({});
  const [bank, setBank] = useState<Partial<BankDetails>>({});
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (currentUser?.documentDetails) {
      setDocs(currentUser.documentDetails);
      if (currentUser.documentDetails.bankDetails) {
        setBank(currentUser.documentDetails.bankDetails);
      }
    }
  }, [currentUser]);

  if (!currentUser) return null;

  const handleSave = () => {
    const updatedUser: User = {
      ...currentUser,
      documentDetails: {
        ...(docs as DocumentDetails),
        bankDetails: bank as BankDetails
      }
    };
    saveUser(updatedUser);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const isFormValid = docs.passportNumber && docs.passportIssueCode && docs.passportIssuedBy && docs.registrationAddress && docs.inn && bank.bankName && bank.checkingAccount && bank.correspondentAccount && bank.bik;

  return (
    <div className="max-w-2xl mx-auto w-full space-y-6">
      <header className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Профиль и Документы</h1>
        <p className="text-slate-500">Заполните реквизиты для автоматического формирования договоров по проектам.</p>
      </header>

      <Card>
        <CardHeader className="border-b border-slate-100 bg-slate-50">
          <CardTitle className="text-lg flex items-center gap-2">
             <FileText className="w-5 h-5 text-indigo-500" />
             Паспортные данные и ИНН
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Серия и номер паспорта</label>
                <Input value={docs.passportNumber || ''} onChange={e => setDocs({...docs, passportNumber: e.target.value})} placeholder="1234 567890" />
             </div>
             <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Код подразделения</label>
                <Input value={docs.passportIssueCode || ''} onChange={e => setDocs({...docs, passportIssueCode: e.target.value})} placeholder="123-456" />
             </div>
             <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-slate-700">Кем выдан</label>
                <Input value={docs.passportIssuedBy || ''} onChange={e => setDocs({...docs, passportIssuedBy: e.target.value})} placeholder="ГУ МВД России по г. Москве" />
             </div>
             <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-slate-700">Прописка или временная регистрация</label>
                <Input value={docs.registrationAddress || ''} onChange={e => setDocs({...docs, registrationAddress: e.target.value})} placeholder="г. Москва, ул. Ленина, д. 1, кв. 1" />
             </div>
             <div className="space-y-2 md:col-span-2 border-t border-slate-100 pt-4 mt-2">
                <label className="text-sm font-medium text-slate-700">ИНН</label>
                <Input value={docs.inn || ''} onChange={e => setDocs({...docs, inn: e.target.value})} placeholder="123456789012" />
             </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-slate-100 bg-slate-50">
          <CardTitle className="text-lg flex items-center gap-2">
             <Building className="w-5 h-5 text-indigo-500" />
             Банковские реквизиты
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-2">
             <label className="text-sm font-medium text-slate-700">Банк</label>
             <select 
               className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
               value={bank.bankName || ''}
               onChange={e => setBank({...bank, bankName: e.target.value})}
             >
               <option value="" disabled>Выберите банк</option>
               {TOP_BANKS.map(b => (
                 <option key={b} value={b}>{b}</option>
               ))}
               <option value="Другой">Другой банк</option>
             </select>
          </div>
          {bank.bankName === 'Другой' && (
             <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Название банка</label>
                <Input value={(bank as any).customBankName || ''} onChange={e => setBank({...bank, customBankName: e.target.value, bankName: e.target.value})} placeholder="Введите название банка" />
             </div>
          )}
          <div className="space-y-2">
             <label className="text-sm font-medium text-slate-700">Расчетный счет (Р/С)</label>
             <Input value={bank.checkingAccount || ''} onChange={e => setBank({...bank, checkingAccount: e.target.value})} placeholder="40817810000000000000" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Корреспондентский счет (К/С)</label>
                <Input value={bank.correspondentAccount || ''} onChange={e => setBank({...bank, correspondentAccount: e.target.value})} placeholder="30101810000000000000" />
             </div>
             <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">БИК банка</label>
                <Input value={bank.bik || ''} onChange={e => setBank({...bank, bik: e.target.value})} placeholder="044525225" />
             </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pt-4 mb-16">
        <Button size="lg" className="w-full md:w-auto h-12 px-8" disabled={!isFormValid} onClick={handleSave}>
          {isSaved ? <span className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5"/> Сохранено</span> : 'Сохранить реквизиты'}
        </Button>
      </div>

    </div>
  );
}
