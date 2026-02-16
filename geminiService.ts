import { GoogleGenAI } from "@google/genai";
import { Employee, Member } from "../types";

export const generateGymInsights = async (
  query: string,
  employees: Employee[],
  members: Member[]
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const dataContext = JSON.stringify({
    stats: {
      totalEmployees: employees.length,
      totalMembers: members.length,
      activeMembers: members.filter(m => m.isActive).length,
    },
    employees: employees.map(e => ({
      name: e.name,
      role: e.role,
      attendanceCount: e.attendance.length,
      salary: e.baseSalary
    })),
    members: members.map(m => ({
      name: m.name,
      plan: m.subscriptionPlan,
      endDate: m.subscriptionEndDate,
      isActive: m.isActive
    }))
  });

  const prompt = `
    أنت خبير ومدير ذكاء اصطناعي لنظام "جيم قعود" (Ka3ood Gym).
    إليك البيانات الحالية للجيم بتنسيق JSON:
    ${dataContext}

    سؤال المستخدم: "${query}"

    يرجى تقديم إجابة مفيدة ومهنية ومختصرة باللغة العربية بناءً على البيانات المقدمة.
    - إذا طلب المستخدم تقارير، استخدم لغة Markdown للتنسيق.
    - ركز على الحضور والرواتب والاشتراكات.
    - قدم النصائح بناءً على الأرقام الحقيقية في النظام.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "عذراً، لم أتمكن من توليد إجابة في الوقت الحالي.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "عذراً، حدث خطأ أثناء معالجة طلبك.";
  }
};