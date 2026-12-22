Browser tests (optional, for whoever develops the app). They need Node.js, the playwright package and a Chromium browser.
They start a small local server, open the app at phone size and drive it like a person: offline opening, the Update button
without signal, the three jobs, design uploads, backup and restore. Example:   node tests/browser/offline2.js .
upload_test.js needs a few sample Excel files in /tmp/xl (see the script). These are not needed to use the app.
