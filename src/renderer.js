import './style.css';
import { initScene } from './scene.js';
import { fetchVectors, parseVectors, elapsedSince, LAUNCH_DATES } from './api.js';

const SPACECRAFT = {
  voyager1: { id: '-31', launch: LAUNCH_DATES.voyager1 },
  voyager2: { id: '-32', launch: LAUNCH_DATES.voyager2 },
};

const REFRESH_MS = 5 * 60 * 1000; // re-query Horizons every 5 minutes

let scene        = null;
let activeCraft  = 'voyager1';
const cache      = {};   // craft → parsed data

// ── DOM helpers ──────────────────────────────────────────────────────────────

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function fmt(n, decimals) {
  if (n == null || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

// ── Display ──────────────────────────────────────────────────────────────────

function renderPanel(craft) {
  const d = cache[craft];
  if (!d) return;

  setText('val-dist-au',   fmt(d.distAU,   2));
  setText('val-dist-bkm',  fmt(d.distBkm,  2));
  setText('val-speed-kms', fmt(d.speedKms, 2));
  setText('val-speed-mph', fmt(d.speedMph, 0));
  setText('val-light-hr',  fmt(d.lightHours, 1));
  setText('val-elapsed',   elapsedSince(SPACECRAFT[craft].launch));
}

// ── Data fetching ─────────────────────────────────────────────────────────────

async function loadCraft(craft) {
  try {
    const raw    = await fetchVectors(SPACECRAFT[craft].id);
    const parsed = parseVectors(raw);
    if (!parsed) throw new Error('Could not parse Horizons response');

    cache[craft] = parsed;
    scene.setPosition(craft, parsed.posAU);

    if (craft === activeCraft) {
      renderPanel(craft);
      setText('status-msg', '');
      setText('last-updated', `Updated ${new Date().toLocaleTimeString()}`);
    }
  } catch (err) {
    console.error(`[${craft}] fetch failed:`, err);
    if (craft === activeCraft) {
      setText('status-msg', `⚠ ${err.message}`);
    }
  }
}

async function refreshAll() {
  setText('status-msg', 'Fetching data…');
  // Fetch both spacecraft in parallel
  await Promise.all(Object.keys(SPACECRAFT).map(loadCraft));
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  scene = initScene(document.getElementById('scene'));

  // Tab switching
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');

      activeCraft = btn.dataset.craft;
      if (cache[activeCraft]) {
        renderPanel(activeCraft);
      } else {
        setText('status-msg', 'Loading…');
        loadCraft(activeCraft);
      }
    });
  });

  await refreshAll();
  setInterval(refreshAll, REFRESH_MS);
}

init();
