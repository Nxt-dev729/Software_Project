import { Toast } from '../../utilities/toast.js';
import { debounce } from '../../scripts/helpers/dom.js';
import { api } from '../../services/api.js';

export class MedicalPage {
  static _store = null;
  static _bound = false;
  static _subscribed = false;
  static _query = '';
  static _editingRecordId = null;

  static init(store) {
    this._store = store;
    this._renderFiltered();

    if (!this._bound) {
      this._bindUi();
      this._bound = true;
    }

    if (!this._subscribed) {
      store.subscribe('medicalRecords', () => this._renderFiltered());
      this._subscribed = true;
    }
  }

  static _bindUi() {
    document.getElementById('rec-search')?.addEventListener(
      'input',
      debounce((event) => {
        this._query = String(event?.target?.value || '').toLowerCase();
        this._renderFiltered();
      }, 250)
    );

    document.getElementById('open-rec-form')?.addEventListener('click', () => {
      this._startAdd();
    });

    document.getElementById('close-rec-form')?.addEventListener('click', () => {
      this._cancelEdit();
    });

    document.getElementById('save-rec-btn')?.addEventListener('click', () => {
      const payload = {
        name: document.getElementById('rf-name')?.value.trim() || '',
        type: document.getElementById('rf-type')?.value || 'pdf',
        date: document.getElementById('rf-date')?.value || '',
        googleDriveLink: document.getElementById('rf-drive-link')?.value.trim() || ''
      };

      if (!payload.name) {
        Toast.warning('Document name required.');
        return;
      }

      if (!payload.googleDriveLink) {
        Toast.warning('Google Drive link required.');
        return;
      }

      if (!this._isGoogleDriveLink(payload.googleDriveLink)) {
        Toast.warning('Please enter a valid Google Drive link.');
        return;
      }

      const action = this._editingRecordId
        ? api.medical.updateRecord(this._editingRecordId, payload)
        : api.medical.createRecord(payload);
      const isEditing = Boolean(this._editingRecordId);

      action
        .then((payload) => {
          this._store.set('medicalRecords', payload.medicalRecords);
          this._cancelEdit();
          Toast.success(isEditing ? 'Record updated.' : 'Record added.');
        })
        .catch((error) => {
          Toast.error(error.message || 'Unable to save record.');
        });
    });

    document.getElementById('rec-wrap')?.addEventListener('click', (event) => {
      const editButton = event.target.closest('[data-record-edit]');
      const deleteButton = event.target.closest('[data-record-delete]');
      const linkButton = event.target.closest('[data-record-link]');

      if (linkButton) {
        const href = linkButton.getAttribute('data-record-link');
        if (href) {
          window.open(href, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      if (editButton) {
        const recordId = editButton.getAttribute('data-record-edit');
        const record = this._recordById(recordId);
        if (!record) {
          Toast.error('Medical record not found.');
          return;
        }

        this._editingRecordId = record.id;
        this._fillForm(record);
        this._updateFormHeading();
        this._setFormOpen(true);
        document.getElementById('rf-name')?.focus();
        return;
      }

      if (deleteButton) {
        const recordId = deleteButton.getAttribute('data-record-delete');
        if (!recordId) {
          return;
        }

        api.medical.deleteRecord(recordId)
          .then((payload) => {
            this._store.set('medicalRecords', payload.medicalRecords);
            if (this._editingRecordId === recordId) {
              this._cancelEdit();
            }
            Toast.success('Record deleted.');
          })
          .catch((error) => {
            Toast.error(error.message || 'Unable to delete record.');
          });
      }
    });
  }

  static _setFormOpen(open) {
    const form = document.getElementById('rec-form');
    if (form) {
      form.style.display = open ? '' : 'none';
    }
  }

  static _fillForm(record) {
    const name = document.getElementById('rf-name');
    const type = document.getElementById('rf-type');
    const date = document.getElementById('rf-date');
    const driveLink = document.getElementById('rf-drive-link');
    if (name) name.value = record?.name || '';
    if (type) type.value = record?.type || 'pdf';
    if (date) date.value = record?.date || '';
    if (driveLink) driveLink.value = record?.googleDriveLink || '';
  }

  static _clearForm() {
    const name = document.getElementById('rf-name');
    const type = document.getElementById('rf-type');
    const date = document.getElementById('rf-date');
    const driveLink = document.getElementById('rf-drive-link');
    if (name) name.value = '';
    if (type && type.options.length) type.selectedIndex = 0;
    if (date) date.value = '';
    if (driveLink) driveLink.value = '';
  }

  static _updateFormHeading() {
    const title = document.getElementById('rec-form-title');
    const button = document.getElementById('save-rec-btn');
    if (title) {
      title.textContent = this._editingRecordId ? 'Edit Record' : 'Upload New Record';
    }
    if (button) {
      button.textContent = this._editingRecordId ? 'Update' : 'Save';
    }
  }

  static _startAdd() {
    this._editingRecordId = null;
    this._clearForm();
    this._updateFormHeading();
    this._setFormOpen(true);
    document.getElementById('rf-name')?.focus();
  }

  static _cancelEdit() {
    this._editingRecordId = null;
    this._clearForm();
    this._updateFormHeading();
    this._setFormOpen(false);
  }

  static _recordById(recordId) {
    const records = this._store?.get('medicalRecords') || [];
    return records.find((record) => String(record.id) === String(recordId)) || null;
  }

  static _renderFiltered() {
    const records = this._store?.get('medicalRecords') || [];
    const filtered = records.filter((record) =>
      String(record?.name || '').toLowerCase().includes(this._query)
    );
    this._render(filtered);
  }

  static _render(records) {
    const wrap = document.getElementById('rec-wrap');
    if (!wrap) {
      return;
    }

    if (!records?.length) {
      wrap.innerHTML =
        '<div style="text-align:center;padding:40px;color:var(--txt3);font-size:13px">No records found.</div>';
      return;
    }

    wrap.innerHTML = records.map((record) => this._renderRow(record)).join('');
  }

  static _renderRow(record) {
    const type = this._recordType(record?.type);
    const badgeText = this._recordTypeLabel(type);
    const badgeBackground = this._recordBadgeBackground(type);
    const name = this._escape(this._recordName(record?.name));
    const date = this._escape(this._date(record?.date));
    const link = this._escape(String(record?.googleDriveLink || ''));

    return `
      <div style="display:flex;align-items:center;gap:14px;padding:14px 20px;background:var(--surface);border:1px solid var(--border);border-radius:12px;margin-bottom:10px;flex-wrap:wrap">
        <div style="width:38px;height:38px;border-radius:10px;background:${badgeBackground};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;color:var(--txt1)">${badgeText}</div>
        <div style="flex:1">
          <div style="font-size:13px;font-weight:500;color:var(--txt1)">${name}</div>
          <div style="font-size:11px;color:var(--txt3);margin-top:2px">${badgeText} | ${date}</div>
          <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm" type="button" data-record-link="${link}">Open Link</button>
            <button class="btn btn-outline btn-sm" type="button" data-record-edit="${this._escape(String(record?.id || ''))}">Edit</button>
            <button class="btn btn-outline btn-sm" type="button" data-record-delete="${this._escape(String(record?.id || ''))}">Delete</button>
          </div>
        </div>
        <span class="badge" style="background:${badgeBackground};color:var(--txt1)">${badgeText}</span>
      </div>
    `;
  }

  static _date(value) {
    const text = String(value || '').trim();
    return text || '-';
  }

  static _recordName(value) {
    const text = String(value || '').trim();
    return text || 'Untitled Document';
  }

  static _recordType(value) {
    const type = String(value || '').toLowerCase();
    if (type === 'pdf' || type === 'img' || type === 'doc') return type;
    return 'file';
  }

  static _recordTypeLabel(type) {
    if (type === 'img') return 'IMG';
    if (type === 'doc') return 'DOC';
    if (type === 'pdf') return 'PDF';
    return 'FILE';
  }

  static _recordBadgeBackground(type) {
    if (type === 'img') return 'rgba(52, 168, 83, 0.5)';
    if (type === 'doc') return 'rgba(124, 92, 191, 0.5)';
    if (type === 'pdf') return 'rgba(224, 84, 112, 0.5)';
    return 'rgba(58, 79, 96, 0.18)';
  }

  static _isGoogleDriveLink(value) {
    try {
      const url = new URL(String(value || '').trim());
      return ['drive.google.com', 'docs.google.com'].includes(url.hostname);
    } catch (_error) {
      return false;
    }
  }

  static _escape(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
