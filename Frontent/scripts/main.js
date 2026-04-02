import { Router } from '../utilities/router.js';
import { ThemeManager } from '../utilities/theme.js';
import { initialState, store } from '../utilities/store.js';
import { api } from '../services/api.js';
import { Toast } from '../utilities/toast.js';
import { Sidebar } from '../components/sidebar/sidebar.js';
import { Navbar } from '../components/navbar/navbar.js';
import { NotificationPanel } from '../components/notification-panel/notification-panel.js';
import { Modal } from '../components/modal/modal.js';
import { DashboardPage } from '../pages/dashboard/dashboard.js';
import { RecoveryPage } from '../pages/recovery/recovery.js';
import { PhysioPage } from '../pages/physio/physio.js';
import { LearningPage } from '../pages/learning/learning.js';
import { HabitsPage } from '../pages/habits/habits.js';
import { MedicalPage } from '../pages/medical/medical.js';
import { TherapyPage } from '../pages/therapy/therapy.js';
import { AchievementsPage } from '../pages/achievements/achievements.js';
import { FeedbackPage } from '../pages/feedback/feedback.js';
import { SettingsPage } from '../pages/settings/settings.js';

const router = new Router();
const theme = new ThemeManager();
const notifPanel = new NotificationPanel();

const sidebar = new Sidebar({
  onNavigate: (pageId) => {
    router.go(pageId);
    notifPanel.onNavigate();
  }
});

const navbar = new Navbar({
  onThemeToggle: () => theme.toggle(),
  onSettingsClick: () => {
    router.go('settings');
    notifPanel.onNavigate();
  }
});

const pageHandlers = {
  dashboard: () => DashboardPage.init(store),
  recovery: () => RecoveryPage.init(store),
  physio: () => PhysioPage.init(store),
  learning: () => LearningPage.init(store),
  habits: () => HabitsPage.init(store, sidebar),
  medical: () => MedicalPage.init(store),
  therapy: () => TherapyPage.init(store),
  achievements: () => AchievementsPage.init(store),
  feedback: () => FeedbackPage.init(store),
  settings: () => SettingsPage.init(store)
};

router.onNavigate((pageId) => {
  sidebar.setActive(pageId);
  pageHandlers[pageId]?.();
});

document.addEventListener('DOMContentLoaded', () => {
  theme.init();
  navbar.init();
  notifPanel.init(store);
  Modal.init();
  sidebar.init();

  const sub = document.getElementById('tb-sub');
  if (sub) {
    sub.textContent = 'Syncing data...';
  }

  api.bootstrap()
    .then((payload) => {
      store.replaceState({
        ...initialState,
        auth: payload.auth,
        habits: payload.habits,
        habitHeatmap: payload.habitHeatmap,
        courses: payload.courses,
        assignments: payload.assignments,
        assignmentActivity: payload.assignmentActivity,
        studyLog: payload.studyLog,
        medicalRecords: payload.medicalRecords,
        medicalInfo: payload.medicalInfo,
        physio: payload.physio,
        recovery: payload.recovery,
        therapy: payload.therapy,
        feedback: payload.feedback,
        profile: payload.profile,
        notifications: payload.notifications
      });

      SettingsPage.init(store);
      router.go('dashboard');
    })
    .catch((error) => {
      Toast.error(error.message || 'Unable to load application data.');
      SettingsPage.init(store);
      router.go('dashboard');
    });
});
