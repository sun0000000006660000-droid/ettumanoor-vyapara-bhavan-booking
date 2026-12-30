ETTUMANOOR VYAPARA BHAVAN WEBSITE (CORRECTED)
=============================================

Responsive hospitality website built with all original supplied room and hall
photographs, exact room-to-image mapping from the Room Correction Data ZIP,
verified tariffs, and Google Maps link.

PROJECT STRUCTURE
-----------------
- index.html               Main website page, modals, drawers & lightbox
- styles.css               Navy, champagne gold, ivory & beige design system + transitions
- data.js                  Verified halls, rooms, tariffs, exact photo mappings & gallery
- app.js                   Interactive booking calendar, estimator, validation & animations
- room-image-mapping.json  Complete verified room (13 photos) & hall (11 photos) mapping
- assets/rooms/            13 unique corrected room photographs (room-301-01.jpg .. room-309-01.jpg)
- assets/halls/            11 unique hall photographs (hall-photo-01.jpg .. hall-photo-11.jpg)

VERIFIED ROOM DATA & PHOTO MAPPING
----------------------------------
- Room 301 — Non-A/C 4-Bedded            — ₹1,800 (2 photos: room-301-01.jpg, room-301-02.jpg)
- Room 302 — Non-A/C Double with Sit-out — ₹1,475 (2 photos: room-302-01.jpg, room-302-02.jpg)
- Room 303 — A/C Double Deluxe           — ₹1,875 (1 photo:  room-303-01.jpg)
- Room 304 — A/C Double Deluxe           — ₹1,875 (1 photo:  room-304-01.jpg)
- Room 305 — A/C Suite                   — ₹3,600 (2 photos: room-305-02.jpg, room-305-01.jpg)
- Room 306 — Non-A/C Mini Double         — ₹750   (1 photo:  room-306-01.jpg)
- Room 307 — Non-A/C Deluxe              — ₹1,450 (2 photos: room-307-02.jpg, room-307-01.jpg)
- Room 308 — A/C Double                  — ₹1,550 (1 photo:  room-308-01.jpg)
- Room 309 — Non-A/C Double              — ₹1,200 (1 photo:  room-309-01.jpg)

VERIFIED HALL DATA
------------------
- Main Hall     — 350–400 seating   — ₹24,500 (Stage, generator backup; sound ₹5,000 extra)
- Top Hall      — 200 seating       — ₹12,500 (Kitchen, generator backup; enquire for sound)
- Lords Hall    — Maximum 70 people — ₹4,500  (Fully A/C; sound ₹750 extra)
- Common's Hall — Maximum 70 people — ₹2,500  (Non-A/C; sound ₹750 extra)

TARIFF & BOOKING NOTES
----------------------
- Rooms are rented strictly for 24 hours at the fixed supplied base tariff.
- High-demand seasonal periods (e.g., Sree Mahadeva Temple Ulsavam, exam dates)
  may increase rates via optional setup rules, never decreasing below the fixed tariff.
- Live availability database and online payment gateway are NOT yet connected;
  no fake availability or fake payment confirmations are displayed.
- Verified direct phone number, email address, and WhatsApp number are omitted
  until provided by the venue.
- Verified Google Maps link (single venue location): https://share.google/tR1d3Q8loUNbGGexV

HOW TO PREVIEW LOCALLY
----------------------
Run a local HTTP server inside this folder:
  python3 -m http.server 8090
Then open http://localhost:8090 in a browser.

HOW TO DEPLOY
-------------
Upload the entire folder contents (preserving the assets/ directory alongside
index.html) to any static host such as Cloudflare Pages, GitHub Pages, Netlify,
or Google Cloud Run. To enable live database availability, duplicate-booking
prevention, Google Sign-In Admin Dashboard, and live payment processing, connect
a backend (e.g., Firebase Auth + Cloud Firestore + configured merchant gateway).
