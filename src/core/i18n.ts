import type { BotLanguage } from './autoReadStoryTypes';

export interface UiCopy {
  appTitle: string;
  appSubtitle: string;
  mockWarningBanner: string;
  nav: {
    dashboard: string;
    studioInbox: string;
    bots: string;
    pairing: string;
    features: string;
    lists: string;
    postStory: string;
    contacts: string;
    pluginsEcosystem: string;
    automationStudio: string;
    routingControl: string;
    privateForwarder: string;
    schedulerBroadcast: string;
    messageScheduler: string;
    personalReminders: string;
    personalVault: string;
    qrPdfTools: string;
    systemControl: string;
    logs: string;
    architecture: string;
    github: string;
    aboutMe: string;
  };
  controls: {
    start: string;
    stop: string;
    reconnect: string;
    deleteSession: string;
    syncContacts: string;
    languageLabel: string;
    checkUpdate: string;
    checkingUpdate: string;
    updateAvailable: string;
    welcomePopup: string;
    backgroundGuard: string;
  };
  dashboard: {
    heroTitle: string;
    heroDesc: string;
    runtimeStatusTitle: string;
    connectedNumberLabel: string;
    notConnected: string;
    sessionStatusLabel: string;
    sessionPresent: string;
    sessionMissing: string;
    quickStatsTitle: string;
    recentLogsTitle: string;
    featureSummaryTitle: string;
  };
  pairing: {
    qrTitle: string;
    codeTitle: string;
    sessionTitle: string;
    sessionNotice: string;
    stopKeepSessionNote: string;
    deleteConfirmTitle: string;
    deleteConfirmBody: string;
    cancel: string;
    confirmDelete: string;
  };
}

export const UI_COPY: Record<BotLanguage, UiCopy> = {
  id: {
    appTitle: 'WA AGENT',
    appSubtitle: 'Platform Otomasi WhatsApp Android · @ITSME.CUYA',
    mockWarningBanner:
      'MODE MOCK ADAPTER PREVIEW — UI belum terhubung ke runtime Android/Baileys nyata. Status bukan koneksi WhatsApp sungguhan.',
    nav: {
      dashboard: 'Dashboard',
      studioInbox: 'Studio Inbox',
      bots: 'Multi-Bot WhatsApp',
      pairing: 'Pairing & Sesi',
      features: 'Fitur & Perintah',
      lists: 'Blacklist & Whitelist',
      postStory: 'Post Story',
      contacts: 'Media & Kontak',
      pluginsEcosystem: 'Plugin Manager & Store',
      automationStudio: 'Automation Studio',
      routingControl: 'Prioritas, Tujuan & Alert',
      privateForwarder: 'Private Chat Forwarder',
      schedulerBroadcast: 'Message Scheduler',
      messageScheduler: 'Message Scheduler',
      personalReminders: 'Reminder & To-Do',
      personalVault: 'Personal Vault',
      qrPdfTools: 'QR, PDF, Grup & AI',
      systemControl: 'Monitor, Keamanan & Webhook',
      logs: 'Running Bot',
      architecture: 'Dependencies & Docs',
      github: 'GitHub & Update',
      aboutMe: 'About Me',
    },
    controls: {
      start: 'Start Bot',
      stop: 'Stop Bot',
      reconnect: 'Reconnect',
      deleteSession: 'Delete Session',
      syncContacts: 'Sinkronisasi Kontak',
      languageLabel: 'Bahasa Bot & UI',
      checkUpdate: 'Cek Update',
      checkingUpdate: 'Mengecek…',
      updateAvailable: 'Update',
      welcomePopup: 'Welcome',
      backgroundGuard: 'Izin Latar',
    },
    dashboard: {
      heroTitle: 'Pusat Kendali Otomasi WhatsApp WA AGENT',
      heroDesc:
        'Kelola bot WhatsApp multi-device, otomatisasi status dan pesan, integrasi AI Gemini, pengelolaan media, plugin, hingga pemantauan aktivitas langsung dari perangkat Android Anda.',
      runtimeStatusTitle: 'Status Runtime & Koneksi',
      connectedNumberLabel: 'Nomor Terhubung',
      notConnected: 'Belum terhubung',
      sessionStatusLabel: 'Status Sesi Auth',
      sessionPresent: 'Tersimpan di direktori auth runtime',
      sessionMissing: 'Belum ada sesi (perlu pairing)',
      quickStatsTitle: 'Ringkasan Aktivitas Otomasi',
      recentLogsTitle: 'Log Aktivitas & Event Terbaru',
      featureSummaryTitle: 'Ringkasan Fitur Aktif',
    },
    pairing: {
      qrTitle: 'Login dengan QR',
      codeTitle: 'Login dengan Pairing Code',
      sessionTitle: 'Informasi Sesi & Keamanan Auth',
      sessionNotice:
        'Credential auth Baileys hanya disimpan di storage filesystem runtime (server/Android) dan tidak pernah disimpan di browser localStorage.',
      stopKeepSessionNote:
        'Stop dan Disconnect tidak menghapus sesi secara otomatis. Gunakan tombol Delete Session secara sadar jika ingin pairing ulang.',
      deleteConfirmTitle: 'Hapus Sesi WhatsApp?',
      deleteConfirmBody:
        'Tindakan ini akan menghentikan bot dan menghapus folder auth_info_baileys di runtime aktif. Anda harus melakukan QR Pairing atau Pairing Code ulang.',
      cancel: 'Batal',
      confirmDelete: 'Ya, Hapus Sesi',
    },
  },
  en: {
    appTitle: 'WA AGENT',
    appSubtitle: 'Android WhatsApp Automation Platform · @ITSME.CUYA',
    mockWarningBanner:
      'MOCK ADAPTER PREVIEW MODE — UI is not connected to a live Node.js/Android Baileys runtime. Status shown is not a real WhatsApp connection.',
    nav: {
      dashboard: 'Dashboard',
      studioInbox: 'Studio Inbox',
      bots: 'Multi-Bot WhatsApp',
      pairing: 'Pairing & Session',
      features: 'Features & Commands',
      lists: 'Blacklist & Whitelist',
      postStory: 'Post Story',
      contacts: 'Media & Contacts',
      pluginsEcosystem: 'Plugin Manager & Store',
      automationStudio: 'Automation Studio',
      routingControl: 'Priority, Routing & Alerts',
      privateForwarder: 'Private Chat Forwarder',
      schedulerBroadcast: 'Message Scheduler',
      messageScheduler: 'Message Scheduler',
      personalReminders: 'Reminder & To-Do',
      personalVault: 'Personal Vault',
      qrPdfTools: 'QR, PDF, Group & AI',
      systemControl: 'Monitor, Security & Webhooks',
      logs: 'Running Bot',
      architecture: 'Dependencies & Docs',
      github: 'GitHub & Updates',
      aboutMe: 'About Me',
    },
    controls: {
      start: 'Start Bot',
      stop: 'Stop Bot',
      reconnect: 'Reconnect',
      deleteSession: 'Delete Session',
      syncContacts: 'Sync Contacts',
      languageLabel: 'Bot & UI Language',
      checkUpdate: 'Check Update',
      checkingUpdate: 'Checking…',
      updateAvailable: 'Update',
      welcomePopup: 'Welcome',
      backgroundGuard: 'Bg Guard',
    },
    dashboard: {
      heroTitle: 'WA AGENT WhatsApp Automation Hub',
      heroDesc:
        'Manage multi-device WhatsApp bots, status and message automation, Gemini AI integration, media tools, plugins, and live activity monitoring directly on your Android device.',
      runtimeStatusTitle: 'Runtime & Connection Status',
      connectedNumberLabel: 'Connected Number',
      notConnected: 'Not connected',
      sessionStatusLabel: 'Auth Session State',
      sessionPresent: 'Stored in runtime auth directory',
      sessionMissing: 'No session (pairing required)',
      quickStatsTitle: 'Automation Activity Summary',
      recentLogsTitle: 'Recent Activity & Runtime Events',
      featureSummaryTitle: 'Active Features Summary',
    },
    pairing: {
      qrTitle: 'Login with QR',
      codeTitle: 'Login with Pairing Code',
      sessionTitle: 'Session Info & Auth Security',
      sessionNotice:
        'Baileys auth credentials live strictly in runtime filesystem storage (server/Android) and are never saved in browser localStorage.',
      stopKeepSessionNote:
        'Stop and Disconnect never delete your session automatically. Use the explicit Delete Session button only when you want to re-pair.',
      deleteConfirmTitle: 'Delete WhatsApp Session?',
      deleteConfirmBody:
        'This will stop the bot and remove the active auth_info_baileys directory. You will need to pair again via QR or Pairing Code.',
      cancel: 'Cancel',
      confirmDelete: 'Yes, Delete Session',
    },
  },
};
