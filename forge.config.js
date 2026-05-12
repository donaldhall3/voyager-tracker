module.exports = {
  packagerConfig: {
    asar: true,
    name: 'Voyager Tracker',
    executableName: 'voyager-tracker',
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-wix',
      config: {
        language:     1033,
        manufacturer: 'donaldhall3',
        name:         'Voyager Tracker',
        shortName:    'VoyagerTracker',
        description:  'Real-time Voyager spacecraft tracker using JPL Horizons data',
        version:      '1.0.0',
      },
    },
    {
      name: '@electron-forge/maker-squirrel',
      config: { name: 'voyager_tracker' },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-webpack',
      config: {
        mainConfig: './webpack.main.config.js',
        devContentSecurityPolicy:
          "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:",
        renderer: {
          config: './webpack.renderer.config.js',
          entryPoints: [
            {
              html: './src/index.html',
              js: './src/renderer.js',
              name: 'main_window',
              preload: { js: './src/preload.js' },
            },
          ],
        },
      },
    },
  ],
};
