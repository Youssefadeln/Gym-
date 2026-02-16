
import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import CheckIn from './components/CheckIn';
import EmployeeManager from './components/EmployeeManager';
import MemberManager from './components/MemberManager';
import Reports from './components/Reports';
import Settings from './components/Settings';
import ExportCenter from './components/ExportCenter';
import Logo from './components/Logo';
import { ViewState, Employee, Member, Payment, AppSettings, Offer, DailyReport, DeductionRecord, UserAccount, ActivityLogEntry } from './types';
import { INITIAL_EMPLOYEES, INITIAL_MEMBERS, INITIAL_SETTINGS } from './constants';
import { initAutoBackup } from './services/autoBackupService';

const App: React.FC = () => {
  // Initialize auto backup once on mount
  useEffect(() => {
    initAutoBackup();
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const s = localStorage.getItem('ka3ood_settings');
      return s ? JSON.parse(s) : INITIAL_SETTINGS;
    } catch (e) { return INITIAL_SETTINGS; }
  });

  const [accounts, setAccounts] = useState<UserAccount[]>(() => {
    try {
      const s = localStorage.getItem('ka3ood_accounts');
      return s ? JSON.parse(s) : [{
        id: 'owner-1', username: 'admin', role: 'OWNER',
        permissions: { canManageMembers: true, canManageCheckIn: true, canManageEmployees: true, canViewReports: true, canViewFinancials: true, canManageSettings: true, canManagePayments: true }
      }];
    } catch (e) { return []; }
  });

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [currentView, setCurrentView] = useState<ViewState>('DASHBOARD');
  
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [deductions, setDeductions] = useState<DeductionRecord[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);

  useEffect(() => {
    const hydrateData = () => {
      try {
        const s_employees = localStorage.getItem('ka3ood_employees');
        const s_members = localStorage.getItem('ka3ood_members');
        const s_payments = localStorage.getItem('ka3ood_payments');
        const s_deductions = localStorage.getItem('ka3ood_deductions');
        const s_offers = localStorage.getItem('ka3ood_offers');
        const s_daily = localStorage.getItem('ka3ood_daily_reports');
        const s_logs = localStorage.getItem('ka3ood_logs');

        if (s_employees) setEmployees(JSON.parse(s_employees));
        else setEmployees(INITIAL_EMPLOYEES);
        
        if (s_members) setMembers(JSON.parse(s_members));
        else setMembers(INITIAL_MEMBERS);

        if (s_payments) setPayments(JSON.parse(s_payments));
        if (s_deductions) setDeductions(JSON.parse(s_deductions));
        if (s_offers) setOffers(JSON.parse(s_offers));
        if (s_daily) setDailyReports(JSON.parse(s_daily));
        if (s_logs) setActivityLogs(JSON.parse(s_logs));
        
        setIsDataLoaded(true);
      } catch (e) {
        console.error("Hydration Error", e);
        setIsDataLoaded(true);
      }
    };
    hydrateData();
  }, []);

  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_members', JSON.stringify(members)); }, [members, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_payments', JSON.stringify(payments)); }, [payments, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_employees', JSON.stringify(employees)); }, [employees, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_settings', JSON.stringify(settings)); }, [settings, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_accounts', JSON.stringify(accounts)); }, [accounts, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_offers', JSON.stringify(offers)); }, [offers, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_deductions', JSON.stringify(deductions)); }, [deductions, isDataLoaded]);
  useEffect(() => { if (isDataLoaded) localStorage.setItem('ka3ood_logs', JSON.stringify(activityLogs)); }, [activityLogs, isDataLoaded]);

  const addLog = useCallback((action: string, target?: string, details?: string) => {
    if (!currentUser) return;
    const log: ActivityLogEntry = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      userId: currentUser.id, username: currentUser.username, role: currentUser.role,
      action, target, details, timestamp: new Date().toISOString()
    };
    setActivityLogs(prev => [log, ...(prev || [])].slice(0, 2000));
  }, [currentUser]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    const account = accounts.find(a => a.username === selectedAccount);
    if (!account) { setLoginError(true); return; }

    let isValid = (account.role === 'OWNER' || account.username === 'admin') 
      ? (passwordInput === settings.masterPassword) 
      : (passwordInput === (account.password || account.username));
    
    if (isValid) {
      setCurrentUser(account);
      setIsAuthenticated(true);
      setLoginError(false);
      addLog('تسجيل دخول ناجح للنظام');
    } else { setLoginError(true); }
  };

  const handleLogout = () => { 
    addLog('تسجيل خروج من النظام');
    setIsAuthenticated(false); 
    setPasswordInput(''); 
    setCurrentUser(null);
  };

  const addPayment = (payment: Payment) => setPayments(prev => [...prev, payment]);
  const addDeduction = (deduction: DeductionRecord) => setDeductions(prev => [...prev, deduction]);
  const updateDeductions = (newDeductions: DeductionRecord[]) => setDeductions(newDeductions);

  const handleFullReset = () => {
      if(!confirm("⚠️ تحذير: مسح كافة بيانات النظام نهائياً؟")) return;
      localStorage.clear();
      window.location.reload();
  };

  const renderContent = () => {
    if (!currentUser) return null;
    const perms = currentUser.permissions;
    switch (currentView) {
      case 'DASHBOARD': return <Dashboard employees={employees} members={members} payments={payments} settings={settings} isDataReady={isDataLoaded} />;
      case 'CHECK_IN': return perms.canManageCheckIn ? <CheckIn members={members} setMembers={setMembers} employees={employees} setEmployees={setEmployees} payments={payments} settings={settings} addLog={addLog} addPayment={addPayment} currentUser={currentUser} /> : <AccessDenied />;
      case 'EMPLOYEES': return perms.canManageEmployees ? <EmployeeManager employees={employees} setEmployees={setEmployees} settings={settings} addDeduction={addDeduction} addLog={addLog} currentUser={currentUser} /> : <AccessDenied />;
      case 'MEMBERS': return perms.canManageMembers ? <MemberManager members={members} setMembers={setMembers} addPayment={addPayment} setPayments={setPayments} payments={payments} offers={offers} settings={settings} addLog={addLog} currentUser={currentUser} /> : <AccessDenied />;
      case 'REPORTS': return perms.canViewReports ? <Reports members={members} payments={payments} settings={settings} deductions={deductions} addDeduction={addDeduction} updateDeductions={updateDeductions} employees={employees} /> : <AccessDenied />;
      case 'EXPORT_CENTER': return <ExportCenter 
          data={{members, employees, payments, offers, deductions, dailyReports}} 
          settings={settings} 
          accounts={accounts} 
          activityLogs={activityLogs} 
          addLog={addLog} 
          setMembers={setMembers} 
          setEmployees={setEmployees} 
          setPayments={setPayments} 
          setOffers={setOffers} 
          setDeductions={setDeductions} 
          setDailyReports={setDailyReports} 
          setSettings={setSettings} 
          setAccounts={setAccounts}
          setActivityLogs={setActivityLogs}
          onRestoreData={(d) => {
            if (d.settings) localStorage.setItem('ka3ood_settings', JSON.stringify(d.settings));
            if (d.members) localStorage.setItem('ka3ood_members', JSON.stringify(d.members));
            if (d.employees) localStorage.setItem('ka3ood_employees', JSON.stringify(d.employees));
            if (d.payments) localStorage.setItem('ka3ood_payments', JSON.stringify(d.payments));
            if (d.offers) localStorage.setItem('ka3ood_offers', JSON.stringify(d.offers));
            if (d.deductions) localStorage.setItem('ka3ood_deductions', JSON.stringify(d.deductions));
            if (d.dailyReports) localStorage.setItem('ka3ood_daily_reports', JSON.stringify(d.dailyReports));
            if (d.accounts) localStorage.setItem('ka3ood_accounts', JSON.stringify(d.accounts));
            if (d.logs) localStorage.setItem('ka3ood_logs', JSON.stringify(d.logs));
            window.location.reload();
          }}
        />;
      case 'SETTINGS': return perms.canManageSettings ? <Settings settings={settings} setSettings={setSettings} data={{members, employees, payments, offers}} onRestore={(d: any) => { if(d.members) setMembers(d.members); if(d.employees) setEmployees(d.employees); if(d.payments) setPayments(d.payments); }} onReset={handleFullReset} offers={offers} setOffers={setOffers} accounts={accounts} setAccounts={setAccounts} currentUser={currentUser} activityLogs={activityLogs} addLog={addLog} /> : <AccessDenied />;
      default: return <Dashboard employees={employees} members={members} payments={payments} settings={settings} isDataReady={isDataLoaded} />;
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 p-8 rounded-[2rem] shadow-2xl w-full max-w-md border border-slate-700 animate-fade-in">
           <div className="flex justify-center mb-8"><Logo className="text-4xl md:text-7xl" /></div>
           <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <label className="text-slate-400 text-xs font-black block pr-2 uppercase italic tracking-widest">اختر الحساب المسجل</label>
                <select 
                  value={selectedAccount} 
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-600 rounded-xl p-4 text-white text-lg focus:ring-2 focus:ring-orange-500 outline-none text-right appearance-none"
                >
                  <option value="" disabled>--- اختر المستخدم ---</option>
                  {accounts.map(acc => <option key={acc.id} value={acc.username}>{acc.username} ({acc.role === 'OWNER' ? 'مدير' : 'استقبال'})</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-slate-400 text-xs font-black block pr-2 uppercase italic tracking-widest">كلمة المرور</label>
                <input 
                  type="password" 
                  placeholder="********" 
                  value={passwordInput} 
                  onChange={(e) => setPasswordInput(e.target.value)} 
                  className="w-full bg-slate-900 border border-slate-600 rounded-xl p-4 text-white text-lg focus:ring-2 focus:ring-orange-500 outline-none text-right" 
                />
              </div>
              {loginError && <div className="text-red-400 text-center text-xs bg-red-500/10 p-3 rounded-xl font-bold border border-red-500/20">بيانات الدخول غير صحيحة، يرجى المحاولة مرة أخرى.</div>}
              <button type="submit" className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-5 rounded-2xl transition-all shadow-lg active:scale-95 uppercase tracking-widest italic border-b-4 border-orange-800">الدخول إلى قعود</button>
           </form>
           <p className="text-center text-slate-600 text-[9px] mt-8 font-black uppercase tracking-[0.2em]">KA3OOD GYM MANAGEMENT SYSTEM © {new Date().getFullYear()}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 flex-row overflow-hidden relative">
      {isSidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsSidebarOpen(false)} />}
      <Sidebar currentView={currentView} setView={(v) => { setCurrentView(v); setIsSidebarOpen(false); }} onLogout={handleLogout} currentUser={currentUser} isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <main className="flex-1 flex flex-col h-screen overflow-hidden transition-all duration-300 md:mr-64">
        <header className="md:hidden bg-slate-800 p-4 border-b border-slate-700 flex justify-between items-center shrink-0">
          <Logo className="text-2xl" />
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-slate-300 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" /></svg>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

const AccessDenied = () => (
  <div className="h-full flex items-center justify-center p-8">
    <div className="bg-red-500/10 border-2 border-red-500/20 p-12 rounded-[3rem] text-center max-w-md animate-fade-in shadow-2xl">
      <div className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-red-400">
        <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 15v2m0 0v2m0-2h2m-2 0H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      </div>
      <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter mb-4">تم رفض الوصول</h2>
      <p className="text-slate-400 font-medium">ليس لديك الإذن الكافي للوصول إلى هذا القسم. يرجى التواصل مع المدير المسؤول.</p>
    </div>
  </div>
);

export default App;
