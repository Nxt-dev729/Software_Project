export const $  = (sel, root=document) => root.querySelector(sel);
export const $$ = (sel, root=document) => [...root.querySelectorAll(sel)];
export const el = (tag, attrs={}, ...children) => {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k,v]) => k === 'style' && typeof v === 'object'
    ? Object.assign(e.style, v) : e.setAttribute(k, v));
  children.forEach(c => e.append(typeof c === 'string' ? document.createTextNode(c) : c));
  return e;
};
export const debounce = (fn, ms=300) => {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};
export const pad2 = n => String(n).padStart(2, '0');
export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
export const formatDate = (d=new Date()) => d.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
export const formatShortDate = (value) => {
  if (!value) return 'No due date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No due date';
  return date.toLocaleDateString('en-GB', { day:'numeric', month:'short' });
};
export const formatDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString('en-GB', {
    day:'2-digit',
    month:'short',
    hour:'2-digit',
    minute:'2-digit'
  });
};
export const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
};
export const getLocalMonthLabel = (date = new Date()) =>
  date.toLocaleDateString('en-GB', { month:'long', year:'numeric' });
export const createLocalTimestamp = (date = new Date()) => {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());
  const second = pad2(date.getSeconds());
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
};
