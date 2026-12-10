/* Time-of-day mark for the reward line and the progress sentences.
   The hour is local. Midday and afternoon are a sun, never a crescent. */
export function daypartKind(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 10.5) return 'morning';
  if (h >= 10.5 && h < 14.5) return 'midday';
  if (h >= 14.5 && h < 17.5) return 'afternoon';
  if (h >= 17.5 && h < 19.5) return 'sunset';
  return 'night';
}

const MARK = {
  night: '<path d="M10.6 1.6A6.6 6.6 0 1 0 14.4 11 5.3 5.3 0 0 1 10.6 1.6Z"/>',
  dawn: '<path d="M8 11.7a3.5 3.5 0 0 0 3.5-3.5H4.5A3.5 3.5 0 0 0 8 11.7z"/><path d="M1.4 12.1h13.2v1.35H1.4z"/><path d="M7.4 1.1h1.2V3H7.4zM3.15 3.35l.9-.85 1.45 1.5-.9.85zM12.85 3.35l-.9-.85-1.45 1.5.9.85z"/>',
  morning: '<circle cx="8" cy="8" r="2.45"/><path d="M7.4 1.15h1.2v1.9H7.4zM7.4 12.95h1.2v1.9H7.4zM1.15 7.4h1.9v1.2h-1.9zM12.95 7.4h1.9v1.2h-1.9zM3.2 3.2l.85-.85 1.35 1.35-.85.85zM10.6 10.6l.85-.85 1.35 1.35-.85.85zM11.95 3.2l.85.85-1.35 1.35-.85-.85zM4.05 10.6l.85.85-1.35 1.35-.85-.85z"/>',
  midday: '<circle cx="8" cy="5.5" r="2.65"/><path d="M7.4.45h1.2V2H7.4zM2.2 2.15l.95.9-.85.9-.95-.9zM13.8 2.15l-.95.9.85.9.95-.9zM1.25 4.95h1.7v1.15H1.25zM13.05 4.95h1.7v1.15h-1.7zM3.35 8.85l1.05-.9.75.85-1.05.9zM12.65 8.85l-1.05-.9-.75.85 1.05.9zM2.7 13.15h10.6v1.3H2.7z"/>',
  afternoon: '<circle cx="8" cy="6.6" r="2.5"/><path d="M7.4 1.55h1.2v1.65H7.4zM2.7 2.85l.9.85-.8.85-.9-.85zM13.3 2.85l-.9.85.8.85.9-.85zM1.35 6.1h1.7v1.15H1.35zM12.95 6.1h1.7v1.15h-1.7zM1.4 11.85h13.2v1.35H1.4z"/>',
  sunset: '<path d="M3.2 11.55a4.8 4.8 0 0 1 9.6 0z"/><path d="M1.2 12.2h13.6v1.4H1.2z"/><path d="M7.4 2.15h1.2v1.7H7.4zM3.2 4.2l.9.85-.85.9-.9-.85zM12.8 4.2l-.9.85.85.9.9-.85z"/>'
};

export function daypartIconMarkup(kind = 'night') {
  return MARK[kind] || MARK.night;
}
