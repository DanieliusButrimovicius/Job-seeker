/*
 * ND2 metrikų matavimas.
 * Naudojimas:  node measure.js pries   (arba: node measure.js po)
 * Rezultatas išvedamas į konsolę ir išsaugomas faile rezultatai-<pavadinimas>.md
 *
 * Metrikos:
 *  - Cyclomatic complexity (ESLint taisyklė "complexity")
 *  - Cognitive complexity (eslint-plugin-sonarjs taisyklė "cognitive-complexity")
 *  - Maintainability Index ir LLOC (typhonjs-escomplex, AST iš @babel/parser)
 *  - SonarJS rekomenduojamų taisyklių radinių skaičius
 */
const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');
const { parse } = require('@babel/parser');
const escomplex = require('typhonjs-escomplex');

const ROOT = path.resolve(__dirname, '..');
const TARGETS = [
  'frontend/job-search.js',
  'backend/validation/cv.js',
  'backend/routes/cv.js',
  'backend/routes/jobs.js',
];
// Papildomai matuojami failai, kurie gali atsirasti po pertvarkymo
const OPTIONAL = ['backend/db/cvRepository.js', 'backend/routes/cvMapper.js', 'backend/utils/cvMapper.js'];

const label = process.argv[2] || 'pries';
const files = TARGETS.concat(OPTIONAL.filter((f) => fs.existsSync(path.join(ROOT, f))));

const LANG = { ecmaVersion: 2022, sourceType: 'commonjs' };

async function complexityByFunction(sonarjs) {
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [{
      files: ['**/*.js'],
      languageOptions: LANG,
      plugins: { sonarjs },
      rules: {
        complexity: ['warn', 0],
        'sonarjs/cognitive-complexity': ['warn', 0],
      },
    }],
  });
  const results = await eslint.lintFiles(files.map((f) => path.join(ROOT, f)));
  const rows = {};
  for (const r of results) {
    const file = path.relative(ROOT, r.filePath).split(path.sep).join('/');
    for (const m of r.messages) {
      const key = file + ':' + m.line;
      rows[key] = rows[key] || { file, line: m.line, name: '', cc: null, cog: null };
      if (m.ruleId === 'complexity') {
        const cc = m.message.match(/complexity of (\d+)/);
        const name = m.message.match(/'([^']+)'/);
        rows[key].cc = cc ? Number(cc[1]) : null;
        rows[key].name = name ? name[1] : (m.message.startsWith('Arrow') ? '(arrow)' : '(anonymous)');
      } else if (m.ruleId === 'sonarjs/cognitive-complexity') {
        const cog = m.message.match(/from (\d+)/);
        rows[key].cog = cog ? Number(cog[1]) : null;
      }
    }
  }
  // sujungiam CC ir cognitive, jei ESLint juos pranešė skirtingais stulpeliais toje pačioje eilutėje
  return Object.values(rows).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

async function sonarFindings(sonarjs) {
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.js'], ...sonarjs.configs.recommended },
      {
        files: ['**/*.js'],
        languageOptions: LANG,
        rules: { 'sonarjs/cognitive-complexity': 'off' },
      },
    ],
  });
  const results = await eslint.lintFiles(files.map((f) => path.join(ROOT, f)));
  const out = {};
  for (const r of results) {
    const file = path.relative(ROOT, r.filePath).split(path.sep).join('/');
    out[file] = r.messages.filter((m) => m.ruleId).map((m) => m.line + ': ' + m.ruleId);
  }
  return out;
}

function maintainability(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const ast = parse(src, { sourceType: 'script', allowReturnOutsideFunction: true });
  const report = escomplex.analyzeModuleAST(ast, {});
  const mi = report.maintainability;
  const lloc = report.aggregate && report.aggregate.sloc ? report.aggregate.sloc.logical : null;
  return { mi, mi100: mi * 100 / 171, lloc };
}

(async () => {
  const sonarjsModule = await import('eslint-plugin-sonarjs');
  const sonarjs = sonarjsModule.default || sonarjsModule;

  const fn = await complexityByFunction(sonarjs);
  const findings = await sonarFindings(sonarjs);

  const lines = [];
  lines.push('# Metrikos: ' + label + ' (' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ')');
  lines.push('');
  lines.push('ESLint ' + ESLint.version + ', eslint-plugin-sonarjs, typhonjs-escomplex');
  lines.push('');
  lines.push('## Failų lygmuo');
  lines.push('');
  lines.push('| Failas | MI (0-171) | MI (0-100) | LLOC | Max CC | Max Cognitive | SonarJS radiniai |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const file of files) {
    let m = { mi: NaN, mi100: NaN, lloc: '?' };
    try { m = maintainability(file); } catch (e) { console.error('MI klaida ' + file + ': ' + e.message); }
    const own = fn.filter((r) => r.file === file);
    const maxCc = Math.max(0, ...own.map((r) => r.cc || 0));
    const maxCog = Math.max(0, ...own.map((r) => r.cog || 0));
    lines.push('| ' + file + ' | ' + m.mi.toFixed(2) + ' | ' + m.mi100.toFixed(2) + ' | ' + m.lloc + ' | ' + maxCc + ' | ' + maxCog + ' | ' + (findings[file] || []).length + ' |');
  }
  lines.push('');
  lines.push('## Funkcijos (CC >= 5 arba Cognitive >= 5)');
  lines.push('');
  lines.push('| Vieta | Funkcija | CC | Cognitive |');
  lines.push('|---|---|---|---|');
  for (const r of fn) {
    if ((r.cc || 0) >= 5 || (r.cog || 0) >= 5) {
      lines.push('| ' + r.file + ':' + r.line + ' | ' + (r.name || '') + ' | ' + (r.cc ?? '') + ' | ' + (r.cog ?? '') + ' |');
    }
  }
  lines.push('');
  lines.push('## SonarJS radiniai');
  lines.push('');
  for (const file of files) {
    lines.push('- ' + file + ': ' + ((findings[file] || []).join(', ') || 'nėra'));
  }

  const text = lines.join('\n') + '\n';
  console.log(text);
  fs.writeFileSync(path.join(__dirname, 'rezultatai-' + label + '.md'), text);
  console.log('Išsaugota: metrics/rezultatai-' + label + '.md');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
