# Own Calculator

A mobile-first calculator app designed to work offline, with a scientific mode and private calculation history stored in the browser's IndexedDB.

## Current features
- Basic arithmetic, brackets, percentage, sign toggle and decimals
- Scientific functions: sin, cos, tan, inverse trig, log, ln, square root, powers, factorial, π and e
- Degree-based trigonometry by default (the angle mode selector is planned for a follow-up)
- Dark and light themes
- Local calculation history with reuse and individual/all deletion
- Copy result and physical keyboard input
- PWA manifest and service-worker app-shell caching

## Run locally
Serve this folder with any static HTTP server. Service workers and PWA installation require HTTPS or localhost. Opening index.html directly with file:// will not enable PWA features.

## Data and privacy
Calculation history is stored in IndexedDB on the current browser/device. It is not synced to a server. Clearing browser site data or uninstalling/clearing app storage may remove history. Export/import backup is planned.

## Roadmap
1. Complete testing and polish of Basic + Scientific calculator.
2. Add angle-mode control and accessibility refinements.
3. Add export/import for local history.
4. Add unit and financial calculators.
5. Package the web app for Android with Capacitor and generate signed APK/AAB.

## Important
This project is a static web app. Android APK packaging and production release signing are separate build steps and are not included merely by enabling GitHub Pages.