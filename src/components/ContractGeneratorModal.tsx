import React, { useState, useEffect } from 'react';
import { Modal } from '@/src/components/ui/modal';
import { Button } from '@/src/components/ui/button';
import { User, Project } from '@/src/types';
import { Download, FileText, ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

function rubToWords(value: number): string {
  const units = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const unitsF = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
  const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];

  function getDeclension(n: number, forms: [string, string, string]) {
    n = Math.abs(n) % 100;
    let n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }

  function getClass(val: number, gender: 'm'|'f'): string {
    if (val === 0) return '';
    let res = '';
    let h = Math.floor(val / 100);
    let t = Math.floor((val % 100) / 10);
    let u = val % 10;
    
    if (h > 0) res += hundreds[h] + ' ';
    if (t === 1) {
        res += teens[u] + ' ';
    } else {
        if (t > 1) res += tens[t] + ' ';
        if (u > 0) res += (gender === 'm' ? units[u] : unitsF[u]) + ' ';
    }
    return res;
  }

  const rubles = Math.floor(value);
  const kopecks = Math.round((value - rubles) * 100);
  
  let result = '';
  
  if (rubles >= 1000000) {
    let m = Math.floor(rubles / 1000000);
    result += getClass(m, 'm') + getDeclension(m, ['миллион', 'миллиона', 'миллионов']) + ' ';
  }
  
  let k = Math.floor((rubles % 1000000) / 1000);
  if (k > 0) {
    result += getClass(k, 'f') + getDeclension(k, ['тысяча', 'тысячи', 'тысяч']) + ' ';
  }
  
  let r = rubles % 1000;
  if (r > 0 || rubles === 0) {
    if (rubles === 0) result += 'ноль ';
    else result += getClass(r, 'm');
  }
  
  result += getDeclension(rubles, ['рубль', 'рубля', 'рублей']) + ' ';
  
  const kopStr = kopecks.toString().padStart(2, '0');
  result += kopStr + ' ' + getDeclension(kopecks, ['копейка', 'копейки', 'копеек']);
  
  return result.trim().charAt(0).toUpperCase() + result.trim().slice(1);
}

interface ContractGeneratorModalProps {
  user: User | null;
  projects: Project[];
  isOpen: boolean;
  onClose: () => void;
}

interface ContractData {
  projectId: string;
  contractNumber: string;
  contractDate: string;
  deadline: string;
  price: number;
}

interface ContractorData {
  id: string; // "master" or unique id
  name: string;
  passportNumber: string;
  passportIssuedBy: string;
  passportIssueCode: string;
  registrationAddress: string;
  inn: string;
  bankName: string;
  checkingAccount: string;
  correspondentAccount: string;
  bik: string;
}

export function ContractGeneratorModal({ user, projects, isOpen, onClose }: ContractGeneratorModalProps) {
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [step, setStep] = useState<1 | 2>(1);
  
  // Contracts data
  const [contractsData, setContractsData] = useState<Record<string, ContractData>>({});
  
  // Custom contractors feature
  const [contractors, setContractors] = useState<ContractorData[]>([]);
  const [selectedContractorId, setSelectedContractorId] = useState<string>('master');
  const [isEditingContractor, setIsEditingContractor] = useState(false);
  
  // Load custom contractors from local storage
  useEffect(() => {
    const saved = localStorage.getItem('custom_contractors');
    if (saved) {
      try {
        setContractors(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  // Initialize master as contractor
  const masterContractor: ContractorData = {
    id: 'master',
    name: user?.name || '',
    passportNumber: user?.documentDetails?.passportNumber || '',
    passportIssuedBy: user?.documentDetails?.passportIssuedBy || '',
    passportIssueCode: user?.documentDetails?.passportIssueCode || '',
    registrationAddress: user?.documentDetails?.registrationAddress || '',
    inn: user?.documentDetails?.inn || '',
    bankName: user?.documentDetails?.bankDetails?.bankName || '',
    checkingAccount: user?.documentDetails?.bankDetails?.checkingAccount || '',
    correspondentAccount: user?.documentDetails?.bankDetails?.correspondentAccount || '',
    bik: user?.documentDetails?.bankDetails?.bik || '',
  };

  const getActiveContractor = (): ContractorData => {
    if (selectedContractorId === 'master') return masterContractor;
    return contractors.find(c => c.id === selectedContractorId) || masterContractor;
  };

  const handleNextStep = () => {
    // Generate initial contract data for selected projects
    const initialData: Record<string, ContractData> = {};
    const today = new Date();
    
    selectedProjectIds.forEach((pid, index) => {
      const p = projects.find(pr => pr.id === pid);
      if (!p) return;
      
      // Auto-generate a chronological-looking contract number
      const baseNumber = Math.floor(Math.random() * 900) + 100;
      const contractNum = `${baseNumber}/СП/${today.getFullYear().toString().slice(-2)}`;
      
      const targetPrice = p.price || 0;
      const grossPrice = Math.round((targetPrice / 0.94) * 100) / 100;
      
      initialData[pid] = {
        projectId: p.id,
        contractNumber: contractNum,
        contractDate: format(today, 'yyyy-MM-dd'),
        deadline: format(new Date(p.deadline), 'yyyy-MM-dd'),
        price: grossPrice,
      };
    });
    
    setContractsData(initialData);
    setStep(2);
  };

  const saveCustomContractor = (contractor: ContractorData) => {
    let updated: ContractorData[];
    if (contractors.some(c => c.id === contractor.id)) {
      updated = contractors.map(c => c.id === contractor.id ? contractor : c);
    } else {
      updated = [...contractors, contractor];
    }
    setContractors(updated);
    localStorage.setItem('custom_contractors', JSON.stringify(updated));
    setIsEditingContractor(false);
  };

  const deleteCustomContractor = (id: string) => {
    const updated = contractors.filter(c => c.id !== id);
    setContractors(updated);
    localStorage.setItem('custom_contractors', JSON.stringify(updated));
    if (selectedContractorId === id) setSelectedContractorId('master');
  };

  const generateDocs = () => {
    const contractor = getActiveContractor();
    const assignedProjects = projects.filter(p => selectedProjectIds.includes(p.id));
    
    const docsHtml = assignedProjects.map(p => {
      const data = contractsData[p.id];
      if (!data) return '';
      
      const cDateStr = format(new Date(data.contractDate), 'dd.MM.yyyy');
      const cDateFullStr = `«${format(new Date(data.contractDate), 'dd')}» ${format(new Date(data.contractDate), 'MMMM', {locale: ru})} ${format(new Date(data.contractDate), 'yyyy')} года`;
      const dDateStr = format(new Date(data.deadline), 'dd.MM.yyyy');
      const formattedPrice = data.price.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      
      // Договор (Contract) + Акт (Act)
      return `
        <div style="page-break-after: always; font-family: 'Times New Roman', serif; font-size: 10pt; line-height: 1.1; color: black; margin-bottom: 2cm;">
          <p style="text-align: center; font-weight: bold; margin-bottom: 20px;">Договор № ${data.contractNumber}</p>
          <table style="width: 100%; border: none; margin-bottom: 20px;">
            <tr>
              <td style="text-align: left;">г. Москва</td>
              <td style="text-align: right;">${cDateFullStr}</td>
            </tr>
          </table>
          <p style="text-align: justify; text-indent: 1.25cm;">
            Общество с ограниченной ответственностью «Группа 800» (ООО «Группа 800») в лице генерального директора Левина Кирилла Дмитриевича, действующего на основании Устава, именуемое в дальнейшем «Заказчик», с одной стороны, и гражданин РФ ${contractor.name}, именуемый в дальнейшем «Исполнитель», с другой стороны, совместно именуемые «Стороны», заключили настоящий договор (далее – «Договор») о нижеследующем:
          </p>
          <p style="text-align: center; font-weight: bold; margin-top: 15px;">1. Предмет договора</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.1. Исполнитель обязуется по заданию Заказчика выполнить работы, указанные в п. 1.2. Договора, а Заказчик обязуется принять их результат и оплатить выполненные работы в порядке и в сроки, которые указаны в настоящем Договоре.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.2. Исполнитель выполняет следующие работы:</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.2.1. Сборка щита автоматики ${p.name} (1 шт.).</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.3. На результат работ устанавливается гарантийный срок 12 (двенадцать) месяцев, течение которого начинается с даты подписания Акта приема-сдачи выполненных работ (Приложение №1 к Договору).</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.4. Сроки выполнения работ: до ${dDateStr}г. При невозможности выполнить работы в установленный срок, пересмотр срока возможен по соглашению Сторон.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.5. Исполнитель может выполнить работы досрочно.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.6. Исполнитель обязуется выполнить указанные в п.1.2. Договора работы лично, без привлечения третьих лиц.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">1.7. Исполнитель является самозанятым лицом и применяет в своей деятельности специальный налоговый режим «Налог на профессиональный доход». В случае утраты Исполнителем статуса самозанятого, он обязуется уведомить Заказчика об утрате статуса плательщика НПД в течение 3 (трех) календарных дней с даты снятия с учета, и компенсировать возникшие в связи с этим расходы Заказчика по оплате налогов, взносов, пеней и штрафов.</p>

          <p style="text-align: center; font-weight: bold; margin-top: 15px;">2. Права и обязанности Сторон</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1. Исполнитель обязуется:</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.1. Выполнить работы в полном соответствии с условиями настоящего Договора.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.2. Информировать Заказчика о ходе выполнения работ.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.3. Сохранять конфиденциальность сведений о деятельности Заказчика и информации, полученной в ходе выполнения работ по настоящему Договору.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.4. Информировать Заказчика о предполагаемых изменениях и последствиях, которые могут возникнуть у Заказчика в ходе или в результате выполнения работ, если такие изменения и последствия предвидятся Исполнителем.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.5. Информировать Заказчика об утрате статуса плательщика НПД не позднее 3 (трех) календарных дней с даты снятия с учета, а также информировать Заказчика о том, что вид поручаемой работы (выполняемой услуги) не соответствует режиму НПД до начала выполнения такой работы (услуги).</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.6. В процессе выполнения работ по настоящему Договору руководствоваться интересами Заказчика.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.7. Самостоятельно уплачивать налог в порядке и сроки, установленные действующим законодательством РФ.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.1.8. Исполнитель вправе отказаться от исполнения настоящего Договора при условии полного возмещения Заказчику убытков.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.2. Заказчик обязуется:</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.2.1. Предоставить Исполнителю все необходимые для выполнения работ информацию и документацию.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.2.2. Принять и оплатить выполненные работы в соответствии с условиями настоящего Договора.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">2.2.3. Заказчик вправе отказаться от исполнения настоящего Договора при условии оплаты Исполнителю фактические понесенных им расходов.</p>

          <p style="text-align: center; font-weight: bold; margin-top: 15px;">3. Цена работ и порядок оплаты</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">3.1. Цена работ по Договору составляет ${formattedPrice} (${rubToWords(data.price)}), является твердой и включает в себя компенсацию издержек Исполнителя и причитающееся ему вознаграждение.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">3.2. Оплата производится в следующем порядке: оплата 100% в течение 3 (трех) рабочих дней после подписания Акта приема-сдачи выполненных работ путем перечисления денежных средств на расчетный счет Исполнителя, указанный в настоящем Договоре.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">3.3. После выполнения работ Исполнитель обязан выдать Заказчику чек в порядке и в сроки, установленные Федеральным законом от 27.11.2018 № 422-ФЗ «О проведении эксперимента по установлению специального налогового режима «Налог на профессиональный доход».</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">3.3.1. В случае невыдачи чека, в также в случае отзыва или аннулирования ранее выданного чека, Исполнитель обязан выплатить Заказчику штраф в размере 30% (тридцать процентов) от суммы, на которую полагалось выдать чек.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">3.4. После выполнения работ Стороны подписывают Акт приема-сдачи выполненных работ.</p>

          <p style="text-align: center; font-weight: bold; margin-top: 15px;">4. Ответственность Сторон</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">4.1. За неисполнение или ненадлежащее исполнение своих обязательств по настоящему Договору Стороны несут ответственность в соответствии с действующим законодательством РФ.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">4.2. При полной или частичной просрочке оплаты выполненных работ Исполнитель вправе потребовать от Заказчика уплаты пеней в размере 0,1% от не уплаченной в срок суммы за каждый день просрочки, но не более 10% от общей стоимости Договора.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">4.3. В случае нарушения срока выполнения работ Заказчик вправе потребовать от Исполнителя уплаты пеней в размере 0,1% от цены работ за каждый день просрочки, но не более 10% от общей стоимости Договора.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">4.4. В случае нарушения Исполнителем обязанности, предусмотренной п. 2.1.5. Договора, он уплачивает Заказчику штраф в размере в размере 30% (тридцать процентов) от общей стоимости Договора.</p>

          <p style="text-align: center; font-weight: bold; margin-top: 15px;">5. Заключительные положения</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">5.1. Условия Договора являются конфиденциальной информацией и не подлежат разглашению Сторонами во время действия данного Договора, а также в течение 2-х (двух) лет с момента прекращения Договора.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">5.2. Все изменения и дополнения к настоящему Договору вступают в силу с момента подписания обеими Сторонами.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">5.3. Все возникающие по Договору споры Стороны будут стремиться урегулировать в досудебном порядке. До предъявления иска в суд заинтересованная сторона обязана направить другой стороне письменную претензию. Срок рассмотрения претензии – 15 (пятнадцать) календарных дней с даты ее получения.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">5.4. Все вопросы и споры, не урегулированные настоящим Договором, разрешаются в соответствии с действующим законодательством РФ.</p>
          <p style="text-align: justify; text-indent: 1.25cm; margin-bottom: 5px;">5.5. Договор составлен в двух экземплярах, имеющих равную юридическую силу, по одному для каждой из Сторон.</p>
          
          <p style="margin-left: 1.25cm; margin-bottom: 5px;">К Договору прилагается:<br/>1. Приложение №1: Акт приема-сдачи выполненных работ (образец).</p>

          <p style="text-align: center; font-weight: bold; margin-top: 15px; margin-bottom: 15px;">6. Адреса, реквизиты и подписи Сторон</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 9pt;">
            <tr>
              <td style="width: 50%; vertical-align: top; padding-right: 20px;">
                 <b>Заказчик:</b><br/>
                 ООО «Группа 800»<br/>
                 Юридический и почтовый адрес:<br/>
                 109383, г. Москва, ул. Шоссейная,<br/>
                 д. 90, стр.101<br/>
                 тел.: +7 (495) 662-56-96<br/>
                 ОГРН 1127747201075<br/>
                 ИНН/КПП 7723855850/772301001<br/>
                 р/с 40702810400000011216<br/>
                 в АО «Райффайзенбанк», г. Москва<br/>
                 к/с 30101810200000000700<br/>
                 БИК 044525700<br/>
                 info@g800.ru<br/><br/><br/>
                 Генеральный директор<br/>
                 ООО «Группа 800»<br/><br/><br/>
                 ________________К.Д. Левин<br/>
                 м.п.
              </td>
              <td style="width: 50%; vertical-align: top;">
                 <b>Исполнитель:</b><br/>
                 ${contractor.name}<br/>
                 Адрес регистрации: ${contractor.registrationAddress}<br/>
                 паспорт ${contractor.passportNumber},<br/>
                 выдан ${contractor.passportIssuedBy},<br/>
                 код подразделения ${contractor.passportIssueCode}<br/>
                 ИНН ${contractor.inn}<br/>
                 р/с ${contractor.checkingAccount}<br/>
                 в ${contractor.bankName}<br/>
                 к/с ${contractor.correspondentAccount}<br/>
                 БИК ${contractor.bik}<br/><br/><br/>
                 _________________А.В. ${contractor.name.split(' ')[0] || contractor.name}
              </td>
            </tr>
          </table>
        </div>

        <div style="page-break-after: always; font-family: 'Times New Roman', serif; font-size: 10pt; line-height: 1.1; color: black;">
          <p style="text-align: right; margin-bottom: 20px;">Приложение № 1<br/>к договору № ${data.contractNumber} от ${cDateStr}г.</p>
          <p style="text-align: center; font-weight: bold; margin-bottom: 20px; margin-top: 40px;">Акт сдачи-приемки выполненных работ<br/>№ 1 от ${dDateStr} года</p>
          
          <p style="margin-bottom: 5px;">Исполнитель: <b>Гражданин РФ ${contractor.name}</b></p>
          <p style="margin-bottom: 20px;">Заказчик: <b>ООО «Группа 800»</b></p>
          <p style="margin-bottom: 10px;">Основание: <b>Договор № ${data.contractNumber} от ${cDateStr}г.</b></p>
          
          <table border="1" cellpadding="5" cellspacing="0" style="width: 100%; border-collapse: collapse; margin-top: 20px; margin-bottom: 20px; border: 1px solid black;">
            <thead>
              <tr>
                <th style="border: 1px solid black; padding: 5px;">№ п/п</th>
                <th style="border: 1px solid black; padding: 5px;">Наименование Работ</th>
                <th style="border: 1px solid black; padding: 5px;">Дата выполнения</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border: 1px solid black; padding: 5px; text-align: center;">1</td>
                <td style="border: 1px solid black; padding: 5px;">Сборка щита автоматики ${p.name} (1 шт.)</td>
                <td style="border: 1px solid black; padding: 5px; text-align: center;">${dDateStr}</td>
              </tr>
            </tbody>
          </table>

          <p style="text-align: justify; margin-bottom: 40px;">
            Всего выполнено работ на сумму ${formattedPrice} (${rubToWords(data.price)}). Без НДС.<br/><br/>
            Вышеперечисленные работы выполнены полностью и в срок. Заказчик претензий по объему, качеству и срокам выполнения работ претензий не имеет.
          </p>

          <table style="width: 100%; margin-top: 10px; border-collapse: collapse;">
            <tr>
              <td style="width: 50%; vertical-align: top; padding-right: 20px;">
                 <b>Заказчик:</b><br/>
                 Генеральный директор<br/>
                 ООО «Группа 800»<br/><br/><br/>
                 ________________/К.Д. Левин/<br/>
                 м.п.
              </td>
              <td style="width: 50%; vertical-align: top;">
                 <b>Исполнитель:</b><br/>
                 Гражданин РФ<br/><br/><br/><br/>
                 _________________/${contractor.name.split(' ')[0] ? contractor.name.split(' ')[0].charAt(0) : ''}.${contractor.name.split(' ')[1] ? contractor.name.split(' ')[1].charAt(0) : ''}. ${contractor.name.split(' ')[0] || contractor.name}/
              </td>
            </tr>
          </table>
        </div>
      `;
    }).join('');

    const htmlContent = `
      <html>
      <head>
        <meta charset="utf-8">
        <title>Договоры подряда - ${contractor.name}</title>
      </head>
      <body>
        ${docsHtml}
      </body>
      </html>
    `;

    // File name based on contract numbers or contractor
    const firstContractNumber = contractsData[assignedProjects[0].id]?.contractNumber?.replace(/[^a-zA-Z0-9А-Яа-я]/g, '_') || 'DOC';
    const filename = `Договор_${firstContractNumber}_${(contractor.name).replace(/\s+/g, '_')}.pdf`;

    const opt = {
      margin:       20,
      filename:     filename,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: 'css', avoid: 'tr' }
    };

    (window as any).html2pdf().set(opt).from(htmlContent).save().then(() => {
      onClose();
    });
  };

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSelectedProjectIds([]);
    }
  }, [isOpen]);

  if (!user) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={step === 1 ? `Выбор проектов: ${user.name}` : "Редактирование данных перед печатью"}>
      {step === 1 ? (
        <div className="space-y-4">
           {projects.length === 0 ? (
             <p className="text-slate-500 py-4 text-center border border-dashed rounded-lg">У мастера нет назначенных проектов.</p>
           ) : (
             <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-[50vh] overflow-y-auto space-y-2 relative">
                {projects.map(p => (
                   <div key={p.id} className="flex items-center gap-3">
                      <input 
                         type="checkbox"
                         id={`chk-${p.id}`}
                         checked={selectedProjectIds.includes(p.id)}
                         onChange={(e) => {
                            if (e.target.checked) setSelectedProjectIds([...selectedProjectIds, p.id]);
                            else setSelectedProjectIds(selectedProjectIds.filter(id => id !== p.id));
                         }}
                         className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                      />
                      <label htmlFor={`chk-${p.id}`} className="text-sm font-medium text-slate-700 cursor-pointer flex-1">
                        {p.name} (№ {p.number}) 
                        <span className="text-slate-400 font-normal ml-2">{format(new Date(p.deadline), 'dd.MM.yyyy')}</span>
                      </label>
                   </div>
                ))}
             </div>
           )}
           <div className="pt-2 flex justify-between">
              <Button variant="outline" onClick={onClose}>Отмена</Button>
              <Button onClick={handleNextStep} disabled={selectedProjectIds.length === 0}>
                 Далее
                 <ChevronLeft className="w-4 h-4 ml-1 rotate-180" />
              </Button>
           </div>
        </div>
      ) : (
        <div className="space-y-6">
           <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl space-y-3">
             <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-800">Данные подрядчика (самозанятого)</label>
                <select 
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={selectedContractorId}
                  onChange={e => setSelectedContractorId(e.target.value)}
                >
                  <option value="master">Мастер: {user.name}</option>
                  {contractors.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
             </div>
             
             {/* Read-only preview of active contractor */}
             <div className="text-xs text-slate-600 grid grid-cols-2 gap-2 bg-white p-3 rounded border border-slate-200">
                <div><b>ФИО:</b> {getActiveContractor().name || "—"}</div>
                <div><b>ИНН:</b> {getActiveContractor().inn || "—"}</div>
                <div className="col-span-2"><b>Паспорт:</b> {getActiveContractor().passportNumber} выдан {getActiveContractor().passportIssuedBy} ({getActiveContractor().passportIssueCode})</div>
                <div className="col-span-2"><b>Адрес:</b> {getActiveContractor().registrationAddress || "—"}</div>
                <div className="col-span-2">
                   <b>Банк:</b> {getActiveContractor().bankName || "—"}<br/>
                   <b>Р/С:</b> {getActiveContractor().checkingAccount || "—"} | <b>К/С:</b> {getActiveContractor().correspondentAccount || "—"} | <b>БИК:</b> {getActiveContractor().bik || "—"}
                </div>
             </div>
             
             <div className="flex gap-2">
               <Button variant="outline" size="sm" onClick={() => setIsEditingContractor(true)} className="bg-white">
                 <Plus className="w-4 h-4 mr-1" /> Добавить данные другого лица
               </Button>
               {selectedContractorId !== 'master' && (
                 <Button variant="outline" size="sm" className="text-rose-600 border-rose-200 bg-white" onClick={() => deleteCustomContractor(selectedContractorId)}>
                   <Trash2 className="w-4 h-4" />
                 </Button>
               )}
             </div>
           </div>

           <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
             <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">Параметры договоров</h3>
             {selectedProjectIds.map(pid => {
               const p = projects.find(pr => pr.id === pid);
               const data = contractsData[pid];
               if (!p || !data) return null;
               
               return (
                 <div key={pid} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                   <div className="font-bold text-slate-800 text-sm flex justify-between items-center bg-slate-200/50 px-3 py-2 -mx-4 -mt-4 mb-2 rounded-t-xl border-b border-slate-200">
                      <div>{p.name} <span className="font-mono text-xs text-slate-500 font-normal">№ {p.number}</span></div>
                   </div>
                   <div className="grid grid-cols-2 gap-3">
                     <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Номер договора</label>
                        <input className="w-full text-sm border-slate-300 rounded focus:ring-indigo-500" value={data.contractNumber} onChange={e => setContractsData({...contractsData, [pid]: {...data, contractNumber: e.target.value}})} />
                     </div>
                     <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Дата договора</label>
                        <input type="date" className="w-full text-sm border-slate-300 rounded focus:ring-indigo-500" value={data.contractDate} onChange={e => setContractsData({...contractsData, [pid]: {...data, contractDate: e.target.value}})} />
                     </div>
                     <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Срок завершения (до)</label>
                        <input type="date" className="w-full text-sm border-slate-300 rounded focus:ring-indigo-500" value={data.deadline} onChange={e => setContractsData({...contractsData, [pid]: {...data, deadline: e.target.value}})} />
                     </div>
                     <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Сумма (руб.)</label>
                        <input type="number" className="w-full text-sm border-slate-300 rounded focus:ring-indigo-500" value={data.price} onChange={e => setContractsData({...contractsData, [pid]: {...data, price: parseFloat(e.target.value) || 0}})} />
                     </div>
                   </div>
                 </div>
               );
             })}
           </div>

           <div className="pt-2 flex justify-between items-center border-t border-slate-200 mt-4 h-12">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Назад
              </Button>
              <Button onClick={generateDocs}>
                 <Download className="w-4 h-4 mr-2" /> Сформировать DOC
              </Button>
           </div>
           
           {/* Sub-modal for adding custom contractor */}
           {isEditingContractor && (
             <div className="absolute inset-0 bg-white z-10 flex flex-col pt-6 px-4">
               <h3 className="text-lg font-bold text-slate-800 mb-4">Данные подрядчика</h3>
               <div className="space-y-3 overflow-y-auto flex-1 pb-20">
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">ФИО полностью</label>
                    <input id="new-c-name" className="w-full text-sm border-slate-300 rounded" placeholder="Иванов Иван Иванович" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">ИНН</label>
                    <input id="new-c-inn" className="w-full text-sm border-slate-300 rounded" placeholder="123456789012" />
                 </div>
                 <div className="grid grid-cols-2 gap-3">
                   <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-xs font-semibold text-slate-600">Серия и номер паспорта</label>
                      <input id="new-c-passport" className="w-full text-sm border-slate-300 rounded" placeholder="12 34 567890" />
                   </div>
                   <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-xs font-semibold text-slate-600">Код подразделения</label>
                      <input id="new-c-code" className="w-full text-sm border-slate-300 rounded" placeholder="123-456" />
                   </div>
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Кем выдан</label>
                    <input id="new-c-issued" className="w-full text-sm border-slate-300 rounded" placeholder="ОВД г. Москвы" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Адрес регистрации</label>
                    <input id="new-c-address" className="w-full text-sm border-slate-300 rounded" placeholder="г. Москва, ул. Пушкина..." />
                 </div>
                 <div className="border-t border-slate-200 mt-4 pt-4 mb-2"><h4 className="text-sm font-bold text-slate-700">Банковские реквизиты</h4></div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Название банка</label>
                    <input id="new-c-bank" className="w-full text-sm border-slate-300 rounded" placeholder="АО «ТБанк»" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">БИК</label>
                    <input id="new-c-bik" className="w-full text-sm border-slate-300 rounded" placeholder="044525974" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Расчетный счет (Р/С)</label>
                    <input id="new-c-rs" className="w-full text-sm border-slate-300 rounded" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Корр. счет (К/С)</label>
                    <input id="new-c-ks" className="w-full text-sm border-slate-300 rounded" />
                 </div>
               </div>
               <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-200 bg-white flex justify-end gap-3 flex-shrink-0 z-20">
                 <Button variant="outline" onClick={() => setIsEditingContractor(false)}>Отмена</Button>
                 <Button onClick={() => {
                   saveCustomContractor({
                     id: 'custom_' + Date.now(),
                     name: (document.getElementById('new-c-name') as HTMLInputElement).value,
                     inn: (document.getElementById('new-c-inn') as HTMLInputElement).value,
                     passportNumber: (document.getElementById('new-c-passport') as HTMLInputElement).value,
                     passportIssueCode: (document.getElementById('new-c-code') as HTMLInputElement).value,
                     passportIssuedBy: (document.getElementById('new-c-issued') as HTMLInputElement).value,
                     registrationAddress: (document.getElementById('new-c-address') as HTMLInputElement).value,
                     bankName: (document.getElementById('new-c-bank') as HTMLInputElement).value,
                     bik: (document.getElementById('new-c-bik') as HTMLInputElement).value,
                     checkingAccount: (document.getElementById('new-c-rs') as HTMLInputElement).value,
                     correspondentAccount: (document.getElementById('new-c-ks') as HTMLInputElement).value,
                   });
                 }}>Сохранить</Button>
               </div>
             </div>
           )}
        </div>
      )}
    </Modal>
  );
}
