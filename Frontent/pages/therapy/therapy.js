import { Toast } from '../../utilities/toast.js';
import { api } from '../../services/api.js';

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const statusClass = (status) => String(status || '').toLowerCase() === 'confirmed' ? 'confirmed' : 'pending';

const buildInitials = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DR';

const toTimeInputValue = (timeLabel) => {
  const match = String(timeLabel || '').match(/^\s*(\d{1,2}):(\d{2})\s*([AP]M)\s*$/i);
  if (!match) return '09:00';
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hour !== 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

const toDateInputValue = (dateLabel) => {
  const cleaned = String(dateLabel || '').replace(/^[A-Za-z]+,\s*/, '').trim();
  const year = new Date().getFullYear();
  const parsed = new Date(`${cleaned} ${year}`);
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};

export class TherapyPage {
  static _store = null;
  static _bound = false;
  static _subscribed = false;
  static _editingNoteSessionId = null;
  static _editingRescheduleSessionId = null;

  static init(store) {
    this._store = store;
    this._render();

    if (!this._bound) {
      this._bindActions();
      this._bindDoctorForm();
      this._bound = true;
    }

    if (!this._subscribed) {
      store.subscribe('therapy', () => this._render());
      this._subscribed = true;
    }
  }

  static _therapy() {
    return this._store?.get('therapy') || { completedTotal: 0, sessions: [], doctors: [] };
  }

  static _render() {
    this._renderHeaderStats();
    this._renderSessions();
    this._renderCareTeam();
  }

  static _renderHeaderStats() {
    const therapy = this._therapy();
    const upcomingEl = document.getElementById('therapy-upcoming-count');
    const completedEl = document.getElementById('therapy-completed-count');
    if (upcomingEl) upcomingEl.textContent = String((therapy.sessions || []).length);
    if (completedEl) completedEl.textContent = String(therapy.completedTotal || 0);
  }

  static _renderSessions() {
    const therapy = this._therapy();
    const host = document.getElementById('therapy-sessions-list');
    if (!host) return;

    host.innerHTML = (therapy.sessions || [])
      .map((session) => {
        const isConfirmed = String(session.status).toLowerCase() === 'confirmed';
        const hasNote = Boolean(session.note && session.note.trim());
        const isEditingNote = this._editingNoteSessionId === session.id;
        const isEditingReschedule = this._editingRescheduleSessionId === session.id;

        return `
          <article class="card therapy-session-card" data-session-id="${escapeHtml(session.id)}">
            <div class="therapy-session-head">
              <h3 class="therapy-session-title">${escapeHtml(session.title)} - ${escapeHtml(session.doctor)}</h3>
              <span class="therapy-status ${statusClass(session.status)}">${escapeHtml(session.status)}</span>
            </div>
            <p class="therapy-session-meta">
              <span aria-hidden="true">&#128197;</span>
              ${escapeHtml(session.dateLabel)} | ${escapeHtml(session.timeLabel)} | ${escapeHtml(session.durationLabel)}
            </p>
            <p class="therapy-session-goals">${escapeHtml(session.goals)}</p>
            <div class="therapy-session-note ${hasNote ? 'has-note' : ''}">
              ${hasNote ? `Notes: ${escapeHtml(session.note)}` : 'No notes added yet.'}
            </div>
            ${
              isEditingNote
                ? `
                  <div class="therapy-note-editor">
                    <textarea class="inp" rows="3" data-session-note-input="${escapeHtml(session.id)}" placeholder="Write session notes..." style="resize:none">${escapeHtml(session.note || '')}</textarea>
                    <div class="therapy-note-actions">
                      <button class="btn btn-sm therapy-note-save" type="button" data-therapy-action="save-note" data-session-id="${escapeHtml(session.id)}">Save Note</button>
                      <button class="btn btn-outline btn-sm" type="button" data-therapy-action="cancel-note" data-session-id="${escapeHtml(session.id)}">Cancel</button>
                    </div>
                  </div>
                `
                : ''
            }
            ${
              isEditingReschedule
                ? `
                  <div class="therapy-reschedule-editor">
                    <div class="therapy-reschedule-grid">
                      <label class="therapy-reschedule-field">
                        <span class="therapy-reschedule-label">&#128197; Calendar</span>
                        <input class="inp therapy-reschedule-input therapy-date-input" type="date" data-session-reschedule-date="${escapeHtml(session.id)}" value="${escapeHtml(toDateInputValue(session.dateLabel))}" />
                      </label>
                      <label class="therapy-reschedule-field">
                        <span class="therapy-reschedule-label">&#9200; Time</span>
                        <input class="inp therapy-reschedule-input therapy-time-input" type="time" step="900" data-session-reschedule-time="${escapeHtml(session.id)}" value="${escapeHtml(toTimeInputValue(session.timeLabel))}" />
                      </label>
                    </div>
                    <div class="therapy-note-actions">
                      <button class="btn btn-sm therapy-note-save" type="button" data-therapy-action="save-reschedule" data-session-id="${escapeHtml(session.id)}">Save Schedule</button>
                      <button class="btn btn-outline btn-sm" type="button" data-therapy-action="cancel-reschedule" data-session-id="${escapeHtml(session.id)}">Cancel</button>
                    </div>
                  </div>
                `
                : ''
            }
            <div class="therapy-session-actions">
              <button class="btn btn-outline btn-sm" type="button" data-therapy-action="notes" data-session-id="${escapeHtml(session.id)}">${hasNote ? 'Edit Notes' : 'Add Notes'}</button>
              <button class="btn btn-outline btn-sm therapy-confirm-btn ${isConfirmed ? 'is-confirmed' : ''}" type="button" data-therapy-action="confirm" data-session-id="${escapeHtml(session.id)}" ${isConfirmed ? 'disabled' : ''}>Confirm</button>
              <button class="btn btn-outline btn-sm" type="button" data-therapy-action="reschedule" data-session-id="${escapeHtml(session.id)}">Reschedule</button>
              <button class="btn btn-outline btn-sm therapy-delete-btn" type="button" data-therapy-action="delete-session" data-session-id="${escapeHtml(session.id)}">Delete</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  static _renderCareTeam() {
    const therapy = this._therapy();
    const host = document.getElementById('therapy-care-team-list');
    if (!host) return;

    host.innerHTML = (therapy.doctors || [])
      .map((doctor) => `
        <article class="card therapy-doctor-card">
          <div class="therapy-doctor-main">
            <div class="therapy-avatar tone-${escapeHtml(doctor.tone)}">${escapeHtml(doctor.initials)}</div>
            <div>
              <div class="therapy-doctor-name">${escapeHtml(doctor.name)}</div>
              <div class="therapy-doctor-spec">${escapeHtml(doctor.specialization)}</div>
              <div class="therapy-doctor-qual">${escapeHtml(doctor.qualification)}</div>
              ${doctor.notes ? `<div class="therapy-doctor-note">Notes: ${escapeHtml(doctor.notes)}</div>` : ''}
            </div>
          </div>
          <button class="btn btn-gold btn-sm therapy-book-btn" type="button" data-therapy-action="book" data-doctor-id="${escapeHtml(doctor.id)}">Book</button>
        </article>
      `)
      .join('');
  }

  static _bindDoctorForm() {
    const trigger = document.getElementById('therapy-add-doctor-trigger');
    const addBtn = document.getElementById('therapy-add-doctor-btn');
    const cancelBtn = document.getElementById('therapy-cancel-doctor-btn');
    if (!trigger || !addBtn || !cancelBtn) return;

    trigger.addEventListener('click', () => this._toggleDoctorForm(true));
    cancelBtn.addEventListener('click', () => this._toggleDoctorForm(false));
    addBtn.addEventListener('click', () => this._addDoctor());
  }

  static _toggleDoctorForm(show) {
    const card = document.getElementById('therapy-add-doctor-card');
    const trigger = document.getElementById('therapy-add-doctor-trigger');
    if (!card || !trigger) return;
    card.style.display = show ? '' : 'none';
    trigger.style.display = show ? 'none' : '';
    if (!show) this._clearDoctorForm();
  }

  static _clearDoctorForm() {
    ['therapy-doc-name', 'therapy-doc-spec', 'therapy-doc-qual', 'therapy-doc-initials', 'therapy-doc-notes']
      .forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
  }

  static _addDoctor() {
    const name = document.getElementById('therapy-doc-name')?.value.trim() || '';
    const specialization = document.getElementById('therapy-doc-spec')?.value.trim() || '';
    const qualification = document.getElementById('therapy-doc-qual')?.value.trim() || '';
    const notes = document.getElementById('therapy-doc-notes')?.value.trim() || '';
    const initials = ((document.getElementById('therapy-doc-initials')?.value || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || buildInitials(name));

    if (!name || !specialization || !qualification) {
      Toast.warning('Please fill doctor name, specialization, and qualification.');
      return;
    }

    api.therapy.createDoctor({ name, specialization, qualification, notes, initials })
      .then((payload) => {
        this._store?.set('therapy', payload.therapy);
        this._toggleDoctorForm(false);
        Toast.success(`${name} added to Doctor Info.`);
      })
      .catch((error) => {
        Toast.error(error.message || 'Unable to add doctor.');
      });
  }

  static _bindActions() {
    document.getElementById('page-therapy')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-therapy-action]');
      if (!button) return;

      const action = button.getAttribute('data-therapy-action');
      const doctorId = button.getAttribute('data-doctor-id');
      const sessionId = button.getAttribute('data-session-id');

      if (action === 'book' && doctorId) {
        api.therapy.bookDoctor(doctorId)
          .then((payload) => {
            this._store?.set('therapy', payload.therapy);
            Toast.success('Doctor booked and added to Upcoming Sessions.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to book doctor.');
          });
        return;
      }

      if (!sessionId) return;

      if (action === 'notes') {
        this._editingNoteSessionId = sessionId;
        this._editingRescheduleSessionId = null;
        this._renderSessions();
        return;
      }

      if (action === 'cancel-note') {
        this._editingNoteSessionId = null;
        this._renderSessions();
        return;
      }

      if (action === 'save-note') {
        const note = document.querySelector(`[data-session-note-input="${sessionId}"]`)?.value.trim() || '';
        api.therapy.saveNote(sessionId, note)
          .then((payload) => {
            this._editingNoteSessionId = null;
            this._store?.set('therapy', payload.therapy);
            Toast.success('Notes updated.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to save notes.');
          });
        return;
      }

      if (action === 'reschedule') {
        this._editingRescheduleSessionId = sessionId;
        this._editingNoteSessionId = null;
        this._renderSessions();
        return;
      }

      if (action === 'cancel-reschedule') {
        this._editingRescheduleSessionId = null;
        this._renderSessions();
        return;
      }

      if (action === 'save-reschedule') {
        const dateValue = document.querySelector(`[data-session-reschedule-date="${sessionId}"]`)?.value || '';
        const timeValue = document.querySelector(`[data-session-reschedule-time="${sessionId}"]`)?.value || '';
        if (!dateValue || !timeValue) {
          Toast.warning('Please select date and time.');
          return;
        }

        api.therapy.rescheduleSession(sessionId, dateValue, timeValue)
          .then((payload) => {
            this._editingRescheduleSessionId = null;
            this._store?.set('therapy', payload.therapy);
            Toast.success('Session rescheduled.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to reschedule session.');
          });
        return;
      }

      if (action === 'delete-session') {
        api.therapy.deleteSession(sessionId)
          .then((payload) => {
            this._editingNoteSessionId = null;
            this._editingRescheduleSessionId = null;
            this._store?.set('therapy', payload.therapy);
            Toast.info('Session removed from upcoming sessions.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to delete session.');
          });
        return;
      }

      if (action === 'confirm') {
        api.therapy.confirmSession(sessionId)
          .then((payload) => {
            this._store?.set('therapy', payload.therapy);
            Toast.success('Session confirmed.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to confirm session.');
          });
      }
    });
  }
}
