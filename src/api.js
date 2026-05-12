// JPL Horizons API client — runs entirely in the renderer process.
// All network I/O is delegated to the main process via window.voyagerBridge
// so the renderer never touches the network directly.

const AU_TO_KM       = 149_597_870.7;   // km per AU
const AU_PER_DAY_TO_KMS = AU_TO_KM / 86_400; // AU/day → km/s
const LIGHT_SEC_PER_AU  = 499.004784;    // light-seconds per AU

export const LAUNCH_DATES = {
  voyager1: new Date('1977-09-05T12:56:00Z'),
  voyager2: new Date('1977-08-20T14:29:00Z'),
};

/**
 * Request heliocentric vectors for a spacecraft via the IPC bridge.
 * @param {string} targetId  '-31' | '-32'
 */
export async function fetchVectors(targetId) {
  const { result, error } = await window.voyagerBridge.fetchVectors(targetId);
  if (error) throw new Error(`Horizons: ${error}`);
  if (!result) throw new Error('Horizons returned an empty result');
  return result;
}

/**
 * Parse the raw Horizons VECTORS text result.
 * Returns null if the data cannot be extracted.
 *
 * Expected CSV columns between $$SOE / $$EOE:
 *   JDTDB, CalendarDate, X, Y, Z, VX, VY, VZ
 *   (positions in AU, velocities in AU/day)
 */
export function parseVectors(resultText) {
  const soe = resultText.indexOf('$$SOE');
  const eoe = resultText.indexOf('$$EOE');
  if (soe === -1 || eoe === -1) return null;

  const block = resultText.slice(soe + 5, eoe).trim();
  const firstLine = block.split('\n').find((l) => l.trim().length > 0);
  if (!firstLine) return null;

  const cols = firstLine.split(',').map((s) => s.trim());
  if (cols.length < 8) return null;

  const x  = parseFloat(cols[2]);
  const y  = parseFloat(cols[3]);
  const z  = parseFloat(cols[4]);
  const vx = parseFloat(cols[5]);
  const vy = parseFloat(cols[6]);
  const vz = parseFloat(cols[7]);

  if ([x, y, z, vx, vy, vz].some(isNaN)) return null;

  const distAU   = Math.sqrt(x * x + y * y + z * z);
  const speedKms = Math.sqrt(vx * vx + vy * vy + vz * vz) * AU_PER_DAY_TO_KMS;

  return {
    posAU:      { x, y, z },
    distAU,
    distBkm:    distAU * AU_TO_KM / 1e9,          // billion km
    speedKms,
    speedMph:   speedKms * 2236.936,
    lightHours: (distAU * LIGHT_SEC_PER_AU) / 3600,
  };
}

/** Format elapsed time as "47y 249d" */
export function elapsedSince(launchDate) {
  const ms   = Date.now() - launchDate.getTime();
  const days = Math.floor(ms / 86_400_000);
  const yrs  = Math.floor(days / 365.25);
  const rem  = Math.floor(days - yrs * 365.25);
  return `${yrs}y ${rem}d`;
}
