import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const browserDir = path.join(rootDir, 'dist', 'app', 'browser');

const ROUTE_MARKERS = [
  { key: '#/من-نحن', marker: 'about-hero-title' },
  { key: '#/الخدمات/', marker: 'sd-notfound-title' },
  { key: '#/الخدمات', marker: 'srv-hero-title' },
  { key: '#/المشاريع/', marker: 'project-hero-title' },
  { key: '#/المشاريع', marker: 'projects-hero-title' },
  { key: '#/الوظائف/', marker: 'job-hero-title' },
  { key: '#/الوظائف', marker: 'careers-hero-title' },
  { key: '#/المقالات/', marker: 'art-hero-title' },
  { key: '#/المقالات', marker: 'articles-hero-title' },
  { key: '#/اتصل-بنا', marker: 'contact-hero-title' },
  { key: '#/سياسة-الخصوصية', marker: 'privacy-hero-title' },
];

const PLACEHOLDER = '/*TH_PRELOAD_MAP*/{}';

function run() {
  if (!fs.existsSync(browserDir)) {
    console.warn('[inject-preloads] dist/app/browser not found, skipping.');
    return;
  }

  const htmlTargets = ['index.csr.html', 'index.html']
    .map((name) => path.join(browserDir, name))
    .filter((p) => fs.existsSync(p));

  if (htmlTargets.length === 0) {
    console.warn('[inject-preloads] No index HTML found in dist/app/browser, skipping.');
    return;
  }

  const mainFile = fs.readdirSync(browserDir).find((f) => /^main-.*\.js$/.test(f));
  if (!mainFile) {
    console.warn('[inject-preloads] main-*.js not found, skipping.');
    return;
  }

  const mainCode = fs.readFileSync(path.join(browserDir, mainFile), 'utf8');
  const dynamicChunks = [...new Set([...mainCode.matchAll(/import\("\.\/([^"]+\.js)"\)/g)].map((m) => m[1]))];

  // Collect static JS dependencies recursively for any chunk
  const staticDepsCache = new Map();
  function collectStaticDeps(fileName, visited = new Set()) {
    if (visited.has(fileName)) return visited;
    visited.add(fileName);
    let deps = staticDepsCache.get(fileName);
    if (!deps) {
      const fullPath = path.join(browserDir, fileName);
      if (!fs.existsSync(fullPath)) return visited;
      const code = fs.readFileSync(fullPath, 'utf8');
      deps = [...new Set([...code.matchAll(/from"\.\/([^"]+\.js)"/g)].map((m) => m[1]))];
      staticDepsCache.set(fileName, deps);
    }
    for (const dep of deps) {
      collectStaticDeps(dep, visited);
    }
    return visited;
  }

  for (const htmlPath of htmlTargets) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    if (!html.includes(PLACEHOLDER)) {
      continue;
    }

    // Skip chunks already modulepreloaded by Angular for the initial shell
    const initialPreloaded = new Set(
      [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\/?([^"]+\.js)"/g)].map((m) => m[1]),
    );
    initialPreloaded.add(mainFile);

    const routeMap = {};
    for (const { key, marker } of ROUTE_MARKERS) {
      const matched = dynamicChunks.find((chunk) => {
        const fullPath = path.join(browserDir, chunk);
        if (!fs.existsSync(fullPath)) return false;
        const code = fs.readFileSync(fullPath, 'utf8');
        return code.length >= 1000 && code.includes(marker);
      });
      if (!matched) continue;
      const allDeps = [...collectStaticDeps(matched)].filter((f) => !initialPreloaded.has(f));
      if (allDeps.length > 0) {
        routeMap[key] = allDeps;
      }
    }

    const updatedHtml = html.replace(PLACEHOLDER, JSON.stringify(routeMap));
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');
    console.log(
      `[inject-preloads] Patched ${path.basename(htmlPath)} with ${Object.keys(routeMap).length} route preload entries.`,
    );
  }
}

run();
