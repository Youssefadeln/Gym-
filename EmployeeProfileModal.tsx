import React from 'react';
import { Employee, UserAccount } from '../types';

interface EmployeeProfileModalProps {
  employee: Employee;
  onClose: () => void;
  currentUser: UserAccount;
}

const EmployeeProfileModal: React.FC<EmployeeProfileModalProps> = ({ employee, onClose, currentUser }) => {
  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[250] p-4 text-right overflow-y-auto">
      <div className="bg-slate-800 p-8 rounded-[3rem] w-full max-w-4xl border border-slate-700 shadow-2xl relative my-auto animate-fade-in-up">
        <button 
          onClick={onClose} 
          className="absolute top-6 left-6 text-slate-500 hover:text-white transition-all text-xl"
          aria-label="إغلاق"
        >
          ✕
        </button>
        
        <div className="flex flex-row-reverse items-center gap-8 mb-8 border-b border-slate-700 pb-8">
          <div className="w-24 h-24 bg-slate-900 rounded-[2rem] flex items-center justify-center font-black text-4xl text-orange-500 border-2 border-slate-700 overflow-hidden shadow-inner">
            {employee.photo ? (
              <img src={employee.photo} alt={employee.name} className="w-full h-full object-cover" />
            ) : (
              employee.name.charAt(0)
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-3xl font-black text-white italic uppercase tracking-tighter">{employee.name}</h3>
            <div className="flex flex-row-reverse gap-4 mt-2">
              <span className="text-orange-500 font-mono text-sm font-black bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">{employee.id}</span>
              <span className="text-slate-400 font-black text-[10px] bg-slate-900 px-3 py-1 rounded-full border border-slate-700 uppercase tracking-widest">{employee.role}</span>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-slate-900/50 p-6 rounded-[2rem] border border-slate-700 space-y-4 shadow-inner text-sm">
            <div className="flex justify-between flex-row-reverse items-center">
              <span className="text-slate-500 font-bold uppercase text-[10px]">رقم الهاتف:</span>
              <span className="text-white font-mono font-bold">{employee.phone || 'غير مسجل'}</span>
            </div>
            <div className="flex justify-between flex-row-reverse items-center">
              <span className="text-slate-500 font-bold uppercase text-[10px]">الرقم القومي:</span>
              <span className="text-white font-mono font-bold">{employee.nationalId || 'غير مسجل'}</span>
            </div>
            <div className="flex justify-between flex-row-reverse items-center">
              <span className="text-slate-500 font-bold uppercase text-[10px]">الراتب الأساسي:</span>
              <span className="text-emerald-500 font-black">{employee.baseSalary.toLocaleString()} ج.م</span>
            </div>
            <div className="flex justify-between flex-row-reverse items-center">
              <span className="text-slate-500 font-bold uppercase text-[10px]">العنوان:</span>
              <span className="text-white font-medium">{employee.address || 'غير مسجل'}</span>
            </div>
            <div className="flex justify-between flex-row-reverse items-center border-t border-slate-800 pt-3 mt-2">
              <span className="text-slate-500 font-bold uppercase text-[10px]">تاريخ الانضمام:</span>
              <span className="text-slate-400 font-mono font-bold">{employee.joinDate}</span>
            </div>
            {employee.emergencyContact && (
              <div className="mt-4 pt-4 border-t border-slate-800">
                <p className="text-[9px] text-orange-500 uppercase font-black mb-2 tracking-widest">جهة اتصال الطوارئ</p>
                <p className="text-white font-black">{employee.emergencyContact.name || '---'}</p>
                <p className="text-slate-400 font-mono font-bold text-xs">{employee.emergencyContact.phone || '---'}</p>
              </div>
            )}
          </div>
          
          <div className="flex flex-col h-[300px]">
            <h4 className="text-slate-500 font-black uppercase text-[10px] tracking-widest mb-3 pr-2 italic">سجل الحضور الأخير (تاريخي)</h4>
            <div className="flex-1 bg-slate-900/50 rounded-[2rem] border border-slate-700 overflow-y-auto p-4 space-y-2 custom-scrollbar shadow-inner">
              {employee.attendance && employee.attendance.length > 0 ? (
                [...employee.attendance].reverse().map((att, i) => (
                  <div key={i} className="flex flex-row-reverse justify-between items-center p-3 border border-slate-800 rounded-xl bg-slate-900/50 text-[11px] group hover:border-slate-500 transition-colors">
                    <span className="text-white font-mono font-bold">{att.date}</span>
                    <div className="flex gap-3 font-mono">
                      <span className="text-emerald-500 font-bold">{att.checkIn || '--:--'}</span>
                      <span className="text-slate-600">←</span>
                      <span className="text-red-500 font-bold">{att.checkOut || '--:--'}</span>
                    </div>
                    <span className={`font-black uppercase px-2 py-0.5 rounded-full text-[8px] ${
                      att.status === 'PRESENT' 
                        ? 'bg-emerald-500/10 text-emerald-500' 
                        : att.status === 'ABSENT' 
                        ? 'bg-red-500/10 text-red-500' 
                        : 'bg-yellow-500/10 text-yellow-500'
                    }`}>
                      {att.status === 'PRESENT' ? 'حاضر' : att.status === 'ABSENT' ? 'غائب' : 'نصف يوم'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="h-full flex items-center justify-center text-slate-700 font-black uppercase italic opacity-50">
                  لا توجد سجلات حضور.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmployeeProfileModal;