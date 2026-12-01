import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile, utimes } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
await mkdir(dist, { recursive: true });
await mkdir(path.join(dist, 'licenses'), { recursive: true });
const options = {
  absWorkingDir: root,
  bundle: true,
  minify: true,
  legalComments: 'none',
  target: 'chrome85'
};
await Promise.all([
  build({ ...options, entryPoints: ['src/main.js'], format: 'iife', outfile: 'dist/game.js' }),
  build({ ...options, entryPoints: ['src/style.css'], outfile: 'dist/game.css' }),
  copyFile(path.join(root, 'config.xml'), path.join(dist, 'config.xml')),
  copyFile(path.join(root, 'icon.png'), path.join(dist, 'icon.png')),
  copyFile(path.join(root, 'LICENSE'), path.join(dist, 'licenses/game.txt')),
  copyFile(path.join(root, 'node_modules/three/LICENSE'), path.join(dist, 'licenses/three.txt'))
]);
const source = await readFile(path.join(root, 'index.html'), 'utf8');
const script = /<script\b[^>]*\bsrc=["'](?:\.\/)?src\/main\.js["'][^>]*>\s*<\/script>/i;
const stylesheet = /href=["'](?:\.\/)?src\/style\.css["']/;
if (!script.test(source) || !stylesheet.test(source)) throw new Error('Check the HTML entry points.');
await writeFile(path.join(dist, 'index.html'), source.replace(script, '<script defer src="game.js"></script>').replace(stylesheet, 'href="game.css"'));
const files = ['index.html', 'game.js', 'game.css', 'icon.png', 'config.xml', 'licenses/game.txt', 'licenses/three.txt'];
// Fixed timestamps and an explicit file list keep the widget reproducible and free of local signing material.
const epoch = new Date('2000-01-01T00:00:00Z');
await Promise.all(files.map(file => utimes(path.join(dist, file), epoch, epoch)));
const archive = execFileSync('zip', ['-q', '-X', '-9', '-', ...files], { cwd: dist, env: { ...process.env, TZ: 'UTC' }, maxBuffer: 8 * 1024 * 1024 });
await writeFile(path.join(dist, 'Taizen-Snake.wgt'), archive);
console.log('Built dist/Taizen-Snake.wgt (' + archive.length.toLocaleString('en') + ' bytes)');
