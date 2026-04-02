import { Toast } from '../../utilities/toast.js';
import { api } from '../../services/api.js';

export class FeedbackPage {
  static _store = null;
  static _isBound = false;
  static _subscribed = false;

  static init(store) {
    this._store = store;
    this._syncUi(this._state());
    this._renderHistory(this._state().submissions);

    if (!this._isBound) {
      this._bindStars();
      this._bindCats();
      this._bindTypes();
      this._bindAnonymous();
      this._bindSubmit();
      this._bindDelete();
      this._isBound = true;
    }

    if (!this._subscribed) {
      this._store.subscribe('feedback', (feedback) => {
        const state = this._normalizeState(feedback);
        this._syncUi(state);
        this._renderHistory(state.submissions);
      });
      this._subscribed = true;
    }
  }

  static _state() {
    return this._normalizeState(this._store?.get('feedback'));
  }

  static _normalizeState(feedback = {}) {
    const rating = Number.parseInt(feedback.rating, 10);
    return {
      rating: Number.isFinite(rating) ? Math.min(Math.max(rating, 0), 5) : 0,
      category: feedback.category || 'general',
      type: feedback.type || 'positive',
      anonymous: Boolean(feedback.anonymous),
      submissions: Array.isArray(feedback.submissions) ? feedback.submissions : []
    };
  }

  static _setState(nextState) {
    this._store?.set('feedback', this._normalizeState(nextState));
  }

  static _bindStars() {
    document.querySelectorAll('.star-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rating = Number.parseInt(btn.dataset.v, 10) || 0;
        this._setState({ ...this._state(), rating });
      });
    });
  }

  static _bindCats() {
    document.querySelectorAll('.fb-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const category = btn.dataset.cat || 'general';
        this._setState({ ...this._state(), category });
      });
    });
  }

  static _bindTypes() {
    document.querySelectorAll('.fb-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.type || 'positive';
        this._setState({ ...this._state(), type });
      });
    });
  }

  static _bindAnonymous() {
    document.getElementById('fb-anon')?.addEventListener('click', () => {
      this._setState({ ...this._state(), anonymous: !this._state().anonymous });
    });
  }

  static _bindSubmit() {
    document.getElementById('submit-fb-btn')?.addEventListener('click', () => {
      const title = document.getElementById('fb-title')?.value.trim();
      const msg = document.getElementById('fb-msg')?.value.trim();
      const state = this._state();

      if (!title || !msg) {
        Toast.warning('Please fill in all fields.');
        return;
      }

      if (!state.rating) {
        Toast.warning('Please select a rating.');
        return;
      }

      api.feedback.submit({
        title,
        msg,
        rating: state.rating,
        cat: state.category,
        type: state.type,
        anon: state.anonymous
      }).then((payload) => {
        this._setState(payload.feedback);
        document.getElementById('fb-title').value = '';
        document.getElementById('fb-msg').value = '';
        Toast.success('Feedback submitted.');
      }).catch((error) => {
        Toast.error(error.message || 'Unable to submit feedback.');
      });
    });
  }

  static _bindDelete() {
    document.getElementById('fb-history')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-feedback-delete]');
      if (!button) {
        return;
      }

      const id = button.getAttribute('data-feedback-delete');
      if (!id) {
        return;
      }

      api.feedback.delete(id)
        .then((payload) => {
          this._setState(payload.feedback);
          Toast.info('Feedback entry removed.');
        })
        .catch((error) => {
          Toast.error(error.message || 'Unable to remove feedback.');
        });
    });
  }

  static _syncUi(state) {
    this._applyRatingUi(state.rating);
    this._setActive('.fb-cat-btn', 'cat', state.category);
    this._setActive('.fb-type-btn', 'type', state.type);

    const anon = document.getElementById('fb-anon');
    if (anon) {
      anon.classList.toggle('on', state.anonymous);
      anon.setAttribute('aria-pressed', state.anonymous ? 'true' : 'false');
    }
  }

  static _applyRatingUi(rating) {
    document.querySelectorAll('.star-btn').forEach((button) => {
      const value = Number.parseInt(button.dataset.v, 10) || 0;
      button.style.transform = value <= rating ? 'scale(1.05)' : 'scale(1)';
      button.style.filter = value <= rating ? 'saturate(1.1)' : 'grayscale(0.15)';
      button.setAttribute('aria-pressed', value === rating ? 'true' : 'false');
    });

    const msg = document.getElementById('star-msg');
    if (!msg) {
      return;
    }

    msg.textContent = rating ? `${rating}/5 selected` : 'Tap a star to rate';
  }

  static _setActive(selector, datasetKey, activeValue) {
    document.querySelectorAll(selector).forEach((button) => {
      const value = button.dataset[datasetKey];
      const active = value === activeValue;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  static _renderHistory(submissions) {
    const wrap = document.getElementById('fb-history');
    if (!wrap) {
      return;
    }

    if (!submissions.length) {
      wrap.innerHTML = '<div style="padding:18px;color:var(--txt3);font-size:13px">No feedback submitted yet.</div>';
      return;
    }

    wrap.innerHTML = submissions.map((submission) => `
      <article style="padding:16px 20px;border-top:1px solid var(--border)">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
          <div>
            <div style="font-size:13px;font-weight:600;color:var(--txt1)">${this._escape(submission.title || 'Untitled feedback')}</div>
            <div style="font-size:11px;color:var(--txt3);margin-top:3px">${this._escape(submission.date || '')} | ${this._escape(submission.cat || 'general')} | ${this._escape(submission.type || 'positive')}</div>
          </div>
          <button class="btn btn-outline btn-sm" type="button" data-feedback-delete="${this._escape(submission.id)}">Delete</button>
        </div>
        <div style="margin-top:10px;font-size:13px;color:var(--txt2);line-height:1.5">${this._escape(submission.msg || '')}</div>
      </article>
    `).join('');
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
