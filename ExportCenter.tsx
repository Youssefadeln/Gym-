import React, { useState, useRef } from 'react';
import { Member, Employee, Payment, Offer, AppSettings, UserAccount, ActivityLogEntry, DeductionRecord, DailyReport } from '../types';

interface ExportCenterProps {
  data: { members: Member[]; employees: Employee[]; payments: Payment[]; offers: Offer[]; deductions: DeductionRecord[]; dailyReports: DailyReport[]; };
  settings: AppSettings; 
  accounts: UserAccount[]; 
  activityLogs: ActivityLogEntry[]; 
  addLog: (action: string, target?: string, details?: string) => void;
  setMembers: React.Dispatch<React.SetStateAction<Member[]>>; 
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>; 
  setPayments: React.Dispatch<React.SetStateAction<Payment[]>>; 
  setOffers: React.Dispatch<React.SetStateAction<Offer[]>>; 
  setDeductions: React.Dispatch<React.SetStateAction<DeductionRecord[]>>; 
  setDailyReports: React.Dispatch<React.SetStateAction<DailyReport[]>>; 
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>; 
  setAccounts: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  setActivityLogs: React.Dispatch<React.SetStateAction<ActivityLogEntry[]>>;
  onRestoreData?: (allData: any) => void;
}

const ExportCenter: React.FC<ExportCenterProps> = ({ 
  data, settings, accounts, activityLogs, addLog,
  onRestoreData
}) => {
  const [restoreStage, setRestoreStage] = useState<0 | 1 | 2>(0);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreData, setRestoreData] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const handleFullBackup = () => {
    const dataToBackup = { 
        ...data, 
        settings, 
        accounts, 
        logs: activityLogs 
    };
    const dataStr = JSON.stringify(dataToBackup, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', `${settings.gymName.replace(/\s+/g, '_')}_Backup_${new Date().toISOString().split('T')[0]}.json`);
    linkElement.click();
    addLog('تصدير بيانات كاملة', 'نظام النسخ الاحتياطي', 'تحميل نسخة احتياطية شاملة');
    alert('تم تحميل النسخة الاحتياطية بنجاح.');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
        try {
            const parsed = JSON.parse(ev.target?.result as string);
            if (!parsed.members && !parsed.employees) {
                throw new Error("ملف غير صالح أو فارغ.");
            }
            setRestoreData(parsed);
            setRestoreStage(1);
        } catch (err: any) {
            alert(`فشل رفع الملف: ${err.message}`);
        }
    };
    reader.readAsText(file);
  };

  const confirmRestore = () => {
    if (!restoreData) return;
    setIsRestoring(true);
    sessionStorage.removeItem('ka3ood_checkin_session');
    setTimeout(() => {
        try {
            if (onRestoreData) {
              onRestoreData(restoreData);
            }
        } catch (error) {
            setIsRestoring(false);
            alert("حدث خطأ أثناء الاستعادة.");
        }
    }, 200);
  };

  return (
    <div className="p-8 h-full flex flex-col bg-slate-900 animate-fade-in space-y-8 pb-32 text-right">
      {isRestoring && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl z-[300] flex flex-col items-center justify-center gap-6">
            <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-white font-black text-xl animate-pulse">جاري استعادة السجلات وبناء النظام...</p>
        </div>
      )}

      <div>
        <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">مركز البيانات والتحكم</h2>
        <p className="text-slate-500 font-medium">إدارة النسخ الاحتياطي لضمان أمان السجلات التاريخية.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl">
        <div className="bg-slate-800 p-8 rounded-[2.5rem] border-2 border-emerald-500/20 shadow-2xl flex flex-col items-center text-center group hover:border-emerald-500 transition-all">
          <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mb-6 text-emerald-500 text-3xl group-hover:scale-110 transition-transform" role="img" aria-label="نسخ احتياطي">💾</div>
          <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter mb-4">إنشاء نسخة احتياطية كاملة</h3>
          <button 
            onClick={handleFullBackup} 
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-5 rounded-[1.5rem] font-black uppercase text-xs tracking-widest active:scale-95 transition-all"
            aria-label="تحميل نسخة احتياطية كاملة"
          >
            تحميل الملف الآن
          </button>
        </div>

        <div className="bg-slate-800 p-8 rounded-[2.5rem] border border-slate-700 shadow-2xl flex flex-col items-center text-center group hover:border-blue-500/50 transition-all">
          <div className="w-20 h-20 bg-blue-500/10 rounded-full flex items-center justify-center mb-6 text-blue-500 text-3xl group-hover:scale-110 transition-transform" role="img" aria-label="استعادة">📤</div>
          <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter mb-4">استعادة البيانات من ملف</h3>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            className="hidden" 
            accept=".json"
            aria-label="اختيار ملف استعادة" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()} 
            className="w-full bg-slate-700 hover:bg-blue-600 text-white py-5 rounded-[1.5rem] font-black uppercase text-xs tracking-widest transition-all shadow-lg active:scale-95"
            aria-label="اختيار ملف للاستعادة"
          >
            اختر ملف الاستعادة
          </button>
        </div>
      </div>

      {restoreStage === 1 && (
          <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[200] p-4 text-right">
              <div className="bg-slate-800 p-10 rounded-[3rem] w-full max-w-xl border border-blue-500/50 shadow-2xl animate-fade-in-up" role="dialog" aria-labelledby="restore-review-title">
                  <h3 id="restore-review-title" className="text-3xl font-black text-white mb-6 text-center border-b border-slate-700 pb-4 uppercase italic">مراجعة بيانات الاستعادة</h3>
                  <div className="space-y-3 mb-8 bg-slate-900/50 p-6 rounded-2xl border border-slate-700">
                      <div className="flex justify-between items-center flex-row-reverse text-sm">
                        <span className="text-slate-500 font-bold uppercase">عدد الأعضاء:</span>
                        <span className="text-emerald-400 font-black">{restoreData?.members?.length || 0}</span>
                      </div>
                      <div className="flex justify-between items-center flex-row-reverse text-sm">
                        <span className="text-slate-500 font-bold uppercase">عدد الموظفين:</span>
                        <span className="text-blue-400 font-black">{restoreData?.employees?.length || 0}</span>
                      </div>
                      <div className="flex justify-between items-center flex-row-reverse text-sm">
                        <span className="text-slate-500 font-bold uppercase">اسم الجيم في الملف:</span>
                        <span className="text-white font-black">{restoreData?.settings?.gymName || '-'}</span>
                      </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-4">
                      <button 
                        onClick={() => setRestoreStage(0)} 
                        className="flex-1 text-slate-500 font-black uppercase text-xs hover:text-white py-4"
                        aria-label="إلغاء الاستعادة"
                      >
                        إلغاء
                      </button>
                      <button 
                        onClick={() => setRestoreStage(2)} 
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-4 rounded-2xl font-black uppercase text-xs shadow-lg transition-all"
                        aria-label="الانتقال للمرحلة التالية"
                      >
                        استمرار ←
                      </button>
                  </div>
              </div>
          </div>
      )}

      {restoreStage === 2 && (
          <div className="fixed inset-0 bg-black/98 flex items-center justify-center z-[210] p-4 text-center">
              <div className="bg-slate-900 p-12 rounded-[3.5rem] w-full max-w-lg border-4 border-red-600 shadow-2xl animate-pulse-slow" role="alertdialog" aria-labelledby="warning-title" aria-describedby="warning-description">
                  <div className="text-6xl mb-6" role="img" aria-label="تحذير">🚫</div>
                  <h3 id="warning-title" className="text-3xl font-black text-white mb-6 uppercase italic">تحذير أمني</h3>
                  <p id="warning-description" className="text-slate-400 text-sm mb-10 leading-relaxed font-bold italic uppercase tracking-wider">
                      سيتم <span className="text-red-500 underline">مسح شامل</span> للبيانات الحالية واستبدالها بمحتويات الملف المختار.
                  </p>
                  <div className="flex flex-col gap-4">
                      <button 
                        onClick={confirmRestore} 
                        className="w-full bg-red-600 hover:bg-red-700 text-white py-6 rounded-3xl font-black text-sm tracking-widest shadow-xl active:scale-95 transition-all"
                        aria-label="تأكيد بدء الاستبدال"
                      >
                        بدء الاستبدال الآن
                      </button>
                      <button 
                        onClick={() => setRestoreStage(1)} 
                        className="w-full text-slate-500 font-bold uppercase text-xs py-4"
                        aria-label="العودة للخلف"
                      >
                        العودة للخلف
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default ExportCenter;