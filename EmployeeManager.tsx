import React, { useState, useMemo } from 'react';
import { Employee, EmployeeRole, AppSettings, DeductionRecord, AttendanceRecord, UserAccount } from '../types';
import EmployeeProfileModal from './EmployeeProfileModal';

interface EmployeeManagerProps {
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  settings: AppSettings;
  addDeduction: (d: DeductionRecord) => void;
  addLog?: (action: string, target?: string, details?: string) => void;
  currentUser: UserAccount;
}

const EmployeeManager: React.FC<EmployeeManagerProps> = ({ employees, setEmployees, settings, addDeduction, addLog, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'LIST' | 'ATTENDANCE' | 'SALARIES'>('LIST');
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<Employee>>({});
  const [viewEmployeeId, setViewEmployeeId] = useState<string | null>(null);

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("هل أنت متأكد من حذف هذا الموظف نهائياً؟ سيتم مسح كافة سجلات الحضور الخاصة به.")) return;
    setEmployees(prev => prev.filter(e => e.id !== id));
    if (addLog) addLog('حذف موظف نهائياً', id, `بواسطة ${currentUser?.username || 'نظام'}`);
  };

  const handleManualTimeEdit = (empId: string, date: string, field: 'checkIn' | 'checkOut', value: string) => {
    setEmployees(prev => prev.map(emp => {
      if (emp.id !== empId) return emp;
      const attendance = [...emp.attendance];
      const idx = attendance.findIndex(a => a.date === date);
      if (idx !== -1) {
        attendance[idx] = { ...attendance[idx], [field]: value };
      } else {
        attendance.push({ date, [field]: value, status: 'PRESENT' });
      }
      return { ...emp, attendance };
    }));
    if (addLog) addLog('تعديل يدوي لوقت حضور موظف', empId, `${field}: ${value} بتاريخ ${date}`);
  };

  const handleStatusChange = (empId: string, date: string, newStatus: AttendanceRecord['status']) => {
    setEmployees(prev => prev.map(emp => {
      if (emp.id !== empId) return emp;
      const attendance = [...emp.attendance];
      const idx = attendance.findIndex(a => a.date === date);
      if (idx !== -1) {
        attendance[idx] = { ...attendance[idx], status: newStatus };
      } else {
        attendance.push({ date, status: newStatus });
      }
      return { ...emp, attendance };
    }));
    if (addLog) addLog('تعديل حالة حضور موظف', empId, `الحالة: ${newStatus} بتاريخ ${date}`);
  };

  const handleSaveEmployee = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    if (!formData.name || !formData.phone || !formData.dob || !formData.nationalId || !formData.gender || !formData.nationality || !formData.address) { 
      alert("يرجى ملء كافة البيانات الأساسية المطلوبة!"); 
      return; 
    }
    if (!formData.emergencyContact?.name || !formData.emergencyContact?.relationship || !formData.emergencyContact?.phone || !formData.emergencyContact?.address) {
      alert("يرجى ملء كافة بيانات الطوارئ!");
      return;
    }

    if (isEditing && formData.id) {
      setEmployees(prev => prev.map(e => e.id === formData.id ? {...e, ...formData} as Employee : e));
      if (addLog) addLog('تعديل موظف', formData.name, `بواسطة ${currentUser?.username || 'نظام'}`);
    } else {
      const newId = `E${Date.now()}`;
      setEmployees(prev => [{...formData, id: newId, attendance: [], joinDate: new Date().toISOString().split('T')[0]} as Employee, ...prev]);
      if (addLog) addLog('تسجيل موظف جديد', formData.name, `بواسطة ${currentUser?.username || 'نظام'}`);
    }
    setShowModal(false);
  };

  const viewedEmployee = useMemo(() => employees.find(e => e.id === viewEmployeeId), [employees, viewEmployeeId]);

  return (
    <div className="p-8 h-full bg-slate-900 text-right overflow-y-auto pb-24">
      <div className="flex flex-row-reverse justify-between items-center mb-8">
        <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter">إدارة شؤون الموظفين</h2>
        <button 
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setFormData({ 
              role: EmployeeRole.TRAINER, 
              baseSalary: 3000, 
              nationalId: '', 
              address: '', 
              phone: '', 
              gender: '',
              emergencyContact: { name: '', relationship: '', phone: '', address: '' } 
            }); 
            setIsEditing(false); 
            setShowModal(true);
          }} 
          className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2 rounded-xl font-black text-xs uppercase shadow-lg transition-all"
        >
          إضافة موظف +
        </button>
      </div>

      <div className="flex flex-row-reverse space-x-reverse space-x-6 border-b border-slate-700 mb-8 font-black text-xs uppercase">
        {(['LIST', 'ATTENDANCE', 'SALARIES'] as const).map(tab => (
          <button 
            key={tab} 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setActiveTab(tab);
            }} 
            className={`pb-4 px-4 transition-all ${activeTab === tab ? 'text-orange-500 border-b-2 border-orange-500' : 'text-slate-500 hover:text-white'}`}
          >
            {tab === 'LIST' ? 'الموظفين' : tab === 'ATTENDANCE' ? 'الحضور اليومي' : 'الرواتب والخصومات'}
          </button>
        ))}
      </div>

      {activeTab === 'LIST' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {employees.map(emp => (
            <div key={emp.id} className="bg-slate-800 p-6 rounded-[2.5rem] border border-slate-700 hover:border-orange-500/50 transition-all shadow-xl group">
              <div className="flex flex-row-reverse items-center gap-4 mb-4">
                <div className="w-14 h-14 bg-slate-900 rounded-2xl flex items-center justify-center font-black text-2xl text-orange-500 border border-slate-700 shadow-inner overflow-hidden">
                   {emp.photo ? <img src={emp.photo} alt="" className="w-full h-full object-cover" /> : emp.name.charAt(0)}
                </div>
                <div className="text-right flex-1">
                  <h4 className="text-white font-bold text-lg group-hover:text-orange-400 transition-colors">{emp.name}</h4>
                  <p className="text-slate-500 text-[10px] font-black uppercase">{emp.id} | {emp.role}</p>
                </div>
              </div>
              <div className="text-[10px] text-slate-400 space-y-2 border-t border-slate-700/50 pt-3">
                <div className="flex justify-between flex-row-reverse"><span>الراتب:</span><span className="text-emerald-400 font-bold">{emp.baseSalary.toLocaleString()} ج.م</span></div>
                <div className="flex justify-between flex-row-reverse"><span>الهاتف:</span><span className="text-white font-mono">{emp.phone || 'N/A'}</span></div>
              </div>
              <div className="flex gap-2 mt-6">
                 <button 
                   onClick={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     setViewEmployeeId(emp.id);
                   }} 
                   className="flex-1 py-2 bg-blue-600/10 text-blue-400 rounded-xl text-[10px] font-black uppercase hover:bg-blue-600 hover:text-white transition-all"
                 >
                   عرض كامل
                 </button>
                 <button 
                   onClick={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     setFormData({
                       ...emp,
                       emergencyContact: emp.emergencyContact || { name: '', relationship: '', phone: '', address: '' }
                     }); 
                     setIsEditing(true); 
                     setShowModal(true);
                   }} 
                   className="flex-1 py-2 bg-slate-700 text-white rounded-xl text-[10px] font-black uppercase hover:bg-white hover:text-black transition-all"
                 >
                   تعديل
                 </button>
                 {currentUser.role === 'OWNER' && (
                   <button 
                     onClick={(e) => handleDelete(e, emp.id)} 
                     className="flex-1 py-2 bg-red-600/10 text-red-500 rounded-xl text-[10px] font-black uppercase hover:bg-red-600 hover:text-white transition-all"
                   >
                     حذف
                   </button>
                 )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'ATTENDANCE' && (
        <div className="bg-slate-800 rounded-[2.5rem] border border-slate-700 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead className="bg-slate-900 text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-700">
                <tr><th className="p-4">الموظف</th><th className="p-4 text-center">وقت الحضور</th><th className="p-4 text-center">وقت الانصراف</th><th className="p-4 text-left">الحالة</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-700 text-white text-xs">
                {employees.map(emp => {
                  const today = new Date().toISOString().split('T')[0];
                  const rec = emp.attendance.find(a => a.date === today) || { date: today, status: 'ABSENT' };
                  return (
                    <tr key={emp.id} className="hover:bg-slate-700/30 transition-all">
                      <td className="p-4 font-bold">{emp.name}</td>
                      <td className="p-4 text-center">
                        <input type="time" value={rec.checkIn || ''} onChange={(e) => handleManualTimeEdit(emp.id, today, 'checkIn', e.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg p-2 font-mono text-emerald-400 outline-none focus:border-emerald-500" />
                      </td>
                      <td className="p-4 text-center">
                        <input type="time" value={rec.checkOut || ''} onChange={(e) => handleManualTimeEdit(emp.id, today, 'checkOut', e.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg p-2 font-mono text-red-400 outline-none focus:border-red-500" />
                      </td>
                      <td className="p-4 text-left">
                        <select 
                          value={rec.status} 
                          onChange={(e) => handleStatusChange(emp.id, today, e.target.value as AttendanceRecord['status'])}
                          className={`bg-slate-900 border border-slate-700 rounded-lg p-2 font-black uppercase text-[10px] outline-none focus:border-orange-500 transition-colors ${rec.status === 'PRESENT' ? 'text-emerald-500' : rec.status === 'ABSENT' ? 'text-red-500' : 'text-yellow-500'}`}
                        >
                          <option value="PRESENT">حاضر</option>
                          <option value="ABSENT">غائب</option>
                          <option value="HALF_DAY">نصف يوم</option>
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'SALARIES' && (
        <div className="bg-slate-800 rounded-[2.5rem] border border-slate-700 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead className="bg-slate-900 text-slate-500 text-[10px] font-black uppercase border-b border-slate-700">
                <tr><th className="p-4">الموظف</th><th className="p-4 text-center">الراتب الأساسي</th><th className="p-4 text-center">الخصومات (الغياب)</th><th className="p-4 text-left">الصافي المستحق</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-700 text-white text-xs">
                {employees.map(emp => {
                  const absences = emp.attendance.filter(a => a.status === 'ABSENT').length;
                  const totalDeductions = absences * settings.absenceDeduction;
                  const net = emp.baseSalary - totalDeductions;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-700/30 transition-all">
                      <td className="p-4 font-bold">{emp.name}</td>
                      <td className="p-4 text-center font-mono">{emp.baseSalary.toLocaleString()} ج.م</td>
                      <td className="p-4 text-center font-mono text-red-400">-{totalDeductions.toLocaleString()} ج.م <span className="text-[8px] text-slate-600">({absences} أيام غياب)</span></td>
                      <td className="p-4 text-left font-black text-emerald-400 text-lg">{net.toLocaleString()} ج.م</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[200] p-4 overflow-y-auto backdrop-blur-sm">
           <div className="bg-slate-800 p-10 rounded-[3rem] w-full max-w-4xl border border-slate-700 text-right animate-fade-in-up my-8 shadow-2xl">
              <h3 className="text-2xl font-black text-white mb-8 border-b border-slate-700 pb-4 italic tracking-tighter">{isEditing ? 'تعديل بيانات موظف' : 'تسجيل موظف جديد'}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">الاسم الكامل *</label><input type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-bold text-right outline-none focus:border-orange-500" required /></div>
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">تاريخ الميلاد *</label><input type="date" value={formData.dob || ''} onChange={e => setFormData({...formData, dob: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono text-right outline-none focus:border-orange-500" required /></div>
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">الرقم القومي *</label><input type="text" value={formData.nationalId || ''} onChange={e => setFormData({...formData, nationalId: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono text-right outline-none focus:border-orange-500" required /></div>
                 
                 <div className="grid grid-cols-2 gap-4">
                   <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">النوع *</label><select value={formData.gender || ''} onChange={e => setFormData({...formData, gender: e.target.value as any})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-bold outline-none focus:border-orange-500" required><option value="">اختر</option><option value="Male">ذكر</option><option value="Female">أنثى</option></select></div>
                   <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">الجنسية *</label><input type="text" value={formData.nationality || ''} onChange={e => setFormData({...formData, nationality: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-bold outline-none" required /></div>
                 </div>

                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">الوظيفة *</label><select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as EmployeeRole})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-bold outline-none focus:border-orange-500">{Object.values(EmployeeRole).map(r => <option key={r} value={r}>{r}</option>)}</select></div>
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">الراتب الأساسي</label><input type="number" value={formData.baseSalary || ''} onChange={e => setFormData({...formData, baseSalary: Number(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-emerald-400 font-mono text-center outline-none focus:border-orange-500" /></div>
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">رقم الهاتف *</label><input type="text" value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white font-mono text-right outline-none" required /></div>
                 <div><label className="text-[10px] text-slate-500 uppercase block mb-1 font-bold">العنوان الحالي *</label><input type="text" value={formData.address || ''} onChange={e => setFormData({...formData, address: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-right outline-none" required /></div>
                 
                 <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-700/50">
                    <p className="md:col-span-2 text-xs font-black text-orange-500 uppercase">بيانات الطوارئ (إجباري) *</p>
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase block mb-1">اسم جهة الاتصال</label>
                      <input type="text" placeholder="الاسم بالكامل" value={formData.emergencyContact?.name || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, name: e.target.value}}))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-right outline-none" required />
                    </div>
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase block mb-1">صلة القرابة</label>
                      <input type="text" placeholder="مثال: أب، أخ" value={formData.emergencyContact?.relationship || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, relationship: e.target.value}}))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-right outline-none" required />
                    </div>
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase block mb-1">رقم هاتف الطوارئ</label>
                      <input type="text" placeholder="01xxxxxxxxx" value={formData.emergencyContact?.phone || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, phone: e.target.value}}))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-right font-mono outline-none" required />
                    </div>
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase block mb-1">عنوان جهة الاتصال</label>
                      <input type="text" placeholder="العنوان بالتفصيل" value={formData.emergencyContact?.address || ''} onChange={e => setFormData(prev => ({...prev, emergencyContact: {...prev.emergencyContact!, address: e.target.value}}))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-right outline-none" required />
                    </div>
                 </div>
              </div>
              <div className="flex justify-start gap-4 mt-10 pt-6 border-t border-slate-700">
                 <button 
                   onClick={(e) => {
                     e.preventDefault();
                     e.stopPropagation();
                     setShowModal(false);
                   }} 
                   className="px-8 py-3 text-slate-500 font-black uppercase text-xs hover:text-white transition-all"
                 >
                   إلغاء
                 </button>
                 <button 
                   onClick={handleSaveEmployee} 
                   className="bg-orange-600 text-white px-12 py-3 rounded-2xl font-black uppercase text-xs shadow-lg active:scale-95 transition-all"
                 >
                   حفظ بيانات الموظف
                 </button>
              </div>
           </div>
        </div>
      )}

      {viewEmployeeId && viewedEmployee && (
        <EmployeeProfileModal 
          employee={viewedEmployee}
          onClose={() => setViewEmployeeId(null)}
          currentUser={currentUser}
        />
      )}
    </div>
  );
};

export default EmployeeManager;