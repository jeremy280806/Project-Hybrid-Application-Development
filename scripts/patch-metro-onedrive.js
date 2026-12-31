const fs = require('fs');
const path = require('path');

/**
 * Workaround for Node.js + Windows OneDrive Files On-Demand (ReparsePoint 0x9000201a)
 * with @expo/metro-file-map (Expo SDK 58):
 *
 * fs.readdir(..., { withFileTypes: true }) reports entry.isSymbolicLink() === true
 * for OneDrive cloud-placeholder files even though fs.lstat().isSymbolicLink() === false.
 * Calling fs.promises.readlink() on those files fails with EINVAL and crashes Metro.
 */
function patchNodeCrawler() {
  const target = path.join(
    __dirname,
    '..',
    'node_modules',
    '@expo',
    'metro-file-map',
    'build',
    'crawlers',
    'node',
    'index.js'
  );

  if (!fs.existsSync(target)) {
    return;
  }

  const content = fs.readFileSync(target, 'utf8');
  if (content.includes('stat.isSymbolicLink()')) {
    console.log('[patch-metro-onedrive] node crawler already patched.');
    return;
  }

  const original = `                            if (!err && stat) {
                                result.set(childNormal, [
                                    stat.mtime.getTime(),
                                    stat.size,
                                    0,
                                    null,
                                    isSymbolicLink ? 1 : 0,
                                    null
                                ]);
                            }`;

  const patched = `                            if (!err && stat) {
                                const realSymlink = stat.isSymbolicLink();
                                if (realSymlink || (0, _hasIncludedExtension.default)(exts, name) || (additionalFileSet.size > 0 && additionalFileSet.has(file))) {
                                    result.set(childNormal, [
                                        stat.mtime.getTime(),
                                        stat.size,
                                        0,
                                        null,
                                        realSymlink ? 1 : 0,
                                        null
                                    ]);
                                }
                            }`;

  if (!content.includes(original)) {
    console.warn('[patch-metro-onedrive] node crawler pattern not found; skipped.');
    return;
  }

  fs.writeFileSync(target, content.replace(original, patched), 'utf8');
  console.log('[patch-metro-onedrive] Patched @expo/metro-file-map node crawler.');
}

function patchFallbackCrawler() {
  const target = path.join(
    __dirname,
    '..',
    'node_modules',
    '@expo',
    'metro-file-map',
    'build',
    'crawlers',
    'node',
    'fallback.js'
  );

  if (!fs.existsSync(target)) {
    return;
  }

  const content = fs.readFileSync(target, 'utf8');
  if (content.includes('lstatSync(childAbsolutePath)')) {
    console.log('[patch-metro-onedrive] fallback crawler already patched.');
    return;
  }

  const original = `                        result.set(name, [
                            null,
                            null,
                            0,
                            null,
                            target,
                            null
                        ]);
                    } catch  {}`;

  const patched = `                        result.set(name, [
                            null,
                            null,
                            0,
                            null,
                            target,
                            null
                        ]);
                    } catch (err) {
                        if (err && err.code === 'EINVAL') {
                            try {
                                const st = _fs().default.lstatSync(childAbsolutePath);
                                if (st.isFile() && !st.isSymbolicLink() && (0, _hasIncludedExtension.default)(exts, name)) {
                                    result.set(name, [null, null, 0, null, 0, null]);
                                }
                            } catch {}
                        }
                    }`;

  if (!content.includes(original)) {
    console.warn('[patch-metro-onedrive] fallback crawler pattern not found; skipped.');
    return;
  }

  fs.writeFileSync(target, content.replace(original, patched), 'utf8');
  console.log('[patch-metro-onedrive] Patched @expo/metro-file-map fallback crawler.');
}

patchNodeCrawler();
patchFallbackCrawler();
