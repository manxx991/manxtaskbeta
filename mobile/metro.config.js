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

/**
 * Bundle produksi (expo export atau Gradle release `expo export:embed --dev false`)
 * tidak boleh memuat modul development. Metro tidak melakukan tree-shaking, jadi modul
 * development diganti lewat resolver hanya saat bundle produksi dibuat.
 */
function isProductionBundle(argv = process.argv) {
  const args = argv.slice(2);
  const devIndex = args.indexOf('--dev');
  if (devIndex !== -1) {
    const value = args[devIndex + 1];
    return value === 'false' || value === '0';
  }
  const devEquals = args.find((arg) => arg.startsWith('--dev='));
  if (devEquals) return devEquals.slice('--dev='.length) === 'false';
  return args.some((arg) => arg === 'export' || arg === 'export:embed');
}

const PRODUCTION_MODULE_STUBS = {
  'src/platform/memoryauth.ts': 'src/platform/memoryAuth.production.ts',
  'src/platform/memorystoragerepository.ts': 'src/platform/memoryStorageRepository.production.ts',
  'src/platform/nativefakesync.ts': 'src/platform/nativeFakeSync.production.ts',
};

if (isProductionBundle()) {
  const existingResolveRequest = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolved = existingResolveRequest
      ? existingResolveRequest(context, moduleName, platform)
      : context.resolveRequest(context, moduleName, platform);
    if (resolved && resolved.type === 'sourceFile' && resolved.filePath) {
      const relative = path.relative(projectRoot, resolved.filePath).replace(/\\/g, '/').toLowerCase();
      const stub = PRODUCTION_MODULE_STUBS[relative];
      if (stub) {
        console.log(`[metro.config] Stub produksi: ${relative} -> ${stub}`);
        return { type: 'sourceFile', filePath: path.join(projectRoot, stub) };
      }
    }
    return resolved;
  };
  console.log('[metro.config] Bundle produksi: modul development diganti stub.');
}

module.exports = config;
