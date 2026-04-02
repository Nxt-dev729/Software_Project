const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { getLocalTimestamp } = require('../utils/dateTime');

function normalizeStatus(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'active') return 'Active';
  if (raw === 'in progress' || raw === 'inprogress') return 'In Progress';
  if (raw === 'near complete' || raw === 'nearcomplete') return 'Near Complete';
  if (raw === 'completed' || raw === 'complete') return 'Completed';
  return 'Active';
}

function clampPercent(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 4);
  }

  if (typeof tags === 'string') {
    return tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 4);
  }

  return [];
}

function buildCourseIcon(code, title) {
  const fromCode = String(code || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 2);

  if (fromCode) return fromCode;

  const initials = String(title || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return initials || 'C';
}

function sanitizeCourseInput(body = {}, existingCourse = {}) {
  const code = String(body.code ?? existingCourse.code ?? '').trim().toUpperCase();
  const title = String(body.title ?? existingCourse.title ?? '').trim();
  const professor = String(body.professor ?? existingCourse.professor ?? 'TBA').trim() || 'TBA';
  const credits = Math.max(0, Number(body.credits ?? existingCourse.credits ?? 0) || 0);
  const year = String(body.year ?? existingCourse.year ?? 'B.Tech').trim() || 'B.Tech';
  const status = normalizeStatus(body.status ?? existingCourse.status);
  const rawProgress = clampPercent(body.progress ?? existingCourse.progress ?? 0, 0);
  const progress = status === 'Completed' ? 100 : (status === 'Near Complete' ? Math.max(rawProgress, 75) : rawProgress);
  const grade = status === 'Completed'
    ? String(body.grade ?? existingCourse.grade ?? 'A+').trim().toUpperCase()
    : 'NA';
  const attendance = status === 'Completed'
    ? clampPercent(body.attendance ?? existingCourse.attendance ?? 0, 0)
    : 0;
  const tags = normalizeTags(body.tags ?? existingCourse.tags ?? []);
  const icon = String(body.icon ?? existingCourse.icon ?? buildCourseIcon(code, title)).trim().toUpperCase().slice(0, 2)
    || buildCourseIcon(code, title);

  return {
    code,
    title,
    professor,
    credits,
    year,
    progress,
    grade,
    attendance,
    status,
    tags,
    icon
  };
}

function getLearning(_req, res) {
  const learning = readJson('learning');
  sendOk(res, learning);
}

function appendAssignmentActivity(learning, message) {
  learning.assignmentActivity = [
    {
      id: `act-${Date.now()}`,
      message,
      at: getLocalTimestamp()
    },
    ...(learning.assignmentActivity || [])
  ].slice(0, 20);
}

function createCourse(req, res, next) {
  try {
    const courseInput = sanitizeCourseInput(req.body);
    const { code, title } = courseInput;

    if (!code || !title) {
      throw new AppError('Course code and title are required.');
    }

    const learning = readJson('learning');
    const course = {
      id: req.body.id || `course-${Date.now()}`,
      ...courseInput
    };

    learning.courses = [...(learning.courses || []), course];
    writeJson('learning', learning);

    sendOk(res, { course, courses: learning.courses }, 201);
  } catch (error) {
    next(error);
  }
}

function updateCourse(req, res, next) {
  try {
    const learning = readJson('learning');
    let updatedCourse = null;

    learning.courses = (learning.courses || []).map((course) => {
      if (String(course.id) !== String(req.params.id)) {
        return course;
      }

      const sanitized = sanitizeCourseInput(req.body, course);

      updatedCourse = {
        ...course,
        ...sanitized,
        id: course.id
      };
      return updatedCourse;
    });

    if (!updatedCourse) {
      throw new AppError('Course not found.', 404);
    }

    writeJson('learning', learning);
    sendOk(res, { course: updatedCourse, courses: learning.courses });
  } catch (error) {
    next(error);
  }
}

function deleteCourse(req, res, next) {
  try {
    const learning = readJson('learning');
    const nextCourses = (learning.courses || []).filter((course) => String(course.id) !== String(req.params.id));

    if (nextCourses.length === (learning.courses || []).length) {
      throw new AppError('Course not found.', 404);
    }

    learning.courses = nextCourses;
    writeJson('learning', learning);
    sendOk(res, { courses: learning.courses });
  } catch (error) {
    next(error);
  }
}

function createAssignment(req, res, next) {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) {
      throw new AppError('Assignment title is required.');
    }

    const learning = readJson('learning');
    const assignment = {
      id: req.body.id || `asg-${Date.now()}`,
      title,
      courseCode: String(req.body.courseCode || 'GEN0000').trim().toUpperCase(),
      dueDate: String(req.body.dueDate || '').trim(),
      completed: false,
      createdAt: getLocalTimestamp(),
      completedAt: null
    };

    learning.assignments = [assignment, ...(learning.assignments || [])];
    appendAssignmentActivity(learning, `Added assignment: ${assignment.title}`);

    writeJson('learning', learning);
    sendOk(res, {
      assignment,
      assignments: learning.assignments,
      assignmentActivity: learning.assignmentActivity
    }, 201);
  } catch (error) {
    next(error);
  }
}

function toggleAssignment(req, res, next) {
  try {
    const learning = readJson('learning');
    let updatedAssignment = null;
    const completed = Boolean(req.body.completed);

    learning.assignments = (learning.assignments || []).map((assignment) => {
      if (String(assignment.id) !== String(req.params.id)) {
        return assignment;
      }

      updatedAssignment = {
        ...assignment,
        completed,
        completedAt: completed ? getLocalTimestamp() : null
      };
      return updatedAssignment;
    });

    if (!updatedAssignment) {
      throw new AppError('Assignment not found.', 404);
    }

    appendAssignmentActivity(learning, `${completed ? 'Completed' : 'Reopened'} assignment: ${updatedAssignment.title}`);

    writeJson('learning', learning);
    sendOk(res, {
      assignment: updatedAssignment,
      assignments: learning.assignments,
      assignmentActivity: learning.assignmentActivity
    });
  } catch (error) {
    next(error);
  }
}

function deleteAssignment(req, res, next) {
  try {
    const learning = readJson('learning');
    const existingAssignment = (learning.assignments || []).find((assignment) => String(assignment.id) === String(req.params.id));

    if (!existingAssignment) {
      throw new AppError('Assignment not found.', 404);
    }

    learning.assignments = (learning.assignments || []).filter((assignment) => String(assignment.id) !== String(req.params.id));
    appendAssignmentActivity(learning, `Deleted assignment: ${existingAssignment.title}`);

    writeJson('learning', learning);
    sendOk(res, {
      assignments: learning.assignments,
      assignmentActivity: learning.assignmentActivity
    });
  } catch (error) {
    next(error);
  }
}

function clearAssignmentActivity(_req, res, next) {
  try {
    const learning = readJson('learning');
    learning.assignmentActivity = [];
    writeJson('learning', learning);
    sendOk(res, { assignmentActivity: learning.assignmentActivity });
  } catch (error) {
    next(error);
  }
}

function createStudyLog(req, res, next) {
  try {
    const label = String(req.body.label || '').trim();
    if (!label) {
      throw new AppError('Study log label is required.');
    }

    const learning = readJson('learning');
    const studyEntry = {
      id: `study-${Date.now()}`,
      label,
      at: getLocalTimestamp()
    };

    learning.studyLog = [studyEntry, ...(learning.studyLog || [])].slice(0, 30);
    writeJson('learning', learning);
    sendOk(res, { studyLog: learning.studyLog }, 201);
  } catch (error) {
    next(error);
  }
}

function clearStudyLog(_req, res, next) {
  try {
    const learning = readJson('learning');
    learning.studyLog = [];
    writeJson('learning', learning);
    sendOk(res, { studyLog: learning.studyLog });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLearning,
  createCourse,
  updateCourse,
  deleteCourse,
  createAssignment,
  toggleAssignment,
  deleteAssignment,
  clearAssignmentActivity,
  createStudyLog,
  clearStudyLog
};
