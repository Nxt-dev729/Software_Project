const config = require('./env');

const WEEKDAY_MAP = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun'
};

function getFormatter(options = {}) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: config.TIMEZONE,
    ...options
  });
}

function formatLocalDate(date = new Date(), options = {}) {
  return getFormatter(options).format(date);
}

function getParts(date = new Date(), options = {}) {
  const formatter = getFormatter(options);
  return formatter.formatToParts(date).reduce((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = part.value;
    }
    return acc;
  }, {});
}

function getLocalDateKey(date = new Date()) {
  const parts = getParts(date, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getLocalWeekdayKey(date = new Date()) {
  const parts = getParts(date, { weekday: 'short' });
  return WEEKDAY_MAP[parts.weekday] || 'mon';
}

function getLocalTimestamp(date = new Date()) {
  const parts = getParts(date, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

function getLocalMonthLabel(date = new Date()) {
  return getFormatter({
    month: 'long',
    year: 'numeric'
  }).format(date);
}

module.exports = {
  formatLocalDate,
  getLocalDateKey,
  getLocalWeekdayKey,
  getLocalTimestamp,
  getLocalMonthLabel
};
