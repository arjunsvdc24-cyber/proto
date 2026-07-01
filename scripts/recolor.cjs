// Recolor — bulk rewrite Tailwind color classes to monochrome ink-{shade}.
// Walk every .tsx/.ts/.jsx/.js in apps/web/src and apps/verify/src.
const fs = require('node:fs');
const path = require('node:path');

const COLOR_FAMILIES = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green',
  'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo',
  'violet', 'purple', 'fuchsia', 'pink', 'rose',
  'slate', 'gray', 'zinc', 'neutral', 'stone',
];

// Match: <prefix>-<maybe-directional>-<color>-<shade>
// e.g. bg-red-500, border-l-emerald-200, ring-blue-300
const RE = new RegExp(
  '\\b(bg|text|border|ring|fill|stroke|placeholder|divide|outline|decoration|shadow|accent|caret|from|via|to|after|before)((?:-[ltrbxy]{1,2})?)-(' +
  COLOR_FAMILIES.join('|') +
  ')-(\\d{2,3})\\b',
  'g',
);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const ROOTS = [
  path.join(PROJECT_ROOT, 'apps', 'web', 'src'),
  path.join(PROJECT_ROOT, 'apps', 'verify', 'src'),
];

let filesChanged = 0;
let totalReplaced = 0;
const byFile = [];

function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?)$/.test(f.name)) {
      const before = fs.readFileSync(p, 'utf8');
      let count = 0;
      const after = before.replace(RE, (m, prefix, dir, _color, shade) => {
        count++;
        return prefix + dir + '-ink-' + shade;
      });
      if (after !== before) {
        fs.writeFileSync(p, after, 'utf8');
        filesChanged++;
        totalReplaced += count;
        byFile.push(p + ': ' + count);
      }
    }
  }
}

for (const root of ROOTS) walk(root);

console.log('Files changed:', filesChanged, '| Total replacements:', totalReplaced);
byFile.slice(0, 30).forEach((l) => console.log(' ', l));
if (byFile.length > 30) console.log('  ... and', byFile.length - 30, 'more');
