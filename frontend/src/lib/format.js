const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export const formatPrice = (p) => (!p ? 'Free' : inr.format(p));
export const formatDate = (d, opts) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Converts a Date/ISO string to the value format of <input type="datetime-local"> in local time. */
export const toLocalInput = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const off = date.getTimezoneOffset();
  return new Date(date.getTime() - off * 60000).toISOString().slice(0, 16);
};

export const CATEGORY_STYLE = {
  Music: { color: 'event-purple', symbol: '♫' },
  Technology: { color: 'event-blue', symbol: '✳' },
  Business: { color: 'event-blue', symbol: '◈' },
  Sports: { color: 'event-orange', symbol: '⚑' },
  Arts: { color: 'event-orange', symbol: '✺' },
  Food: { color: 'event-orange', symbol: '✿' },
  Education: { color: 'event-purple', symbol: '✎' },
  Health: { color: 'event-purple', symbol: '❖' },
  Other: { color: 'event-blue', symbol: '✦' },
};
export const CATEGORIES = Object.keys(CATEGORY_STYLE);
