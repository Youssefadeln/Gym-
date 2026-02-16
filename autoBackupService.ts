
const BOT_TOKEN = '8490183607:AAGkQNPYGCxYmZuhTzW5P7YBgWb302w76Jw';
const CHAT_ID = '7760874249';
const BACKUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours in ms
const LAST_BACKUP_KEY = 'ka3ood_last_telegram_backup_ts';

export const initAutoBackup = () => {
  const checkAndRunBackup = async () => {
    try {
      const lastBackup = localStorage.getItem(LAST_BACKUP_KEY);
      const now = Date.now();

      if (!lastBackup || (now - parseInt(lastBackup)) >= BACKUP_INTERVAL) {
        console.log('Initiating scheduled full backup to Telegram...');
        await performTelegramBackup();
      }
    } catch (error) {
      console.error('Auto backup check failed:', error);
    }
  };

  // Run on start
  checkAndRunBackup();
  
  // Check every hour while app is open
  setInterval(checkAndRunBackup, 60 * 60 * 1000);
};

const performTelegramBackup = async () => {
  try {
    // 1. Collect all system data
    const backupData: Record<string, any> = {};
    const keys = [
      'ka3ood_settings',
      'ka3ood_accounts',
      'ka3ood_employees',
      'ka3ood_members',
      'ka3ood_payments',
      'ka3ood_deductions',
      'ka3ood_offers',
      'ka3ood_daily_reports',
      'ka3ood_logs'
    ];

    keys.forEach(key => {
      const val = localStorage.getItem(key);
      if (val) {
        try {
          backupData[key] = JSON.parse(val);
        } catch (e) {
          backupData[key] = val;
        }
      }
    });

    if (Object.keys(backupData).length === 0) return;

    // 2. Prepare File
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    const fileName = `Ka3ood_FullBackup_${timestamp}.json`;
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });

    // 3. Send to Telegram using FormData
    const formData = new FormData();
    formData.append('chat_id', CHAT_ID);
    formData.append('caption', `📦 نسخة احتياطية تلقائية كاملة\n🏢 جيم قعود\n📅 التاريخ: ${new Date().toLocaleString('ar-EG')}`);
    formData.append('document', blob, fileName);

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, {
      method: 'POST',
      body: formData
    });

    if (response.ok) {
      localStorage.setItem(LAST_BACKUP_KEY, Date.now().toString());
      console.log('Full backup successfully sent to Telegram.');
      
      // Optional: Add to system logs if possible
      const logsRaw = localStorage.getItem('ka3ood_logs');
      if (logsRaw) {
        const logs = JSON.parse(logsRaw);
        logs.unshift({
          id: `LOG-BK-${Date.now()}`,
          username: 'System',
          role: 'SYSTEM',
          action: 'النسخ الاحتياطي التلقائي',
          target: 'Telegram',
          details: 'تم إرسال نسخة احتياطية كاملة بنجاح إلى تلجرام',
          timestamp: new Date().toISOString()
        });
        localStorage.setItem('ka3ood_logs', JSON.stringify(logs.slice(0, 2000)));
      }
    } else {
      throw new Error(`Telegram API responded with ${response.status}`);
    }
  } catch (error) {
    console.error('Failed to perform Telegram backup:', error);
  }
};
