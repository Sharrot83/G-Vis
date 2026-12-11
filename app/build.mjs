// Bygger app/dist: programmets filer och samtidigt webbplatsen (Netlify publicerar app/dist, se netlify.toml).
// Bara G-vis, lexikonet, simulatorerna och det de behöver följer med, inga kurssidor.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // fungerar även på Windows (D:\...)
const dist = path.join(root, 'app', 'dist');
fs.rmSync(dist, { recursive: true, force: true });
const copy = (rel) => {
  const src = path.join(root, rel), dst = path.join(dist, rel);
  if (!fs.existsSync(src)) { console.warn('saknas:', rel); return; }
  fs.cpSync(src, dst, { recursive: true });
};
[
  'courses/cnc-gront-kort/g-vis.html',
  'courses/cnc-gront-kort/g-vis-integritet.html',
  'courses/cnc-gront-kort/g-vis-tillganglighet.html',
  'courses/cnc-gront-kort/g-vis-dela.png',
  'courses/cnc-gront-kort/g-vis-dela-en.png',
  'courses/cnc-gront-kort/lexikon.html',
  'courses/cnc-gront-kort/i18n',
  'courses/cnc-gront-kort/sim',
  'assets/fonts',
  'assets/vendor',
].forEach(copy);
// tilläggen (Lärare och Verkstad) läggs bara in av bygget för Microsoft Store, från det privata repot
if (fs.existsSync(path.join(root, 'courses/cnc-gront-kort/pro'))) copy('courses/cnc-gront-kort/pro');
fs.copyFileSync(path.join(root, 'app', 'start.html'), path.join(dist, 'index.html'));
fs.copyFileSync(path.join(root, 'app', 'icon.png'), path.join(dist, 'icon.png'));
const conf = JSON.parse(fs.readFileSync(path.join(root, 'app', 'src-tauri', 'tauri.conf.json'), 'utf8'));
fs.writeFileSync(path.join(dist, 'version.json'), JSON.stringify({ version: conf.version }));
// bara för webbplatsen: omdirigeringar, sökmotorer och Googles verifieringsfil
['_redirects', 'robots.txt', 'sitemap.xml', 'googlef06ab8513d9a711f.html'].forEach(f => { if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(dist, f)); });
console.log('Klart:', dist, 'version', conf.version);
