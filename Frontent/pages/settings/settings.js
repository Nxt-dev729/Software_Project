import { Toast } from '../../utilities/toast.js';
import { api } from '../../services/api.js';
import { Modal } from '../../components/modal/modal.js';

const DEFAULT_PROFILE = {
  fullName: 'user4821',
  studentId: 'STU4821',
  program: 'CSE',
  institute: 'Demo University',
  recoveryWeek: 'Week 1'
};

const DEFAULT_NOTIFICATION_SETTINGS = {
  physioReminders: true,
  habitReminders: true,
  streakAlerts: true
};

export class SettingsPage {
  static _store = null;
  static _bound = false;
  static _subscribed = false;

  static init(store = this._store) {
    this._store = store || this._store;
    this._syncNotificationToggles();
    this._syncProfileUi();

    if (!this._bound) {
      this._bindNotificationToggles();
      this._bindProfileEditor();
      this._bindLogoutAction();
      this._bound = true;
    }

    if (!this._subscribed && this._store?.subscribe) {
      ['profile', 'notifications'].forEach((key) => {
        this._store.subscribe(key, () => {
          this._syncNotificationToggles();
          this._syncProfileUi();
        });
      });
      this._subscribed = true;
    }
  }

  static _profile() {
    return {
      ...DEFAULT_PROFILE,
      ...(this._store?.get('profile') || {})
    };
  }

  static _notifications() {
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(this._store?.get('notifications') || {})
    };
  }

  static _syncNotificationToggles() {
    const settings = this._notifications();
    document.querySelectorAll('[data-notif-key]').forEach((button) => {
      const key = button.getAttribute('data-notif-key');
      const enabled = Boolean(settings[key]);
      button.classList.toggle('on', enabled);
      button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    });
  }

  static _buildInitials(fullName) {
    return String(fullName)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'NA';
  }

  static _applyProfile(profile) {
    const initials = this._buildInitials(profile.fullName);

    const settingsName = document.getElementById('settings-profile-name');
    const settingsMeta = document.getElementById('settings-profile-meta');
    const settingsAvatar = document.getElementById('settings-profile-avatar');
    const sidebarName = document.getElementById('sidebar-user-name');
    const sidebarRole = document.getElementById('sidebar-user-role');
    const sidebarAvatar = document.getElementById('sidebar-user-avatar');

    if (settingsName) settingsName.textContent = profile.fullName;
    if (settingsMeta) settingsMeta.textContent = `${profile.studentId} | ${profile.program}, ${profile.institute}`;
    if (settingsAvatar) settingsAvatar.textContent = initials;
    if (sidebarName) sidebarName.textContent = profile.fullName;
    if (sidebarRole) sidebarRole.textContent = `${profile.studentId} | ${profile.recoveryWeek}`;
    if (sidebarAvatar) sidebarAvatar.textContent = initials;
  }

  static _syncProfileUi() {
    this._applyProfile(this._profile());
  }

  static _setProfileFormVisible(visible) {
    const card = document.getElementById('settings-profile-form-card');
    if (card) {
      card.style.display = visible ? '' : 'none';
    }
  }

  static _fillProfileForm(profile) {
    const pairs = [
      ['profile-name-inp', profile.fullName],
      ['profile-student-id-inp', profile.studentId],
      ['profile-program-inp', profile.program],
      ['profile-institute-inp', profile.institute],
      ['profile-week-inp', profile.recoveryWeek]
    ];

    pairs.forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = value;
      }
    });
  }

  static _bindNotificationToggles() {
    document.querySelectorAll('[data-notif-key]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.getAttribute('data-notif-key');
        if (!key) {
          return;
        }

        const nextSettings = {
          ...this._notifications(),
          [key]: !Boolean(this._notifications()[key])
        };

      api.settings.updateNotifications(nextSettings)
          .then((payload) => {
            this._store?.set('notifications', payload.notifications);
            Toast.success('Notification preferences synced.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to update notifications.');
          });
      });
    });
  }

  static _bindProfileEditor() {
    const editBtn = document.getElementById('settings-profile-edit-btn');
    const saveBtn = document.getElementById('settings-profile-save-btn');
    const cancelBtn = document.getElementById('settings-profile-cancel-btn');

    editBtn?.addEventListener('click', () => {
      const profile = this._profile();
      this._fillProfileForm(profile);
      this._setProfileFormVisible(true);
      document.getElementById('profile-name-inp')?.focus();
    });

    cancelBtn?.addEventListener('click', () => {
      this._setProfileFormVisible(false);
    });

    saveBtn?.addEventListener('click', () => {
      const profile = {
        fullName: document.getElementById('profile-name-inp')?.value.trim() || '',
        studentId: document.getElementById('profile-student-id-inp')?.value.trim() || '',
        program: document.getElementById('profile-program-inp')?.value.trim() || '',
        institute: document.getElementById('profile-institute-inp')?.value.trim() || '',
        recoveryWeek: document.getElementById('profile-week-inp')?.value.trim() || DEFAULT_PROFILE.recoveryWeek
      };

      if (!profile.fullName || !profile.studentId || !profile.program || !profile.institute) {
        Toast.warning('Please fill all required profile fields.');
        return;
      }

      api.settings.updateProfile(profile)
        .then((payload) => {
          this._store?.set('profile', payload.profile);
          if (payload.auth) {
            this._store?.set('auth', payload.auth);
          }
          this._setProfileFormVisible(false);
          Toast.success('Profile updated and synced successfully.');
        })
        .catch((error) => {
          Toast.error(error.message || 'Unable to update profile.');
        });
      });
  }

  static _bindLogoutAction() {
    document.getElementById('settings-logout-btn')?.addEventListener('click', () => {
      Modal.open({
        title: 'Log Out',
        body: 'Do you want to log out of IRHLMS?',
        confirmLabel: 'Log Out',
        onConfirm: async () => {
          try {
            await api.auth.logout();
          } catch (_error) {
            // Fall through to the login page even if the API response is interrupted.
          }

          window.location.assign('/login');
        }
      });
    });
  }
}
