export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const uses12h = (() => {
  try {
    const opts = new Intl.DateTimeFormat().resolvedOptions();
    if (opts.hourCycle) return opts.hourCycle === 'h12' || opts.hourCycle === 'h11';
  } catch {}
  return true;
})();

/** {main: '7:05', suffix: 'AM' | ''} for display. */
export function formatClock(hour, minute) {
  const mm = String(minute).padStart(2, '0');
  if (!uses12h) return { main: `${String(hour).padStart(2, '0')}:${mm}`, suffix: '' };
  const suffix = hour >= 12 ? 'PM' : 'AM';
  let h = hour % 12;
  if (h === 0) h = 12;
  return { main: `${h}:${mm}`, suffix };
}

export function formatClockFromDate(date) {
  return formatClock(date.getHours(), date.getMinutes());
}

/** Next epoch-ms occurrence of hour:minute given repeat days (0=Sun..6=Sat). */
export function nextTriggerMs(hour, minute, repeatDays, from = Date.now()) {
  const d = new Date(from);
  d.setHours(hour, minute, 0, 0);
  if (!repeatDays || repeatDays.length === 0) {
    if (d.getTime() <= from) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  for (let i = 0; i <= 7; i++) {
    if (repeatDays.includes(d.getDay()) && d.getTime() > from) return d.getTime();
    d.setDate(d.getDate() + 1);
  }
  return d.getTime();
}

/** "7 hr 32 min" (rounded up to the minute, like Samsung's banner). */
export function untilText(ms, from = Date.now()) {
  let mins = Math.max(1, Math.ceil((ms - from) / 60000));
  const days = Math.floor(mins / (60 * 24));
  mins -= days * 60 * 24;
  const hrs = Math.floor(mins / 60);
  mins -= hrs * 60;
  const parts = [];
  if (days) parts.push(`${days} day${days > 1 ? 's' : ''}`);
  if (hrs) parts.push(`${hrs} hr`);
  if (mins || parts.length === 0) parts.push(`${mins} min`);
  return parts.join(' ');
}

/** Repeat description: 'Every day' | 'Weekdays' | 'Weekends' | 'Mon, Wed, Fri' | 'Tomorrow — Thu, Jul 17'. */
export function repeatLabel(repeatDays, hour, minute) {
  const days = [...(repeatDays || [])].sort();
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  if (days.length > 0) return days.map((d) => DAY_SHORT[d]).join(', ');
  const next = new Date(nextTriggerMs(hour, minute, []));
  const today = new Date();
  const isToday = next.getDate() === today.getDate() && next.getMonth() === today.getMonth();
  const prefix = isToday ? 'Today' : 'Tomorrow';
  return `${prefix} — ${DAY_SHORT[next.getDay()]}, ${MONTHS[next.getMonth()]} ${next.getDate()}`;
}

export function fullDateText(date = new Date()) {
  return `${DAY_SHORT[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** "Sun, Jul 20, 7:30 AM" style for the next-alarm banner. */
export function triggerDateText(ms) {
  const d = new Date(ms);
  const { main, suffix } = formatClockFromDate(d);
  return `${DAY_SHORT[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${main}${suffix ? ' ' + suffix : ''}`;
}

/** mm:ss.cs stopwatch text. */
export function stopwatchText(elapsedMs) {
  const cs = Math.floor((elapsedMs % 1000) / 10);
  const s = Math.floor(elapsedMs / 1000) % 60;
  const m = Math.floor(elapsedMs / 60000) % 60;
  const h = Math.floor(elapsedMs / 3600000);
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  return h > 0 ? `${h}:${base}` : base;
}

/** hh:mm:ss countdown text. */
export function countdownText(remainMs) {
  const total = Math.max(0, Math.ceil(remainMs / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
