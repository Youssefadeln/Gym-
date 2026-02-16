import React, { useState } from 'react';
import { AppSettings, UserAccount, ActivityLogEntry, Offer, SubscriptionPlan, PlanConfig, AccountPermissions } from '../types';

interface SettingsProps {
  settings: AppSettings;
  setSettings: (s: AppSettings) => void;
  data: any;
  onRestore: (d: any) => void;
  onReset: () => void;
  offers: Offer[];
  setOffers: React.Dispatch<React.SetStateAction<Offer[]>>;
  accounts: UserAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  currentUser: UserAccount;
  activityLogs: ActivityLogEntry[];
  addLog: (action: string, target?: string, details?: string) => void;
}

const Settings: React.FC<SettingsProps> = ({ settings, setSettings, offers, setOffers, accounts, setAccounts, currentUser, activityLogs, addLog, onReset }) => {
  const [activeSubTab, setActiveSubTab] = useState<'GENERAL' | 'PRICING' | 'OFFERS' | 'USERS' | 'LOGS' | 'DANGER'>('GENERAL');
  const [newPlan, setNewPlan] = useState({ name: '', price: 0, months: 1, rank: 0 });
  
  // State for creating new user
  const [newUser, setNewUser] = useState({ 
    username: '', 
    password: '', 
    role: 'RECEPTION' as 'OWNER' | 'RECEPTION',
    permissions: {
      canManageMembers: true,
      canManageCheckIn: true,
      canManageEmployees: false,
      canViewReports: false,
      canViewFinancials: false,
      canManageSettings: false,
      canManagePayments: true
    } as AccountPermissions
  });

  // State for editing existing user
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  const [newOffer, setNewOffer] = useState({ name: '', discount: 0, targetPlan: 'ALL' });
  const [saveStatus, setSaveStatus] = useState(false);

  const handleSaveGeneral = () => {
    addLog('تحديث الإعدادات العامة', 'النظام', `بواسطة ${currentUser?.username || 'نظام'}`);
    setSaveStatus(true);
    setTimeout(() => setSaveStatus(false), 3000);
  };

  const handleUpdatePrice = (planName: string, price: number) => {
    setSettings({...settings, planConfigs: {...settings.planConfigs, [planName]: {...settings.planConfigs[planName], price}}});
    addLog('تعديل سعر خطة', planName, `تم تغيير السعر إلى ${price} ج.م بواسطة ${currentUser?.username || 'نظام'}`);
  };

  const handleDeletePlan = (planName: string) => {
    if (window.confirm(`هل أنت متأكد من حذف خطة "${planName}" نهائياً؟`)) {
      const newConfigs = { ...settings.planConfigs };
      delete newConfigs[planName];
      setSettings({ ...settings, planConfigs: newConfigs });
      addLog('حذف خطة اشتراك', planName, `بواسطة ${currentUser?.username || 'نظام'}`);
    }
  };

  const handleAddPlan = () => {
    if (!newPlan.name) return;
    const nextRank = Math.max(...Object.values(settings.planConfigs).map(p => (p as PlanConfig).rank), 0) + 1;
    setSettings({...settings, planConfigs: { ...settings.planConfigs, [newPlan.name]: { price: newPlan.price, durationMonths: newPlan.months, rank: nextRank } }});
    setNewPlan({ name: '', price: 0, months: 1, rank: 0 });
    addLog('إضافة خطة اشتراك جديدة', newPlan.name, `بواسطة ${currentUser?.username || 'نظام'}`);
  };

  const handleCreateUser = () => {
    if (!newUser.username || !newUser.password) {
      alert("يرجى إدخال اسم المستخدم وكلمة المرور");
      return;
    }
    const id = `user-${Date.now()}`;
    const account: UserAccount = {
      id,
      username: newUser.username,
      password: newUser.password,
      role: newUser.role,
      permissions: newUser.role === 'OWNER' ? {
        canManageMembers: true, canManageCheckIn: true, canManageEmployees: true, canViewReports: true,
        canViewFinancials: true, canManageSettings: true, canManagePayments: true
      } : newUser.permissions
    };
    setAccounts([...accounts, account]);
    setNewUser({
      username: '', password: '', role: 'RECEPTION',
      permissions: { canManageMembers: true, canManageCheckIn: true, canManageEmployees: false, canViewReports: false, canViewFinancials: false, canManageSettings: false, canManagePayments: true }
    });
    addLog('إنشاء حساب مستخدم جديد', account.username, `بواسطة ${currentUser.username}`);
  };

  const handleUpdateUser = () => {
    if (!editingUser) return;
    const updatedUser = { ...editingUser };
    // Owners always get full permissions
    if (updatedUser.role === 'OWNER') {
      updatedUser.permissions = {
        canManageMembers: true, canManageCheckIn: true, canManageEmployees: true, canViewReports: true,
        canViewFinancials: true, canManageSettings: true, canManagePayments: true
      };
    }
    setAccounts(prev => prev.map(acc => acc.id === updatedUser.id ? updatedUser : acc));
    addLog('تعديل حساب وصلاحيات مستخدم', updatedUser.username, `بواسطة ${currentUser.username}`);
    setEditingUser(null);
  };

  const handleDeleteUser = (id: string) => {
    const target = accounts.find(a => a.id === id);
    if (id === currentUser.id) { alert("لا يمكنك حذف الحساب النشط حالياً!"); return; }
    if (window.confirm(`⚠️ حذف مستخدم\n\nهل تريد حذف حساب "${target?.username}" نهائياً؟\n\nلا يمكن التراجع عن هذا الإجراء.`)) {
      setAccounts(accounts.filter(a => a.id !== id));
      addLog('حذف حساب مستخدم', target?.username || id, `تم الحذف بواسطة ${currentUser?.username || 'نظام'}`);
    }
  };

  const handleDeleteOffer = (offerId: string) => {
    const offer = offers.find(o => o.id === offerId);
    if (window.confirm(`⚠️ حذف العرض\n\nهل تريد حذف "${offer?.name}" نهائياً؟\n\nلا يمكن التراجع عن هذا الإجراء.`)) {
      setOffers(offers.filter(o => o.id !== offerId));
      addLog('حذف عرض ترويجي', offer?.name || offerId, `بواسطة ${currentUser.username}`);
    }
  };

  const permissionsList = [
    { key: 'canManageMembers', label: 'إدارة الأعضاء' },
    { key: 'canManageCheckIn', label: 'تسجيل الحضور' },
    { key: 'canManageEmployees', label: 'شؤون الموظفين' },
    { key: 'canViewReports', label: 'عرض التقارير' },
    { key: 'canViewFinancials', label: 'البيانات المالية' },
    { key: 'canManageSettings', label: 'إعدادات النظام' },
    { key: 'canManagePayments', label: 'إدارة المدفوعات' },
  ];

  return (
    <div className="p-8 h-full flex flex-col max-w-6xl mx-auto pb-24 space-y-6 text-right animate-fade-in">
      <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">إعدادات النظام</h2>
      
      <div className="flex flex-row-reverse space-x-reverse space-x-4 border-b border-slate-700 overflow-x-auto pb-2 font-black text-[10px] uppercase tracking-widest">
        {(['GENERAL', 'PRICING', 'OFFERS', 'USERS', 'LOGS', 'DANGER'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveSubTab(tab)} className={`pb-3 px-4 whitespace-nowrap transition-all border-b-2 ${activeSubTab === tab ? 'text-orange-500 border-orange-500' : 'text-slate-400 border-transparent hover:text-white'}`}>
                {tab === 'GENERAL' ? 'الإعدادات العامة' : tab === 'PRICING' ? 'الخطط والأسعار' : tab === 'OFFERS' ? 'العروض' : tab === 'USERS' ? 'المستخدمين' : tab === 'LOGS' ? 'سجل العمليات' : 'إدارة البيانات'}
            </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto custom-scrollbar">
        {activeSubTab === 'GENERAL' && (
          <div className="bg-slate-800 p-8 rounded-[2rem] border border-slate-700 space-y-8 shadow-xl relative">
            <div className="grid grid-cols-1 gap-8">
                <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">كلمة المرور الرئيسية (Master)</label><input type="password" value={settings.masterPassword} onChange={e => setSettings({...settings, masterPassword: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono outline-none focus:border-orange-500" /></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-slate-700/50">
              <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">خصم يوم الغياب (للموظفين)</label><input type="number" value={settings.absenceDeduction} onChange={e => setSettings({...settings, absenceDeduction: Number(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono" /></div>
              <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">خصم تأخير/نصف يوم (للموظفين)</label><input type="number" value={settings.halfDayDeduction} onChange={e => setSettings({...settings, halfDayDeduction: Number(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono" /></div>
            </div>
            <div className="pt-8 border-t border-slate-700/50 flex flex-row-reverse items-center gap-4">
                <button 
                  onClick={handleSaveGeneral} 
                  className="bg-orange-500 hover:bg-orange-600 text-white px-12 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg active:scale-95 transition-all italic"
                >
                  حفظ الإعدادات العامة
                </button>
                {saveStatus && <span className="text-emerald-400 font-bold text-xs animate-fade-in">✓ تم الحفظ بنجاح</span>}
            </div>
          </div>
        )}

        {activeSubTab === 'PRICING' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.keys(settings.planConfigs).map(name => (
                <div key={name} className="bg-slate-900 p-6 rounded-[1.5rem] border border-slate-700 flex flex-col gap-4 shadow-lg group hover:border-emerald-500 transition-all relative">
                  <div className="flex justify-between flex-row-reverse items-center">
                    <p className="text-white font-black text-sm uppercase truncate ml-2">{name}</p>
                    <div className="flex items-center gap-2">
                        <span className="text-[9px] text-slate-500 font-bold whitespace-nowrap">رتبة: {settings.planConfigs[name].rank}</span>
                        {currentUser.role === 'OWNER' && (
                          <button 
                            onClick={() => handleDeletePlan(name)}
                            className="bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white px-2 py-0.5 rounded text-[9px] font-black uppercase border border-red-500/30 transition-all"
                          >
                            حذف
                          </button>
                        )}
                    </div>
                  </div>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={settings.planConfigs[name].price} 
                      onChange={e => handleUpdatePrice(name, Number(e.target.value))} 
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-center text-emerald-400 font-black text-xl outline-none focus:border-emerald-500 shadow-inner" 
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 text-[10px] font-bold">ج.م</span>
                  </div>
                  <p className="text-center text-[10px] text-slate-500 font-bold">المدة: {settings.planConfigs[name].durationMonths} شهر</p>
                </div>
              ))}
            </div>
            <div className="bg-slate-800 p-8 rounded-[2.5rem] border border-slate-700 shadow-xl border-t-4 border-t-orange-500">
                <h4 className="text-white font-black uppercase italic mb-6 text-sm">إضافة خطة اشتراك جديدة</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <input type="text" placeholder="اسم الخطة" value={newPlan.name} onChange={e => setNewPlan({...newPlan, name: e.target.value})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-white text-right outline-none focus:border-orange-500" />
                    <input type="number" placeholder="السعر" value={newPlan.price || ''} onChange={e => setNewPlan({...newPlan, price: Number(e.target.value)})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-white text-center outline-none focus:border-orange-500" />
                    <input type="number" placeholder="المدة (شهور)" value={newPlan.months || ''} onChange={e => setNewPlan({...newPlan, months: Number(e.target.value)})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-white text-center outline-none focus:border-orange-500" />
                    <button onClick={handleAddPlan} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black uppercase text-xs transition-all shadow-lg active:scale-95 border-b-4 border-orange-800">إضافة الخطة الآن</button>
                </div>
            </div>
          </div>
        )}

        {activeSubTab === 'OFFERS' && (
          <div className="space-y-6">
            <div className="bg-slate-800 p-8 rounded-[2.5rem] border border-slate-700 shadow-xl border-t-4 border-t-emerald-500">
                <h4 className="text-white font-black uppercase italic mb-6 text-sm">إنشاء عرض جديد</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <input type="text" placeholder="اسم العرض" value={newOffer.name} onChange={e => setNewOffer({...newOffer, name: e.target.value})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-white text-right outline-none focus:border-emerald-500" />
                    <input type="number" placeholder="نسبة الخصم" value={newOffer.discount || ''} onChange={e => setNewOffer({...newOffer, discount: Number(e.target.value)})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-emerald-400 text-center outline-none focus:border-emerald-500" />
                    <select value={newOffer.targetPlan} onChange={e => setNewOffer({...newOffer, targetPlan: e.target.value})} className="bg-slate-900 border border-slate-700 p-4 rounded-xl text-white text-right outline-none focus:border-emerald-500">
                        <option value="ALL">كافة الخطط</option>
                        {Object.keys(settings.planConfigs).map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                    <button onClick={() => { if(!newOffer.name) return; setOffers([...offers, { id: `of-${Date.now()}`, name: newOffer.name, discountAmount: newOffer.discount, targetPlan: newOffer.targetPlan, isActive: true }]); setNewOffer({name:'', discount:0, targetPlan:'ALL'}); }} className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black uppercase text-xs transition-all shadow-lg border-b-4 border-emerald-800">تفعيل العرض</button>
                </div>
            </div>

            <div className="bg-slate-800 p-8 rounded-[2rem] border border-slate-700 shadow-xl">
              <div className="flex items-center justify-between mb-6 border-b border-slate-700 pb-4">
                <h4 className="text-white font-black uppercase italic text-sm">
                  العروض الترويجية المتاحة
                </h4>
                <span className="bg-slate-900 px-4 py-2 rounded-full text-slate-400 text-xs font-bold">
                  إجمالي: {offers.length} عرض
                </span>
              </div>

              {offers.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-4xl">🎁</span>
                  </div>
                  <p className="text-slate-500 text-sm">لا توجد عروض ترويجية حالياً</p>
                  <p className="text-slate-600 text-xs mt-2">قم بإضافة عرض جديد من الأعلى</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {offers.map((offer) => (
                    <div 
                      key={offer.id}
                      className="bg-slate-900 p-6 rounded-2xl border border-slate-700 hover:border-slate-600 transition-all"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3 flex-wrap">
                            <h5 className="text-white font-black text-lg">{offer.name}</h5>
                            
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                              offer.isActive 
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                                : 'bg-red-500/20 text-red-400 border border-red-500/30'
                            }`}>
                              {offer.isActive ? '✓ نشط الآن' : '✕ متوقف'}
                            </span>
                          </div>
                          
                          <div className="flex gap-3 text-xs flex-wrap">
                            <span className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">
                              نسبة الخصم: <strong className="text-orange-400 font-black">{offer.discountAmount}%</strong>
                            </span>
                            <span className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">
                              الباقة المستهدفة: <strong className="text-blue-400 font-black">
                                {offer.targetPlan === 'ALL' ? 'جميع الباقات' : offer.targetPlan}
                              </strong>
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => {
                              const updated = offers.map(o => 
                                o.id === offer.id ? {...o, isActive: !o.isActive} : o
                              );
                              setOffers(updated);
                              addLog(
                                offer.isActive ? 'إيقاف عرض ترويجي' : 'تفعيل عرض ترويجي',
                                offer.name,
                                `بواسطة ${currentUser.username}`
                              );
                            }}
                            className={`px-6 py-3 rounded-xl font-black uppercase text-xs transition-all active:scale-95 shadow-lg border-b-4 whitespace-nowrap ${
                              offer.isActive
                                ? 'bg-yellow-600 hover:bg-yellow-500 text-white border-yellow-800'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-800'
                            }`}
                          >
                            {offer.isActive ? '⏸️ إيقاف' : '▶️ تفعيل'}
                          </button>
                          
                          <button
                            onClick={() => handleDeleteOffer(offer.id)}
                            className="bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-xl font-black uppercase text-xs transition-all active:scale-95 shadow-lg border-b-4 border-red-800 whitespace-nowrap"
                          >
                            🗑️ حذف
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeSubTab === 'USERS' && (
          <div className="space-y-6">
            <div className="bg-slate-800 p-8 rounded-[2rem] border border-slate-700 shadow-xl">
               <h4 className="text-white font-black uppercase italic mb-6 text-sm border-b border-slate-700 pb-2">إضافة مستخدم جديد</h4>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">اسم المستخدم</label><input type="text" value={newUser.username} onChange={e => setNewUser({...newUser, username: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-blue-500" /></div>
                  <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">كلمة المرور</label><input type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-blue-500" /></div>
                  <div><label className="block text-[10px] text-slate-500 font-black uppercase mb-2">الدور الوظيفي</label><select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as 'OWNER' | 'RECEPTION'})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-blue-500"><option value="RECEPTION">موظف استقبال</option><option value="OWNER">مدير نظام (مالك)</option></select></div>
               </div>
               
               {newUser.role === 'RECEPTION' && (
                 <div className="bg-slate-900/40 p-6 rounded-2xl border border-slate-700/50 mb-6">
                    <p className="text-[10px] text-orange-500 font-black uppercase mb-4 tracking-widest">تخصيص صلاحيات موظف الاستقبال</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                       {permissionsList.map((perm) => (
                         <label key={perm.key} className="flex items-center gap-3 cursor-pointer group">
                           <input type="checkbox" checked={(newUser.permissions as any)[perm.key]} onChange={e => setNewUser({...newUser, permissions: {...newUser.permissions, [perm.key]: e.target.checked}})} className="hidden peer" />
                           <div className="w-5 h-5 border-2 border-slate-600 rounded flex items-center justify-center peer-checked:bg-orange-500 peer-checked:border-orange-500 transition-all">
                              <svg className="w-3 h-3 text-white opacity-0 peer-checked:opacity-100" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4"><path d="M5 13l4 4L19 7" /></svg>
                           </div>
                           <span className="text-xs text-slate-400 group-hover:text-white transition-colors">{perm.label}</span>
                         </label>
                       ))}
                    </div>
                 </div>
               )}
               <button onClick={handleCreateUser} className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-black uppercase text-xs shadow-lg transition-all active:scale-95 border-b-4 border-blue-800">إنشاء الحساب الآن</button>
            </div>

            <div className="bg-slate-800 p-8 rounded-[2rem] border border-slate-700 shadow-xl">
              <div className="flex items-center justify-between mb-6 border-b border-slate-700 pb-4">
                <h4 className="text-white font-black uppercase italic text-sm">
                  المستخدمون المسجلون في النظام
                </h4>
                <span className="bg-slate-900 px-4 py-2 rounded-full text-slate-400 text-xs font-bold">
                  إجمالي: {accounts.length} حساب
                </span>
              </div>

              {accounts.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-4xl">👤</span>
                  </div>
                  <p className="text-slate-500 text-sm">لا يوجد مستخدمون في النظام</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {accounts.map((user) => (
                    <div 
                      key={user.id}
                      className="bg-slate-900 p-6 rounded-2xl border border-slate-700 hover:border-slate-600 transition-all"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-3 flex-wrap">
                            <h5 className="text-white font-black text-lg truncate">
                              {user.username}
                            </h5>
                            
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex-shrink-0 ${
                              user.role === 'OWNER' 
                                ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' 
                                : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            }`}>
                              {user.role === 'OWNER' ? '👑 مالك النظام' : '👤 موظف استقبال'}
                            </span>
                            
                            {user.id === currentUser.id && (
                              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex-shrink-0 animate-pulse">
                                • أنت الآن
                              </span>
                            )}
                          </div>
                          
                          {user.role === 'RECEPTION' && user.permissions && (
                            <div className="mt-3">
                              <p className="text-[10px] text-slate-500 font-black uppercase mb-2">الصلاحيات الممنوحة:</p>
                              <div className="flex flex-wrap gap-2">
                                {Object.entries(user.permissions)
                                  .filter(([_, val]) => val === true)
                                  .map(([key]) => {
                                    const perm = permissionsList.find(p => p.key === key);
                                    return perm ? (
                                      <span 
                                        key={key} 
                                        className="text-[10px] bg-slate-800 px-3 py-1.5 rounded-lg text-slate-300 border border-slate-700 font-medium"
                                      >
                                        ✓ {perm.label}
                                      </span>
                                    ) : null;
                                  })
                                }
                              </div>
                            </div>
                          )}

                          {user.role === 'OWNER' && (
                            <p className="text-[10px] text-purple-400/60 italic mt-2">
                              يمتلك جميع الصلاحيات تلقائياً
                            </p>
                          )}
                        </div>
                        
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => setEditingUser(user)}
                            className="bg-orange-600 hover:bg-orange-500 text-white px-6 py-3 rounded-xl font-black uppercase text-xs transition-all active:scale-95 shadow-lg border-b-4 border-orange-800 whitespace-nowrap"
                          >
                            ✏️ تعديل
                          </button>
                          
                          <button
                            onClick={() => handleDeleteUser(user.id)}
                            disabled={user.id === currentUser.id}
                            className={`px-6 py-3 rounded-xl font-black uppercase text-xs transition-all shadow-lg whitespace-nowrap ${
                              user.id === currentUser.id
                                ? 'bg-slate-700 text-slate-500 cursor-not-allowed border-b-4 border-slate-800 opacity-50'
                                : 'bg-red-600 hover:bg-red-500 text-white active:scale-95 border-b-4 border-red-800'
                            }`}
                          >
                            {user.id === currentUser.id ? '🔒 محمي' : '🗑️ حذف'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeSubTab === 'LOGS' && (
          <div className="bg-slate-800 rounded-[2rem] border border-slate-700 overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-slate-700 flex justify-between flex-row-reverse items-center">
               <h4 className="text-white font-black uppercase italic text-sm">سجل العمليات الأخير</h4>
               <span className="text-[10px] text-slate-500 font-bold uppercase">إجمالي المسجلات: {activityLogs.length}</span>
            </div>
            <div className="overflow-x-auto max-h-[500px] custom-scrollbar">
              <table className="w-full text-right border-collapse text-[11px]">
                <thead className="bg-slate-900 text-slate-500 font-black uppercase border-b border-slate-700">
                  <tr><th className="p-4">المستخدم</th><th className="p-4">العملية</th><th className="p-4">الهدف</th><th className="p-4">التفاصيل</th><th className="p-4">الوقت</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50 text-slate-300">
                  {activityLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-700/30 transition-all">
                      <td className="p-4 font-black">{log.username}</td>
                      <td className="p-4 text-white font-bold">{log.action}</td>
                      <td className="p-4 text-orange-400">{log.target || '-'}</td>
                      <td className="p-4 max-w-xs truncate">{log.details || '-'}</td>
                      <td className="p-4 font-mono text-slate-500">{new Date(log.timestamp).toLocaleString('ar-EG')}</td>
                    </tr>
                  ))}
                  {activityLogs.length === 0 && <tr><td colSpan={5} className="p-10 text-center italic text-slate-600">لا توجد سجلات حالياً.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === 'DANGER' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border-2 border-red-500/20 p-10 rounded-[3rem] text-center shadow-2xl">
                <div className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-red-400/50"><span className="text-4xl text-white">⚠️</span></div>
                <h3 className="text-3xl font-black text-white uppercase italic tracking-tighter mb-4">منطقة الخطر</h3>
                <p className="text-slate-400 mb-10 max-w-md mx-auto text-sm leading-relaxed">
                  هذه العمليات <span className="text-red-500 font-black underline">نهائية ولا يمكن التراجع عنها</span>. يرجى الحذر الشديد قبل الضغط على الأزرار أدناه.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div className="p-6 bg-slate-800 rounded-3xl border border-slate-700">
                      <p className="text-white font-bold mb-4">مسح كافة السجلات المالية</p>
                      <button onClick={() => { if(confirm("هل أنت متأكد من مسح كافة المدفوعات؟")) { localStorage.removeItem('ka3ood_payments'); window.location.reload(); }}} className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest shadow-lg active:scale-95 transition-all">مسح المدفوعات</button>
                   </div>
                   <div className="p-6 bg-slate-800 rounded-3xl border border-slate-700">
                      <p className="text-white font-bold mb-4">تهيئة النظام بالكامل (Reset)</p>
                      <button 
                        onClick={() => {
                          if (window.confirm("⚠️ تحذير خطير (1/3)\n\nهل أنت متأكد من تصفير النظام بالكامل؟\n\nسيتم حذف:\n• جميع الأعضاء\n• جميع الموظفين\n• جميع المدفوعات\n• جميع الإعدادات\n• جميع الحسابات\n\nهذا الإجراء نهائي ولا يمكن التراجع عنه!")) {
                            if (window.confirm("⚠️ تحذير أخير (2/3)\n\nهل أنت متأكد 100%؟\n\nسيتم مسح كل شيء ولن تتمكن من استرجاع أي بيانات!")) {
                              if (window.confirm("⚠️ التأكيد النهائي (3/3)\n\nاكتب كلمة 'نعم' للتأكيد النهائي\n\nهل تريد المتابعة؟")) {
                                onReset();
                              }
                            }
                          }
                        }} 
                        className="w-full bg-red-950 hover:bg-red-900 text-red-500 font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest shadow-lg active:scale-95 transition-all border border-red-500/30"
                      >
                        تصفير المصنع
                      </button>
                   </div>
                </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[300] p-4 text-right animate-fade-in backdrop-blur-md">
           <div className="bg-slate-800 p-10 rounded-[3rem] w-full max-w-2xl border border-slate-700 shadow-2xl relative">
              <button onClick={() => setEditingUser(null)} className="absolute top-6 left-6 text-slate-500 hover:text-white transition-all text-xl">✕</button>
              <h3 className="text-2xl font-black text-white mb-8 border-b border-slate-700 pb-4 italic tracking-tighter uppercase">تعديل بيانات المستخدم والصلاحيات</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                 <div>
                    <label className="block text-[10px] text-slate-500 font-black uppercase mb-2">اسم المستخدم</label>
                    <input type="text" value={editingUser.username} onChange={e => setEditingUser({...editingUser, username: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-orange-500" />
                 </div>
                 <div>
                    <label className="block text-[10px] text-slate-500 font-black uppercase mb-2">كلمة المرور الجديدة</label>
                    <input type="password" value={editingUser.password || ''} onChange={e => setEditingUser({...editingUser, password: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-orange-500" placeholder="اتركها فارغة لعدم التغيير" />
                 </div>
                 <div className="md:col-span-2">
                    <label className="block text-[10px] text-slate-500 font-black uppercase mb-2">نوع الحساب</label>
                    <select value={editingUser.role} onChange={e => setEditingUser({...editingUser, role: e.target.value as 'OWNER' | 'RECEPTION'})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-orange-500">
                       <option value="RECEPTION">موظف استقبال</option>
                       <option value="OWNER">مدير نظام (Owner)</option>
                    </select>
                 </div>
              </div>

              {editingUser.role === 'RECEPTION' && (
                <div className="bg-slate-900/60 p-6 rounded-3xl border border-slate-700 mb-10">
                   <p className="text-[10px] text-orange-500 font-black uppercase mb-6 tracking-widest border-b border-slate-700 pb-2">صلاحيات النظام (Permissions)</p>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {permissionsList.map((perm) => (
                        <label key={perm.key} className="flex items-center justify-between gap-4 cursor-pointer group p-3 bg-slate-800/50 rounded-xl border border-transparent hover:border-slate-600 transition-all">
                          <span className="text-xs text-slate-300 group-hover:text-white font-bold">{perm.label}</span>
                          <input type="checkbox" checked={(editingUser.permissions as any)[perm.key]} onChange={e => setEditingUser({...editingUser, permissions: {...editingUser.permissions, [perm.key]: e.target.checked}})} className="hidden peer" />
                          <div className="w-12 h-6 bg-slate-700 rounded-full peer-checked:bg-emerald-600 relative transition-all shadow-inner">
                             <div className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-6"></div>
                          </div>
                        </label>
                      ))}
                   </div>
                </div>
              )}

              {editingUser.role === 'OWNER' && (
                <div className="p-6 bg-orange-500/5 border border-orange-500/20 rounded-3xl mb-10 text-center">
                   <p className="text-orange-500 font-black text-xs uppercase italic">ملاحظة: حسابات مديري النظام (Owner) تمتلك كافة الصلاحيات تلقائياً.</p>
                </div>
              )}

              <div className="flex gap-4">
                 <button onClick={() => setEditingUser(null)} className="flex-1 text-slate-500 font-black uppercase text-xs hover:text-white py-4 transition-all">إلغاء التعديل</button>
                 <button onClick={handleUpdateUser} className="flex-2 bg-orange-600 hover:bg-orange-500 text-white px-12 py-4 rounded-2xl font-black uppercase text-xs shadow-lg transition-all active:scale-95 border-b-4 border-orange-800">تحديث الحساب الآن</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Settings;