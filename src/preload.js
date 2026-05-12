const { contextBridge, ipcRenderer } = require('electron');

// Expose only the minimal surface area needed by the renderer.
// The renderer cannot access Node.js or Electron APIs directly.
contextBridge.exposeInMainWorld('voyagerBridge', {
  /**
   * Fetch heliocentric position vectors from JPL Horizons.
   * @param {string} targetId  '-31' for Voyager 1, '-32' for Voyager 2
   * @returns {Promise<{result: string|null, error: string|null}>}
   */
  fetchVectors: (targetId) =>
    ipcRenderer.invoke('horizons:vectors', { targetId }),
});
