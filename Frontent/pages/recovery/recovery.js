import { Toast } from '../../utilities/toast.js';
import { api } from '../../services/api.js';
import { Modal } from '../../components/modal/modal.js';

const COLOR_OPTIONS = ['rose', 'violet', 'gold', 'emerald', 'teal'];

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const normalizeMilestoneStatus = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'completed' || raw === 'done') return 'Completed';
  if (raw === 'in progress' || raw === 'inprogress' || raw === 'active') return 'In Progress';
  if (raw === 'planned' || raw === 'future') return 'Planned';
  return 'Planned';
};

const normalizeMetricColor = (value) => {
  const color = String(value || '').trim().toLowerCase();
  return COLOR_OPTIONS.includes(color) ? color : 'teal';
};

const clampPercent = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
};

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

const metricColorVar = (color) => `var(--${normalizeMetricColor(color)})`;

export class RecoveryPage {
  static _store = null;
  static _bound = false;
  static _subscribed = false;
  static _editingMilestoneId = null;
  static _editingMetricId = null;

  static init(store) {
    this._store = store;
    this._renderAll();

    if (!this._bound) {
      this._bindUi();
      this._bound = true;
    }

    if (!this._subscribed) {
      store.subscribe('recovery', () => this._renderAll());
      store.subscribe('profile', () => this._renderHeader());
      this._subscribed = true;
    }
  }

  static _state() {
    return this._store?.get('recovery') || { milestones: [], metrics: [] };
  }

  static _profile() {
    return this._store?.get('profile') || {};
  }

  static _milestones() {
    return Array.isArray(this._state().milestones) ? this._state().milestones : [];
  }

  static _metrics() {
    return Array.isArray(this._state().metrics) ? this._state().metrics : [];
  }

  static _summary() {
    const milestones = this._milestones();
    const metrics = this._metrics();
    const completedCount = milestones.filter((item) => normalizeMilestoneStatus(item.status) === 'Completed').length;
    const milestonePct = milestones.length ? Math.round((completedCount / milestones.length) * 100) : 0;
    const metricsAverage = metrics.length
      ? Math.round(metrics.reduce((sum, metric) => sum + clampPercent(metric.value), 0) / metrics.length)
      : milestonePct;

    return {
      overallPct: metricsAverage,
      completedCount,
      totalMilestones: milestones.length
    };
  }

  static _renderAll() {
    this._renderHeader();
    this._renderMilestones();
    this._renderMetrics();
  }

  static _renderHeader() {
    const summary = this._summary();
    const profile = this._profile();

    const overallEl = document.getElementById('recovery-overall-pct');
    const weekEl = document.getElementById('recovery-week-label');
    const milestoneEl = document.getElementById('recovery-milestone-summary');

    if (overallEl) overallEl.textContent = `${summary.overallPct}%`;
    if (weekEl) weekEl.textContent = profile.recoveryWeek || 'Week -';
    if (milestoneEl) milestoneEl.textContent = `${summary.completedCount}/${summary.totalMilestones}`;
  }

  static _renderMilestones() {
    const host = document.getElementById('recovery-milestones-list');
    if (!host) return;

    const milestones = this._milestones();
    if (!milestones.length) {
      host.innerHTML = '<div class="recovery-empty">No milestones yet. Add your first recovery milestone.</div>';
      return;
    }

    host.innerHTML = `
      <div class="milestone-track recovery-milestone-track">
        ${milestones.map((milestone) => this._milestoneTemplate(milestone)).join('')}
      </div>
    `;
  }

  static _renderMetrics() {
    const host = document.getElementById('recovery-metrics-list');
    if (!host) return;

    const metrics = this._metrics();
    if (!metrics.length) {
      host.innerHTML = '<div class="recovery-empty">No recovery metrics yet. Add one to track progress.</div>';
      return;
    }

    host.innerHTML = metrics.map((metric, index) => this._metricTemplate(metric, index)).join('');
  }

  static _milestoneTemplate(milestone) {
    const status = normalizeMilestoneStatus(milestone.status);
    const dotClass = status === 'Completed' ? 'done' : (status === 'In Progress' ? 'active' : 'future');
    const dateLabel = formatDate(milestone.targetDate);
    const note = String(milestone.note || '').trim();

    return `
      <div class="milestone-item recovery-milestone-item">
        <div class="milestone-dot ${dotClass}"></div>
        <div class="recovery-milestone-main">
          <div class="milestone-txt">${escapeHtml(milestone.title)}</div>
          <div class="milestone-date">
            ${status === 'Completed' ? `${escapeHtml(dateLabel)} &#10003;` : `Target: ${escapeHtml(dateLabel)} - ${escapeHtml(status)}`}
          </div>
          ${note ? `<div class="recovery-note">${escapeHtml(note)}</div>` : ''}
        </div>
        <div class="recovery-inline-actions">
          <button class="btn btn-outline btn-sm" type="button" data-recovery-edit-milestone="${escapeHtml(milestone.id)}">Edit</button>
          <button class="btn btn-outline btn-sm recovery-delete-btn" type="button" data-recovery-delete-milestone="${escapeHtml(milestone.id)}">Delete</button>
        </div>
      </div>
    `;
  }

  static _metricTemplate(metric, index) {
    const color = this._metricColorByIndex(index);
    const value = clampPercent(metric.value);
    const note = String(metric.note || '').trim();

    return `
      <article class="recovery-metric-card">
        <div class="recovery-metric-head">
          <div>
            <div class="recovery-metric-title">${escapeHtml(metric.label)}</div>
            ${note ? `<div class="recovery-metric-note">${escapeHtml(note)}</div>` : ''}
          </div>
          <span class="recovery-metric-badge" style="background:var(--surface2);color:${metricColorVar(color)};border:1px solid ${metricColorVar(color)}">${value}%</span>
        </div>
        <div class="prog-bg">
          <div class="prog-fill" style="width:${value}%;background:${metricColorVar(color)}"></div>
        </div>
        <div class="recovery-inline-actions recovery-metric-actions">
          <button class="btn btn-outline btn-sm" type="button" data-recovery-edit-metric="${escapeHtml(metric.id)}">Edit</button>
          <button class="btn btn-outline btn-sm recovery-delete-btn" type="button" data-recovery-delete-metric="${escapeHtml(metric.id)}">Delete</button>
        </div>
      </article>
    `;
  }

  static _bindUi() {
    document.getElementById('recovery-open-milestone-form')?.addEventListener('click', () => this._startAddMilestone());
    document.getElementById('recovery-cancel-milestone-btn')?.addEventListener('click', () => this._resetMilestoneForm());
    document.getElementById('recovery-save-milestone-btn')?.addEventListener('click', () => this._saveMilestone());

    document.getElementById('recovery-open-metric-form')?.addEventListener('click', () => this._startAddMetric());
    document.getElementById('recovery-cancel-metric-btn')?.addEventListener('click', () => this._resetMetricForm());
    document.getElementById('recovery-save-metric-btn')?.addEventListener('click', () => this._saveMetric());

    document.getElementById('page-recovery')?.addEventListener('click', (event) => {
      const editMilestone = event.target.closest('[data-recovery-edit-milestone]');
      if (editMilestone) {
        const milestone = this._milestones().find((item) => String(item.id) === String(editMilestone.getAttribute('data-recovery-edit-milestone')));
        if (!milestone) {
          Toast.error('Milestone not found.');
          return;
        }
        this._fillMilestoneForm(milestone);
        return;
      }

      const deleteMilestone = event.target.closest('[data-recovery-delete-milestone]');
      if (deleteMilestone) {
        const milestoneId = deleteMilestone.getAttribute('data-recovery-delete-milestone');
        const milestone = this._milestones().find((item) => String(item.id) === String(milestoneId));
        if (!milestoneId || !milestone) {
          Toast.error('Milestone not found.');
          return;
        }

        Modal.open({
          title: 'Delete Milestone',
          body: `Do you want to delete "${milestone.title}"?`,
          confirmLabel: 'Delete',
          onConfirm: async () => {
            try {
              const payload = await api.recovery.deleteMilestone(milestoneId);
              this._store?.set('recovery', payload.recovery);
              if (this._editingMilestoneId === milestoneId) this._resetMilestoneForm();
              Toast.success('Milestone deleted.');
            } catch (error) {
              Toast.error(error.message || 'Unable to delete milestone.');
            }
          }
        });
        return;
      }

      const editMetric = event.target.closest('[data-recovery-edit-metric]');
      if (editMetric) {
        const metric = this._metrics().find((item) => String(item.id) === String(editMetric.getAttribute('data-recovery-edit-metric')));
        if (!metric) {
          Toast.error('Metric not found.');
          return;
        }
        this._fillMetricForm(metric);
        return;
      }

      const deleteMetric = event.target.closest('[data-recovery-delete-metric]');
      if (deleteMetric) {
        const metricId = deleteMetric.getAttribute('data-recovery-delete-metric');
        const metric = this._metrics().find((item) => String(item.id) === String(metricId));
        if (!metricId || !metric) {
          Toast.error('Metric not found.');
          return;
        }

        Modal.open({
          title: 'Delete Metric',
          body: `Do you want to delete "${metric.label}"?`,
          confirmLabel: 'Delete',
          onConfirm: async () => {
            try {
              const payload = await api.recovery.deleteMetric(metricId);
              this._store?.set('recovery', payload.recovery);
              if (this._editingMetricId === metricId) this._resetMetricForm();
              Toast.success('Metric deleted.');
            } catch (error) {
              Toast.error(error.message || 'Unable to delete metric.');
            }
          }
        });
      }
    });
  }

  static _toggleForm(id, open) {
    const form = document.getElementById(id);
    if (form) form.style.display = open ? '' : 'none';
  }

  static _startAddMilestone() {
    this._editingMilestoneId = null;
    this._clearMilestoneFields();
    this._updateMilestoneFormMode();
    this._toggleForm('recovery-milestone-form', true);
    document.getElementById('recovery-milestone-title')?.focus();
  }

  static _fillMilestoneForm(milestone) {
    this._editingMilestoneId = milestone.id;
    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    };

    set('recovery-milestone-title', milestone.title || '');
    set('recovery-milestone-date', milestone.targetDate || '');
    set('recovery-milestone-status', normalizeMilestoneStatus(milestone.status));
    set('recovery-milestone-note', milestone.note || '');
    this._updateMilestoneFormMode();
    this._toggleForm('recovery-milestone-form', true);
    document.getElementById('recovery-milestone-title')?.focus();
  }

  static _clearMilestoneFields() {
    ['recovery-milestone-title', 'recovery-milestone-date', 'recovery-milestone-note'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const statusEl = document.getElementById('recovery-milestone-status');
    if (statusEl) statusEl.value = 'Planned';
  }

  static _updateMilestoneFormMode() {
    const titleEl = document.getElementById('recovery-milestone-form-title');
    const saveEl = document.getElementById('recovery-save-milestone-btn');
    if (titleEl) titleEl.textContent = this._editingMilestoneId ? 'Edit Milestone' : 'Add Milestone';
    if (saveEl) saveEl.textContent = this._editingMilestoneId ? 'Update Milestone' : 'Save Milestone';
  }

  static _resetMilestoneForm() {
    this._editingMilestoneId = null;
    this._clearMilestoneFields();
    this._updateMilestoneFormMode();
    this._toggleForm('recovery-milestone-form', false);
  }

  static _saveMilestone() {
    const payload = {
      title: document.getElementById('recovery-milestone-title')?.value.trim() || '',
      targetDate: document.getElementById('recovery-milestone-date')?.value || '',
      status: document.getElementById('recovery-milestone-status')?.value || 'Planned',
      note: document.getElementById('recovery-milestone-note')?.value.trim() || ''
    };

    if (!payload.title) {
      Toast.warning('Milestone title is required.');
      return;
    }

    const action = this._editingMilestoneId
      ? api.recovery.updateMilestone(this._editingMilestoneId, payload)
      : api.recovery.createMilestone(payload);
    const isEditing = Boolean(this._editingMilestoneId);

    action
      .then((response) => {
        this._store?.set('recovery', response.recovery);
        this._resetMilestoneForm();
        Toast.success(isEditing ? 'Milestone updated.' : 'Milestone added.');
      })
      .catch((error) => {
        Toast.error(error.message || 'Unable to save milestone.');
      });
  }

  static _startAddMetric() {
    this._editingMetricId = null;
    this._clearMetricFields();
    this._updateMetricFormMode();
    this._toggleForm('recovery-metric-form', true);
    document.getElementById('recovery-metric-label')?.focus();
  }

  static _fillMetricForm(metric) {
    this._editingMetricId = metric.id;
    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    };

    set('recovery-metric-label', metric.label || '');
    set('recovery-metric-value', String(clampPercent(metric.value)));
    set('recovery-metric-note', metric.note || '');
    this._updateMetricFormMode();
    this._toggleForm('recovery-metric-form', true);
    document.getElementById('recovery-metric-label')?.focus();
  }

  static _clearMetricFields() {
    ['recovery-metric-label', 'recovery-metric-value', 'recovery-metric-note'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  }

  static _metricColorByIndex(index = 0) {
    return COLOR_OPTIONS[index % COLOR_OPTIONS.length];
  }

  static _updateMetricFormMode() {
    const titleEl = document.getElementById('recovery-metric-form-title');
    const saveEl = document.getElementById('recovery-save-metric-btn');
    if (titleEl) titleEl.textContent = this._editingMetricId ? 'Edit Metric' : 'Add Metric';
    if (saveEl) saveEl.textContent = this._editingMetricId ? 'Update Metric' : 'Save Metric';
  }

  static _resetMetricForm() {
    this._editingMetricId = null;
    this._clearMetricFields();
    this._updateMetricFormMode();
    this._toggleForm('recovery-metric-form', false);
  }

  static _saveMetric() {
    const payload = {
      label: document.getElementById('recovery-metric-label')?.value.trim() || '',
      value: document.getElementById('recovery-metric-value')?.value || '0',
      note: document.getElementById('recovery-metric-note')?.value.trim() || ''
    };

    if (!payload.label) {
      Toast.warning('Metric label is required.');
      return;
    }

    const action = this._editingMetricId
      ? api.recovery.updateMetric(this._editingMetricId, payload)
      : api.recovery.createMetric(payload);
    const isEditing = Boolean(this._editingMetricId);

    action
      .then((response) => {
        this._store?.set('recovery', response.recovery);
        this._resetMetricForm();
        Toast.success(isEditing ? 'Metric updated.' : 'Metric added.');
      })
      .catch((error) => {
        Toast.error(error.message || 'Unable to save metric.');
      });
  }
}

