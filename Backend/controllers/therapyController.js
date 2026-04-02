const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { formatLocalDate } = require('../utils/dateTime');

const AVATAR_TONES = ['rose', 'blue', 'violet', 'teal', 'amber'];

function buildInitials(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DR';
}

function formatSessionDateLabel(date) {
  return formatLocalDate(date, {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  });
}

function formatSessionTimeLabel(time24) {
  const parts = String(time24 || '').split(':');
  if (parts.length < 2) {
    return '09:00 AM';
  }

  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${meridiem}`;
}

function getTherapy(_req, res) {
  sendOk(res, { therapy: readJson('therapy') });
}

function createDoctor(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    const specialization = String(req.body.specialization || '').trim();
    const qualification = String(req.body.qualification || '').trim();
    const notes = String(req.body.notes || '').trim();

    if (!name || !specialization || !qualification) {
      throw new AppError('Doctor name, specialization, and qualification are required.');
    }

    const therapy = readJson('therapy');
    const doctor = {
      id: `doctor-${Date.now()}`,
      name,
      specialization,
      qualification,
      notes,
      initials: String(req.body.initials || buildInitials(name)).trim().slice(0, 3).toUpperCase(),
      tone: AVATAR_TONES[(therapy.doctors || []).length % AVATAR_TONES.length]
    };

    therapy.doctors = [doctor, ...(therapy.doctors || [])];
    writeJson('therapy', therapy);
    sendOk(res, { doctor, therapy }, 201);
  } catch (error) {
    next(error);
  }
}

function bookDoctor(req, res, next) {
  try {
    const therapy = readJson('therapy');
    const doctor = (therapy.doctors || []).find((entry) => String(entry.id) === String(req.params.id));

    if (!doctor) {
      throw new AppError('Doctor not found.', 404);
    }

    const timeSlots = ['09:30', '11:00', '14:30', '16:00'];
    const sessionCount = (therapy.sessions || []).length + 1;
    const date = new Date();
    date.setDate(date.getDate() + sessionCount);
    const rawTime = timeSlots[sessionCount % timeSlots.length];
    const session = {
      id: `session-${Date.now()}`,
      title: doctor.specialization || 'Therapy Consultation',
      doctor: doctor.name,
      dateLabel: formatSessionDateLabel(date),
      timeLabel: formatSessionTimeLabel(rawTime),
      durationLabel: doctor.specialization.toLowerCase().includes('physio') ? '45 min' : '30 min',
      goals: `Booked from Doctor Info. ${doctor.qualification}`,
      status: 'Pending',
      note: ''
    };

    therapy.sessions = [session, ...(therapy.sessions || [])];
    writeJson('therapy', therapy);
    sendOk(res, { session, therapy }, 201);
  } catch (error) {
    next(error);
  }
}

function updateSessionField(req, res, next, updater) {
  try {
    const therapy = readJson('therapy');
    let updatedSession = null;

    therapy.sessions = (therapy.sessions || []).map((session) => {
      if (String(session.id) !== String(req.params.id)) {
        return session;
      }

      updatedSession = updater(session);
      return updatedSession;
    });

    if (!updatedSession) {
      throw new AppError('Session not found.', 404);
    }

    writeJson('therapy', therapy);
    sendOk(res, { session: updatedSession, therapy });
  } catch (error) {
    next(error);
  }
}

function confirmSession(req, res, next) {
  updateSessionField(req, res, next, (session) => ({
    ...session,
    status: 'Confirmed'
  }));
}

function updateSessionNotes(req, res, next) {
  updateSessionField(req, res, next, (session) => ({
    ...session,
    note: String(req.body.note || '').trim()
  }));
}

function rescheduleSession(req, res, next) {
  const dateValue = String(req.body.date || '').trim();
  const timeValue = String(req.body.time || '').trim();

  if (!dateValue || !timeValue) {
    return next(new AppError('Date and time are required.'));
  }

  updateSessionField(req, res, next, (session) => {
    const date = new Date(`${dateValue}T00:00:00`);
    return {
      ...session,
      dateLabel: formatSessionDateLabel(date),
      timeLabel: formatSessionTimeLabel(timeValue),
      status: 'Pending'
    };
  });
}

function deleteSession(req, res, next) {
  try {
    const therapy = readJson('therapy');
    const nextSessions = (therapy.sessions || []).filter((session) => String(session.id) !== String(req.params.id));

    if (nextSessions.length === (therapy.sessions || []).length) {
      throw new AppError('Session not found.', 404);
    }

    therapy.sessions = nextSessions;
    writeJson('therapy', therapy);
    sendOk(res, { therapy });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTherapy,
  createDoctor,
  bookDoctor,
  confirmSession,
  updateSessionNotes,
  rescheduleSession,
  deleteSession
};
