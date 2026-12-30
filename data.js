/* ============================================================
   Ettumanoor Vyapara Bhavan — Verified Venue Data
   Follows room-image-mapping.json EXACTLY (13 unique room photos
   + 11 unique hall photos). Zero duplicated/mismatched images.
   ============================================================ */

const EVB_VENUE = {
  name: 'Ettumanoor Vyapara Bhavan',
  shortName: 'EVB',
  tagline: 'Guest House · Marriage Halls · Conference Spaces',
  locationShort: 'Ettumanoor, Kottayam, Kerala, India',
  address: 'Temple Road, Ettumanoor, Kottayam, Kerala 686631',
  mapsUrl: 'https://share.google/tR1d3Q8loUNbGGexV',
  advancePercent: 30,
  rateDisclaimer: 'Rates are shown as supplied. Please confirm current availability, booking duration, taxes and terms directly with the venue.',
  availabilityDisclaimer: 'Live database availability is not yet connected. Dates shown below reflect enquiry selection and any requests saved locally in this browser — final availability is confirmed by the venue office.',
  paymentDisclaimer: 'Online payment gateway is not connected (merchant credentials required). Selecting a payment preference records your choice with your booking request; no charge is processed.'
};

/**
 * Default session templates for the interactive calendar rate calculator.
 * Supplied brochure rates are assigned to Full Day (halls) and 24-Hr Fixed Tariff (rooms).
 */
const DEFAULT_HALL_SESSIONS = [
  {
    id: 'morning',
    label: 'Morning Session',
    time: 'Flexible morning slot',
    shortLabel: 'Morning',
    multiplier: 0.6,
    supplied: false,
    note: 'Estimated split — confirm exact morning timing & tariff with venue'
  },
  {
    id: 'evening',
    label: 'Evening Session',
    time: 'Flexible evening slot',
    shortLabel: 'Evening',
    multiplier: 0.6,
    supplied: false,
    note: 'Estimated split — confirm exact evening timing & tariff with venue'
  },
  {
    id: 'fullday',
    label: 'Full Day Hall Rent',
    time: 'Standard hall booking',
    shortLabel: 'Full Day',
    multiplier: 1.0,
    supplied: true,
    note: 'Supplied hall rent (confirm exact duration with venue)'
  }
];

const DEFAULT_ROOM_SESSIONS = [
  {
    id: 'overnight',
    label: '24-Hour Fixed Room Tariff',
    time: 'Full 24 hours per fixed rate',
    shortLabel: '24-Hr Stay',
    multiplier: 1.0,
    supplied: true,
    note: 'Fixed room tariff for 24-hour use (may increase during seasonal peaks like Ulsavam/exams, never below fixed tariff)'
  }
];

/**
 * Strictly verified venue spaces — organized under assets/halls/ and assets/rooms/.
 * NO invented facilities, capacities, or altered tariffs.
 */
const EVB_SPACES = [
  // ---------- FOUR EVENT HALLS ----------
  {
    id: 'main-hall',
    type: 'hall',
    number: '01',
    name: 'Main Hall',
    subtitle: 'Marriage & Large Event Hall',
    capacity: '350–400 seating',
    maxGuests: 400,
    baseRate: 24500,
    rateLabel: 'hall rent',
    ac: false,
    acLabel: '350–400 seating',
    soundAvailable: true,
    soundRate: 5000,
    soundNote: 'Sound system available at an extra ₹5,000',
    features: ['350–400 seating', 'Stage', 'Common generator power backup'],
    description: 'Spacious event hall suited for weddings, receptions, large family functions, and conferences.',
    cover: 'assets/halls/hall-photo-01.jpg',
    photos: [
      { src: 'assets/halls/hall-photo-01.jpg', caption: 'Main Hall — Stage and decorated seating' },
      { src: 'assets/halls/hall-photo-03.jpg', caption: 'Main Hall — Celebration setup' },
      { src: 'assets/halls/hall-photo-05.jpg', caption: 'Main Hall — Auditorium seating' },
      { src: 'assets/halls/hall-photo-04.jpg', caption: 'Main Hall — Interior view' },
      { src: 'assets/halls/hall-photo-02.jpg', caption: 'Main Hall — Stage arrangement' }
    ]
  },
  {
    id: 'top-hall',
    type: 'hall',
    number: '02',
    name: 'Top Hall',
    subtitle: 'Dining & Event Space',
    capacity: '200 seating',
    maxGuests: 200,
    baseRate: 12500,
    rateLabel: 'hall rent',
    ac: false,
    acLabel: '200 seating',
    soundAvailable: true,
    soundRate: null,
    soundNote: 'Please enquire about sound-system charges',
    features: ['200 seating', 'Kitchen facility', 'Generator power backup'],
    description: 'Event and dining hall with kitchen facility and generator power backup.',
    cover: 'assets/halls/hall-photo-07.jpg',
    photos: [
      { src: 'assets/halls/hall-photo-07.jpg', caption: 'Top Hall — Dining arrangement' },
      { src: 'assets/halls/hall-photo-08.jpg', caption: 'Top Hall — Interior view' },
      { src: 'assets/halls/hall-photo-06.jpg', caption: 'Top Hall — Setup view' }
    ]
  },
  {
    id: 'lords-hall',
    type: 'hall',
    number: '03',
    name: 'Lords Hall',
    subtitle: 'Air-Conditioned Event Hall',
    capacity: 'Maximum 70 people',
    maxGuests: 70,
    baseRate: 4500,
    rateLabel: 'hall rent',
    ac: true,
    acLabel: 'Fully air-conditioned',
    soundAvailable: true,
    soundRate: 750,
    soundNote: 'Sound system available at an extra ₹750',
    features: ['Maximum 70 people', 'Fully air-conditioned'],
    description: 'Fully air-conditioned hall suited for meetings, engagements, receptions, and intimate celebrations.',
    cover: 'assets/halls/hall-photo-09.jpg',
    photos: [
      { src: 'assets/halls/hall-photo-09.jpg', caption: 'Lords Hall — Air-conditioned hall with stage' },
      { src: 'assets/halls/hall-photo-10.jpg', caption: 'Lords Hall — Seating view' }
    ]
  },
  {
    id: 'commons-hall',
    type: 'hall',
    number: '04',
    name: "Common's Hall",
    subtitle: 'Non-AC Event & Meeting Hall',
    capacity: 'Maximum 70 people',
    maxGuests: 70,
    baseRate: 2500,
    rateLabel: 'hall rent',
    ac: false,
    acLabel: 'Non-AC hall',
    soundAvailable: true,
    soundRate: 750,
    soundNote: 'Sound system available at an extra ₹750',
    features: ['Maximum 70 people', 'Non-AC hall'],
    description: 'Non-AC hall suitable for meetings, conferences, and compact family gatherings.',
    cover: 'assets/halls/hall-photo-11.jpg',
    photos: [
      { src: 'assets/halls/hall-photo-11.jpg', caption: "Common's Hall — Conference seating layout" }
    ]
  },

  // ---------- NINE GUEST ROOMS (EXACT CORRECTION ZIP MAPPING) ----------
  {
    id: 'room-305',
    type: 'room',
    number: '305',
    name: 'Room 305',
    subtitle: 'A/C Suite',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 3600,
    rateLabel: 'room rate',
    ac: true,
    acLabel: 'A/C Suite',
    features: ['A/C Suite'],
    description: 'A/C Suite guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹3,600.',
    cover: 'assets/rooms/room-305-02.jpg',
    photos: [
      { src: 'assets/rooms/room-305-02.jpg', caption: 'Room 305 — A/C Suite (Photo 1)' },
      { src: 'assets/rooms/room-305-01.jpg', caption: 'Room 305 — A/C Suite (Photo 2)' }
    ]
  },
  {
    id: 'room-303',
    type: 'room',
    number: '303',
    name: 'Room 303',
    subtitle: 'A/C Double Deluxe',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1875,
    rateLabel: 'room rate',
    ac: true,
    acLabel: 'A/C Double Deluxe',
    features: ['A/C Double Deluxe'],
    description: 'A/C Double Deluxe guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,875.',
    cover: 'assets/rooms/room-303-01.jpg',
    coverPosition: 'center 60%',
    photos: [
      { src: 'assets/rooms/room-303-01.jpg', caption: 'Room 303 — A/C Double Deluxe' }
    ]
  },
  {
    id: 'room-304',
    type: 'room',
    number: '304',
    name: 'Room 304',
    subtitle: 'A/C Double Deluxe',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1875,
    rateLabel: 'room rate',
    ac: true,
    acLabel: 'A/C Double Deluxe',
    features: ['A/C Double Deluxe'],
    description: 'A/C Double Deluxe guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,875.',
    cover: 'assets/rooms/room-304-01.jpg',
    coverPosition: 'center 58%',
    photos: [
      { src: 'assets/rooms/room-304-01.jpg', caption: 'Room 304 — A/C Double Deluxe' }
    ]
  },
  {
    id: 'room-308',
    type: 'room',
    number: '308',
    name: 'Room 308',
    subtitle: 'A/C Double',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1550,
    rateLabel: 'room rate',
    ac: true,
    acLabel: 'A/C Double',
    features: ['A/C Double'],
    description: 'A/C Double guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,550.',
    cover: 'assets/rooms/room-308-01.jpg',
    coverPosition: 'center 62%',
    photos: [
      { src: 'assets/rooms/room-308-01.jpg', caption: 'Room 308 — A/C Double' }
    ]
  },
  {
    id: 'room-301',
    type: 'room',
    number: '301',
    name: 'Room 301',
    subtitle: 'Non-A/C 4-Bedded',
    capacity: '4-Bedded (confirm max guests)',
    maxGuests: null,
    baseRate: 1800,
    rateLabel: 'room rate',
    ac: false,
    acLabel: 'Non-A/C 4-Bedded',
    features: ['Non-A/C', '4-Bedded'],
    description: 'Non-A/C 4-Bedded guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,800.',
    cover: 'assets/rooms/room-301-01.jpg',
    photos: [
      { src: 'assets/rooms/room-301-01.jpg', caption: 'Room 301 — Non-A/C 4-Bedded (Photo 1)' },
      { src: 'assets/rooms/room-301-02.jpg', caption: 'Room 301 — Non-A/C 4-Bedded (Photo 2)' }
    ]
  },
  {
    id: 'room-302',
    type: 'room',
    number: '302',
    name: 'Room 302',
    subtitle: 'Non-A/C Double with Sit-out',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1475,
    rateLabel: 'room rate',
    ac: false,
    acLabel: 'Non-A/C · Sit-out',
    features: ['Non-A/C Double', 'Sit-out'],
    description: 'Non-A/C Double with Sit-out guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,475.',
    cover: 'assets/rooms/room-302-01.jpg',
    photos: [
      { src: 'assets/rooms/room-302-01.jpg', caption: 'Room 302 — Non-A/C Double with Sit-out (Photo 1)' },
      { src: 'assets/rooms/room-302-02.jpg', caption: 'Room 302 — Sit-out area (Photo 2)' }
    ]
  },
  {
    id: 'room-307',
    type: 'room',
    number: '307',
    name: 'Room 307',
    subtitle: 'Non-A/C Deluxe',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1450,
    rateLabel: 'room rate',
    ac: false,
    acLabel: 'Non-A/C Deluxe',
    features: ['Non-A/C Deluxe'],
    description: 'Non-A/C Deluxe guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,450.',
    cover: 'assets/rooms/room-307-02.jpg',
    photos: [
      { src: 'assets/rooms/room-307-02.jpg', caption: 'Room 307 — Non-A/C Deluxe (Photo 1)' },
      { src: 'assets/rooms/room-307-01.jpg', caption: 'Room 307 — Non-A/C Deluxe (Photo 2)' }
    ]
  },
  {
    id: 'room-309',
    type: 'room',
    number: '309',
    name: 'Room 309',
    subtitle: 'Non-A/C Double',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 1200,
    rateLabel: 'room rate',
    ac: false,
    acLabel: 'Non-A/C Double',
    features: ['Non-A/C Double'],
    description: 'Non-A/C Double guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹1,200.',
    cover: 'assets/rooms/room-309-01.jpg',
    coverPosition: 'center 62%',
    photos: [
      { src: 'assets/rooms/room-309-01.jpg', caption: 'Room 309 — Non-A/C Double' }
    ]
  },
  {
    id: 'room-306',
    type: 'room',
    number: '306',
    name: 'Room 306',
    subtitle: 'Non-A/C Mini Double',
    capacity: 'Confirm with venue',
    maxGuests: null,
    baseRate: 750,
    rateLabel: 'room rate',
    ac: false,
    acLabel: 'Non-A/C Mini Double',
    features: ['Non-A/C Mini Double'],
    description: 'Non-A/C Mini Double guest room at Ettumanoor Vyapara Bhavan. Supplied tariff: ₹750.',
    cover: 'assets/rooms/room-306-01.jpg',
    coverPosition: 'center 62%',
    photos: [
      { src: 'assets/rooms/room-306-01.jpg', caption: 'Room 306 — Non-A/C Mini Double' }
    ]
  }
];

/** All 24 unique supplied photographs (11 halls + 13 rooms) — zero duplicates */
const EVB_GALLERY = [
  { src: 'assets/halls/hall-photo-01.jpg', cat: 'halls', caption: 'Main Hall — Decorated stage and seating' },
  { src: 'assets/halls/hall-photo-02.jpg', cat: 'halls', caption: 'Main Hall — Stage arrangement' },
  { src: 'assets/halls/hall-photo-03.jpg', cat: 'halls', caption: 'Main Hall — Celebration setup' },
  { src: 'assets/halls/hall-photo-04.jpg', cat: 'halls', caption: 'Main Hall — Interior perspective' },
  { src: 'assets/halls/hall-photo-05.jpg', cat: 'halls', caption: 'Main Hall — Conference seating' },
  { src: 'assets/halls/hall-photo-06.jpg', cat: 'halls', caption: 'Top Hall — Setup view' },
  { src: 'assets/halls/hall-photo-07.jpg', cat: 'halls', caption: 'Top Hall — Dining arrangement' },
  { src: 'assets/halls/hall-photo-08.jpg', cat: 'halls', caption: 'Top Hall — Interior view' },
  { src: 'assets/halls/hall-photo-09.jpg', cat: 'halls', caption: 'Lords Hall — Air-conditioned stage & seating' },
  { src: 'assets/halls/hall-photo-10.jpg', cat: 'halls', caption: 'Lords Hall — Seating view' },
  { src: 'assets/halls/hall-photo-11.jpg', cat: 'halls', caption: "Common's Hall — Meeting layout" },
  { src: 'assets/rooms/room-301-01.jpg', cat: 'rooms', caption: 'Room 301 — Non-A/C 4-Bedded (Photo 1)' },
  { src: 'assets/rooms/room-301-02.jpg', cat: 'rooms', caption: 'Room 301 — Non-A/C 4-Bedded (Photo 2)' },
  { src: 'assets/rooms/room-302-01.jpg', cat: 'rooms', caption: 'Room 302 — Non-A/C Double with Sit-out (Photo 1)' },
  { src: 'assets/rooms/room-302-02.jpg', cat: 'rooms', caption: 'Room 302 — Sit-out area (Photo 2)' },
  { src: 'assets/rooms/room-303-01.jpg', cat: 'rooms', caption: 'Room 303 — A/C Double Deluxe' },
  { src: 'assets/rooms/room-304-01.jpg', cat: 'rooms', caption: 'Room 304 — A/C Double Deluxe' },
  { src: 'assets/rooms/room-305-02.jpg', cat: 'rooms', caption: 'Room 305 — A/C Suite (Photo 1)' },
  { src: 'assets/rooms/room-305-01.jpg', cat: 'rooms', caption: 'Room 305 — A/C Suite (Photo 2)' },
  { src: 'assets/rooms/room-306-01.jpg', cat: 'rooms', caption: 'Room 306 — Non-A/C Mini Double' },
  { src: 'assets/rooms/room-307-02.jpg', cat: 'rooms', caption: 'Room 307 — Non-A/C Deluxe (Photo 1)' },
  { src: 'assets/rooms/room-307-01.jpg', cat: 'rooms', caption: 'Room 307 — Non-A/C Deluxe (Photo 2)' },
  { src: 'assets/rooms/room-308-01.jpg', cat: 'rooms', caption: 'Room 308 — A/C Double' },
  { src: 'assets/rooms/room-309-01.jpg', cat: 'rooms', caption: 'Room 309 — Non-A/C Double' }
];

const EVENT_CATEGORIES = [
  'Weddings',
  'Receptions',
  'Meetings',
  'Conferences',
  'Family Functions',
  'Celebrations',
  'Guest Room Stay',
  'Other'
];

const PAYMENT_PREFERENCES = [
  { id: 'pay_at_venue', label: 'Pay at Venue Desk', desc: 'Confirm booking first, settle directly at office' },
  { id: 'upi_later', label: 'UPI Transfer (Pending Gateway)', desc: 'Request UPI payment link after venue confirmation' },
  { id: 'card_later', label: 'Debit / Credit Card (Pending Gateway)', desc: 'Pay by card once merchant gateway is connected' },
  { id: 'netbanking_later', label: 'Net Banking / Bank Transfer', desc: 'Request official bank details on confirmation' }
];
