
import React, { useState, useMemo } from 'react';
import { Member, Payment, AppSettings, DebtRecord, UserAccount } from '../types';

interface MemberProfileModalProps {
  member: Member;
  members: Member[];
  payments: Payment[];
  settings: AppSettings;
  onClose: () => void;
  getRemainingDays: (date: string) => number;
  setMembers: React.Dispatch<React.SetStateAction<Member[]>>;
  addPayment: (payment: Payment) => void;
  addLog: (action: string, target?: string, details?: string) => void;
  currentUser?: UserAccount | null;
}

const MemberProfileModal: React.FC<MemberProfileModalProps> = ({ 
  member, members, payments, settings, onClose, getRemainingDays, setMembers, addPayment, addLog, currentUser 
}) => {
  if (!member) return null;

  const currentMember = useMemo(() => members.find(m => m.id === member.id) || member, [members, member.id]);
  const [activeHistoryTab, setActiveHistoryTab] = useState<'ATTENDANCE' | 'PAYMENTS' | 'DEBT' | 'ACTIONS'>('ATTENDANCE');
  const [modalType, setModalType] = useState<'NONE' | 'RENEW' | 'PAY_DEBT' | 'FREEZE' | 'EXTEND' | 'UPGRADE' | 'EDIT_DATES' | 'MANUAL_DEBT'>('NONE');
  
  const [debtPaid, setDebtPaid] = useState<number>(0);
  const [manualDebt, setManualDebt] = useState({ amount: 0, reason: '' });
  const [manualExtension, setManualExtension] = useState({ days: 1, reason: '' });
  const [upgradePlan, setUpgradePlan] = useState<string>(currentMember.subscriptionPlan);
  const [manualDates, setManualDates] = useState({ start: currentMember.joinDate, end: currentMember.subscriptionEndDate });

  const daysLeft = getRemainingDays(currentMember.subscriptionEndDate);
  const isExpired = daysLeft < 0;

  const handleAction = (type: string, payload: any) => {
    setMembers(prev => prev.map(m => {
      if (m.id !== currentMember.id) return m;
      let updated = { ...m };
      const recorder = currentUser?.username || 'مدير النظام';
      
      if (type === 'PAY_DEBT') {
        const amount = Number(payload.amount);
        updated.totalDebt = Math.max(0, (m.totalDebt || 0) - amount);
        updated.debtHistory = [{ id: `DP${Date.now()}`, amount: -amount, date: new Date().toISOString(), reason: `سداد مديونية بواسطة ${recorder}` }, ...(m.debtHistory || [])];
        addPayment({ id: `P${Date.now()}`, memberId: m.id, memberName: m.name, amount: amount, date: new Date().toISOString(), type: 'DEBT_PAYMENT', recordedBy: recorder });
      }

      if (type === 'MANUAL_DEBT') {
        const amount = Number(payload.amount);
        updated.totalDebt = (m.totalDebt || 0) + amount;
        updated.debtHistory = [{ id: `MD${Date.now()}`, amount: amount, date: new Date().toISOString(), reason: `${payload.reason} (بواسطة ${recorder})` }, ...(m.debtHistory || [])];
        addLog('تسجيل مديونية يدوية', m.name, `${amount} ج.م - بواسطة ${recorder}`);
      }

      if (type === 'UPGRADE') {
        const currentRank = settings.planConfigs[m.subscriptionPlan]?.rank || 0;
        const newRank = settings.planConfigs[payload.newPlan]?.rank || 0;
        if (newRank < currentRank && !isExpired) {
          alert('قواعد الجيم: يمكن الترقية لخطط أعلى فقط!');
          return m;
        }
        const config = settings.planConfigs[payload.newPlan];
        if (!config) { alert('خطأ: الخطة المختارة غير مبرمجة في النظام'); return m; }
        
        const newEnd = new Date();
        if (config.durationDays) newEnd.setDate(newEnd.getDate() + config.durationDays);
        else newEnd.setMonth(newEnd.getMonth() + config.durationMonths);
        
        updated.subscriptionPlan = payload.newPlan;
        updated.subscriptionEndDate = newEnd.toISOString().split('T')[0];
        updated.upgradeHistory = [{ date: new Date().toISOString(), oldPlan: m.subscriptionPlan, newPlan: payload.newPlan, cost: config.price, creditApplied: 0 }, ...(m.upgradeHistory || [])];
        addPayment({ id: `UPG${Date.now()}`, memberId: m.id, memberName: m.name, amount: config.price, date: new Date().toISOString(), type: 'UPGRADE', recordedBy: recorder });
        addLog('ترقية اشتراك', m.name, `من ${m.subscriptionPlan} إلى ${payload.newPlan} بواسطة ${recorder}`);
      }

      if (type === 'RENEW') {
        const config = settings.planConfigs[m.subscriptionPlan];
        if (!config) { alert('خطأ: خطة الاشتراك غير مبرمجة في النظام'); return m; }
        
        const baseDate = isExpired ? new Date() : new Date(m.subscriptionEndDate);
        if (config.durationDays) baseDate.setDate(baseDate.getDate() + config.durationDays);
        else baseDate.setMonth(baseDate.getMonth() + config.durationMonths);
        
        updated.subscriptionEndDate = baseDate.toISOString().split('T')[0];
        addPayment({ id: `REN${Date.now()}`, memberId: m.id, memberName: m.name, amount: config.price, date: new Date().toISOString(), type: 'SUBSCRIPTION', recordedBy: recorder });
        addLog('تجديد اشتراك', m.name, `بواسطة ${recorder}`);
      }

      if (type === 'FREEZE') {
        updated.isFrozen = true;
        updated.remainingDaysAtFreeze = Math.max(0, daysLeft);
        updated.lastFreezeDate = new Date().toISOString().split('T')[0];
        addLog('تجميد اشتراك', m.name, `تم التجميد (إيقاف عد الأيام) بواسطة ${recorder}`);
      }

      if (type === 'UNFREEZE') {
        updated.isFrozen = false;
        const remaining = m.remainingDaysAtFreeze || 0;
        const newEnd = new Date();
        newEnd.setDate(newEnd.getDate() + remaining);
        updated.subscriptionEndDate = newEnd.toISOString().split('T')[0];
        updated.remainingDaysAtFreeze = 0;
        addLog('إلغاء تجميد', m.name, `استئناف الاشتراك وتحديث تاريخ الانتهاء ليكون بعد اليوم بـ ${remaining} يوم بواسطة ${recorder}`);
      }

      if (type === 'EXTEND') {
        const end = new Date(m.subscriptionEndDate);
        end.setDate(end.getDate() + payload.days);
        updated.subscriptionEndDate = end.toISOString().split('T')[0];
        updated.adjustmentHistory = [{ id: `ADJ${Date.now()}`, date: new Date().toISOString(), daysAdded: payload.days, reason: `${payload.reason} (بواسطة ${recorder})` }, ...(m.adjustmentHistory || [])];
        addLog('تمديد يدوي', m.name, `إضافة ${payload.days} يوم بواسطة ${recorder}`);
      }

      if (type === 'EDIT_DATES') {
        updated.joinDate = payload.start;
        updated.subscriptionEndDate = payload.end;
        addLog('تعديل تواريخ اشتراك يدوياً', m.name, `من ${payload.start} إلى ${payload.end} بواسطة ${recorder}`);
      }

      if (type === 'TOGGLE_ACTIVE') {
        updated.isActive = !m.isActive;
        addLog(updated.isActive ? 'تفعيل عضو' : 'إيقاف عضو', m.name, `تم التغيير بواسطة ${recorder}`);
      }

      if (type === 'ARCHIVE') {
        if (window.confirm(`هل أنت متأكد من أرشفة العضو "${m.name}"؟`)) {
          updated.isArchived = true;
          updated.archiveHistory = [{
            id: `ARC-${Date.now()}`,
            dateArchived: new Date().toISOString(),
            reason: 'أرشفة يدوية من ملف العضو',
            adminId: currentUser?.id || 'admin'
          }, ...(m.archiveHistory || [])];
          addLog('أرشفة عضو', m.name, `بواسطة ${recorder}`);
          onClose();
        }
      }

      return updated;
    }));
    setModalType('NONE');
  };

  const memberPayments = useMemo(() => payments.filter(p => p.memberId === currentMember.id).reverse(), [payments, currentMember.id]);

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-[250] p-4 text-right overflow-y-auto">
      <div className="bg-slate-800 p-6 rounded-[2rem] w-full max-w-4xl border border-slate-700 shadow-2xl relative my-auto animate-fade-in-up">
        <button onClick={onClose} className="absolute top-4 left-4 text-slate-500 hover:text-white transition-all" aria-label="إغلاق">✕ إغلاق</button>
        <div className="flex flex-row-reverse items-center gap-6 mb-6 border-b border-slate-700 pb-6">
          <div className="w-20 h-20 bg-slate-900 rounded-2xl flex items-center justify-center font-black text-3xl text-orange-500 border border-slate-700 overflow-hidden shadow-inner">
            {currentMember.photo ? <img src={currentMember.photo} alt={currentMember.name} className="w-full h-full object-cover" /> : currentMember.name.charAt(0)}
          </div>
          <div className="flex-1">
            <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter">{currentMember.name}</h3>
            <div className="flex flex-row-reverse flex-wrap gap-2 mt-2">
               <span className="text-orange-500 font-mono text-xs font-black bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20">{currentMember.id}</span>
               <span className="text-slate-400 font-black text-[9px] bg-slate-900 px-2 py-0.5 rounded border border-slate-700 uppercase">{currentMember.subscriptionPlan}</span>
               <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border ${currentMember.isFrozen ? 'bg-blue-600/20 text-blue-500 border-blue-500/30' : isExpired ? 'bg-red-600/20 text-red-500 border-red-600/30' : 'bg-emerald-600/20 text-emerald-500 border-emerald-500/30'}`}>
                {currentMember.isFrozen ? 'مجمد' : isExpired ? 'منتهي' : 'نشط'}
               </span>
               <button onClick={() => handleAction('TOGGLE_ACTIVE', {})} className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border transition-all ${currentMember.isActive ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300'}`}>
                 {currentMember.isActive ? 'إيقاف العضوية' : 'تفعيل العضوية'}
               </button>
               {!currentMember.isArchived && (
                 <button onClick={() => handleAction('ARCHIVE', {})} className="px-2 py-0.5 rounded text-[9px] font-black uppercase border border-yellow-500/30 bg-yellow-600/10 text-yellow-500 hover:bg-yellow-600 hover:text-white transition-all">
                   أرشفة العضو
                 </button>
               )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700 space-y-3 shadow-inner text-xs">
                <div className="flex justify-between flex-row-reverse items-center"><span className="text-slate-500">الأيام المتبقية:</span><span className={`font-black ${daysLeft < 5 ? 'text-red-500' : 'text-white'}`}>{daysLeft} يوم</span></div>
                <div className="flex justify-between flex-row-reverse items-center"><span className="text-slate-500">المديونية:</span><span className="text-red-500 font-black">{(currentMember.totalDebt || 0).toLocaleString()} ج.م</span></div>
                <div className="flex justify-between flex-row-reverse items-center"><span className="text-slate-500">عدد زيارات العضو:</span><span className="text-emerald-400 font-black">{(currentMember.attendanceHistory || []).length} زيارة</span></div>
                <div className="flex justify-between flex-row-reverse items-center"><span className="text-slate-500">تاريخ الانتهاء:</span><span className="text-white font-mono">{currentMember.subscriptionEndDate}</span></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
               <button onClick={() => setModalType('RENEW')} className="bg-orange-600 hover:bg-orange-500 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">تجديد الاشتراك</button>
               <button onClick={() => setModalType('UPGRADE')} className="bg-purple-600 hover:bg-purple-500 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">ترقية الخطة</button>
               <button onClick={() => setModalType('PAY_DEBT')} className="bg-emerald-600 hover:bg-emerald-500 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">سداد مديونية</button>
               <button onClick={() => setModalType('MANUAL_DEBT')} className="bg-red-600 hover:bg-red-500 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">إضافة دين</button>
               <button onClick={() => setModalType('EDIT_DATES')} className="bg-slate-700 hover:bg-slate-600 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">تعديل التواريخ</button>
               {currentMember.isFrozen ? <button onClick={() => handleAction('UNFREEZE', {})} className="bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-xl font-black text-[9px] uppercase col-span-2 shadow-lg">إلغاء التجميد</button> : <button onClick={() => setModalType('FREEZE')} className="bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-xl font-black text-[9px] uppercase shadow-lg">تجميد</button>}
               {!currentMember.isFrozen && <button onClick={() => setModalType('EXTEND')} className="bg-slate-900 border border-slate-700 text-slate-300 p-3 rounded-xl font-black text-[9px] uppercase hover:bg-slate-800 shadow-lg">تمديد يدوي</button>}
            </div>
          </div>
          <div className="lg:col-span-8 flex flex-col min-h-[300px]">
             <div className="flex flex-row-reverse gap-4 border-b border-slate-700 mb-4 pb-1 overflow-x-auto custom-scrollbar">
                {(['ATTENDANCE', 'PAYMENTS', 'DEBT', 'ACTIONS'] as const).map(tab => (
                  <button key={tab} onClick={() => setActiveHistoryTab(tab)} className={`pb-2 px-1 font-black text-[9px] uppercase relative whitespace-nowrap transition-colors ${activeHistoryTab === tab ? 'text-orange-500 border-b border-orange-500' : 'text-slate-500 hover:text-white'}`}>{tab === 'ATTENDANCE' ? 'الحضور' : tab === 'PAYMENTS' ? 'المدفوعات' : tab === 'DEBT' ? 'الديون' : 'العمليات'}</button>
                ))}
             </div>
             <div className="flex-1 bg-slate-900/50 rounded-2xl border border-slate-700 overflow-y-auto p-4 shadow-inner custom-scrollbar max-h-[350px]">
                {activeHistoryTab === 'ATTENDANCE' && (
                  (currentMember.attendanceHistory || []).length > 0 ? (
                    (currentMember.attendanceHistory || []).map(a => (
                      <div key={a.id} className="flex flex-row-reverse justify-between items-center p-3 bg-slate-800/50 border border-slate-700 rounded-xl mb-2 text-xs">
                        <span className="text-white font-mono">{a.date}</span>
                        <span className="text-emerald-500 font-mono font-black">{a.time}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-600 italic">لا توجد سجلات حضور</div>
                  )
                )}
                {activeHistoryTab === 'PAYMENTS' && (
                  memberPayments.length > 0 ? (
                    memberPayments.map(p => (
                      <div key={p.id} className="flex flex-row-reverse justify-between items-center p-3 border border-slate-700 rounded-xl bg-slate-900/40 mb-2 text-xs">
                        <div>
                          <p className="text-white font-bold">{p.type}</p>
                          <p className="text-slate-500 text-[8px]">{p.date.split('T')[0]} بواسطة {p.recordedBy || 'Admin'}</p>
                        </div>
                        <p className="font-black text-emerald-500">{p.amount} ج.م</p>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-600 italic">لا توجد مدفوعات</div>
                  )
                )}
                {activeHistoryTab === 'DEBT' && (
                  (currentMember.debtHistory || []).length > 0 ? (
                    (currentMember.debtHistory || []).map(d => (
                      <div key={d.id} className="flex flex-row-reverse justify-between items-center p-3 border border-slate-700 rounded-xl bg-slate-900/40 mb-2 text-xs">
                        <div>
                          <p className="text-white font-bold">{d.reason}</p>
                          <p className="text-slate-500 text-[8px]">{d.date.split('T')[0]}</p>
                        </div>
                        <p className={`font-black ${d.amount > 0 ? 'text-red-500' : 'text-emerald-500'}`}>{d.amount} ج.م</p>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-600 italic">لا توجد سجلات ديون</div>
                  )
                )}
                {activeHistoryTab === 'ACTIONS' && (
                  (currentMember.upgradeHistory && currentMember.upgradeHistory.length > 0) ? (
                    currentMember.upgradeHistory.map((u, i) => (
                      <div key={i} className="p-3 bg-purple-500/5 border border-purple-500/20 rounded-xl text-[10px] text-slate-300 mb-1 flex justify-between flex-row-reverse">
                        <span>ترقية إلى {u.newPlan}</span>
                        <span className="font-mono text-[8px] text-slate-500">{u.date.split('T')[0]}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-600 italic">لا توجد عمليات</div>
                  )
                )}
             </div>
          </div>
        </div>

        {/* Action Modals */}
        {modalType === 'RENEW' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-center border border-orange-500/50 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic">تأكيد التجديد</h4><p className="text-slate-400 text-xs mb-6">سيتم تجديد اشتراك العضو في خطة "{currentMember.subscriptionPlan}"</p><div className="flex gap-2"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('RENEW', {})} className="flex-[2] bg-orange-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">تأكيد التجديد</button></div></div></div>}
        
        {modalType === 'FREEZE' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-center border border-blue-500/50 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic text-blue-400">تجميد الاشتراك</h4><p className="text-slate-400 text-xs mb-8">سيتم إيقاف عد أيام الاشتراك مؤقتاً لحين إلغاء التجميد يدوياً.</p><div className="flex gap-2"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('FREEZE', {})} className="flex-[2] bg-blue-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">تأكيد التجميد</button></div></div></div>}

        {modalType === 'EXTEND' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-right border border-slate-700 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic text-center border-b border-slate-700 pb-3">تمديد يدوي للاشتراك</h4><div className="space-y-4"><label className="block text-[10px] text-slate-500">عدد الأيام المضافة</label><input type="number" value={manualExtension.days} onChange={e => setManualExtension({...manualExtension, days: Number(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-center font-black" /><label className="block text-[10px] text-slate-500">السبب</label><input type="text" placeholder="مثال: تعويض عن عطل فني" value={manualExtension.reason} onChange={e => setManualExtension({...manualExtension, reason: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none text-xs" /></div><div className="flex gap-2 mt-8"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('EXTEND', manualExtension)} className="flex-[2] bg-slate-900 border border-slate-700 text-slate-300 py-3 rounded-xl font-black text-[10px] uppercase shadow-lg hover:bg-slate-800">تأكيد التمديد</button></div></div></div>}

        {modalType === 'UPGRADE' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-center border border-purple-500/50 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic">ترقية الخطة</h4><select value={upgradePlan} onChange={e => setUpgradePlan(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right mb-6 font-bold">{Object.keys(settings.planConfigs).map(p => <option key={p} value={p}>{p} - ({settings.planConfigs[p].price} ج.م)</option>)}</select><div className="flex gap-2"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('UPGRADE', { newPlan: upgradePlan })} className="flex-[2] bg-purple-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">تأكيد الترقية</button></div></div></div>}
        
        {modalType === 'EDIT_DATES' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-right border border-slate-700 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase border-b border-slate-700 pb-2 italic text-center">تعديل التواريخ يدوياً</h4><div className="space-y-4"><label className="block text-[10px] text-slate-500">بداية الاشتراك</label><input type="date" value={manualDates.start} onChange={e => setManualDates({...manualDates, start: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right font-mono" /><label className="block text-[10px] text-slate-500">انتهاء الاشتراك</label><input type="date" value={manualDates.end} onChange={e => setManualDates({...manualDates, end: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-orange-400 text-right font-mono" /></div><div className="flex gap-2 mt-6"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('EDIT_DATES', manualDates)} className="flex-[2] bg-white text-black py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">حفظ التغييرات</button></div></div></div>}
        
        {modalType === 'PAY_DEBT' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-center border border-emerald-500/50 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic">سداد مديونية</h4><input type="number" value={debtPaid} onChange={e => setDebtPaid(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-emerald-400 text-center text-3xl font-mono mb-6" /><div className="flex gap-2 mt-6"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('PAY_DEBT', { amount: debtPaid })} className="flex-[2] bg-emerald-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">تأكيد السداد</button></div></div></div>}

        {modalType === 'MANUAL_DEBT' && <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4"><div className="bg-slate-800 p-8 rounded-[2rem] w-full max-w-sm text-right border border-red-500/50 shadow-2xl"><h4 className="text-white font-black mb-6 uppercase italic text-center border-b border-slate-700 pb-3">إضافة مديونية يدوية</h4><div className="space-y-4"><label className="block text-[10px] text-slate-500">المبلغ</label><input type="number" value={manualDebt.amount} onChange={e => setManualDebt({...manualDebt, amount: Number(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-red-500 text-center font-black" /><label className="block text-[10px] text-slate-500">السبب</label><input type="text" placeholder="مثال: شراء مكملات غذائية" value={manualDebt.reason} onChange={e => setManualDebt({...manualDebt, reason: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none text-xs" /></div><div className="flex gap-2 mt-8"><button onClick={() => setModalType('NONE')} className="flex-1 text-slate-500 font-black text-[10px]">إلغاء</button><button onClick={() => handleAction('MANUAL_DEBT', manualDebt)} className="flex-[2] bg-red-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">تأكيد الإضافة</button></div></div></div>}
      </div>
    </div>
  );
};

export default MemberProfileModal;
