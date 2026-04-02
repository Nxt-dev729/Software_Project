const API_BASE =
  window.location.protocol === 'file:'
    ? 'http://'
    : `${window.location.origin}/api`;

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || 'Request failed.');
  }

  return payload;
}

function shouldRetryRoute(error) {
  return /route not found/i.test(String(error?.message || ''));
}

async function requestWithFallback(builders = []) {
  let lastError = null;

  for (const build of builders) {
    try {
      return await build();
    } catch (error) {
      lastError = error;
      if (!shouldRetryRoute(error)) {
        throw error;
      }
    }
  }

  throw lastError || new Error('Request failed.');
}

export const api = {
  auth: {
    checkUser: (identifier) => request(`/auth/check-user?identifier=${encodeURIComponent(identifier)}`),
    session: () => request('/auth/session'),
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    signup: (body) => request('/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
    logout: () => request('/auth/logout', { method: 'POST', body: JSON.stringify({}) }),
    googleUrl: () => `${API_BASE.replace(/\/api$/, '')}/auth/google`
  },
  bootstrap: () => request('/bootstrap'),
  dashboard: () => request('/dashboard'),
  achievements: () => request('/achievements'),
  recovery: {
    get: () => request('/recovery'),
    createMilestone: (body) => request('/recovery/milestones', { method: 'POST', body: JSON.stringify(body) }),
    updateMilestone: (id, body) => request(`/recovery/milestones/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteMilestone: (id) => request(`/recovery/milestones/${id}`, { method: 'DELETE' }),
    createMetric: (body) => request('/recovery/metrics', { method: 'POST', body: JSON.stringify(body) }),
    updateMetric: (id, body) => request(`/recovery/metrics/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteMetric: (id) => request(`/recovery/metrics/${id}`, { method: 'DELETE' })
  },
  settings: {
    get: () => request('/settings'),
    updateProfile: (body) => request('/settings/profile', { method: 'PATCH', body: JSON.stringify(body) }),
    updateNotifications: (body) => request('/settings/notifications', { method: 'PATCH', body: JSON.stringify(body) })
  },
  habits: {
    get: () => request('/habits'),
    create: (body) => request('/habits', { method: 'POST', body: JSON.stringify(body) }),
    toggle: (id) => request(`/habits/${id}/toggle`, { method: 'PATCH', body: JSON.stringify({}) }),
    delete: (id) => request(`/habits/${id}`, { method: 'DELETE' })
  },
  physio: {
    get: () => request('/physio'),
    createExercise: (body) => request('/physio/exercises', { method: 'POST', body: JSON.stringify(body) }),
    deleteExercise: (id) => request(`/physio/exercises/${id}`, { method: 'DELETE' }),
    toggleExercise: (id, done) =>
      request(`/physio/exercises/${id}/toggle`, { method: 'PATCH', body: JSON.stringify({ done }) })
  },
  learning: {
    get: () => request('/learning'),
    createCourse: (body) => request('/learning/courses', { method: 'POST', body: JSON.stringify(body) }),
    updateCourse: (id, body) => request(`/learning/courses/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteCourse: (id) => request(`/learning/courses/${id}`, { method: 'DELETE' }),
    createAssignment: (body) => request('/learning/assignments', { method: 'POST', body: JSON.stringify(body) }),
    deleteAssignment: (id) => request(`/learning/assignments/${id}`, { method: 'DELETE' }),
    toggleAssignment: (id, completed) =>
      request(`/learning/assignments/${id}/toggle`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
    clearAssignmentActivity: () => request('/learning/assignment-activity', { method: 'DELETE' }),
    createStudyLog: (body) => request('/learning/study-log', { method: 'POST', body: JSON.stringify(body) }),
    clearStudyLog: () => request('/learning/study-log', { method: 'DELETE' })
  },
  medical: {
    get: () => request('/medical'),
    createRecord: (body) => request('/medical/records', { method: 'POST', body: JSON.stringify(body) }),
    updateRecord: (id, body) => requestWithFallback([
      () => request(`/medical/records/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
      () => request(`/medical/records/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
      () => request(`/medical/records/${id}/update`, { method: 'POST', body: JSON.stringify(body) })
    ]),
    deleteRecord: (id) => requestWithFallback([
      () => request(`/medical/records/${id}`, { method: 'DELETE' }),
      () => request(`/medical/records/${id}/delete`, { method: 'POST', body: JSON.stringify({}) })
    ]),
    createInfo: (body) => request('/medical/info', { method: 'POST', body: JSON.stringify(body) }),
    updateInfo: (id, body) => request(`/medical/info/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteInfo: (id) => request(`/medical/info/${id}`, { method: 'DELETE' })
  },
  therapy: {
    get: () => request('/therapy'),
    createDoctor: (body) => request('/therapy/doctors', { method: 'POST', body: JSON.stringify(body) }),
    bookDoctor: (id) => request(`/therapy/doctors/${id}/book`, { method: 'POST', body: JSON.stringify({}) }),
    confirmSession: (id) => request(`/therapy/sessions/${id}/confirm`, { method: 'PATCH', body: JSON.stringify({}) }),
    saveNote: (id, note) => request(`/therapy/sessions/${id}/notes`, { method: 'PATCH', body: JSON.stringify({ note }) }),
    rescheduleSession: (id, date, time) =>
      request(`/therapy/sessions/${id}/reschedule`, { method: 'PATCH', body: JSON.stringify({ date, time }) }),
    deleteSession: (id) => request(`/therapy/sessions/${id}`, { method: 'DELETE' })
  },
  feedback: {
    get: () => request('/feedback'),
    submit: (body) => request('/feedback', { method: 'POST', body: JSON.stringify(body) }),
    delete: (id) => request(`/feedback/${id}`, { method: 'DELETE' })
  }
};
