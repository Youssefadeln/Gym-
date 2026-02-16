import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Member, SubscriptionPlan, Payment, Offer, AppSettings, UserAccount } from '../types';
import MemberProfileModal from './MemberProfileModal';

const BATCH_SIZE = 50;

const MemberRow = React.memo(({ 
  member, 
  onEdit, 
  onView, 
  onArchive, 
  onRestore, 
  onPermanentDelete, 
  isArchivedTab, 
  currentUser 
}: { 
  member: Member, 
  onEdit: (m: Member) => void, 
  onView: (m: Member) => void, 
  onArchive?: (id: string) => void,
  onRestore?: (id: string) => void,
  onPermanentDelete?: (id: string) => void,
  isArchivedTab: boolean,
  currentUser: UserAccount 
}) => (
  <tr className="hover:bg-slate-700/30 transition-all group border-b border-slate-700/50 text-right">
    <td className="p-4 font-mono text-orange-500 font-bold whitespace-nowrap">{member.id}</td>
    <td className="p-4 font-bold text-white uppercase min-w-[150px]">
      {member.name}
      {(member.totalDebt || 0) > 0 && <span className="mr-2 px-2 py-0.5 bg-red-500/20 text-red-500 text-[8px] font-black rounded-full">عليه مديونية</span>}
    </td>
    <td className="p-4 text-slate-400 text-[10px] font-black uppercase whitespace-nowrap">{member.subscriptionPlan}</td>
    <td className="p-4 font-mono text-emerald-400 text-xs whitespace-nowrap text-center">
      {(member.attendanceHistory || []).length} زيارات
    </td>
    <td className="p-4 font-mono text-slate-400 text-xs whitespace-nowrap text-center">{member.subscriptionEndDate}</td>
    <td className="p-4 text-left">
      <div className="flex justify-start gap-2">
        {!isArchivedTab ? (
          <>
            <button onClick={() => onView(member)} className="px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-400 font-black text-[9px] uppercase hover:bg-blue-600 hover:text-white transition-all">عرض</button>
            <button onClick={() => onEdit(member)} className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-300 font-black text-[9px] uppercase hover:bg-white hover:text-black transition-all">تعديل</button>
            {onArchive && <button onClick={() => onArchive(member.id)} className="px-3 py-1.5 rounded-lg bg-yellow-600/10 text-yellow-500 font-black text-[9px] uppercase hover:bg-yellow-600 hover:text-white transition-all">أرشفة</button>}
          </>
        ) : (
          <>
            {onRestore && <button onClick={() => onRestore(member.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600/10 text-emerald-400 font-black text-[9px] uppercase hover:bg-emerald-600 hover:text-white transition-all">استعادة</button>}
            {onPermanentDelete && currentUser.role === 'OWNER' && <button onClick={() => onPermanentDelete(member.id)} className="px-3 py-1.5 rounded-lg bg-red-600/10 text-red-500 font-black text-[9px] uppercase hover:bg-red-600 hover:text-white transition-all">حذف نهائي</button>}
          </>
        )}
      </div>
    </td>
  </tr>
));

MemberRow.displayName = 'MemberRow';

interface MemberManagerProps {
  members: Member[];
  setMembers: React.Dispatch<React.SetStateAction<Member[]>>;
  addPayment: (payment: Payment) => void;
  setPayments: React.Dispatch<React.SetStateAction<Payment[]>>;
  payments: Payment[];
  offers: Offer[];
  settings: AppSettings;
  addLog: (action: string, target?: string, details?: string) => void;
  currentUser: UserAccount;
}

const MemberManager: React.FC<MemberManagerProps> = ({ members, setMembers, addPayment, setPayments, payments, offers, settings, addLog, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [showModal, setShowModal] = useState(false);
  const [viewMember, setViewMember] = useState<Member | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [manualIdInput, setManualIdInput] = useState('');
  const [totalPrice, setTotalPrice] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [formData, setFormData] = useState<Partial<Member>>({});
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [appliedOffer, setAppliedOffer] = useState<Offer | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedTerm(searchTerm), 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const filteredMembers = useMemo(() => {
    const term = debouncedTerm.toLowerCase().trim();
    const isArchivedRequested = activeTab === 'ARCHIVED';
    
    return members.filter(m => {
      const matchStatus = isArchivedRequested ? m.isArchived === true : !m.isArchived;
      const matchSearch = !term || 
        m.id.toLowerCase().includes(term) || 
        m.name.toLowerCase().includes(term) || 
        (m.phone && m.phone.includes(term));
      return matchStatus && matchSearch;
    });
  }, [members, debouncedTerm, activeTab]);

  const visibleMembers = filteredMembers.slice(0, visibleCount);

  const getFinalPrice = useCallback((planName: string) => {
    const basePrice = settings.planConfigs[planName]?.price || 0;
    const activeOffer = offers.find(o => o.isActive && (o.targetPlan === planName || o.targetPlan === 'ALL'));
    
    if (activeOffer) {
      const discount = (basePrice * activeOffer.discountAmount) / 100;
      return { final: Math.max(0, basePrice - discount), offer: activeOffer, original: basePrice };
    }
    return { final: basePrice, offer: null, original: basePrice };
  }, [settings.planConfigs, offers]);

  const handleArchive = useCallback((id: string) => {
    const member = members.find(m => m.id === id);
    if (!member) return;
    if (!window.confirm(`هل أنت متأكد من أرشفة العضو "${member.name}"؟ سيتم نقله إلى سجل الأرشيف.`)) return;
    
    setMembers(prev => prev.map(m => m.id === id ? { 
      ...m, 
      isArchived: true,
      archiveHistory: [{
        id: `ARC-${Date.now()}`,
        dateArchived: new Date().toISOString(),
        reason: 'أرشفة يدوية من الإدارة',
        adminId: currentUser.id
      }, ...(m.archiveHistory || [])]
    } : m));
    addLog('أرشفة عضو', member.name, `بواسطة ${currentUser.username}`);
  }, [members, setMembers, addLog, currentUser]);

  const handleRestore = useCallback((id: string) => {
    const member = members.find(m => m.id === id);
    if (!member) return;
    if (!window.confirm(`هل تريد استعادة العضو "${member.name}" إلى القائمة النشطة؟`)) return;
    
    setMembers(prev => prev.map(m => m.id === id ? { ...m, isArchived: false } : m));
    addLog('استعادة عضو من الأرشيف', member.name, `بواسطة ${currentUser.username}`);
  }, [members, setMembers, addLog, currentUser]);

  const handlePermanentDelete = useCallback((id: string) => {
    const member = members.find(m => m.id === id);
    if (!member) return;
    
    if (window.confirm(`تنبيه (1/2): هل أنت متأكد من حذف العضو "${member.name}" بشكل نهائي؟ سيتم مسح كافة سجلاته المالية والحضور.`)) {
      if (window.confirm(`تنبيه أخير (2/2): هذا الإجراء قطعي ولا يمكن التراجع عنه. هل أنت متأكد حقاً؟`)) {
        setMembers(prev => prev.filter(m => m.id !== id));
        addLog('حذف نهائي لعضو مؤرشف', member.name, `تم الحذف الكلي بواسطة ${currentUser.username}`);
      }
    }
  }, [members, setMembers, addLog, currentUser]);

  const handleSaveMember = () => {
    if (!formData.name || !formData.phone || !formData.dob || !formData.nationalId || !formData.gender || !formData.nationality || !formData.address || !formData.occupation) { 
      alert("يرجى ملء كافة البيانات الأساسية المطلوبة!"); 
      return; 
    }
    if (!formData.emergencyContact?.name || !formData.emergencyContact?.relationship || !formData.emergencyContact?.phone || !formData.emergencyContact?.address) {
      alert("يرجى ملء كافة بيانات الطوارئ!");
      return;
    }

    const finalId = manualIdInput.trim();
    if (isEditing && formData.id) {
       setMembers(prev => prev.map(m => m.id === formData.id ? { ...m, ...formData, id: finalId } as Member : m));
       addLog('تعديل بيانات عضو', formData.name, `تم التعديل بواسطة ${currentUser?.username || 'نظام'}`);
    } else {
        const config = settings.planConfigs[formData.subscriptionPlan || ''];
        const resDate = new Date();
        if (config?.durationDays) resDate.setDate(resDate.getDate() + config.durationDays);
        else if (config?.durationMonths) resDate.setMonth(resDate.getMonth() + config.durationMonths);
        const debt = Math.max(0, totalPrice - paidAmount);
        const newMember: Member = {
            ...formData, id: finalId, joinDate: new Date().toISOString().split('T')[0],
            subscriptionEndDate: resDate.toISOString().split('T')[0], isActive: true, totalDebt: debt, 
            debtHistory: debt > 0 ? [{ id: `D${Date.now()}`, amount: debt, date: new Date().toISOString(), reason: `مديونية تسجيل (بواسطة ${currentUser?.username || 'نظام'})` }] : [],
            attendanceHistory: [], freezeHistory: [], upgradeHistory: [], archiveHistory: [], adjustmentHistory: []
        } as Member;
        setMembers(prev => [newMember, ...prev]);
        
        const discountNote = appliedOffer ? ` (خصم ${appliedOffer.discountAmount}% من عرض: ${appliedOffer.name})` : '';
        if (paidAmount > 0) addPayment({ 
          id: `P${Date.now()}`, 
          memberId: finalId, 
          memberName: newMember.name, 
          amount: paidAmount, 
          date: new Date().toISOString(), 
          type: 'SUBSCRIPTION', 
          discountApplied: appliedOffer ? appliedOffer.name : undefined,
          recordedBy: currentUser?.username || 'نظام' 
        });
        addLog('تسجيل عضو جديد', newMember.name, `تم تسجيل العضو بواسطة ${currentUser?.username || 'نظام'}${discountNote}`);
    }
    setShowModal(false);
  };

  return (
    <div className="p-4 md:p-8 h-full bg-slate-900 text-right overflow-y-auto pb-32">
      <div className="flex justify-between items-center mb-6 flex-row-reverse flex-wrap gap-4">
        <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">إدارة الأعضاء</h2>
        
        <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700">
           <button 
             onClick={() => { setActiveTab('ACTIVE'); setVisibleCount(BATCH_SIZE); }}
             className={`px-4 py-1.5 rounded-lg font-black text-[10px] uppercase transition-all ${activeTab === 'ACTIVE' ? 'bg-orange-500 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
           >
             الأعضاء النشطين
           </button>
           <button 
             onClick={() => { setActiveTab('ARCHIVED'); setVisibleCount(BATCH_SIZE); }}
             className={`px-4 py-1.5 rounded-lg font-black text-[10px] uppercase transition-all ${activeTab === 'ARCHIVED' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
           >
             الأرشيف
           </button>
        </div>

        <div className="flex gap-4 flex-row-reverse flex-1 min-w-[300px] justify-end">
            <input type="text" placeholder="بحث بالاسم أو الكود..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none w-full max-w-xs text-right text-sm" />
            {activeTab === 'ACTIVE' && (
              <button onClick={() => { 
                  const nextIdNum = members.length > 0 ? Math.max(...members.map(m => parseInt(m.id.replace(/\D/g, '')) || 0)) + 1 : 1001;
                  const defaultPlan = 'خطة شهرية';
                  const pricing = getFinalPrice(defaultPlan);
                  
                  setFormData({
                    subscriptionPlan: defaultPlan,
                    emergencyContact: { name: '', relationship: '', phone: '', address: '' },
                    gender: '',
                  }); 
                  setManualIdInput('M' + nextIdNum); 
                  setShowModal(true); 
                  setIsEditing(false); 
                  setAppliedOffer(pricing.offer);
                  setTotalPrice(pricing.final);
                  setPaidAmount(pricing.final);
              }} className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2 rounded-xl font-black text-xs uppercase shadow-lg transition-all whitespace-nowrap">عضو جديد +</button>
            )}
        </div>
      </div>

      <div className="overflow-hidden bg-slate-800 rounded-3xl border border-slate-700 shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead className="bg-slate-900 text-slate-500 text-[10px] font-black uppercase tracking-widest sticky top-0 z-10">
              <tr>
                <th className="p-4 border-b border-slate-700">الكود</th>
                <th className="p-4 border-b border-slate-700">الاسم</th>
                <th className="p-4 border-b border-slate-700">الخطة</th>
                <th className="p-4 border-b border-slate-700 text-center">الزيارات</th>
                <th className="p-4 border-b border-slate-700 text-center">تاريخ الانتهاء</th>
                <th className="p-4 border-b border-slate-700 text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {visibleMembers.map(member => (
                <MemberRow 
                  key={member.id} 
                  member={member} 
                  isArchivedTab={activeTab === 'ARCHIVED'}
                  onView={(m) => setViewMember(m)} 
                  onEdit={(m) => {
                    setManualIdInput(m.id); 
                    setFormData({
                      ...m,
                      emergencyContact: m.emergencyContact || { name: '', relationship: '', phone: '', address: '' }
                    }); 
                    setIsEditing(true); 
                    setShowModal(true);
                  }} 
                  onArchive={handleArchive}
                  onRestore={handleRestore}
                  onPermanentDelete={handlePermanentDelete}
                  currentUser={currentUser} 
                />
              ))}
              {visibleMembers.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-20 text-center text-slate-600 italic font-bold">
                    {activeTab === 'ARCHIVED' ? 'لا يوجد أعضاء في الأرشيف حالياً.' : 'لا توجد سجلات مطابقة للبحث.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {filteredMembers.length > visibleCount && (
          <div className="p-4 text-center border-t border-slate-700">
            <button onClick={() => setVisibleCount(p => p + BATCH_SIZE)} className="text-orange-500 font-black text-xs uppercase hover:underline">عرض المزيد من النتائج...</button>
          </div>
        )}
      </div>

      {showModal && (
          <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[150] p-4 overflow-y-auto backdrop-blur-sm">
             <div className="bg-slate-800 p-8 rounded-[2.5rem] w-full max-w-5xl border border-slate-700 text-right shadow-2xl my-8">
                <h3 className="text-2xl font-black text-white mb-8 border-b border-slate-700 pb-4">{isEditing ? 'تعديل بيانات عضو' : 'تسجيل عضو جديد'}</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Column 1: Basic Info */}
                    <div className="space-y-4">
                        <label className="block text-[10px] text-slate-500 font-black uppercase">كود العضو</label>
                        <input type="text" value={manualIdInput} onChange={e => setManualIdInput(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-mono text-right outline-none focus:border-orange-500" />
                        
                        <label className="block text-[10px] text-slate-500 font-black uppercase">الاسم الكامل *</label>
                        <input type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-bold text-right outline-none focus:border-orange-500" required />
                        
                        <label className="block text-[10px] text-slate-500 font-black uppercase">تاريخ الميلاد *</label>
                        <input type="date" value={formData.dob || ''} onChange={e => setFormData({...formData, dob: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-mono text-right outline-none focus:border-orange-500" required />

                        <label className="block text-[10px] text-slate-500 font-black uppercase">الرقم القومي *</label>
                        <input type="text" value={formData.nationalId || ''} onChange={e => setFormData({...formData, nationalId: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-mono text-right" required />
                        
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500 font-black uppercase">النوع *</label>
                            <select value={formData.gender || ''} onChange={e => setFormData({...formData, gender: e.target.value as any})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none" required>
                                <option value="">اختر</option>
                                <option value="Male">ذكر</option>
                                <option value="Female">أنثى</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 font-black uppercase">الجنسية *</label>
                            <input type="text" value={formData.nationality || ''} onChange={e => setFormData({...formData, nationality: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none" required />
                          </div>
                        </div>
                    </div>

                    {/* Column 2: Contact & Plan */}
                    <div className="space-y-4">
                        <label className="block text-[10px] text-slate-500 font-black uppercase">العنوان الحالي *</label>
                        <input type="text" value={formData.address || ''} onChange={e => setFormData({...formData, address: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none" required />

                        <label className="block text-[10px] text-slate-500 font-black uppercase">رقم التليفون *</label>
                        <input type="text" value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-mono text-right outline-none" required />

                        <label className="block text-[10px] text-slate-500 font-black uppercase">الوظيفة *</label>
                        <input type="text" value={formData.occupation || ''} onChange={e => setFormData({...formData, occupation: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-right outline-none" required />

                        <label className="block text-[10px] text-slate-500 font-black uppercase">خطة الاشتراك</label>
                        <select value={formData.subscriptionPlan} onChange={e => {
                            const plan = e.target.value;
                            const pricing = getFinalPrice(plan);
                            setFormData({...formData, subscriptionPlan: plan}); 
                            setAppliedOffer(pricing.offer);
                            setTotalPrice(pricing.final); 
                            setPaidAmount(pricing.final);
                        }} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-bold text-right outline-none">
                            {Object.keys(settings.planConfigs).map(p => (<option key={p} value={p}>{p}</option>))}
                        </select>

                        {!isEditing && (
                            <div className="space-y-3">
                                {appliedOffer && (
                                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl animate-fade-in">
                                    <div className="flex justify-between items-center flex-row-reverse text-[10px]">
                                      <span className="text-emerald-500 font-black uppercase">عرض نشط متاح!</span>
                                      <span className="bg-emerald-500 text-white px-2 py-0.5 rounded font-black">{appliedOffer.discountAmount}% خصم</span>
                                    </div>
                                    <p className="text-white font-bold text-xs mt-1 text-center italic">"{appliedOffer.name}"</p>
                                    <p className="text-slate-500 text-[9px] text-center line-through mt-1">السعر الأصلي: {settings.planConfigs[formData.subscriptionPlan || '']?.price} ج.م</p>
                                  </div>
                                )}
                                <div className="grid grid-cols-2 gap-3 pt-2">
                                    <div>
                                        <label className="block text-[8px] text-slate-500 uppercase mb-1">إجمالي المبلغ {appliedOffer ? '(بعد الخصم)' : ''}</label>
                                        <input type="number" value={totalPrice} onChange={e => setTotalPrice(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white font-mono text-center outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-[8px] text-slate-500 uppercase mb-1">المبلغ المدفوع</label>
                                        <input type="number" value={paidAmount} onChange={e => setPaidAmount(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-emerald-400 font-mono text-center outline-none" />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Column 3: Emergency Info */}
                    <div className="space-y-4">
                        <label className="block text-[10px] text-slate-500 font-black uppercase tracking-widest text-orange-500">بيانات الطوارئ (إجباري) *</label>
                        <div className="p-4 bg-slate-900/30 rounded-2xl border border-slate-700 space-y-3">
                            <div>
                                <label className="block text-[9px] text-slate-500 mb-1">اسم جهة الاتصال</label>
                                <input type="text" placeholder="الاسم بالكامل" value={formData.emergencyContact?.name || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, name: e.target.value}}))} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-xs" required />
                            </div>
                            <div>
                                <label className="block text-[9px] text-slate-500 mb-1">صلة القرابة</label>
                                <input type="text" placeholder="مثال: أب، أخ، صديق" value={formData.emergencyContact?.relationship || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, relationship: e.target.value}}))} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-xs" required />
                            </div>
                            <div>
                                <label className="block text-[9px] text-slate-500 mb-1">رقم هاتف الطوارئ</label>
                                <input type="text" placeholder="01xxxxxxxxx" value={formData.emergencyContact?.phone || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, phone: e.target.value}}))} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-xs" required />
                            </div>
                            <div>
                                <label className="block text-[9px] text-slate-500 mb-1">العنوان</label>
                                <input type="text" placeholder="عنوان جهة الاتصال" value={formData.emergencyContact?.address || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, address: e.target.value}}))} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-xs" required />
                            </div>
                        </div>

                        <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700 text-center">
                            <p className="text-[10px] text-slate-500 uppercase font-black">المديونية المتبقية</p>
                            <p className="text-2xl font-black text-red-500 font-mono">{(totalPrice - paidAmount).toLocaleString()} ج.م</p>
                        </div>
                    </div>
                </div>
                <div className="flex justify-start gap-4 mt-10 pt-6 border-t border-slate-700">
                   <button onClick={() => setShowModal(false)} className="px-8 py-3 text-slate-400 font-black uppercase text-xs hover:text-white transition-all">إلغاء</button>
                   <button onClick={handleSaveMember} className="bg-orange-500 hover:bg-orange-600 text-white px-12 py-3 rounded-2xl font-black uppercase text-xs shadow-lg transition-all active:scale-95">حفظ البيانات</button>
                </div>
             </div>
          </div>
      )}
      {viewMember && <MemberProfileModal member={viewMember} members={members} payments={payments} settings={settings} getRemainingDays={(d) => Math.ceil((new Date(d).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} onClose={() => setViewMember(null)} setMembers={setMembers} addPayment={addPayment} addLog={addLog} currentUser={currentUser} />}
    </div>
  );
};

export default MemberManager;