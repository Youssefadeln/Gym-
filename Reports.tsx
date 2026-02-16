
import React, { useState, useMemo } from 'react';
import { Member, Payment, Employee, AppSettings, DeductionRecord } from '../types';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface ReportsProps {
  members: Member[];
  payments: Payment[];
  settings: AppSettings;
  employees: Employee[];
  deductions: DeductionRecord[];
  addDeduction: (d: DeductionRecord) => void;
  updateDeductions: (d: DeductionRecord[]) => void;
}

const Reports: React.FC<ReportsProps> = ({ members = [], payments = [], settings, employees = [], deductions = [] }) => {
  const [activeTab, setActiveTab] = useState<'MEMBERS' | 'EXPIRED' | 'REVENUE' | 'SALARIES' | 'DEBTORS' | 'DEDUCTIONS'>('MEMBERS');

  const dataList = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    switch (activeTab) {
      case 'MEMBERS': 
        return members.filter(m => !m.isArchived);
      case 'EXPIRED': 
        return members.filter(m => !m.isArchived && new Date(m.subscriptionEndDate) < today);
      case 'DEBTORS': 
        return members.filter(m => (m.totalDebt || 0) > 0).sort((a,b) => (b.totalDebt || 0) - (a.totalDebt || 0));
      case 'REVENUE': 
        return [...payments].reverse();
      case 'DEDUCTIONS': 
        return [...deductions].reverse();
      case 'SALARIES': 
        return employees.map(emp => {
          const absences = emp.attendance?.filter(a => a.status === 'ABSENT').length || 0;
          const ded = absences * settings.absenceDeduction;
          return { name: emp.name, base: emp.baseSalary, ded, net: emp.baseSalary - ded };
        });
      default: return [];
    }
  }, [activeTab, members, payments, deductions, employees, settings]);

  const exportFullPDF = () => {
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const today = new Date().toLocaleDateString('ar-EG');
    
    // Title
    doc.setFontSize(22);
    doc.text(`Full Report - ${settings.gymName}`, 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Generated on: ${today}`, 105, 30, { align: 'center' });

    // 1. Members Table
    doc.setFontSize(16);
    doc.text('1. Active Members List', 20, 45);
    (doc as any).autoTable({
      startY: 50,
      head: [['ID', 'Name', 'Plan', 'Expiry']],
      body: members.filter(m => !m.isArchived).map(m => [m.id, m.name, m.subscriptionPlan, m.subscriptionEndDate]),
      theme: 'grid',
      styles: { fontSize: 8 }
    });

    // 2. Debtors Table
    const nextY = (doc as any).lastAutoTable.finalY + 15;
    doc.text('2. Current Debtors', 20, nextY);
    (doc as any).autoTable({
      startY: nextY + 5,
      head: [['ID', 'Name', 'Debt Amount']],
      body: members.filter(m => (m.totalDebt || 0) > 0).map(m => [m.id, m.name, `${m.totalDebt} EGP`]),
      theme: 'grid',
      headStyles: { fillStyle: [239, 68, 68] },
      styles: { fontSize: 8 }
    });

    // 3. Revenue
    const revY = (doc as any).lastAutoTable.finalY + 15;
    if (revY > 250) doc.addPage();
    doc.text('3. Recent Revenue (Payments)', 20, revY > 250 ? 20 : revY);
    (doc as any).autoTable({
      startY: (revY > 250 ? 20 : revY) + 5,
      head: [['Date', 'Member', 'Amount', 'Type']],
      body: payments.slice(-20).map(p => [p.date.split('T')[0], p.memberName, `${p.amount} EGP`, p.type]),
      theme: 'striped',
      styles: { fontSize: 8 }
    });

    doc.save(`${settings.gymName}_Full_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="p-4 md:p-8 h-full bg-slate-900 text-slate-100 text-right overflow-y-auto pb-32">
      <div className="flex flex-col md:flex-row-reverse justify-between items-start md:items-center mb-8 gap-4 print:hidden">
        <div>
          <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter">مركز التقارير التحليلي</h2>
          <p className="text-slate-500 text-xs font-bold mt-1">تتبع الأداء المالي والاشتراكات بشكل دقيق</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <button 
            onClick={exportFullPDF} 
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-2xl font-black uppercase text-[10px] shadow-xl transition-all active:scale-95 border-b-4 border-emerald-800 flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            تحميل PDF شامل
          </button>
          <button onClick={() => window.print()} className="bg-white hover:bg-slate-200 text-black px-6 py-3 rounded-2xl font-black uppercase text-[10px] shadow-xl transition-all active:scale-95 border-b-4 border-slate-300">طباعة التقرير الحالي</button>
        </div>
      </div>
      
      <div className="flex flex-row-reverse space-x-reverse space-x-2 border-b border-slate-700 mb-8 print:hidden overflow-x-auto pb-2 custom-scrollbar text-[10px] font-black uppercase tracking-widest">
        {(['MEMBERS', 'EXPIRED', 'REVENUE', 'SALARIES', 'DEBTORS', 'DEDUCTIONS'] as const).map(tab => (
          <button 
            key={tab} 
            onClick={() => setActiveTab(tab)} 
            className={`pb-4 px-5 whitespace-nowrap transition-all border-b-2 ${activeTab === tab ? 'text-orange-500 border-orange-500' : 'text-slate-500 border-transparent hover:text-white'}`}
          >
            {tab === 'MEMBERS' ? 'كافة الأعضاء' : tab === 'EXPIRED' ? 'الاشتراكات المنتهية' : tab === 'REVENUE' ? 'سجل الإيرادات' : tab === 'SALARIES' ? 'مسير الرواتب' : tab === 'DEBTORS' ? 'المديونيات' : 'المصروفات والخصومات'}
          </button>
        ))}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-[2.5rem] overflow-hidden shadow-2xl animate-fade-in">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead className="bg-slate-900 text-slate-500 font-black uppercase border-b border-slate-700">
              <tr>
                {activeTab === 'MEMBERS' || activeTab === 'EXPIRED' ? (<>
                  <th className="p-5">اسم العضو</th>
                  <th className="p-5">كود التعريف</th>
                  <th className="p-5">نوع الاشتراك</th>
                  <th className="p-5 text-center">زيارات</th>
                  <th className="p-5 text-center">تاريخ الانتهاء</th>
                </>) : 
                 activeTab === 'DEBTORS' ? (<>
                  <th className="p-5">اسم العضو</th>
                  <th className="p-5">كود العضو</th>
                  <th className="p-5">الخطة</th>
                  <th className="p-5 text-left">قيمة الدين المستحق</th>
                </>) : 
                 activeTab === 'SALARIES' ? (<>
                  <th className="p-5">الموظف</th>
                  <th className="p-5 text-center">الراتب الأساسي</th>
                  <th className="p-5 text-center">إجمالي الخصومات</th>
                  <th className="p-5 text-left">الصافي المستحق</th>
                </>) : 
                 (<>
                  <th className="p-5">البيان / الجهة</th>
                  <th className="p-5">النوع</th>
                  <th className="p-5 text-center">التاريخ</th>
                  <th className="p-5 text-left">المبلغ</th>
                </>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {dataList.length === 0 ? (
                <tr><td colSpan={5} className="p-20 text-center text-slate-600 italic font-bold">لا توجد بيانات متاحة لعرضها في هذا التقرير حالياً.</td></tr>
              ) : 
               dataList.map((item: any, idx: number) => (
                <tr key={idx} className="hover:bg-slate-700/30 transition-colors">
                  {activeTab === 'MEMBERS' || activeTab === 'EXPIRED' ? (<>
                      <td className="p-5 font-bold text-white">{item.name}</td>
                      <td className="p-5 font-mono text-orange-500 font-bold">{item.id}</td>
                      <td className="p-5 font-black uppercase text-slate-400">{item.subscriptionPlan}</td>
                      <td className="p-5 text-center font-bold text-emerald-400">{item.attendanceHistory?.length || 0}</td>
                      <td className="p-5 text-center font-mono text-slate-400">{item.subscriptionEndDate}</td>
                  </>) : 
                   activeTab === 'DEBTORS' ? (<>
                      <td className="p-5 font-bold text-white">{item.name}</td>
                      <td className="p-5 font-mono text-orange-500 font-bold">{item.id}</td>
                      <td className="p-5 font-black uppercase text-slate-400">{item.subscriptionPlan}</td>
                      <td className="p-5 text-left font-black text-red-500">{(item.totalDebt || 0).toLocaleString()} ج.م</td>
                  </>) : 
                   activeTab === 'SALARIES' ? (<>
                      <td className="p-5 font-bold text-white">{item.name}</td>
                      <td className="p-5 text-center font-mono text-slate-300">{(item.base || 0).toLocaleString()} ج.م</td>
                      <td className="p-5 text-center font-mono text-red-400">-{ (item.ded || 0).toLocaleString()} ج.م</td>
                      <td className="p-5 text-left font-black text-emerald-500 text-lg">{(item.net || 0).toLocaleString()} ج.م</td>
                  </>) : 
                   (<>
                      <td className="p-5 font-bold text-white">{item.memberName || item.reason || 'عام'}</td>
                      <td className="p-5 font-black uppercase text-slate-400">{item.type || 'مصروف/خصم'}</td>
                      <td className="p-5 text-center font-mono text-slate-400">{item.date.split('T')[0]}</td>
                      <td className={`p-5 text-left font-black ${item.amount < 0 || activeTab === 'DEDUCTIONS' ? 'text-red-500' : 'text-emerald-500'}`}>{Math.abs(item.amount).toLocaleString()} ج.م</td>
                  </>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
