const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const https = require('https');

// Production Content Security Policy — no unsafe-eval, no external scripts
const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",            // renderer fetches nothing directly — all via IPC
  "img-src 'self' data: blob:",
  "worker-src blob:",
].join('; ');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    title: 'Voyager Tracker',
    backgroundColor: '#000005',
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY, // injected by webpack plugin
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,            // preload needs require(); renderer stays sandboxed via contextIsolation
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  win.loadURL(MAIN_WINDOW_WEBPACK_ENTRY); // injected by webpack plugin
  win.setMenuBarVisibility(false);

  // Enforce CSP in production; dev mode uses forge.config devContentSecurityPolicy
  if (app.isPackaged) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [PROD_CSP],
        },
      });
    });
  }
}

// Format a Date as "YYYY-MM-DD" (date only, no space).
// Horizons' batch parser splits on whitespace, so any time component causes
// "Too many constants" even after %20 encoding — date-only avoids this entirely.
function toHorizonsDate(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())}`;
}

// Build a query string using encodeURIComponent so spaces → %20, not +.
// URLSearchParams encodes spaces as + which Horizons rejects in time fields.
function buildQueryString(params) {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

// Fetch from JPL Horizons REST API in the main process (no CORS constraints)
function horizonsRequest(params) {
  return new Promise((resolve, reject) => {
    const qs = buildQueryString(params);
    const options = {
      hostname: 'ssd.jpl.nasa.gov',
      path: `/api/horizons.api?${qs}`,
      method: 'GET',
      timeout: 30000,
      headers: { 'User-Agent': 'VoyagerTracker/1.0 (educational; open-source)' },
    };

    const req = https.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Horizons API returned HTTP ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(raw));
        } catch {
          reject(new Error('Horizons API returned non-JSON response'));
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Horizons request timed out')); });
    req.end();
  });
}

// IPC handler: fetch heliocentric position vectors for a spacecraft
// targetId: '-31' = Voyager 1, '-32' = Voyager 2
ipcMain.handle('horizons:vectors', async (_event, { targetId }) => {
  const now  = new Date();
  const tomorrow = new Date(now.getTime() + 86_400_000); // +1 day window

  const json = await horizonsRequest({
    format:      'json',
    COMMAND:     targetId,
    OBJ_DATA:    'NO',
    MAKE_EPHEM:  'YES',
    EPHEM_TYPE:  'VECTORS',
    CENTER:      '500@10',        // heliocentric (Sun body-center)
    START_TIME:  toHorizonsDate(now),
    STOP_TIME:   toHorizonsDate(tomorrow),
    STEP_SIZE:   '1d',
    OUT_UNITS:   'AU-D',          // AU and AU/day
    CSV_FORMAT:  'YES',
    VEC_TABLE:   '2',             // position + velocity
  });

  // Return only the result string — no metadata, no paths
  return { result: json.result ?? null, error: json.error ?? null };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
