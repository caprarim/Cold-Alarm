const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Exclude Android build artifacts from the file watcher — these transient dirs
// cause Metro's FallbackWatcher to crash when they're deleted mid-watch.
config.watchFolders = (config.watchFolders || []).filter(
  (f) => !f.includes('android') && !f.includes('ios')
);
config.resolver.blockList = [
  ...(config.resolver.blockList ? [].concat(config.resolver.blockList) : []),
  /node_modules\/.*\/android\/build\/.*/,
  /node_modules\/.*\/android\/\.cxx\/.*/,
];

module.exports = config;
