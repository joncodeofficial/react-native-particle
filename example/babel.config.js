const path = require('path');
const { getConfig } = require('react-native-builder-bob/babel-config');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');

module.exports = getConfig(
  {
    // Lazy: otherwise Babel writes TypeGPU's export '~unstable' wrong.
    presets: [
      [
        'module:@react-native/babel-preset',
        { lazyImportExportTransform: () => true },
      ],
    ],
    plugins: [
      // For TypeGPU's own files.
      '@babel/plugin-transform-export-namespace-from',
      '@babel/plugin-transform-class-static-block',
      'unplugin-typegpu/babel',
      'react-native-worklets/plugin', // the last one
    ],
  },
  { root, pkg },
);
