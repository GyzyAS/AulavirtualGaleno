import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const assets = [
  ['node_modules/lucide/dist/umd/lucide.min.js', 'public/vendor/lucide.min.js'],
  ['node_modules/chart.js/dist/chart.umd.js', 'public/vendor/chart.umd.js'],
  ['node_modules/sweetalert2/dist/sweetalert2.all.min.js', 'public/vendor/sweetalert2.all.min.js'],
  ['node_modules/sweetalert2/dist/sweetalert2.min.css', 'public/vendor/sweetalert2.min.css'],
  ['node_modules/katex/dist/katex.min.js', 'public/vendor/katex.min.js'],
  ['node_modules/katex/dist/katex.min.css', 'public/vendor/katex.min.css'],
  ['node_modules/katex/dist/fonts', 'public/vendor/fonts'],
  [
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    'public/vendor/fonts/inter-variable.woff2'
  ]
];

await mkdir(path.join(root, 'public/vendor'), { recursive: true });
for (const [source, destination] of assets) {
  await cp(path.join(root, source), path.join(root, destination), { recursive: true });
}
