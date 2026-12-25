// Makes the version for your own website and the app stores.
//   node guitar-app/store/build.mjs <empty output folder> "App name" contact@example.com
// It copies the app, puts the fonts inside, and adds the icon, manifest, offline mode and privacy page.
import {readFileSync as rd, writeFileSync as wr, mkdirSync, readdirSync, copyFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url)), app = join(here, '..'), [out, name = 'My Music School', mail = 'YOUR-EMAIL-HERE'] = process.argv.slice(2);
if (!out) throw Error('Give an output folder.');
if (existsSync(out) && readdirSync(out).length) throw Error('The output folder must be empty: ' + out);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
for (const d of ['', 'img', 'fonts', 'icons']) mkdirSync(join(out, d), {recursive: true});
const put = (f, data) => wr(join(out, f), data);

// The app itself. Its working name appears in the page and in one line of the teacher's prompt.
let html = rd(join(app, 'index.html'), 'utf8');
// Every script, because sounds and languages are loaded later by name.
for (const f of [...readdirSync(app).filter(f => f.endsWith('.js')), 'style.css']) put(f, rd(join(app, f), 'utf8').replaceAll('Fretwise', name));
for (const f of readdirSync(join(app, 'img'))) copyFileSync(join(app, 'img', f), join(out, 'img', f));
for (const f of ['icon-192.png', 'icon-512.png', 'icon-mask-512.png', 'apple-touch-icon.png']) copyFileSync(join(here, 'icons', f), join(out, 'icons', f));

// Fonts from inside the app: it works without a connection and asks no other company for anything.
const css = html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0].replace(/&amp;/g, '&'), get = (u, enc) => execFileSync('curl', ['-sfL', '--retry', '3', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', u], {encoding: enc, maxBuffer: 5e7});
let fonts = get(css, 'utf8').split('/*').filter(b => /^ (latin|latin-ext|arabic|music) \*\//.test(b) || /Noto Music/.test(b)).map(b => '/*' + b).join(''), n = 0; const seen = {};
fonts = fonts.replace(/url\((https:[^)]+)\)/g, (_, u) => { if (!seen[u]) { seen[u] = `f${n++}.woff2`; put('fonts/' + seen[u], get(u, 'buffer')); } return `url(${seen[u]})`; });
put('fonts/fonts.css', fonts);

const about = 'Learn guitar, bass, piano and oud step by step, in English, Arabic and French.';
html = html.replace(/<title>.*<\/title>/, `<title>${esc(name)}</title>`).replace(/<meta name="claude:search"[^>]*>/, `<meta name="description" content="${about}">\n<meta name="theme-color" content="#070f15">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">`)
  .replace(/<link rel="preconnect"[^>]*>\n/, '').replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, '<link rel="stylesheet" href="fonts/fonts.css">').replaceAll('Fretwise', esc(name))
  .replace('</footer>', ' <a href="privacy.html">Privacy</a></footer>').replace('</body>', '<script src="offline.js"></script>\n</body>');
put('index.html', html);
put('offline.js', "if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');\n");
put('manifest.webmanifest', JSON.stringify({id: './', name, short_name: name.split(' ').reduce((a, w) => (a + ' ' + w).trim().length <= 12 ? (a + ' ' + w).trim() : a, '') || name.slice(0, 12), description: about, start_url: './index.html', scope: './', display: 'standalone', background_color: '#070f15', theme_color: '#070f15', lang: 'en', dir: 'auto', categories: ['education', 'music'], icons: [
  {src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'}, {src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'}, {src: 'icons/icon-mask-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'}]}, null, 1));
put('privacy.html', rd(join(here, 'privacy.html'), 'utf8').replaceAll('{NAME}', esc(name)).replaceAll('{MAIL}', esc(mail)).replaceAll('{DATE}', new Date().toISOString().slice(0, 10)));

// Offline: every file is kept on the phone at the first visit. A new build gets a new name and replaces the old copy.
const files = ['', 'img', 'fonts', 'icons'].flatMap(d => readdirSync(join(out, d), {withFileTypes: true}).filter(f => f.isFile()).map(f => (d ? d + '/' : '') + f.name)).sort(), h = createHash('sha256'); files.forEach(f => h.update(f).update(rd(join(out, f))));
put('sw.js', rd(join(here, 'sw.js'), 'utf8').replace('{VERSION}', h.digest('hex').slice(0, 12)).replace("['{FILES}']", JSON.stringify(files)));
const left = files.filter(f => /\.(js|css|html|webmanifest)$/.test(f) && rd(join(out, f), 'utf8').includes('Fretwise')); if (left.length) throw Error('Old name left in ' + left);
console.log(`${files.length + 1} files in ${out}, named "${name}"${mail.includes('@') ? '' : '. Add your contact email to privacy.html before you publish.'}`);
