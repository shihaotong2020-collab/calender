const storageKey = 'grubby-month-events-v1';
const monthTitle = document.querySelector('#monthTitle');
const calendarGrid = document.querySelector('#calendarGrid');
const todayLabel = document.querySelector('#todayLabel');
const todayCount = document.querySelector('#todayCount');
const upcomingCount = document.querySelector('#upcomingCount');
const upcomingList = document.querySelector('#upcomingList');
const openShareButton = document.querySelector('#openShareButton');
const eventDialog = document.querySelector('#eventDialog');
const eventForm = document.querySelector('#eventForm');
const dialogTitle = document.querySelector('#dialogTitle');
const eventText = document.querySelector('#eventText');
const eventTime = document.querySelector('#eventTime');
const closeDialogButton = document.querySelector('#closeDialogButton');
const dayEventList = document.querySelector('#dayEventList');
const clearDoneButton = document.querySelector('#clearDoneButton');
const eventItemTemplate = document.querySelector('#eventItemTemplate');
const shareDialog = document.querySelector('#shareDialog');
const closeShareButton = document.querySelector('#closeShareButton');
const shareEventList = document.querySelector('#shareEventList');
const shareCount = document.querySelector('#shareCount');
const shareUrl = document.querySelector('#shareUrl');
const copyShareButton = document.querySelector('#copyShareButton');
const selectAllShareButton = document.querySelector('#selectAllShareButton');
const shareItemTemplate = document.querySelector('#shareItemTemplate');

let events = loadEvents();
let visibleMonth = getMonthStamp(new Date());
let selectedDateKey = '';
let shareExcludedIds = new Set();

applySharedEventsFromUrl();

function loadEvents() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveEvents() {
  localStorage.setItem(storageKey, JSON.stringify(events));
}

function pad(number) {
  return String(number).padStart(2, '0');
}

function getDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getMonthStamp(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function getDateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDayHeading(key) {
  return getDateFromKey(key).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

function formatUpcomingDate(key) {
  return getDateFromKey(key).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

function readableTime(value) {
  if (!value) return '';
  const [hours, minutes] = value.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
}

function getEventDateTime(dateKey, time) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

function currentMinuteStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
}

function sortDayEvents(dayEvents) {
  return [...dayEvents].sort((a, b) => a.time.localeCompare(b.time) || a.text.localeCompare(b.text));
}

function getAllEvents() {
  return Object.entries(events)
    .flatMap(([dateKey, dayEvents]) => dayEvents.map(event => ({ ...event, dateKey })))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time) || a.text.localeCompare(b.text));
}

function currentMonthDates() {
  const [year, month] = visibleMonth.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  return { year, month, firstWeekday: first.getDay(), daysInMonth };
}

function renderCalendar() {
  const now = new Date();
  visibleMonth = getMonthStamp(now);
  const todayKey = getDateKey(now);
  const { year, month, firstWeekday, daysInMonth } = currentMonthDates();
  const monthDate = new Date(year, month - 1, 1);

  monthTitle.textContent = monthDate.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric'
  });
  todayLabel.textContent = `Today, ${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;

  const cells = [];
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  for (let index = 0; index < totalCells; index += 1) {
    const dayNumber = index - firstWeekday + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) {
      cells.push('<button class="day-cell blank" type="button" tabindex="-1" aria-hidden="true"></button>');
      continue;
    }

    const date = new Date(year, month - 1, dayNumber);
    const key = getDateKey(date);
    const dayEvents = sortDayEvents(events[key] || []);
    const classes = ['day-cell'];
    if (key === todayKey) classes.push('today');
    if (dayEvents.length) classes.push('has-events');

    const preview = dayEvents.slice(0, 2).map(event => (
      `<span>${readableTime(event.time)} ${escapeHtml(event.text)}</span>`
    )).join('');
    const count = dayEvents.length ? `<b class="event-count" data-count="${dayEvents.length}">${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}</b>` : '';

    cells.push(`
      <button class="${classes.join(' ')}" type="button" data-date="${key}" aria-label="Add or view events for ${formatDayHeading(key)}">
        <span class="day-content">
          <span class="day-number">${dayNumber}</span>
          <span class="event-preview">${preview}</span>
          ${count}
        </span>
      </button>
    `);
  }

  calendarGrid.innerHTML = cells.join('');
  renderGlance(todayKey);
}

function renderGlance(todayKey) {
  const todayEvents = events[todayKey] || [];
  const upcoming = getUpcomingEvents();
  const upcomingDays = getUpcomingDays(upcoming);
  todayCount.textContent = `${todayEvents.length} event${todayEvents.length === 1 ? '' : 's'}`;
  upcomingCount.textContent = `${upcoming.length} event${upcoming.length === 1 ? '' : 's'}`;

  if (!upcoming.length) {
    upcomingList.innerHTML = '<li class="empty">No upcoming events saved this month.</li>';
    return;
  }

  upcomingList.innerHTML = upcomingDays.map(day => `
    <li>
      <button class="upcoming-day" type="button" data-date="${day.dateKey}" aria-label="Open events for ${formatDayHeading(day.dateKey)}">
        <time>${formatUpcomingDate(day.dateKey)}</time>
        <b>${day.events.length} upcoming event${day.events.length === 1 ? '' : 's'}</b>
        <span>${readableTime(day.events[0].time)} next</span>
        ${day.events.map(event => `<small>${readableTime(event.time)} ${escapeHtml(event.text)}</small>`).join('')}
      </button>
    </li>
  `).join('');
}

function getUpcomingEvents() {
  const nowMinute = currentMinuteStart().getTime();

  return Object.entries(events)
    .filter(([key]) => key.startsWith(visibleMonth))
    .flatMap(([dateKey, dayEvents]) => dayEvents.map(event => ({ ...event, dateKey })))
    .filter(event => !event.done && getEventDateTime(event.dateKey, event.time).getTime() >= nowMinute)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time));
}

function getUpcomingDays(upcoming) {
  return upcoming.reduce((days, event) => {
    let day = days.find(item => item.dateKey === event.dateKey);
    if (!day) {
      day = { dateKey: event.dateKey, events: [] };
      days.push(day);
    }
    day.events.push(event);
    return days;
  }, []);
}

function openEventDialog(dateKey) {
  selectedDateKey = dateKey;
  dialogTitle.textContent = formatDayHeading(dateKey);
  eventText.value = '';
  eventTime.value = defaultTime();
  renderDayEvents();

  if (typeof eventDialog.showModal === 'function') {
    eventDialog.showModal();
  } else {
    eventDialog.setAttribute('open', '');
  }

  setTimeout(() => eventText.focus(), 0);
}

function defaultTime() {
  const now = new Date();
  const nextHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0);
  return `${pad(nextHour.getHours())}:00`;
}

function renderDayEvents() {
  const dayEvents = sortDayEvents(events[selectedDateKey] || []);
  dayEventList.innerHTML = '';

  if (!dayEvents.length) {
    dayEventList.innerHTML = '<li>No events yet. Add one above.</li>';
    clearDoneButton.disabled = true;
    return;
  }

  clearDoneButton.disabled = !dayEvents.some(event => event.done);

  dayEvents.forEach(event => {
    const item = eventItemTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = item.querySelector('input');
    const text = item.querySelector('span');
    const deleteButton = item.querySelector('button');

    checkbox.checked = event.done;
    checkbox.dataset.id = event.id;
    text.textContent = `${readableTime(event.time)} - ${event.text}`;
    deleteButton.dataset.id = event.id;

    dayEventList.appendChild(item);
  });
}

function addEvent() {
  const text = eventText.value.trim();
  const time = eventTime.value;
  if (!text || !time || !selectedDateKey) return;

  events[selectedDateKey] = events[selectedDateKey] || [];
  events[selectedDateKey].push({
    id: createEventId(),
    text,
    time,
    done: false
  });

  saveEvents();
  eventText.value = '';
  eventTime.value = time;
  renderDayEvents();
  renderCalendar();
  eventText.focus();
}

function createEventId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function updateEvent(id, updates) {
  const dayEvents = events[selectedDateKey] || [];
  const event = dayEvents.find(item => item.id === id);
  if (!event) return;
  Object.assign(event, updates);
  saveEvents();
  renderDayEvents();
  renderCalendar();
}

function deleteEvent(id) {
  events[selectedDateKey] = (events[selectedDateKey] || []).filter(event => event.id !== id);
  if (!events[selectedDateKey].length) delete events[selectedDateKey];
  saveEvents();
  renderDayEvents();
  renderCalendar();
}

function clearDoneEvents() {
  events[selectedDateKey] = (events[selectedDateKey] || []).filter(event => !event.done);
  if (!events[selectedDateKey].length) delete events[selectedDateKey];
  saveEvents();
  renderDayEvents();
  renderCalendar();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function encodeSharePayload(selectedEvents) {
  const payload = {
    version: 1,
    events: selectedEvents.map(event => ({
      id: event.id,
      dateKey: event.dateKey,
      text: event.text,
      time: event.time,
      done: Boolean(event.done)
    }))
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

function decodeSharePayload(value) {
  const payload = JSON.parse(decodeURIComponent(escape(atob(value))));
  if (!payload || !Array.isArray(payload.events)) return [];
  return payload.events.filter(event => (
    typeof event.id === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(event.dateKey) &&
    typeof event.text === 'string' &&
    typeof event.time === 'string'
  ));
}

function getShareBaseUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete('share');
  url.hash = '';
  return url;
}

function buildShareUrl() {
  const selectedEvents = getAllEvents().filter(event => !shareExcludedIds.has(event.id));
  const url = getShareBaseUrl();
  if (selectedEvents.length) url.searchParams.set('share', encodeSharePayload(selectedEvents));
  return url.toString();
}

function renderShareDialog() {
  const allEvents = getAllEvents();
  const includedCount = allEvents.filter(event => !shareExcludedIds.has(event.id)).length;
  shareCount.textContent = `${includedCount} of ${allEvents.length} included`;
  shareEventList.innerHTML = '';

  if (!allEvents.length) {
    shareEventList.innerHTML = '<li class="empty">No events to share yet.</li>';
    shareUrl.value = getShareBaseUrl().toString();
    copyShareButton.disabled = true;
    selectAllShareButton.disabled = true;
    return;
  }

  allEvents.forEach(event => {
    const item = shareItemTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = item.querySelector('input');
    const text = item.querySelector('span');
    checkbox.checked = shareExcludedIds.has(event.id);
    checkbox.dataset.id = event.id;
    text.textContent = `${formatUpcomingDate(event.dateKey)} at ${readableTime(event.time)} - ${event.text}`;
    shareEventList.appendChild(item);
  });

  shareUrl.value = buildShareUrl();
  copyShareButton.disabled = !includedCount;
  selectAllShareButton.disabled = includedCount === allEvents.length;
}

function openShareDialog() {
  shareExcludedIds = new Set();
  renderShareDialog();
  if (typeof shareDialog.showModal === 'function') {
    shareDialog.showModal();
  } else {
    shareDialog.setAttribute('open', '');
  }
  setTimeout(() => shareUrl.focus(), 0);
}

async function copyShareUrl() {
  shareUrl.select();
  shareUrl.setSelectionRange(0, shareUrl.value.length);
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copyShareButton.textContent = 'Copied';
    setTimeout(() => {
      copyShareButton.textContent = 'Copy URL';
    }, 1200);
  } catch {
    document.execCommand('copy');
  }
}

function applySharedEventsFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shareValue = params.get('share');
  if (!shareValue) return;

  try {
    const sharedEvents = decodeSharePayload(shareValue);
    let imported = false;
    sharedEvents.forEach(event => {
      events[event.dateKey] = events[event.dateKey] || [];
      if (!events[event.dateKey].some(savedEvent => savedEvent.id === event.id)) {
        events[event.dateKey].push({
          id: event.id,
          text: event.text.slice(0, 90),
          time: event.time,
          done: Boolean(event.done)
        });
        imported = true;
      }
    });
    if (imported) saveEvents();
  } catch {
    console.warn('Could not read shared calendar URL.');
  }
}

calendarGrid.addEventListener('click', event => {
  const day = event.target.closest('[data-date]');
  if (day) openEventDialog(day.dataset.date);
});

upcomingList.addEventListener('click', event => {
  const day = event.target.closest('.upcoming-day[data-date]');
  if (day) openEventDialog(day.dataset.date);
});

eventForm.addEventListener('submit', event => {
  if (event.submitter && event.submitter.value === 'cancel') return;
  event.preventDefault();
  addEvent();
});

dayEventList.addEventListener('change', event => {
  if (event.target.matches('input[type="checkbox"]')) {
    updateEvent(event.target.dataset.id, { done: event.target.checked });
  }
});

dayEventList.addEventListener('click', event => {
  const deleteButton = event.target.closest('button[data-id]');
  if (deleteButton) deleteEvent(deleteButton.dataset.id);
});

clearDoneButton.addEventListener('click', clearDoneEvents);
closeDialogButton.addEventListener('click', () => eventDialog.close());
openShareButton.addEventListener('click', openShareDialog);
closeShareButton.addEventListener('click', () => shareDialog.close());
shareEventList.addEventListener('change', event => {
  if (!event.target.matches('input[type="checkbox"]')) return;
  if (event.target.checked) {
    shareExcludedIds.add(event.target.dataset.id);
  } else {
    shareExcludedIds.delete(event.target.dataset.id);
  }
  renderShareDialog();
});
selectAllShareButton.addEventListener('click', () => {
  shareExcludedIds = new Set();
  renderShareDialog();
});
copyShareButton.addEventListener('click', copyShareUrl);

window.addEventListener('storage', () => {
  events = loadEvents();
  renderCalendar();
  if (selectedDateKey && eventDialog.open) renderDayEvents();
});

setInterval(renderCalendar, 30 * 1000);
renderCalendar();
