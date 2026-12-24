const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

// Shared domain core stays in the web repository root (D:\ManxTask\src) and is never copied.
// Metro must watch those folders to resolve @manxtask/core/* and @manxtask/application/*.
config.watchFolders = [
  path.resolve(repoRoot, 'src', 'core'),
  path.resolve(repoRoot, 'src', 'application'),
];

module.exports = config;
