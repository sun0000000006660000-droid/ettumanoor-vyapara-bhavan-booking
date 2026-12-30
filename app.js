/* ============================================================
   Ettumanoor Vyapara Bhavan — Interactive Booking Application
   Honest availability, exact supplied rates, session estimator,
   smooth UI transitions, and accessible modal/drawer workflows.
   ============================================================ */

(function () {
  'use strict';

  const STORAGE_KEY = 'evb_booking_state_v3';

  // ---------------- Utility Helpers ----------------
  function formatINR(num) {
    const n = Math.round(Number(num) || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysISO(iso, days) {
    const d = parseISODate(iso);
    d.setDate(d.getDate() + days);
    return toISODate(d);
  }

  function diffNights(inISO, outISO) {
    const d1 = parseISODate(inISO);
    const d2 = parseISODate(outISO);
    const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  }

  function formatDisplayDate(iso) {
    const d = parseISODate(iso);
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function getTodayISO() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return toISODate(d);
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateRefId() {
    const datePart = getTodayISO().replace(/-/g, '');
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let rand = '';
    for (let i = 0; i < 4; i++) rand += chars[Math.floor(Math.random() * chars.length)];
    return `EVB-${datePart}-${rand}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function showToast(msg, type = 'info') {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      t.style.opacity = '0';
      t.style.transform = 'translateX(20px)';
      setTimeout(() => t.remove(), 320);
    }, 3400);
  }

  // ---------------- Persistent Local State ----------------
  function createDefaultState() {
    return {
      hallSessions: deepClone(DEFAULT_HALL_SESSIONS),
      roomSessions: deepClone(DEFAULT_ROOM_SESSIONS),
      rateOverrides: {}, // { [spaceId]: { morning, evening, fullday, overnight, soundRate } }
      seasonalPeriods: [], // Optional increase-only rules: { id, label, start, end, increasePercent }
      localBlockedDates: {}, // { [`${spaceId}|${iso}`]: true }
      requests: [], // Honest user-submitted booking requests (ZERO fake pre-seeded bookings!)
      cart: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(createDefaultState(), parsed);
    } catch {
      return createDefaultState();
    }
  }

  const state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        hallSessions: state.hallSessions,
        roomSessions: state.roomSessions,
        rateOverrides: state.rateOverrides,
        seasonalPeriods: state.seasonalPeriods,
        localBlockedDates: state.localBlockedDates,
        requests: state.requests,
        cart: state.cart
      }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  // ---------------- Ephemeral UI State ----------------
  const todayISO = getTodayISO();
  const initialDate = parseISODate(todayISO);

  const ui = {
    heroIdx: 0,
    roomFilter: 'all',
    galleryFilter: 'all',
    bookingMode: 'calendar',
    selectedSpaceId: 'main-hall',
    selectedDate: todayISO,
    roomCheckIn: todayISO,
    roomCheckOut: addDaysISO(todayISO, 1),
    roomGuests: 2,
    calYear: initialDate.getFullYear(),
    calMonth: initialDate.getMonth(),
    calAnimDir: '',
    addSound: false,
    checkoutStep: 1,
    payMode: 'advance',
    payPreference: 'pay_at_venue',
    lastRequest: null,
    lightboxItems: [],
    lightboxIdx: 0
  };

  // ---------------- Rate & Availability Helpers ----------------
  function getSpace(spaceId) {
    return EVB_SPACES.find((s) => s.id === spaceId) || EVB_SPACES[0];
  }

  function getSessionsForSpace(space) {
    return space.type === 'hall' ? state.hallSessions : state.roomSessions;
  }

  function getSessionRate(space, sessionId) {
    const ov = state.rateOverrides[space.id];
    let rate;
    if (ov && ov[sessionId] != null && ov[sessionId] !== '') {
      rate = Number(ov[sessionId]);
    } else {
      const sessions = getSessionsForSpace(space);
      const ses = sessions.find((s) => s.id === sessionId);
      const mult = ses ? ses.multiplier : 1;
      rate = Math.round(space.baseRate * mult);
    }
    // Policy: Room tariff can NEVER decrease below its fixed supplied base tariff.
    if (space.type === 'room') {
      return Math.max(space.baseRate, rate);
    }
    return Math.max(0, rate);
  }

  function getActivePeakForDate(dateISO) {
    if (!Array.isArray(state.seasonalPeriods)) return null;
    let best = null;
    state.seasonalPeriods.forEach((p) => {
      if (dateISO >= p.start && dateISO <= p.end) {
        const pct = Math.max(0, Number(p.increasePercent) || 0);
        if (!best || pct > best.increasePercent) {
          best = Object.assign({}, p, { increasePercent: pct });
        }
      }
    });
    return best;
  }

  function getRateForDate(space, sessionId, dateISO) {
    const base = getSessionRate(space, sessionId);
    const peak = getActivePeakForDate(dateISO);
    if (!peak || peak.increasePercent <= 0) return base;
    const adjusted = Math.round(base * (1 + peak.increasePercent / 100));
    return space.type === 'room' ? Math.max(space.baseRate, adjusted) : Math.max(base, adjusted);
  }

  function getRoomStayTotal(space, checkInISO, checkOutISO) {
    const nights = diffNights(checkInISO, checkOutISO);
    let total = 0;
    let peakCount = 0;
    const labels = new Set();
    for (let i = 0; i < nights; i++) {
      const dISO = addDaysISO(checkInISO, i);
      const peak = getActivePeakForDate(dISO);
      if (peak && peak.increasePercent > 0) {
        peakCount += 1;
        labels.add(`${peak.label} (+${peak.increasePercent}%)`);
      }
      total += getRateForDate(space, 'overnight', dISO);
    }
    return { nights, total, peakCount, labels: Array.from(labels) };
  }

  function getSoundRate(space) {
    if (space.type !== 'hall' || !space.soundAvailable) return null;
    const ov = state.rateOverrides[space.id];
    if (ov && ov.soundRate !== undefined && ov.soundRate !== '') {
      return Number(ov.soundRate);
    }
    return space.soundRate;
  }

  function isDateLocallyBlocked(spaceId, dateISO) {
    return Boolean(state.localBlockedDates[`${spaceId}|${dateISO}`]);
  }

  function getLocalRequestsForDate(spaceId, dateISO) {
    const hits = [];
    state.requests.forEach((req) => {
      if (req.status === 'cancelled') return;
      req.items.forEach((item) => {
        if (item.spaceId !== spaceId) return;
        if (item.spaceType === 'room' && item.checkIn && item.checkOut) {
          if (dateISO >= item.checkIn && dateISO < item.checkOut) hits.push({ req, item });
        } else if (item.date === dateISO) {
          hits.push({ req, item });
        }
      });
    });
    return hits;
  }

  function isInCart(spaceId, dateISO, sessionId) {
    return state.cart.some((c) => {
      if (c.spaceId !== spaceId) return false;
      if (c.spaceType === 'room' && c.checkIn && c.checkOut) {
        return dateISO >= c.checkIn && dateISO < c.checkOut && c.sessionId === sessionId;
      }
      return c.date === dateISO && c.sessionId === sessionId;
    });
  }

  function getCartTotal() {
    return state.cart.reduce((sum, item) => sum + item.totalPrice, 0);
  }

  // ---------------- Sliding Pill Indicator Helper ----------------
  function movePillIndicator(tabsEl, indicatorEl) {
    if (!tabsEl || !indicatorEl) return;
    const active = tabsEl.querySelector('.pill-tab.active');
    if (!active) return;
    const parentRect = tabsEl.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    indicatorEl.style.width = `${activeRect.width}px`;
    indicatorEl.style.transform = `translateX(${activeRect.left - parentRect.left - 4}px)`;
  }

  function refreshAllIndicators() {
    movePillIndicator(document.getElementById('roomFilterTabs'), document.getElementById('roomFilterIndicator'));
    movePillIndicator(document.getElementById('bookingModeTabs'), document.getElementById('bookingModeIndicator'));
    movePillIndicator(document.getElementById('galleryFilterTabs'), document.getElementById('galleryFilterIndicator'));
  }

  // ---------------- Hero Carousel ----------------
  let heroTimer = null;
  function setHeroSlide(idx) {
    const slides = document.querySelectorAll('.hero-slide');
    const dots = document.querySelectorAll('.hero-dot');
    if (!slides.length) return;
    ui.heroIdx = (idx + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('active', i === ui.heroIdx));
    dots.forEach((d, i) => d.classList.toggle('active', i === ui.heroIdx));
  }

  function startHeroAuto() {
    clearInterval(heroTimer);
    heroTimer = setInterval(() => setHeroSlide(ui.heroIdx + 1), 6000);
  }

  // ---------------- Scroll Reveal ----------------
  function initScrollReveal() {
    const nodes = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('visible');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    nodes.forEach((n) => io.observe(n));
  }

  // ---------------- Render Guest Rooms ----------------
  function renderRooms() {
    const grid = document.getElementById('roomsGrid');
    if (!grid) return;
    const rooms = EVB_SPACES.filter((s) => {
      if (s.type !== 'room') return false;
      if (ui.roomFilter === 'ac') return s.ac;
      if (ui.roomFilter === 'non-ac') return !s.ac;
      return true;
    });

    grid.innerHTML = rooms.map((room, i) => {
      const stdRate = getSessionRate(room, 'overnight');
      const photoCount = room.photos.length;
      return `
        <article class="room-card card-fade-enter" style="animation-delay:${i * 45}ms">
          <div class="space-cover" data-open-space-gallery="${escapeHTML(room.id)}" style="cursor:zoom-in;" title="Click to enlarge ${escapeHTML(room.name)} photo">
            <img loading="lazy" src="${escapeHTML(room.cover)}" alt="${escapeHTML(room.name)} — ${escapeHTML(room.subtitle)}"${room.coverPosition ? ` style="object-position:${escapeHTML(room.coverPosition)}"` : ''}>
            <span class="space-num">${escapeHTML(room.number)}</span>
            <span class="space-chip ${room.ac ? 'ac' : ''}">${room.ac ? 'A/C' : 'Non-A/C'}</span>
          </div>
          <div class="space-body">
            <div class="space-title-row">
              <div>
                <h3>${escapeHTML(room.name)}</h3>
                <div class="space-subtitle">${escapeHTML(room.subtitle)}</div>
              </div>
              <div class="space-price">
                <strong>${formatINR(stdRate)}</strong>
                <small>per 24 hrs</small>
              </div>
            </div>
            <div class="feature-list">
              ${room.features.map((f) => `<span class="feature-tag">${escapeHTML(f)}</span>`).join('')}
            </div>
            <div class="session-rate-strip" style="grid-template-columns:1fr;">
              <div class="sr-item">
                <span>Fixed Tariff (24-Hour Stay)</span>
                <b>${formatINR(stdRate)} for 24 hrs</b>
              </div>
            </div>
            ${photoCount > 1 ? `
            <div class="mini-thumbs" style="margin-bottom:14px;">
              ${room.photos.map((p, idx) => `
                <button type="button" class="mini-thumb" data-space-photo="${escapeHTML(room.id)}" data-photo-idx="${idx}" aria-label="View ${escapeHTML(p.caption)}">
                  <img loading="lazy" src="${escapeHTML(p.src)}" alt="${escapeHTML(p.caption)}">
                </button>
              `).join('')}
            </div>` : ''}
            <div class="card-actions">
              <button type="button" class="btn btn-navy btn-sm" data-book-space="${escapeHTML(room.id)}">Book Room</button>
              <button type="button" class="btn btn-outline btn-sm" data-open-space-gallery="${escapeHTML(room.id)}">${photoCount > 1 ? `Photos (${photoCount})` : 'View Photo'}</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  // ---------------- Render Event Halls ----------------
  function renderHalls() {
    const grid = document.getElementById('hallGrid');
    if (!grid) return;
    const halls = EVB_SPACES.filter((s) => s.type === 'hall');

    grid.innerHTML = halls.map((hall) => {
      const mRate = getSessionRate(hall, 'morning');
      const eRate = getSessionRate(hall, 'evening');
      const fRate = getSessionRate(hall, 'fullday');
      const sRate = getSoundRate(hall);
      const soundText = sRate != null
        ? `Sound system available at an extra ${formatINR(sRate)}`
        : hall.soundNote;

      return `
        <article class="space-card reveal">
          <div class="space-cover">
            <img loading="lazy" src="${escapeHTML(hall.cover)}" alt="${escapeHTML(hall.name)} — ${escapeHTML(hall.subtitle)}">
            <span class="space-num">${escapeHTML(hall.number)}</span>
            <span class="space-chip ${hall.ac ? 'ac' : ''}">${escapeHTML(hall.capacity)}</span>
          </div>
          <div class="space-body">
            <div class="space-title-row">
              <div>
                <h3>${escapeHTML(hall.name)}</h3>
                <div class="space-subtitle">${escapeHTML(hall.subtitle)}</div>
              </div>
              <div class="space-price">
                <strong>${formatINR(fRate)}</strong>
                <small>${escapeHTML(hall.rateLabel)}</small>
              </div>
            </div>
            <p class="space-desc">${escapeHTML(hall.description)}</p>
            <div class="feature-list">
              ${hall.features.map((f) => `<span class="feature-tag">${escapeHTML(f)}</span>`).join('')}
            </div>
            <div class="session-rate-strip">
              <div class="sr-item">
                <span>Morning Est.</span>
                <b>${formatINR(mRate)}</b>
              </div>
              <div class="sr-item">
                <span>Evening Est.</span>
                <b>${formatINR(eRate)}</b>
              </div>
              <div class="sr-item">
                <span>Full Day</span>
                <b>${formatINR(fRate)}</b>
              </div>
            </div>
            <div class="sound-note">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
              <span>${escapeHTML(soundText)}</span>
            </div>
            <div class="mini-thumbs">
              ${hall.photos.map((p, idx) => `
                <button type="button" class="mini-thumb" data-space-photo="${escapeHTML(hall.id)}" data-photo-idx="${idx}" aria-label="View ${escapeHTML(p.caption)}">
                  <img loading="lazy" src="${escapeHTML(p.src)}" alt="${escapeHTML(p.caption)}">
                </button>
              `).join('')}
            </div>
            <div class="card-actions">
              <button type="button" class="btn btn-primary" data-book-space="${escapeHTML(hall.id)}">Select Date &amp; Book</button>
              <button type="button" class="btn btn-outline" data-open-space-gallery="${escapeHTML(hall.id)}">Gallery (${hall.photos.length})</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
    initScrollReveal();
  }

  // ---------------- Populate Select Dropdowns ----------------
  function populateSpaceSelects() {
    const optionsHTML = `
      <optgroup label="Event Halls (4)">
        ${EVB_SPACES.filter((s) => s.type === 'hall').map((s) =>
          `<option value="${escapeHTML(s.id)}">${escapeHTML(s.name)} — ${formatINR(getSessionRate(s, 'fullday'))} (${escapeHTML(s.capacity)})</option>`
        ).join('')}
      </optgroup>
      <optgroup label="Guest Rooms (9)">
        ${EVB_SPACES.filter((s) => s.type === 'room').map((s) =>
          `<option value="${escapeHTML(s.id)}">${escapeHTML(s.name)} · ${escapeHTML(s.subtitle)} — ${formatINR(getSessionRate(s, 'overnight'))}</option>`
        ).join('')}
      </optgroup>
    `;
    const quick = document.getElementById('quickSpace');
    const calSel = document.getElementById('calSpaceSelect');
    if (quick) { quick.innerHTML = optionsHTML; quick.value = ui.selectedSpaceId; }
    if (calSel) { calSel.innerHTML = optionsHTML; calSel.value = ui.selectedSpaceId; }
    updateQuickSessions();
  }

  function updateQuickSessions() {
    const quickSpace = document.getElementById('quickSpace');
    const quickSession = document.getElementById('quickSession');
    if (!quickSpace || !quickSession) return;
    const space = getSpace(quickSpace.value);
    const sessions = getSessionsForSpace(space);
    quickSession.innerHTML = sessions.map((ses) => {
      const rate = getSessionRate(space, ses.id);
      return `<option value="${escapeHTML(ses.id)}">${escapeHTML(ses.label)} — ${formatINR(rate)}${ses.supplied ? '' : ' (est.)'}</option>`;
    }).join('');
    const def = space.type === 'hall' ? 'fullday' : 'overnight';
    quickSession.value = def;
  }

  // ---------------- Calendar Rendering ----------------
  function renderCalendar() {
    const grid = document.getElementById('calGrid');
    const title = document.getElementById('calMonthTitle');
    if (!grid || !title) return;

    const firstDay = new Date(ui.calYear, ui.calMonth, 1);
    const lastDay = new Date(ui.calYear, ui.calMonth + 1, 0);
    const startWeekday = firstDay.getDay();
    const totalDays = lastDay.getDate();

    title.textContent = firstDay.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push('<div class="cal-day empty" aria-hidden="true"></div>');
    }

    for (let day = 1; day <= totalDays; day++) {
      const d = new Date(ui.calYear, ui.calMonth, day);
      const iso = toISODate(d);
      const isPast = iso < todayISO;
      const isToday = iso === todayISO;
      const isSelected = iso === ui.selectedDate;
      const blocked = isDateLocallyBlocked(ui.selectedSpaceId, iso);
      const reqs = getLocalRequestsForDate(ui.selectedSpaceId, iso);
      const peak = getActivePeakForDate(iso);

      let statusClass = 'status-available';
      let dotClass = 'available';
      let label = 'Enquiry';

      if (blocked) {
        statusClass = 'status-blocked';
        dotClass = 'blocked';
        label = 'Blocked';
      } else if (reqs.length > 0) {
        statusClass = 'status-partial';
        dotClass = 'partial';
        label = 'Requested';
      } else if (peak && peak.increasePercent > 0) {
        dotClass = 'peak';
        label = `+${peak.increasePercent}%`;
      }

      const classes = ['cal-day', statusClass];
      if (peak && peak.increasePercent > 0) classes.push('is-peak');
      if (isPast) classes.push('past');
      if (isToday) classes.push('today');
      if (isSelected) classes.push('selected');

      const peakTitle = peak && peak.increasePercent > 0 ? ` (${peak.label}: +${peak.increasePercent}%)` : '';

      cells.push(`
        <button type="button" class="${classes.join(' ')}" data-cal-date="${iso}" ${isPast ? 'disabled' : ''} aria-label="${formatDisplayDate(iso)} — ${label}${escapeHTML(peakTitle)}">
          <span class="cal-day-num">${day}</span>
          <span class="cal-day-dots"><i class="dot ${dotClass}"></i></span>
          <span class="cal-day-label">${label}</span>
        </button>
      `);
    }

    grid.classList.remove('slide-next', 'slide-prev');
    void grid.offsetWidth; // trigger reflow for smooth month slide animation
    if (ui.calAnimDir === 'next') grid.classList.add('slide-next');
    if (ui.calAnimDir === 'prev') grid.classList.add('slide-prev');
    ui.calAnimDir = '';

    grid.innerHTML = cells.join('');
    renderSessionPane();
  }

  function renderSessionPane() {
    const space = getSpace(ui.selectedSpaceId);
    const badge = document.getElementById('selectedSpaceBadge');
    const title = document.getElementById('selectedDateTitle');
    const meta = document.getElementById('selectedDateMeta');
    const roomStayBox = document.getElementById('roomStayBox');
    const soundBox = document.getElementById('soundAddonBox');
    const soundCb = document.getElementById('soundAddonCheckbox');
    const soundLabel = document.getElementById('soundAddonLabel');
    const soundPrice = document.getElementById('soundAddonPrice');
    const cardsEl = document.getElementById('sessionCards');
    const blockStatus = document.getElementById('blockStatusText');
    const blockBtn = document.getElementById('toggleBlockDateBtn');

    if (!badge || !cardsEl) return;

    badge.textContent = space.type === 'hall' ? `${space.name} · ${space.capacity}` : `${space.name} · ${space.subtitle}`;
    title.textContent = formatDisplayDate(ui.selectedDate);

    const blocked = isDateLocallyBlocked(space.id, ui.selectedDate);
    const reqs = getLocalRequestsForDate(space.id, ui.selectedDate);
    meta.textContent = blocked
      ? 'Marked unavailable locally in this browser.'
      : reqs.length
        ? `${reqs.length} local pending request(s) saved for this date.`
        : 'Open for booking enquiry (subject to venue confirmation).';

    const peak = getActivePeakForDate(ui.selectedDate);
    const peakBanner = document.getElementById('selectedDatePeakBanner');
    if (peakBanner) {
      if (peak && peak.increasePercent > 0) {
        peakBanner.style.display = 'block';
        peakBanner.innerHTML = `<strong>Seasonal High-Demand Date:</strong> ${escapeHTML(peak.label)} (+${peak.increasePercent}% above base tariff). Rates never drop below the fixed tariff.`;
      } else {
        peakBanner.style.display = 'none';
      }
    }

    // Room check-in/check-out box
    if (space.type === 'room') {
      roomStayBox.style.display = 'flex';
      soundBox.style.display = 'none';
      const inEl = document.getElementById('roomCheckIn');
      const outEl = document.getElementById('roomCheckOut');
      const gEl = document.getElementById('roomGuestsCount');
      if (ui.roomCheckIn < todayISO) ui.roomCheckIn = todayISO;
      if (ui.roomCheckOut <= ui.roomCheckIn) ui.roomCheckOut = addDaysISO(ui.roomCheckIn, 1);
      inEl.min = todayISO;
      inEl.value = ui.roomCheckIn;
      outEl.min = addDaysISO(ui.roomCheckIn, 1);
      outEl.value = ui.roomCheckOut;
      gEl.value = ui.roomGuests;

      const stayInfo = getRoomStayTotal(space, ui.roomCheckIn, ui.roomCheckOut);
      document.getElementById('roomStaySummary').innerHTML = `
        <span>${stayInfo.nights} × 24 hrs · ${ui.roomGuests} guest${ui.roomGuests > 1 ? 's' : ''}${stayInfo.peakCount ? ' · Includes peak date(s)' : ''}</span>
        <strong>${formatINR(stayInfo.total)} ${stayInfo.peakCount ? 'est.' : 'fixed'}</strong>
      `;
    } else {
      roomStayBox.style.display = 'none';
      const sRate = getSoundRate(space);
      if (space.soundAvailable) {
        soundBox.style.display = 'flex';
        soundCb.disabled = sRate == null;
        soundCb.checked = sRate != null && ui.addSound;
        soundLabel.textContent = sRate != null ? 'Include Sound System' : 'Sound system (enquire with venue)';
        soundPrice.textContent = sRate != null ? `+${formatINR(sRate)}` : 'Enquire';
      } else {
        soundBox.style.display = 'none';
      }
    }

    // Session cards
    const sessions = getSessionsForSpace(space);
    cardsEl.innerHTML = sessions.map((ses) => {
      const isRoomStay = space.type === 'room' && ses.id === 'overnight';
      const stayInfo = isRoomStay ? getRoomStayTotal(space, ui.roomCheckIn, ui.roomCheckOut) : null;
      const unitRate = getRateForDate(space, ses.id, ui.selectedDate);
      const nights = stayInfo ? stayInfo.nights : 1;
      const sRate = (space.type === 'hall' && ui.addSound && getSoundRate(space) != null) ? getSoundRate(space) : 0;
      const total = (stayInfo ? stayInfo.total : unitRate) + sRate;
      const inCart = isInCart(space.id, ui.selectedDate, ses.id);
      const pillHTML = blocked
        ? '<span class="status-pill blocked">Marked Unavailable</span>'
        : inCart
          ? '<span class="status-pill incart">In Selection</span>'
          : '<span class="status-pill available">Open for Enquiry</span>';

      const subLine = isRoomStay
        ? `${ui.roomCheckIn} → ${ui.roomCheckOut} (${nights} × 24 hrs)`
        : ses.time;

      const btnLabel = blocked
        ? 'Unavailable'
        : inCart
          ? 'Remove'
          : 'Add to Request';

      const peakExtraNote = stayInfo && stayInfo.peakCount
        ? ` · Seasonal: ${stayInfo.labels.join(', ')}`
        : (!isRoomStay && peak && peak.increasePercent > 0 ? ` · Includes ${peak.label} (+${peak.increasePercent}%)` : '');

      return `
        <div class="session-card ${inCart ? 'is-in-cart' : ''} ${blocked ? 'is-unavailable' : ''}">
          <div class="session-card-top">
            <div>
              <strong>${escapeHTML(ses.label)}</strong>
              <small>${escapeHTML(subLine)}</small>
            </div>
            <div class="session-price">${formatINR(total)}</div>
          </div>
          <p class="session-note">
            ${escapeHTML(ses.note)}${escapeHTML(peakExtraNote)}
            ${sRate > 0 ? ` · Includes sound system (+${formatINR(sRate)})` : ''}
          </p>
          <div class="session-card-foot">
            ${pillHTML}
            <button type="button" class="btn ${inCart ? 'btn-outline' : 'btn-primary'} btn-sm"
              data-toggle-session="${escapeHTML(ses.id)}" ${blocked ? 'disabled' : ''}>
              ${btnLabel}
            </button>
          </div>
        </div>
      `;
    }).join('');

    blockStatus.textContent = blocked ? 'Marked unavailable locally' : 'Local note: open for enquiry';
    blockBtn.textContent = blocked ? 'Clear Local Mark' : 'Mark Date Locally';
  }

  // ---------------- Session Rate Estimator Setup ----------------
  function renderSetupPanel() {
    const renderGroup = (containerId, list, key) => {
      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = list.map((ses, idx) => `
        <div style="display:grid;grid-template-columns:1fr 90px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line-soft);">
          <div>
            <strong style="font-size:13.5px;color:var(--navy);display:block;">${escapeHTML(ses.label)}</strong>
            <span style="font-size:11.5px;color:var(--muted);">${escapeHTML(ses.time)} ${ses.supplied ? '· Supplied rate' : '· Estimated split'}</span>
          </div>
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:var(--muted);">
            <input type="number" min="10" max="200" step="5" class="rate-input" style="width:68px;"
              data-mult-group="${key}" data-mult-idx="${idx}" value="${Math.round(ses.multiplier * 100)}">
            %
          </label>
        </div>
      `).join('');
    };

    renderGroup('hallSessionConfigList', state.hallSessions, 'hallSessions');

    const roomCfgEl = document.getElementById('roomSessionConfigList');
    if (roomCfgEl) {
      roomCfgEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;gap:10px;">
          <div>
            <strong style="font-size:13.5px;color:var(--navy);display:block;">24-Hour Fixed Room Tariff</strong>
            <span style="font-size:12px;color:var(--muted);">Rooms are rented only at their fixed supplied tariff for 24 hours. No partial/day-use splits apply.</span>
          </div>
          <span class="status-pill available" style="flex-shrink:0;">100% Fixed</span>
        </div>
      `;
    }

    const tbody = document.getElementById('rateOverrideBody');
    if (!tbody) return;
    tbody.innerHTML = EVB_SPACES.map((sp) => {
      const isHall = sp.type === 'hall';
      const sRate = getSoundRate(sp);
      const minAttr = isHall ? '0' : String(sp.baseRate);
      return `
        <tr>
          <td><strong style="color:var(--navy);">${escapeHTML(sp.name)}</strong><br><small style="color:var(--muted);">${escapeHTML(sp.subtitle)}</small></td>
          <td>${isHall ? 'Hall' : 'Room (24-hr fixed)'}</td>
          <td>${isHall ? `<input type="number" min="0" class="rate-input" data-ov-space="${escapeHTML(sp.id)}" data-ov-key="morning" value="${getSessionRate(sp, 'morning')}">` : '<span style="color:var(--muted);">—</span>'}</td>
          <td>${isHall ? `<input type="number" min="0" class="rate-input" data-ov-space="${escapeHTML(sp.id)}" data-ov-key="evening" value="${getSessionRate(sp, 'evening')}">` : '<span style="color:var(--muted);">—</span>'}</td>
          <td><input type="number" min="${minAttr}" class="rate-input" data-ov-space="${escapeHTML(sp.id)}" data-ov-key="${isHall ? 'fullday' : 'overnight'}" value="${getSessionRate(sp, isHall ? 'fullday' : 'overnight')}">${!isHall ? `<br><small style="color:var(--muted);">Min ${formatINR(sp.baseRate)}</small>` : ''}</td>
          <td>${isHall ? `<input type="number" min="0" class="rate-input" placeholder="Enquire" data-ov-space="${escapeHTML(sp.id)}" data-ov-key="soundRate" value="${sRate != null ? sRate : ''}">` : '<span style="color:var(--muted);">—</span>'}</td>
        </tr>
      `;
    }).join('');
    renderPeakPeriods();
  }

  function renderPeakPeriods() {
    const listEl = document.getElementById('peakPeriodsList');
    if (!listEl) return;
    if (!state.seasonalPeriods.length) {
      listEl.innerHTML = '<p style="font-size:12.5px;color:var(--muted);margin:0;">No seasonal high-demand rules added yet. Base fixed tariffs apply to all dates.</p>';
      return;
    }
    listEl.innerHTML = state.seasonalPeriods.map((p) => `
      <div class="peak-rule-item">
        <div>
          <strong style="color:var(--navy);">${escapeHTML(p.label)}</strong>
          <div style="font-size:12px;color:var(--muted);">${escapeHTML(p.start)} → ${escapeHTML(p.end)} · <strong style="color:var(--crimson);">+${Number(p.increasePercent)}%</strong> above base tariff</div>
        </div>
        <button type="button" class="btn-danger-link" data-remove-peak="${escapeHTML(p.id)}">Remove</button>
      </div>
    `).join('');
  }

  // ---------------- Cart / Selection Management ----------------
  function toggleSessionInCart(sessionId) {
    const space = getSpace(ui.selectedSpaceId);
    const sessions = getSessionsForSpace(space);
    const ses = sessions.find((s) => s.id === sessionId);
    if (!ses) return;

    const existingIdx = state.cart.findIndex((c) => {
      if (c.spaceId !== space.id || c.sessionId !== sessionId) return false;
      if (space.type === 'room' && sessionId === 'overnight') return c.checkIn === ui.roomCheckIn && c.checkOut === ui.roomCheckOut;
      return c.date === ui.selectedDate;
    });

    if (existingIdx >= 0) {
      state.cart.splice(existingIdx, 1);
      showToast(`Removed ${space.name} (${ses.shortLabel}) from selection.`, 'info');
    } else {
      const isOvernightRoom = space.type === 'room' && ses.id === 'overnight';
      const stayInfo = isOvernightRoom ? getRoomStayTotal(space, ui.roomCheckIn, ui.roomCheckOut) : null;
      const basePrice = stayInfo ? stayInfo.total : getRateForDate(space, ses.id, ui.selectedDate);
      const nights = stayInfo ? stayInfo.nights : 1;
      const peak = !isOvernightRoom ? getActivePeakForDate(ui.selectedDate) : null;
      const hasPeak = Boolean((stayInfo && stayInfo.peakCount > 0) || (peak && peak.increasePercent > 0));
      const peakNote = stayInfo && stayInfo.peakCount > 0
        ? stayInfo.labels.join(', ')
        : (peak && peak.increasePercent > 0 ? `${peak.label} (+${peak.increasePercent}%)` : '');
      const sRate = (space.type === 'hall' && ui.addSound && getSoundRate(space) != null) ? getSoundRate(space) : 0;

      state.cart.push({
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        spaceId: space.id,
        spaceName: space.name,
        spaceSubtitle: space.subtitle,
        spaceType: space.type,
        date: isOvernightRoom ? ui.roomCheckIn : ui.selectedDate,
        checkIn: isOvernightRoom ? ui.roomCheckIn : null,
        checkOut: isOvernightRoom ? ui.roomCheckOut : null,
        nights: nights,
        guests: space.type === 'room' ? ui.roomGuests : null,
        sessionId: ses.id,
        sessionLabel: ses.label,
        sessionTime: ses.time,
        suppliedRate: Boolean(ses.supplied) && !hasPeak,
        seasonalNote: peakNote,
        addSound: sRate > 0,
        soundRate: sRate,
        soundEnquiryNeeded: space.id === 'top-hall',
        basePrice: basePrice,
        totalPrice: basePrice + sRate
      });
      showToast(`Added ${space.name} — ${ses.shortLabel} to your booking request.`, 'success');
    }

    saveState();
    updateCartBadges(true);
    renderSessionPane();
    renderCartDrawer();
  }

  function updateCartBadges(bump = false) {
    const count = state.cart.length;
    const total = getCartTotal();
    const cartBadge = document.getElementById('cartCountBadge');
    const tbCount = document.getElementById('toolbarCartCount');
    const reqBadge = document.getElementById('bookingsCountBadge');
    const fcb = document.getElementById('floatingCartBar');

    if (cartBadge) {
      cartBadge.textContent = count;
      if (bump) {
        cartBadge.classList.remove('bump');
        void cartBadge.offsetWidth;
        cartBadge.classList.add('bump');
      }
    }
    if (tbCount) tbCount.textContent = count;
    if (reqBadge) reqBadge.textContent = state.requests.filter((r) => r.status !== 'cancelled').length;

    if (fcb) {
      fcb.classList.toggle('visible', count > 0);
      document.getElementById('fcbTitle').textContent = `${count} item${count === 1 ? '' : 's'} selected`;
      document.getElementById('fcbTotal').textContent = `${formatINR(total)} estimated`;
    }
  }

  function renderCartDrawer() {
    const body = document.getElementById('cartDrawerBody');
    const foot = document.getElementById('cartDrawerFoot');
    if (!body || !foot) return;

    if (!state.cart.length) {
      body.innerHTML = `
        <div class="empty-state">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>
          <p style="margin:0;font-weight:700;color:var(--navy);">No rooms or halls selected</p>
          <p style="font-size:13px;margin:6px 0 0;">Pick a space and date from the Booking Calendar to start your request.</p>
        </div>
      `;
      foot.innerHTML = `<button type="button" class="btn btn-navy btn-full" data-close="cartDrawer">Browse Spaces</button>`;
      return;
    }

    body.innerHTML = state.cart.map((item) => `
      <div class="cart-item">
        <div class="cart-item-top">
          <div>
            <strong>${escapeHTML(item.spaceName)} · ${escapeHTML(item.sessionLabel)}</strong>
            <div class="cart-item-meta">
              ${item.checkIn && item.checkOut
                ? `${formatDisplayDate(item.checkIn)} → ${formatDisplayDate(item.checkOut)} (${item.nights} night${item.nights > 1 ? 's' : ''}${item.guests ? `, ${item.guests} guest${item.guests > 1 ? 's' : ''}` : ''})`
                : formatDisplayDate(item.date)}
            </div>
            ${item.addSound ? `<div class="cart-item-meta" style="color:var(--crimson);">+ Sound system (${formatINR(item.soundRate)})</div>` : ''}
            ${item.soundEnquiryNeeded ? `<div class="cart-item-meta" style="color:var(--amber);">Sound system charge: enquire with venue</div>` : ''}
          </div>
          <button type="button" class="btn-danger-link" data-remove-cart="${escapeHTML(item.uid)}">Remove</button>
        </div>
        <div class="cart-item-foot">
          <span class="status-pill pending">${item.suppliedRate ? 'Supplied Rate' : 'Estimate'}</span>
          <strong style="color:var(--navy);font-size:16px;">${formatINR(item.totalPrice)}</strong>
        </div>
      </div>
    `).join('');

    const total = getCartTotal();
    const adv = Math.round(total * (EVB_VENUE.advancePercent / 100));
    foot.innerHTML = `
      <div class="summary-lines">
        <div class="summary-line"><span>Estimated 30% Advance</span><span>${formatINR(adv)}</span></div>
        <div class="summary-line total"><span>Total Tariff Estimate</span><span>${formatINR(total)}</span></div>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin:0 0 12px;">Confirm final taxes, duration, and availability with the venue desk.</p>
      <button type="button" class="btn btn-primary btn-full btn-lg" id="drawerProceedBtn">Continue to Details &amp; Request</button>
    `;
  }

  function renderRequestsDrawer() {
    const body = document.getElementById('bookingsDrawerBody');
    if (!body) return;
    if (!state.requests.length) {
      body.innerHTML = `
        <div class="empty-state">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <p style="margin:0;font-weight:700;color:var(--navy);">No booking requests yet</p>
          <p style="font-size:13px;margin:6px 0 0;">Requests you submit here are saved locally with a reference ID.</p>
        </div>
      `;
      return;
    }

    body.innerHTML = state.requests.slice().reverse().map((req) => `
      <div class="cart-item">
        <div class="cart-item-top">
          <div>
            <strong style="font-family:monospace;">${escapeHTML(req.id)}</strong>
            <div class="cart-item-meta">${escapeHTML(req.customerName)} · ${escapeHTML(req.eventType)}</div>
            <div class="cart-item-meta">${escapeHTML(req.phone)}</div>
          </div>
          <span class="status-pill ${req.status === 'cancelled' ? 'blocked' : 'pending'}">
            ${req.status === 'cancelled' ? 'Cancelled' : 'Pending'}
          </span>
        </div>
        <div style="margin-top:8px;font-size:12.5px;color:var(--ink);display:grid;gap:4px;">
          ${req.items.map((it) => `<div>• ${escapeHTML(it.spaceName)} — ${escapeHTML(it.sessionLabel)} (${it.checkIn ? `${it.checkIn}→${it.checkOut}` : it.date})</div>`).join('')}
        </div>
        <div class="cart-item-foot">
          <span style="font-size:12px;color:var(--muted);">Est. ${formatINR(req.totalAmount)} · ${escapeHTML(req.paymentPrefLabel)}</span>
          ${req.status !== 'cancelled' ? `<button type="button" class="btn-danger-link" data-cancel-req="${escapeHTML(req.id)}">Cancel</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  // ---------------- Drawers & Modals Controller ----------------
  let openOverlayIds = [];

  function syncBackdrop() {
    const bd = document.getElementById('backdrop');
    bd.classList.toggle('open', openOverlayIds.length > 0);
    document.body.classList.toggle('modal-open', openOverlayIds.length > 0);
  }

  function openOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!openOverlayIds.includes(id)) openOverlayIds.push(id);
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    syncBackdrop();
  }

  function closeOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    openOverlayIds = openOverlayIds.filter((x) => x !== id);
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    syncBackdrop();
  }

  function closeAllOverlays() {
    [...openOverlayIds].forEach((id) => closeOverlay(id));
  }

  // ---------------- Checkout / Booking Request Modal ----------------
  function openCheckout() {
    if (!state.cart.length) {
      showToast('Please select a room or hall session first.', 'error');
      document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    closeOverlay('cartDrawer');
    ui.checkoutStep = 1;
    // Prefill sensible defaults from cart
    const hasRoom = state.cart.every((i) => i.spaceType === 'room');
    const evSel = document.getElementById('custEventType');
    if (evSel && hasRoom) evSel.value = 'Guest Room Stay';
    renderCheckoutUI();
    openOverlay('checkoutModal');
  }

  function renderPaymentPrefs() {
    const grid = document.getElementById('paymentPrefGrid');
    if (!grid) return;
    grid.innerHTML = PAYMENT_PREFERENCES.map((p) => `
      <button type="button" class="pay-pref-card ${ui.payPreference === p.id ? 'selected' : ''}" data-paypref="${escapeHTML(p.id)}">
        <strong>${escapeHTML(p.label)}</strong>
        <small>${escapeHTML(p.desc)}</small>
      </button>
    `).join('');
  }

  function renderCheckoutUI() {
    document.querySelectorAll('.checkout-step').forEach((s, i) => {
      s.classList.toggle('active', i + 1 === ui.checkoutStep);
    });
    document.querySelectorAll('#checkoutStepper .step-node').forEach((n) => {
      const s = Number(n.dataset.step);
      n.classList.toggle('active', s === ui.checkoutStep);
      n.classList.toggle('done', s < ui.checkoutStep);
    });

    const backBtn = document.getElementById('checkoutBackBtn');
    const nextBtn = document.getElementById('checkoutNextBtn');

    if (ui.checkoutStep === 1) {
      const prev = document.getElementById('checkoutItemPreview');
      prev.innerHTML = `
        <div class="receipt-box" style="margin-top:0;padding:12px 16px;">
          <strong style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);">Selected Items (${state.cart.length})</strong>
          <div style="margin-top:6px;display:grid;gap:4px;font-size:13.5px;">
            ${state.cart.map((c) => `
              <div style="display:flex;justify-content:space-between;gap:10px;">
                <span>${escapeHTML(c.spaceName)} · ${escapeHTML(c.sessionLabel)}</span>
                <strong style="color:var(--navy);">${formatINR(c.totalPrice)}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      backBtn.style.visibility = 'hidden';
      nextBtn.textContent = 'Review Summary';
      nextBtn.onclick = handleStep1Next;
    } else if (ui.checkoutStep === 2) {
      const total = getCartTotal();
      const adv = Math.round(total * (EVB_VENUE.advancePercent / 100));
      document.getElementById('advanceAmtDisplay').textContent = formatINR(adv);
      document.getElementById('fullAmtDisplay').textContent = formatINR(total);
      document.getElementById('balanceRemainingDisplay').textContent = `Balance estimate: ${formatINR(total - adv)} at venue`;

      const sumEl = document.getElementById('checkoutSummaryBreakdown');
      sumEl.innerHTML = `
        <div class="receipt-header">
          <strong>Booking Tariff Breakdown</strong>
          <span class="status-pill pending">Estimate · Unpaid</span>
        </div>
        <div class="summary-lines" style="margin-bottom:0;">
          ${state.cart.map((c) => `
            <div class="summary-line">
              <span>${escapeHTML(c.spaceName)} (${escapeHTML(c.sessionLabel)}${c.addSound ? ' + Sound' : ''})</span>
              <span>${formatINR(c.totalPrice)}</span>
            </div>
          `).join('')}
          <div class="summary-line total"><span>Total Tariff Estimate</span><span>${formatINR(total)}</span></div>
        </div>
      `;
      renderPaymentPrefs();
      backBtn.style.visibility = 'visible';
      backBtn.onclick = () => { ui.checkoutStep = 1; renderCheckoutUI(); };
      nextBtn.textContent = 'Submit Booking Request';
      nextBtn.onclick = submitBookingRequest;
    } else if (ui.checkoutStep === 3) {
      renderReceipt();
      backBtn.style.visibility = 'visible';
      backBtn.textContent = 'Print Reference';
      backBtn.onclick = () => window.print();
      nextBtn.textContent = 'Done';
      nextBtn.onclick = () => {
        backBtn.textContent = 'Back';
        closeOverlay('checkoutModal');
      };
    }
  }

  function handleStep1Next() {
    const name = document.getElementById('custName').value.trim();
    const phone = document.getElementById('custPhone').value.trim();
    const email = document.getElementById('custEmail').value.trim();
    if (!name) {
      showToast('Please enter your full name.', 'error');
      document.getElementById('custName').focus();
      return;
    }
    if (!phone || phone.replace(/\D/g, '').length < 7) {
      showToast('Please enter a valid contact number.', 'error');
      document.getElementById('custPhone').focus();
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Please enter a valid email address.', 'error');
      document.getElementById('custEmail').focus();
      return;
    }
    ui.checkoutStep = 2;
    renderCheckoutUI();
  }

  function submitBookingRequest() {
    const total = getCartTotal();
    const adv = Math.round(total * (EVB_VENUE.advancePercent / 100));
    const prefObj = PAYMENT_PREFERENCES.find((p) => p.id === ui.payPreference) || PAYMENT_PREFERENCES[0];

    const request = {
      id: generateRefId(),
      createdAt: new Date().toISOString(),
      status: 'pending_confirmation',
      paymentStatus: 'not_charged',
      customerName: document.getElementById('custName').value.trim(),
      phone: document.getElementById('custPhone').value.trim(),
      email: document.getElementById('custEmail').value.trim(),
      eventType: document.getElementById('custEventType').value,
      guests: document.getElementById('custGuests').value.trim(),
      duration: document.getElementById('custDuration').value.trim(),
      notes: document.getElementById('custNotes').value.trim(),
      payMode: ui.payMode,
      estimatedDeposit: ui.payMode === 'advance' ? adv : total,
      totalAmount: total,
      paymentPrefId: prefObj.id,
      paymentPrefLabel: prefObj.label,
      items: deepClone(state.cart)
    };

    state.requests.push(request);
    ui.lastRequest = request;
    state.cart = [];
    saveState();

    updateCartBadges(false);
    renderCartDrawer();
    renderRequestsDrawer();
    renderCalendar();

    ui.checkoutStep = 3;
    renderCheckoutUI();
    showToast(`Booking request saved: ${request.id}`, 'success');
  }

  function renderReceipt() {
    const r = ui.lastRequest;
    const el = document.getElementById('receiptDetails');
    if (!r || !el) return;
    el.innerHTML = `
      <div class="receipt-header">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);">Reference ID</div>
          <div class="receipt-id">${escapeHTML(r.id)}</div>
        </div>
        <span class="status-pill pending">Pending Venue Confirmation</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:12px;">
        <div><span style="color:var(--muted);">Guest Name:</span><br><strong>${escapeHTML(r.customerName)}</strong></div>
        <div><span style="color:var(--muted);">Contact:</span><br><strong>${escapeHTML(r.phone)}</strong></div>
        <div><span style="color:var(--muted);">Event / Purpose:</span><br><strong>${escapeHTML(r.eventType)}</strong></div>
        <div><span style="color:var(--muted);">Payment Preference:</span><br><strong>${escapeHTML(r.paymentPrefLabel)}</strong></div>
      </div>
      <div style="border-top:1px dashed var(--line);padding-top:10px;font-size:13px;display:grid;gap:6px;">
        ${r.items.map((it) => `
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <span>${escapeHTML(it.spaceName)} · ${escapeHTML(it.sessionLabel)} (${it.checkIn ? `${it.checkIn} → ${it.checkOut}` : it.date})</span>
            <strong>${formatINR(it.totalPrice)}</strong>
          </div>
        `).join('')}
      </div>
      <div class="summary-lines" style="margin-top:12px;margin-bottom:0;">
        <div class="summary-line total"><span>Total Tariff Estimate</span><span>${formatINR(r.totalAmount)}</span></div>
        <div class="summary-line"><span>Amount Charged Now</span><strong style="color:var(--emerald);">₹0 (Gateway Not Connected)</strong></div>
      </div>
      <p style="font-size:12px;color:var(--muted);margin:12px 0 0;">
        This reference is saved locally in your browser. Please verify availability, taxes, and payment instructions directly with Ettumanoor Vyapara Bhavan.
      </p>
    `;
  }

  // ---------------- Gallery & Lightbox ----------------
  function renderGallery() {
    const el = document.getElementById('masonryGallery');
    if (!el) return;
    const items = EVB_GALLERY.filter((g) => ui.galleryFilter === 'all' || g.cat === ui.galleryFilter);
    el.innerHTML = items.map((g, idx) => `
      <button type="button" class="gallery-tile" data-gallery-idx="${idx}" aria-label="View ${escapeHTML(g.caption)}">
        <img loading="lazy" src="${escapeHTML(g.src)}" alt="${escapeHTML(g.caption)}">
        <span class="gallery-caption">${escapeHTML(g.caption)}</span>
      </button>
    `).join('');
  }

  function openLightbox(items, idx) {
    ui.lightboxItems = items;
    ui.lightboxIdx = idx;
    updateLightbox();
    const lb = document.getElementById('lightbox');
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function updateLightbox() {
    const item = ui.lightboxItems[ui.lightboxIdx];
    if (!item) return;
    const img = document.getElementById('lbImg');
    const cap = document.getElementById('lbCaption');
    img.style.opacity = '0.3';
    img.style.transform = 'scale(0.97)';
    setTimeout(() => {
      img.src = item.src;
      img.alt = item.caption;
      cap.textContent = `${item.caption} (${ui.lightboxIdx + 1} / ${ui.lightboxItems.length})`;
      img.style.opacity = '1';
      img.style.transform = 'scale(1)';
    }, 100);
  }

  function closeLightbox() {
    const lb = document.getElementById('lightbox');
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    if (!openOverlayIds.length) document.body.classList.remove('modal-open');
  }

  // ---------------- Jump to Calendar Helper ----------------
  function focusSpaceInBooking(spaceId, dateISO) {
    ui.selectedSpaceId = spaceId;
    if (dateISO && dateISO >= todayISO) {
      ui.selectedDate = dateISO;
      ui.roomCheckIn = dateISO;
      ui.roomCheckOut = addDaysISO(dateISO, 1);
      const d = parseISODate(dateISO);
      ui.calYear = d.getFullYear();
      ui.calMonth = d.getMonth();
    }
    const calSel = document.getElementById('calSpaceSelect');
    const quickSel = document.getElementById('quickSpace');
    if (calSel) calSel.value = spaceId;
    if (quickSel) quickSel.value = spaceId;
    updateQuickSessions();

    // Ensure calendar tab is active
    ui.bookingMode = 'calendar';
    document.querySelectorAll('#bookingModeTabs .pill-tab').forEach((t) => {
      const active = t.dataset.mode === 'calendar';
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active);
    });
    document.getElementById('panelCalendar').classList.add('active');
    document.getElementById('panelSetup').classList.remove('active');
    refreshAllIndicators();

    renderCalendar();
    document.getElementById('booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------------- Wire Event Listeners ----------------
  function bindEvents() {
    // Sticky header shadow
    window.addEventListener('scroll', () => {
      document.getElementById('siteHeader').classList.toggle('scrolled', window.scrollY > 30);
    }, { passive: true });

    // Mobile menu
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const siteNav = document.getElementById('siteNav');
    mobileBtn.addEventListener('click', () => {
      const open = siteNav.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', open);
    });
    siteNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        siteNav.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });

    // Hero dots
    document.getElementById('heroDots').addEventListener('click', (e) => {
      const dot = e.target.closest('[data-slide]');
      if (!dot) return;
      setHeroSlide(Number(dot.dataset.slide));
      startHeroAuto();
    });

    // Quick booking bar
    document.getElementById('quickSpace').addEventListener('change', updateQuickSessions);
    document.getElementById('quickBookForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const spId = document.getElementById('quickSpace').value;
      const dt = document.getElementById('quickDate').value || todayISO;
      focusSpaceInBooking(spId, dt < todayISO ? todayISO : dt);
    });

    // Room filter tabs
    document.getElementById('roomFilterTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-tab');
      if (!btn) return;
      ui.roomFilter = btn.dataset.filter;
      document.querySelectorAll('#roomFilterTabs .pill-tab').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active);
      });
      movePillIndicator(document.getElementById('roomFilterTabs'), document.getElementById('roomFilterIndicator'));
      renderRooms();
    });

    // Booking mode tabs
    document.getElementById('bookingModeTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-tab');
      if (!btn) return;
      ui.bookingMode = btn.dataset.mode;
      document.querySelectorAll('#bookingModeTabs .pill-tab').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active);
      });
      movePillIndicator(document.getElementById('bookingModeTabs'), document.getElementById('bookingModeIndicator'));
      document.getElementById('panelCalendar').classList.toggle('active', ui.bookingMode === 'calendar');
      document.getElementById('panelSetup').classList.toggle('active', ui.bookingMode === 'setup');
      if (ui.bookingMode === 'setup') renderSetupPanel();
      else renderCalendar();
    });

    // Gallery filter tabs
    document.getElementById('galleryFilterTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-tab');
      if (!btn) return;
      ui.galleryFilter = btn.dataset.cat;
      document.querySelectorAll('#galleryFilterTabs .pill-tab').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active);
      });
      movePillIndicator(document.getElementById('galleryFilterTabs'), document.getElementById('galleryFilterIndicator'));
      renderGallery();
    });

    // Calendar space select & month nav
    document.getElementById('calSpaceSelect').addEventListener('change', (e) => {
      ui.selectedSpaceId = e.target.value;
      ui.addSound = false;
      renderCalendar();
    });

    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      ui.calMonth -= 1;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear -= 1; }
      ui.calAnimDir = 'prev';
      renderCalendar();
    });

    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      ui.calMonth += 1;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear += 1; }
      ui.calAnimDir = 'next';
      renderCalendar();
    });

    // Calendar day click
    document.getElementById('calGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-date]');
      if (!btn || btn.disabled) return;
      ui.selectedDate = btn.dataset.calDate;
      ui.roomCheckIn = ui.selectedDate;
      if (ui.roomCheckOut <= ui.roomCheckIn) ui.roomCheckOut = addDaysISO(ui.roomCheckIn, 1);
      renderCalendar();
    });

    // Room check-in / check-out / guests
    document.getElementById('roomCheckIn').addEventListener('change', (e) => {
      if (!e.target.value) return;
      ui.roomCheckIn = e.target.value < todayISO ? todayISO : e.target.value;
      ui.selectedDate = ui.roomCheckIn;
      if (ui.roomCheckOut <= ui.roomCheckIn) ui.roomCheckOut = addDaysISO(ui.roomCheckIn, 1);
      renderCalendar();
    });
    document.getElementById('roomCheckOut').addEventListener('change', (e) => {
      if (!e.target.value) return;
      ui.roomCheckOut = e.target.value <= ui.roomCheckIn ? addDaysISO(ui.roomCheckIn, 1) : e.target.value;
      renderSessionPane();
    });
    document.getElementById('roomGuestsCount').addEventListener('change', (e) => {
      ui.roomGuests = Math.max(1, Math.min(10, Number(e.target.value) || 1));
      renderSessionPane();
    });

    // Sound system add-on
    document.getElementById('soundAddonCheckbox').addEventListener('change', (e) => {
      ui.addSound = e.target.checked;
      renderSessionPane();
    });

    // Toggle local date mark
    document.getElementById('toggleBlockDateBtn').addEventListener('click', () => {
      const key = `${ui.selectedSpaceId}|${ui.selectedDate}`;
      if (state.localBlockedDates[key]) {
        delete state.localBlockedDates[key];
        showToast('Cleared local unavailable mark.', 'info');
      } else {
        state.localBlockedDates[key] = true;
        showToast('Date marked unavailable locally in this browser.', 'info');
      }
      saveState();
      renderCalendar();
    });

    // Session rate estimator edits
    document.getElementById('panelSetup').addEventListener('input', (e) => {
      const multInput = e.target.closest('[data-mult-group]');
      if (multInput) {
        const grp = multInput.dataset.multGroup;
        const idx = Number(multInput.dataset.multIdx);
        const pct = Math.max(10, Math.min(200, Number(multInput.value) || 100));
        state[grp][idx].multiplier = pct / 100;
        saveState();
        renderRooms();
        renderHalls();
        populateSpaceSelects();
        return;
      }
      const ovInput = e.target.closest('[data-ov-space]');
      if (ovInput) {
        const spId = ovInput.dataset.ovSpace;
        const key = ovInput.dataset.ovKey;
        const sp = getSpace(spId);
        if (!state.rateOverrides[spId]) state.rateOverrides[spId] = {};
        if (ovInput.value === '') {
          delete state.rateOverrides[spId][key];
        } else {
          let val = Math.max(0, Number(ovInput.value) || 0);
          if (sp.type === 'room' && key === 'overnight' && val < sp.baseRate) {
            val = sp.baseRate;
          }
          state.rateOverrides[spId][key] = val;
        }
        saveState();
        renderRooms();
        renderHalls();
        populateSpaceSelects();
      }
    });

    // Snap room tariff input value back to the minimum floor on commit/blur
    document.getElementById('panelSetup').addEventListener('change', (e) => {
      const ovInput = e.target.closest('[data-ov-space]');
      if (!ovInput || ovInput.value === '') return;
      const sp = getSpace(ovInput.dataset.ovSpace);
      const key = ovInput.dataset.ovKey;
      if (sp.type === 'room' && key === 'overnight' && (Number(ovInput.value) || 0) < sp.baseRate) {
        ovInput.value = sp.baseRate;
        state.rateOverrides[sp.id] = state.rateOverrides[sp.id] || {};
        state.rateOverrides[sp.id][key] = sp.baseRate;
        saveState();
        showToast(`${sp.name} cannot drop below fixed tariff (${formatINR(sp.baseRate)}).`, 'info');
      }
    });

    // Seasonal high-demand rule presets & creation (increase-only)
    document.getElementById('panelSetup').addEventListener('click', (e) => {
      const preset = e.target.closest('[data-peak-preset]');
      if (preset) {
        const lbl = document.getElementById('peakLabel');
        const st = document.getElementById('peakStart');
        const en = document.getElementById('peakEnd');
        if (lbl) lbl.value = preset.dataset.peakPreset;
        if (st && !st.value) st.value = todayISO;
        if (en && !en.value) en.value = addDaysISO(st && st.value ? st.value : todayISO, 2);
        lbl && lbl.focus();
        return;
      }

      if (e.target.id === 'addPeakPeriodBtn') {
        const label = (document.getElementById('peakLabel').value || '').trim();
        const start = document.getElementById('peakStart').value;
        const end = document.getElementById('peakEnd').value;
        const pct = Math.max(0, Math.min(200, Number(document.getElementById('peakPercent').value) || 0));
        if (!label || !start || !end) {
          showToast('Enter a seasonal label, start date, and end date.', 'error');
          return;
        }
        if (end < start) {
          showToast('End date must be on or after the start date.', 'error');
          return;
        }
        state.seasonalPeriods.push({
          id: `peak-${Date.now()}`,
          label,
          start,
          end,
          increasePercent: pct
        });
        saveState();
        renderPeakPeriods();
        renderCalendar();
        document.getElementById('peakLabel').value = '';
        showToast(`Added seasonal rule: ${label} (+${pct}%).`, 'success');
        return;
      }

      const rmPeak = e.target.closest('[data-remove-peak]');
      if (rmPeak) {
        state.seasonalPeriods = state.seasonalPeriods.filter((p) => p.id !== rmPeak.dataset.removePeak);
        saveState();
        renderPeakPeriods();
        renderCalendar();
        showToast('Removed seasonal rule.', 'info');
      }
    });

    document.getElementById('resetDemoDataBtn').addEventListener('click', () => {
      state.hallSessions = deepClone(DEFAULT_HALL_SESSIONS);
      state.roomSessions = deepClone(DEFAULT_ROOM_SESSIONS);
      state.rateOverrides = {};
      state.seasonalPeriods = [];
      saveState();
      renderSetupPanel();
      renderRooms();
      renderHalls();
      populateSpaceSelects();
      renderCalendar();
      showToast('Supplied venue rates restored.', 'success');
    });

    document.getElementById('applySetupBackBtn').addEventListener('click', () => {
      focusSpaceInBooking(ui.selectedSpaceId, ui.selectedDate);
    });

    // Pay amount cards & preference cards
    document.getElementById('payAmountGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-paymode]');
      if (!card) return;
      ui.payMode = card.dataset.paymode;
      document.querySelectorAll('#payAmountGrid .pay-option-card').forEach((c) => c.classList.toggle('selected', c === card));
    });

    document.getElementById('paymentPrefGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-paypref]');
      if (!card) return;
      ui.payPreference = card.dataset.paypref;
      renderPaymentPrefs();
    });

    // Global delegated clicks
    document.body.addEventListener('click', (e) => {
      const bookBtn = e.target.closest('[data-book-space]');
      if (bookBtn) {
        focusSpaceInBooking(bookBtn.dataset.bookSpace);
        return;
      }

      const spaceGal = e.target.closest('[data-open-space-gallery]');
      if (spaceGal) {
        const sp = getSpace(spaceGal.dataset.openSpaceGallery);
        openLightbox(sp.photos, 0);
        return;
      }

      const thumb = e.target.closest('[data-space-photo]');
      if (thumb) {
        const sp = getSpace(thumb.dataset.spacePhoto);
        openLightbox(sp.photos, Number(thumb.dataset.photoIdx) || 0);
        return;
      }

      const galTile = e.target.closest('[data-gallery-idx]');
      if (galTile) {
        const items = EVB_GALLERY.filter((g) => ui.galleryFilter === 'all' || g.cat === ui.galleryFilter);
        openLightbox(items, Number(galTile.dataset.galleryIdx) || 0);
        return;
      }

      const sesBtn = e.target.closest('[data-toggle-session]');
      if (sesBtn && !sesBtn.disabled) {
        toggleSessionInCart(sesBtn.dataset.toggleSession);
        return;
      }

      const rmCart = e.target.closest('[data-remove-cart]');
      if (rmCart) {
        state.cart = state.cart.filter((c) => c.uid !== rmCart.dataset.removeCart);
        saveState();
        updateCartBadges(false);
        renderCartDrawer();
        renderSessionPane();
        return;
      }

      const cancelReq = e.target.closest('[data-cancel-req]');
      if (cancelReq) {
        const found = state.requests.find((r) => r.id === cancelReq.dataset.cancelReq);
        if (found) {
          found.status = 'cancelled';
          saveState();
          updateCartBadges(false);
          renderRequestsDrawer();
          renderCalendar();
          showToast(`Request ${found.id} marked cancelled.`, 'info');
        }
        return;
      }

      const closeTarget = e.target.closest('[data-close]');
      if (closeTarget) {
        closeOverlay(closeTarget.dataset.close);
        return;
      }

      if (e.target.id === 'drawerProceedBtn') {
        openCheckout();
      }
    });

    // Header & Floating Bar triggers
    document.getElementById('openCartBtn').addEventListener('click', () => { renderCartDrawer(); openOverlay('cartDrawer'); });
    document.getElementById('openBookingsBtn').addEventListener('click', () => { renderRequestsDrawer(); openOverlay('bookingsDrawer'); });
    document.getElementById('openAdminBtn').addEventListener('click', () => openOverlay('adminModal'));
    document.getElementById('footerAdminBtn').addEventListener('click', () => openOverlay('adminModal'));
    document.getElementById('fcbCheckoutBtn').addEventListener('click', openCheckout);
    document.getElementById('jumpToCheckoutBtn').addEventListener('click', () => {
      if (state.cart.length) openCheckout();
      else { renderCartDrawer(); openOverlay('cartDrawer'); }
    });
    document.getElementById('backdrop').addEventListener('click', closeAllOverlays);

    // Lightbox controls
    document.getElementById('lbCloseBtn').addEventListener('click', closeLightbox);
    document.getElementById('lbPrevBtn').addEventListener('click', () => {
      ui.lightboxIdx = (ui.lightboxIdx - 1 + ui.lightboxItems.length) % ui.lightboxItems.length;
      updateLightbox();
    });
    document.getElementById('lbNextBtn').addEventListener('click', () => {
      ui.lightboxIdx = (ui.lightboxIdx + 1) % ui.lightboxItems.length;
      updateLightbox();
    });
    document.getElementById('lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox') closeLightbox();
    });

    // Keyboard accessibility
    window.addEventListener('keydown', (e) => {
      const lbOpen = document.getElementById('lightbox').classList.contains('open');
      if (lbOpen) {
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') { ui.lightboxIdx = (ui.lightboxIdx - 1 + ui.lightboxItems.length) % ui.lightboxItems.length; updateLightbox(); }
        if (e.key === 'ArrowRight') { ui.lightboxIdx = (ui.lightboxIdx + 1) % ui.lightboxItems.length; updateLightbox(); }
        return;
      }
      if (e.key === 'Escape' && openOverlayIds.length) {
        closeOverlay(openOverlayIds[openOverlayIds.length - 1]);
      }
    });

    window.addEventListener('resize', refreshAllIndicators);
  }

  // ---------------- Scroll Choreography (TravelApp-inspired) ----------------
  function initScrollChoreography() {
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const progressEl = document.getElementById('scrollProgress');
    const heroEl = document.querySelector('.hero');
    const heroSlidesEl = document.getElementById('heroSlides');
    const heroContentEl = document.querySelector('.hero-content');
    const navLinks = Array.from(document.querySelectorAll('.site-nav .nav-link[href^="#"]'));
    const sections = navLinks
      .map((a) => ({ link: a, el: document.querySelector(a.getAttribute('href')) }))
      .filter((s) => s.el);

    let ticking = false;
    function updateFrame() {
      ticking = false;
      const y = window.scrollY || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      if (progressEl) {
        progressEl.style.width = `${Math.min(100, (y / maxScroll) * 100).toFixed(2)}%`;
      }

      if (!prefersReduced && heroEl && heroSlidesEl && y <= heroEl.offsetHeight + 160) {
        const ratio = Math.min(1, y / Math.max(1, heroEl.offsetHeight));
        heroSlidesEl.style.transform = `translate3d(0, ${(y * 0.24).toFixed(1)}px, 0) scale(${(1 + ratio * 0.06).toFixed(3)})`;
        if (heroContentEl) {
          heroContentEl.style.transform = `translate3d(0, ${(y * 0.1).toFixed(1)}px, 0)`;
          heroContentEl.style.opacity = `${Math.max(0.25, 1 - ratio * 0.72).toFixed(3)}`;
        }
      }

      // Active navigation section spy
      let activeIdx = 0;
      const probeY = y + 160;
      sections.forEach((sec, idx) => {
        if (sec.el.offsetTop <= probeY) activeIdx = idx;
      });
      sections.forEach((sec, idx) => sec.link.classList.toggle('active', idx === activeIdx && y > 120));
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateFrame);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateFrame();
  }

  // ---------------- Boot ----------------
  function init() {
    const qDate = document.getElementById('quickDate');
    if (qDate) { qDate.min = todayISO; qDate.value = todayISO; }

    populateSpaceSelects();
    renderRooms();
    renderHalls();
    renderCalendar();
    renderGallery();
    renderCartDrawer();
    renderRequestsDrawer();
    updateCartBadges(false);
    bindEvents();
    startHeroAuto();
    initScrollReveal();
    initScrollChoreography();

    // Ensure sliding indicators measure after fonts/layout settle
    requestAnimationFrame(refreshAllIndicators);
    setTimeout(refreshAllIndicators, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
