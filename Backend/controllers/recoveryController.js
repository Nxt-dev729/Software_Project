const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');

const METRIC_COLORS = ['rose', 'violet', 'gold', 'emerald', 'teal'];

function normalizeMilestoneStatus(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'completed' || raw === 'done') return 'Completed';
  if (raw === 'in progress' || raw === 'inprogress' || raw === 'active') return 'In Progress';
  if (raw === 'planned' || raw === 'future') return 'Planned';
  return 'Planned';
}

function normalizeMetricColor(value) {
  const color = String(value || '').trim().toLowerCase();
  return METRIC_COLORS.includes(color) ? color : 'teal';
}

function clampPercent(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeRecovery(recovery = {}) {
  return {
    milestones: Array.isArray(recovery.milestones) ? recovery.milestones : [],
    metrics: Array.isArray(recovery.metrics) ? recovery.metrics : []
  };
}

function sanitizeMilestoneInput(body = {}, existing = {}) {
  const title = String(body.title ?? existing.title ?? '').trim();
  const targetDate = String(body.targetDate ?? existing.targetDate ?? '').trim();
  const note = String(body.note ?? existing.note ?? '').trim();
  const status = normalizeMilestoneStatus(body.status ?? existing.status);

  if (!title) {
    throw new AppError('Milestone title is required.');
  }

  return {
    title,
    targetDate,
    status,
    note
  };
}

function sanitizeMetricInput(body = {}, existing = {}) {
  const label = String(body.label ?? existing.label ?? '').trim();
  const note = String(body.note ?? existing.note ?? '').trim();
  const value = clampPercent(body.value ?? existing.value ?? 0, 0);
  const color = normalizeMetricColor(body.color ?? existing.color);

  if (!label) {
    throw new AppError('Metric label is required.');
  }

  return {
    label,
    value,
    color,
    note
  };
}

function getRecovery(_req, res) {
  sendOk(res, { recovery: normalizeRecovery(readJson('recovery')) });
}

function createMilestone(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    const milestone = {
      id: `recovery-ms-${Date.now()}`,
      ...sanitizeMilestoneInput(req.body)
    };

    recovery.milestones = [...(recovery.milestones || []), milestone];
    writeJson('recovery', recovery);

    sendOk(res, { milestone, recovery }, 201);
  } catch (error) {
    next(error);
  }
}

function updateMilestone(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    let updatedMilestone = null;

    recovery.milestones = (recovery.milestones || []).map((milestone) => {
      if (String(milestone.id) !== String(req.params.id)) {
        return milestone;
      }

      updatedMilestone = {
        ...milestone,
        ...sanitizeMilestoneInput(req.body, milestone),
        id: milestone.id
      };

      return updatedMilestone;
    });

    if (!updatedMilestone) {
      throw new AppError('Milestone not found.', 404);
    }

    writeJson('recovery', recovery);
    sendOk(res, { milestone: updatedMilestone, recovery });
  } catch (error) {
    next(error);
  }
}

function deleteMilestone(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    const nextMilestones = (recovery.milestones || []).filter((milestone) => String(milestone.id) !== String(req.params.id));

    if (nextMilestones.length === (recovery.milestones || []).length) {
      throw new AppError('Milestone not found.', 404);
    }

    recovery.milestones = nextMilestones;
    writeJson('recovery', recovery);
    sendOk(res, { recovery });
  } catch (error) {
    next(error);
  }
}

function createMetric(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    const metric = {
      id: `recovery-mt-${Date.now()}`,
      ...sanitizeMetricInput({
        ...req.body,
        color: METRIC_COLORS[(recovery.metrics || []).length % METRIC_COLORS.length]
      })
    };

    recovery.metrics = [...(recovery.metrics || []), metric];
    writeJson('recovery', recovery);

    sendOk(res, { metric, recovery }, 201);
  } catch (error) {
    next(error);
  }
}

function updateMetric(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    let updatedMetric = null;

    recovery.metrics = (recovery.metrics || []).map((metric) => {
      if (String(metric.id) !== String(req.params.id)) {
        return metric;
      }

      updatedMetric = {
        ...metric,
        ...sanitizeMetricInput(req.body, metric),
        id: metric.id
      };

      return updatedMetric;
    });

    if (!updatedMetric) {
      throw new AppError('Metric not found.', 404);
    }

    writeJson('recovery', recovery);
    sendOk(res, { metric: updatedMetric, recovery });
  } catch (error) {
    next(error);
  }
}

function deleteMetric(req, res, next) {
  try {
    const recovery = normalizeRecovery(readJson('recovery'));
    const nextMetrics = (recovery.metrics || []).filter((metric) => String(metric.id) !== String(req.params.id));

    if (nextMetrics.length === (recovery.metrics || []).length) {
      throw new AppError('Metric not found.', 404);
    }

    recovery.metrics = nextMetrics;
    writeJson('recovery', recovery);
    sendOk(res, { recovery });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRecovery,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  createMetric,
  updateMetric,
  deleteMetric
};
