// World clock city list. `off` is the standard (non-DST) UTC offset in hours,
// used only if Intl timezone data is unavailable at runtime.
export const CITIES = [
  { city: 'Abu Dhabi', country: 'United Arab Emirates', tz: 'Asia/Dubai', off: 4 },
  { city: 'Amsterdam', country: 'Netherlands', tz: 'Europe/Amsterdam', off: 1 },
  { city: 'Athens', country: 'Greece', tz: 'Europe/Athens', off: 2 },
  { city: 'Auckland', country: 'New Zealand', tz: 'Pacific/Auckland', off: 12 },
  { city: 'Bangkok', country: 'Thailand', tz: 'Asia/Bangkok', off: 7 },
  { city: 'Beijing', country: 'China', tz: 'Asia/Shanghai', off: 8 },
  { city: 'Berlin', country: 'Germany', tz: 'Europe/Berlin', off: 1 },
  { city: 'Bucharest', country: 'Romania', tz: 'Europe/Bucharest', off: 2 },
  { city: 'Buenos Aires', country: 'Argentina', tz: 'America/Argentina/Buenos_Aires', off: -3 },
  { city: 'Cairo', country: 'Egypt', tz: 'Africa/Cairo', off: 2 },
  { city: 'Cape Town', country: 'South Africa', tz: 'Africa/Johannesburg', off: 2 },
  { city: 'Chicago', country: 'United States', tz: 'America/Chicago', off: -6 },
  { city: 'Delhi', country: 'India', tz: 'Asia/Kolkata', off: 5.5 },
  { city: 'Denver', country: 'United States', tz: 'America/Denver', off: -7 },
  { city: 'Dubai', country: 'United Arab Emirates', tz: 'Asia/Dubai', off: 4 },
  { city: 'Dublin', country: 'Ireland', tz: 'Europe/Dublin', off: 0 },
  { city: 'Hong Kong', country: 'China', tz: 'Asia/Hong_Kong', off: 8 },
  { city: 'Honolulu', country: 'United States', tz: 'Pacific/Honolulu', off: -10 },
  { city: 'Istanbul', country: 'Türkiye', tz: 'Europe/Istanbul', off: 3 },
  { city: 'Jakarta', country: 'Indonesia', tz: 'Asia/Jakarta', off: 7 },
  { city: 'Jerusalem', country: 'Israel', tz: 'Asia/Jerusalem', off: 2 },
  { city: 'Johannesburg', country: 'South Africa', tz: 'Africa/Johannesburg', off: 2 },
  { city: 'Karachi', country: 'Pakistan', tz: 'Asia/Karachi', off: 5 },
  { city: 'Kuala Lumpur', country: 'Malaysia', tz: 'Asia/Kuala_Lumpur', off: 8 },
  { city: 'Lagos', country: 'Nigeria', tz: 'Africa/Lagos', off: 1 },
  { city: 'Lisbon', country: 'Portugal', tz: 'Europe/Lisbon', off: 0 },
  { city: 'London', country: 'United Kingdom', tz: 'Europe/London', off: 0 },
  { city: 'Los Angeles', country: 'United States', tz: 'America/Los_Angeles', off: -8 },
  { city: 'Madrid', country: 'Spain', tz: 'Europe/Madrid', off: 1 },
  { city: 'Mexico City', country: 'Mexico', tz: 'America/Mexico_City', off: -6 },
  { city: 'Moscow', country: 'Russia', tz: 'Europe/Moscow', off: 3 },
  { city: 'Mumbai', country: 'India', tz: 'Asia/Kolkata', off: 5.5 },
  { city: 'Nairobi', country: 'Kenya', tz: 'Africa/Nairobi', off: 3 },
  { city: 'New York', country: 'United States', tz: 'America/New_York', off: -5 },
  { city: 'Oslo', country: 'Norway', tz: 'Europe/Oslo', off: 1 },
  { city: 'Paris', country: 'France', tz: 'Europe/Paris', off: 1 },
  { city: 'Reykjavik', country: 'Iceland', tz: 'Atlantic/Reykjavik', off: 0 },
  { city: 'Rio de Janeiro', country: 'Brazil', tz: 'America/Sao_Paulo', off: -3 },
  { city: 'Rome', country: 'Italy', tz: 'Europe/Rome', off: 1 },
  { city: 'San Francisco', country: 'United States', tz: 'America/Los_Angeles', off: -8 },
  { city: 'Seoul', country: 'South Korea', tz: 'Asia/Seoul', off: 9 },
  { city: 'Shanghai', country: 'China', tz: 'Asia/Shanghai', off: 8 },
  { city: 'Singapore', country: 'Singapore', tz: 'Asia/Singapore', off: 8 },
  { city: 'Stockholm', country: 'Sweden', tz: 'Europe/Stockholm', off: 1 },
  { city: 'Sydney', country: 'Australia', tz: 'Australia/Sydney', off: 10 },
  { city: 'Tokyo', country: 'Japan', tz: 'Asia/Tokyo', off: 9 },
  { city: 'Toronto', country: 'Canada', tz: 'America/Toronto', off: -5 },
  { city: 'Vancouver', country: 'Canada', tz: 'America/Vancouver', off: -8 },
  { city: 'Vienna', country: 'Austria', tz: 'Europe/Vienna', off: 1 },
  { city: 'Warsaw', country: 'Poland', tz: 'Europe/Warsaw', off: 1 },
];

const fmtCache = {};

function zoneParts(tz) {
  let fmt = fmtCache[tz];
  if (fmt === undefined) {
    try {
      fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hour12: false,
      });
    } catch {
      fmt = null;
    }
    fmtCache[tz] = fmt;
  }
  if (!fmt) return null;
  try {
    const parts = {};
    for (const p of fmt.formatToParts(new Date())) parts[p.type] = p.value;
    return {
      year: +parts.year,
      month: +parts.month,
      day: +parts.day,
      hour: +parts.hour % 24,
      minute: +parts.minute,
    };
  } catch {
    return null;
  }
}

/**
 * Wall-clock info for a timezone: hour/minute plus offset (in hours, may be
 * fractional) and day difference relative to the device's local time.
 */
export function zoneInfo(tz, fallbackOffsetHours) {
  const now = new Date();
  let p = zoneParts(tz);
  if (!p) {
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const d = new Date(utcMs + fallbackOffsetHours * 3600000);
    p = { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes() };
  }
  const zoneWall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const localWall = Date.UTC(
    now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()
  );
  const diffHours = Math.round(((zoneWall - localWall) / 3600000) * 2) / 2;
  const localMidnight = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const zoneMidnight = Date.UTC(p.year, p.month - 1, p.day);
  const dayDiff = Math.round((zoneMidnight - localMidnight) / 86400000);
  return { hour: p.hour, minute: p.minute, diffHours, dayDiff };
}

export function dayDiffText(dayDiff) {
  if (dayDiff > 0) return 'Tomorrow';
  if (dayDiff < 0) return 'Yesterday';
  return 'Today';
}

export function diffHoursText(diffHours) {
  if (diffHours === 0) return 'Same time';
  const sign = diffHours > 0 ? '+' : '−';
  const abs = Math.abs(diffHours);
  const text = Number.isInteger(abs) ? String(abs) : abs.toFixed(1);
  return `${sign}${text} hr${abs === 1 ? '' : 's'}`;
}
