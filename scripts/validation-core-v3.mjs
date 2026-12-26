// Portable successor for the accepted editorial layout. The original evaluator
// is executed afresh, never loaded from saved JSON. Enumerated layout/navigation
// assertions are superseded; PACKAGE_WORKFLOW retains its invariant with the
// new wrapper path. Every other legacy result, including new failures, is kept.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { projectRoot, runPublicationValidation } from './validation-core.mjs';

const ORIGIN = 'https://tyler-windes.com';
const HOME_IMAGE = 'assets/portfolio-social-preview.png';
const INTEGRATION_IMAGE = 'assets/integration-reliability-social-preview.png';
const IRW_PDF = 'assets/documents/IRW_Case_Study_and_Selected_Evidence.pdf';
const IRW_EXHIBIT = 'evidence.html#failure-and-retest';
const IRW_HANDOUT = 'assets/documents/IRW_Failure_Correction_and_Retest_Handout.pdf';
const RUNBOOK_EXHIBIT = 'https://github.com/Tyler-Windes/saas-integration-reliability-support-troubleshooting/blob/3e982233b4df0029614068d9ebe21409580ae608/docs/SUPPORT_RUNBOOK.md#incident-2--service-unavailable-exhaustion-followed-by-replay';
const PROFILE = 'https://github.com/Tyler-Windes';
const LINKEDIN = 'https://www.linkedin.com/in/tylerwindes';
const REPOSITORIES = [
  `${PROFILE}/implementation-readiness-support-transition`,
  `${PROFILE}/workflow-intake-analysis-demo`,
  `${PROFILE}/saas-integration-reliability-support-troubleshooting`,
];
const CASES = ['irw/index.html', 'projects/workflow-intake-analysis.html', 'projects/saas-integration-reliability-support-troubleshooting.html'];
const SEARCH = 'work/document-search/index.html';
const RECEIVING = 'work/receiving-evidence/index.html';
const READER = 'irw/evidence.html';
const RESUME = 'resume/index.html';
const EXERCISE_SCRIPT = 'work/decision-exercises.js';
const EXERCISES = Object.freeze({
  'work/storefront-rules/index.html': 'stock',
  'work/delivering-search/index.html': 'records',
  'work/media-curation/index.html': 'media',
});
const RESUME_PDF = 'assets/documents/Tyler_Windes_Public_Resume.pdf';
const HTML = ['index.html', ...CASES, 'projects/implementation-readiness-support-transition.html', '404.html', SEARCH, RECEIVING, 'work/receiving-evidence/sources.html', READER, RESUME, ...Object.keys(EXERCISES)];
const SEARCH_SCRIPTS = ['catalog.js', 'engine.js', 'app.js'];
const SITEMAP_ROUTES = ['/', '/irw/', '/irw/evidence.html', '/work/storefront-rules/', '/work/delivering-search/', '/work/document-search/', '/work/receiving-evidence/', '/work/receiving-evidence/sources.html', '/work/media-curation/', '/resume/',
  '/projects/workflow-intake-analysis.html', '/projects/saas-integration-reliability-support-troubleshooting.html'];
const DOWNLOADS = [
  [0, 'evidence/uat-cases-results.csv', 9862, '77CA4079582A96A82393D9CB2AB560F732ECE177081A033023649B31DCDD9145'],
  [0, 'evidence/defect-retests.csv', 2899, 'EF35EF87BB231FB3325AA03B19553893773BC7CBE9F44A82298095AE74161594'],
  [1, 'reports/examples/sql/summary_metrics.csv', 246, '4E7A3F4ED8F7BE119BCD91C3F11E88AA5109EA69BF4452959468ECB1FE9561EE'],
  [1, 'reports/examples/sql/review_required_records.csv', 595, '939EA6830AA2BE9A39497FC0DE844027100FFBE7F83363EE2526CFC82AFC20AD'],
  [2, 'evidence/structured-execution-trace.jsonl', 17162, '12B4367F65AC15B80AD98CC035A2A93FE6B47C67943D91B12C7997A3480601A3'],
];
const EVIDENCE_REVISIONS = [
  'e2663e0b951baf0ac4d059975264867bb2ea7a78',
  '8beb564837c14ddb263dfb3eb17c143189740be2',
  '3e982233b4df0029614068d9ebe21409580ae608',
];
const exhibitUrl = (caseIndex, file) => REPOSITORIES[caseIndex] + '/blob/' + EVIDENCE_REVISIONS[caseIndex] + '/' + file;
const RECONCILIATION_EXHIBIT = exhibitUrl(2, 'evidence/execution-and-reconciliation.json');
const evidenceFile = source => source.split('/').at(-1);
const SEARCH_PINS = Object.freeze({
  "records/PO-0427.pdf": "6122871DD314C7E010C961EA7037B0194D09742C3D6D92A06B2C77EB3093543B",
  "records/PK-0416.pdf": "E2665F5A0780BF9CE9705674E801615F14AC1F77E178E7AAEE2E720E233EC00B",
  "records/GR-0417.pdf": "B056DDA1B8E11EC0DDF8BBBA06C61A512BE560EDFEBAC27BC98F5BB24AEEE4FA",
  "records/CN-0418.pdf": "BC2EAC671DFC927AFF6C7F677E6BD8E751A33F4E0ECE578D376383005BEF82A9",
  "records/GR-0421.pdf": "33FC3605DE671852410CF4BB8466D275F372D4447280925517D5C1F2B17C84B3",
  "records/PO-0421.pdf": "4306CCDAB77D4F7C76541F4BC02DFBDC55A0C8551A63745829BE744771669CAE",
  "records/GR-0415.pdf": "4561976639D125FC765B7FEA717854747D87CB9D656CC2A9544FA6756A43DF28",
  "previews/CN-0418-p1.png": "DCF4EBA6B380922B5FF8991328389AF52CA002913EA83F859FDF8EEDB558998E",
  "previews/GR-0415-p1.png": "D9DFE3D9BFFD73E82C145629247A62C335BA59C6D9F5C48890B96CAA50C16D73",
  "previews/GR-0417-p1.png": "F23DB3D774DE23797B7BC0CE9B85ED8BF55DBEB459F8467906D6C54C087F9182",
  "previews/GR-0417-p2.png": "1A228410E894B5C541E08689ACF379C669C186FF3E801DE1A98FA85601AFD7BA",
  "previews/GR-0421-p1.png": "811464E4DFCC9FF5D631A3BE952C9C328A23744D0CD06A5F0B269BCEB8E6EC91",
  "previews/PK-0416-p1.png": "4816A9F22507E8D4485EE1827047C2AA48E83A28083866F2528AE3515C8A67F5",
  "previews/PO-0421-p1.png": "682F4581DFABD4AC583DF49AEF68B96B45B6E074F61F65A0B038CF94A1E2CF06",
  "previews/PO-0427-p1.png": "39F18AA9DF7553E5B52D05757BDB7E295BAC5D4950F83121B9EC590EA4BDBDF7",
  "previews/PO-0427-p2.png": "0621064DDDB63E5B69D44ED1B6DC6C42E9CD762F72CD185DBF66AB11C52966DB",
  "catalog.js": "44CFA7FDB5A845A305481F9415DBA1CD51EEC634EC1BC2EB931C72E5AC79AB47",
  "engine.js": "B2765217D09E29C17F7B9A70ADE403890FA0509418D9EC7FBEC7494D62A94C00",
  "app.js": "5043FD1A97B6F94B65BE79E9206234299E1160C3131F20E8DDAFBFCDC7BA14C8",
  "style.css": "7F2F7CCE6D0F89D3E6684FB041B3E62079029626579222208FCDEC549656ABCB"
});
const STATIC = ['assets/documents/Catalog_Update_Guide.pdf','assets/documents/Support_Handoff_Review.pdf','work/storefront-rules/buyer.js','assets/project-evidence/report-and-review.csv','.nojekyll', ...HTML, EXERCISE_SCRIPT, ...Object.keys(SEARCH_PINS).map(p => 'work/document-search/' + p), 'work/document-search/no-script.css',
  ...['app.js','engine.js','style.css','expected-ledger.csv','supplier-promise.eml','sample-april17.json','sample-april21.json','sample-may18-review.json','records/GR-0513-R1.pdf','records/GR-0513.pdf','records/GR-0517.pdf','records/GR-0518.pdf','records/PO-0512.pdf','records/promise-0512.eml'].map(x=>'work/receiving-evidence/'+x), 'assets/favicon.svg', 'assets/irw-social-preview.png',
  'assets/social-preview-1200x630.png', IRW_PDF, IRW_HANDOUT, 'irw/case-study.css', RESUME_PDF, HOME_IMAGE, INTEGRATION_IMAGE,
  'assets/project-evidence/blocker-retests.json', 'assets/project-evidence/caller-event.example.json', 'assets/project-evidence/estimate-demo-702.eml', 'assets/project-evidence/intake-comparison.json', 'assets/project-evidence/integration-decisions.json', 'assets/project-evidence/order-demo-702.xlsx', 'assets/project-evidence/photo-results.json', 'assets/project-evidence/records-results.json', 'assets/project-evidence/scan-demo-702.pdf', 'assets/project-evidence/sharp-crop.png', 'assets/project-evidence/storefront-decisions.json', 'assets/project-evidence/whole-label.png',
  ...DOWNLOADS.map(([, source]) => 'assets/evidence/' + evidenceFile(source)), 'homepage.css', 'styles.css', 'robots.txt', 'sitemap.xml'].sort();
export const replacements = Object.freeze({
  PORT1_CONTENT_PRESERVED: 'V3_INTAKE_PROOF',
  ZERO_REVIEW_STAGE_RESIDUE: 'V3_PUBLIC_TEXT',
  BUILD_PARITY_SITEMAP_XML: 'V3_SITEMAP',
  SITEMAP_CANONICAL_ROUTES: 'V3_SITEMAP',
  IRW_SOCIAL_METADATA_IRW_INDEX_HTML: 'V3_CASE_SHARE_CARDS',
  IRW_SOCIAL_METADATA_PROJECTS_IMPLEMENTATION_READINESS_SUPPORT_TRANSITION_HTML: 'V3_IRW_COMPATIBILITY_SHARE_CARD',
  LINKS_INDEX_HTML: 'V3_LINKS_AND_ASSETS',
  IRW_SOCIAL_IMAGE_DISTINCT_PNG: 'V3_CASE_SHARE_CARDS',
  PAGE_METADATA_404_HTML: 'V3_404_METADATA',
  ASCII_DASHES_ON_REFRESHED_SURFACES: 'V3_UTF8_TEXT_INTEGRITY',
  STATIC_SOURCE_SET: 'V3_STATIC_SOURCE_SET',
  BUILD_FILE_SET: 'V3_BUILD_FILE_SET',
  BUILD_MANIFEST_TOPOLOGY: 'V3_MANIFEST_TOPOLOGY',
  PAGE_METADATA_INDEX_HTML: 'V3_HOME_METADATA',
  PAGE_METADATA_PROJECTS_SAAS_INTEGRATION_RELIABILITY_SUPPORT_TROUBLESHOOTING_HTML: 'V3_INTEGRATION_METADATA',
  PAGE_ACCESSIBILITY_INDEX_HTML: 'V3_HOME_ACCESSIBILITY',
  HOME_THREE_PROJECTS: 'V3_THREE_PROJECTS',
  IRW_SCOPE_BOUNDARY: 'V3_IRW_SCOPE',
  IRW_ATLASSIAN_SIGN_IN_LABEL: 'V3_IRW_COMPANION_ACCESS',
  HOME_IRW_CANONICAL_LINK: 'V3_CANONICAL_CASE_LINKS',
  PROJECT_NAVIGATION: 'V3_PRIMARY_NAVIGATION',
  LINKS_IRW_INDEX_HTML: 'V3_LINKS_AND_ASSETS',
  LINKS_PROJECTS_WORKFLOW_INTAKE_ANALYSIS_HTML: 'V3_LINKS_AND_ASSETS',
  LINKS_PROJECTS_SAAS_INTEGRATION_RELIABILITY_SUPPORT_TROUBLESHOOTING_HTML: 'V3_LINKS_AND_ASSETS',
});
const absolute = p => join(projectRoot, ...p.split('/'));
const bytes = p => readFileSync(absolute(p));
const text = p => new TextDecoder('utf-8', { fatal: true }).decode(bytes(p));
const json = p => JSON.parse(text(p));
const sha = data => createHash('sha256').update(data).digest('hex').toUpperCase();
const id = p => p.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
const same = (a, b) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

// These sites use explicit closing tags and no client runtime. This deliberately
// small tokenizer accepts quoted/unquoted attributes and HTML character entities;
// malformed markup fails closed. It is not a general browser HTML repair parser.
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (all, key) => {
    if (key[0] === '#') return String.fromCodePoint(key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1)));
    return { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }[key.toLowerCase()];
  });
}
function parse(html) {
  const root = { tag: '#document', attrs: {}, children: [], text: '' }, stack = [root], nodes = [];
  const token = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  let cursor = 0;
  for (const match of html.matchAll(token)) {
    for (const parent of stack) parent.text += decode(html.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const raw = match[0];
    if (raw.startsWith('<!')) continue;
    const tag = /^<\/?([\w:-]+)/.exec(raw)[1].toLowerCase();
    if (raw.startsWith('</')) {
      if (stack.length === 1 || stack.at(-1).tag !== tag) throw new Error(`Unbalanced closing tag: ${tag}`);
      stack.pop(); continue;
    }
    const attrs = {};
    const attrText = raw.slice(raw.indexOf(tag) + tag.length, -1).replace(/\/$/, '');
    for (const attr of attrText.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      const name = attr[1].toLowerCase();
      if (Object.hasOwn(attrs, name)) throw new Error(`Duplicate attribute: ${name}`);
      attrs[name] = decode(attr[2] ?? attr[3] ?? attr[4] ?? '');
    }
    const node = { tag, attrs, children: [], text: '', parent: stack.at(-1) };
    stack.at(-1).children.push(node); nodes.push(node);
    if (!VOID.has(tag) && !raw.endsWith('/>')) stack.push(node);
  }
  if (stack.length !== 1) throw new Error(`Unclosed tag: ${stack.at(-1).tag}`);
  return { nodes, text: root.text.replace(/\s+/g, ' ').trim() };
}
const hasClass = (n, c) => (n.attrs.class ?? '').split(/\s+/).includes(c);
const under = (n, ancestor) => { for (let p = n.parent; p; p = p.parent) if (p === ancestor) return true; return false; };
const select = (d, tag) => d.nodes.filter(n => n.tag === tag);
function one(nodes, predicate) { const found = nodes.filter(predicate); return found.length === 1 ? found[0] : null; }
function files(p) {
  const output = [];
  for (const item of readdirSync(absolute(p))) {
    const child = `${p}/${item}`, stat = lstatSync(absolute(child));
    if (stat.isSymbolicLink()) throw new Error(`Symlink not permitted: ${child}`);
    if (stat.isDirectory()) output.push(...files(child));
    else if (stat.isFile()) output.push(child);
    else throw new Error(`Unsupported file type: ${child}`);
  }
  return output.sort();
}

export function runPortableValidation() {
  const started_at = new Date().toISOString(), run_id = randomUUID(), checks = [], coverage = [];
  let legacy = null;
  const check = (key, condition, detail) => checks.push({ id: key, result: condition ? 'PASS' : 'FAIL', detail });
  try {
    check('V3_NODE24', process.versions.node.split('.')[0] === '24', 'Node 24 runtime.');
    check('V3_LEGACY_MODULE_PRESERVED', sha(bytes('scripts/validation-core.mjs')) === '31BBA0FE4DB631BC62A415BB59ECAE4F7987EB46DEABD9045095CAE15CF504EA', 'Original historical validator bytes.');
    try {
      legacy = runPublicationValidation({ allowRepositoryTokens: false });
      for (const item of legacy.checks) {
        const replacement = replacements[item.id];
        const wiring = item.id === 'PACKAGE_WORKFLOW';
        coverage.push({ original_id: item.id, original_result: item.result,
          disposition: replacement ? 'superseded-layout-assertion' : wiring ? 'same-invariant-new-entrypoint' : 'carried-fresh',
          current_id: replacement ?? item.id });
        if (!replacement && !wiring) checks.push(item);
      }
      check('V3_LEGACY_COVERAGE', legacy.check_count === 119 && new Set(legacy.checks.map(c => c.id)).size === 119 &&
        Object.keys(replacements).every(key => legacy.checks.some(c => c.id === key)) && legacy.checks.some(c => c.id === 'PACKAGE_WORKFLOW'),
      '119 fresh legacy results accounted for; the named layout, navigation, access, share-card and route replacements and one migrated package binding; authenticated access remains explicitly labeled.');
    } catch (error) {
      // Missing/malformed inputs must not reuse a previous successful report.
      check('V3_LEGACY_EXECUTION', false, error.message);
    }

    const pkg = json('package.json');
    check('PACKAGE_WORKFLOW', pkg.private === true && pkg.engines?.node === '>=24 <25' &&
      pkg.scripts?.build === 'node scripts/build.mjs' && pkg.scripts?.validate === 'npm run validate:public' &&
      pkg.scripts?.['validate:public'] === 'npm run build && node scripts/validate-public-v3.mjs' &&
      !Object.keys(pkg.dependencies ?? {}).length && !Object.keys(pkg.devDependencies ?? {}).length &&
      !Object.keys(pkg.scripts).some(k => /^(?:pre|post)(?:validate(?::public)?|build)$/.test(k)),
    'Same private/Node24/deterministic-build invariant; actual npm command invokes this fail-closed successor with no hooks or packages.');

    const source = [...files('src').map(p => p.slice(4)), ...files('assets')];
    const built = files('dist').map(p => p.slice(5));
    check('V3_STATIC_SOURCE_SET', same(source, STATIC), 'Exact approved static file list: ' + JSON.stringify(source));
    check('V3_BUILD_FILE_SET', same(built, STATIC), 'Exact approved build file list: ' + JSON.stringify(built));
    const manifest = json('validation/build-manifest.json');
    check('V3_MANIFEST_TOPOLOGY', manifest.schema_version === '1.0.0' &&
      manifest.build_mode === 'DeterministicThreeProjectSiteBaseUrlGeneration' && manifest.site_base_url === ORIGIN &&
      manifest.output_root === 'dist' && same(manifest.source_roots ?? [], ['src', 'assets']) &&
      manifest.file_count === STATIC.length && same((manifest.entries ?? []).map(e => e.relative_path), STATIC),
    'Exact file set/count, no duplicates, authorized origin and deterministic build mode.');
    const entryByPath = new Map((manifest.entries ?? []).map(e => [e.relative_path, e]));
    for (const p of STATIC) {
      const sourcePath = p.startsWith('assets/') ? p : `src/${p}`;
      const present = existsSync(absolute(sourcePath)) && existsSync(absolute(`dist/${p}`));
      let expected = present ? bytes(sourcePath) : null;
      if (present && HTML.includes(p)) expected = Buffer.from(text(sourcePath).replaceAll('{{SITE_BASE_URL}}', ORIGIN));
      // The unchanged builder generates these two files; the retained legacy
      // BUILD_PARITY and ROBOTS/SITEMAP checks recompute their exact contents.
      const generated = p === 'robots.txt';
      if (present && p === 'sitemap.xml') expected = Buffer.from([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...SITEMAP_ROUTES.map(route => '  <url>\n    <loc>' + ORIGIN + route + '</loc>\n  </url>'),
        '</urlset>', '',
      ].join('\n'));
      const output = present ? bytes(`dist/${p}`) : null, entry = entryByPath.get(p);
      check(`V3_BUILD_PARITY_${id(p)}`, present && (generated ? legacy?.checks.some(c => c.id === `BUILD_PARITY_${id(p)}` && c.result === 'PASS') : expected.equals(output)), `${p}: current source-to-output parity.`);
      check(`V3_BUILD_HASH_${id(p)}`, present && entry?.size_bytes === output.length && entry?.sha256 === sha(output), `${p}: freshly computed output length and SHA-256.`);
    }

    const xml = text('dist/sitemap.xml');
    check('V3_SITEMAP', same([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), SITEMAP_ROUTES.map(route => ORIGIN + route)) &&
      !xml.includes('404.html'), 'Sitemap lists each approved public route once and excludes the 404 page.');
    for (const [name, digest] of Object.entries(SEARCH_PINS)) {
      const relative = 'work/document-search/' + name;
      check('V3_SEARCH_SOURCE_' + id(name), sha(bytes('src/' + relative)) === digest && sha(bytes('dist/' + relative)) === digest,
        name + ': exact approved exhibit source bytes and build parity.');
    }
    for (const [path, count, checkId] of [[IRW_PDF, 7, 'V3_IRW_PDF_ASSET'], [IRW_HANDOUT, 1, 'V3_IRW_HANDOUT_PDF']]) {
      const data = existsSync(absolute(path)) ? bytes(path).toString('latin1') : '';
      check(checkId, data.startsWith('%PDF-') && /%%EOF\s*$/.test(data) &&
        (data.match(/\/Type\s*\/Page\b/g) ?? []).length === count &&
        /\/StructTreeRoot\b/.test(data) && /\/Outlines\b/.test(data) && /\/Lang\s*\(en\)/.test(data) &&
        !/\/(?:Encrypt|JavaScript|JS|Launch|EmbeddedFiles|OpenAction|AA)\b|(?:file:|127\.0\.0\.1|localhost)/i.test(data),
      path + ': English tagged PDF with the expected page count and outline, with no local paths or active content.');
    }

    const textPaths = [...files('src'), ...files('content'), ...files('dist')].filter(p => /\.(?:html|css|js|json|txt|xml)$/.test(p));
    const active = textPaths.map(p => text(p)); // fatal UTF-8 decoder
    check('V3_UTF8_TEXT_INTEGRITY', active.every(s => !/[\ufffd\u0000-\u0008\u000b\u000c\u000e-\u001f]|â[€€™“”]/u.test(s)), 'Valid UTF-8, no replacement/control/mojibake characters; Unicode punctuation is allowed.');
    check('V3_NO_PRIVATE_PATHS', !/\b[a-z]:[\\/]|file:\/\/|\/Users\/|\/home\/|\/mnt\/data/i.test(active.join('\n')), 'No local absolute paths in deployable text or content records.');

    const copy = [...files('src'), ...files('content')].filter(p => /\.(?:html|css|json|js)$/.test(p));
    const residue = /(?:professional-quality|human-led|applicant-coaching|placeholder-copy|review-stage-only|\b(?:todo|fixme)\b)/i;
    check('V3_PUBLIC_TEXT', copy.every(p => !residue.test(text(p)) &&
      (p === 'src/404.html' || !/content=["']noindex\b/i.test(text(p)))), 'No staging copy or index suppression outside the 404.');
    const intake = json('content/projects/workflow-intake-analysis.json');
    check('V3_INTAKE_PROOF', intake.data_class === 'Synthetic' &&
      same(intake.results.map(r => r.value), ['30', '21', '9', '420', '15', '12/12']) &&
      intake.why_built.some(p => /later in the batch/.test(p)) &&
      /WF-806.+WF-807/.test(text('dist/' + CASES[1])),
      'Intake source, later-row example, and the original result counts remain available.');
    const docs = new Map(HTML.filter(p => existsSync(absolute(`dist/${p}`))).map(p => [p, parse(text(`dist/${p}`))]));
    const reader = docs.get(READER);
    const crosswalk = select(reader, 'tr').filter(row => select(reader, 'th').some(cell =>
      under(cell, row) && /^REQ-\d{3}$/.test(cell.text.trim())));
    const stories = ['17','18','25','26','27','35','36','37','43','19'];
    check('V3_READINESS_HTML_REISSUE', crosswalk.length === 10 &&
      crosswalk.every((row, i) => {
        const id = String(i+1).padStart(3,'0');
        return row.text.includes('REQ-'+id) && row.text.includes('UAT-'+id) &&
          row.text.includes('IRW-'+stories[i]) && select(reader, 'th').some(cell => under(cell, row) && cell.attrs.scope === 'row');
      }) && !!one(reader.nodes, n => n.attrs.id === 'failure-and-retest') &&
      /September 3, 2026/.test(reader.text) && /Not Assessed/.test(reader.text),
      'Semantic HTML includes all ten mappings, a stable retest heading, and the dated decision plus the separate Not Assessed condition.');
    const home = docs.get('index.html');

    const meta = (key, attr = 'name') => one(select(home, 'meta'), n => n.attrs[attr] === key)?.attrs.content;
    const title = one(select(home, 'title'), () => true)?.text;
    const alt = 'Tyler Windes portfolio: business systems analysis and technical implementation';
    const irwLinks = select(docs.get('irw/index.html'), 'a');
    check('V3_IRW_COMPANION_ACCESS',
      !!one(irwLinks, n => n.attrs.href === 'https://tyler-windes.atlassian.net/wiki/external/ZTAyNWZlYmYyYTJiNGUwMzkyNGEyZWY4YmI3NGNhOTM' && n.text.trim() === 'Read the Atlassian case study - no sign-in') &&
      !!one(irwLinks, n => n.attrs.href === '../' + IRW_PDF && n.text.trim() === 'Download the full case study (7-page PDF)') &&
      !!one(irwLinks, n => n.attrs.href === '../' + IRW_HANDOUT && n.text.trim() === 'Download the failure and retest handout (1-page PDF)') &&
      !!one(irwLinks, n => n.attrs.href === '../' + IRW_PDF + '#page=4' && n.text.trim() === 'Open the full case at the retests (PDF, page 4)') &&
      !!one(irwLinks, n => n.attrs.href === 'https://tyler-windes.atlassian.net/wiki/spaces/~7120203b004a0c07184b39860e66e497b78dd0/pages/426169' && n.text.trim() === 'Open the Atlassian workspace - sign-in required') &&
      !!one(irwLinks, n => n.attrs.href === REPOSITORIES[0]),
    'Primary HTML case retains foundation link and distinguishes exact no-login reader, portable PDF and secondary authenticated workspace.');

    function matchingSocialPreview(doc, image, altText) {
      const findMeta = (name, attr = 'name') => one(select(doc, 'meta'), n => n.attrs[attr] === name)?.attrs.content;
      const url = ORIGIN + '/' + image;
      const output = bytes('dist/' + image);
      return findMeta('og:image', 'property') === url &&
        findMeta('og:image:width', 'property') === '1200' && findMeta('og:image:height', 'property') === '630' &&
        findMeta('og:image:alt', 'property') === altText && findMeta('twitter:card') === 'summary_large_image' &&
        findMeta('twitter:image') === url && findMeta('twitter:image:alt') === altText &&
        output.length >= 24 && output.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
        output.toString('ascii', 12, 16) === 'IHDR' && output.readUInt32BE(16) === 1200 && output.readUInt32BE(20) === 630;
    }
    const intakeImage='assets/social-preview-1200x630.png';
    const irwImage='assets/irw-social-preview.png';
    function pngSized(name) {
      const data=bytes(name);
      return data.length>24 && data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
        data.readUInt32BE(16)===1200 && data.readUInt32BE(20)===630;
    }
    const altFor = (doc, property) => one(select(doc,'meta'), n => n.attrs.property === property)?.attrs.content;
    check('V3_CASE_SHARE_CARDS', pngSized(intakeImage) &&
      pngSized(irwImage) && sha(bytes(intakeImage)) !== sha(bytes(irwImage)) &&
      matchingSocialPreview(docs.get(CASES[0]),irwImage,'Jira dependency failure, correction and passing retest in Jira') &&
      matchingSocialPreview(docs.get(CASES[1]),intakeImage,'Intake analysis: a reference to a later row, a batch-wide check and a reverse-order test') &&
      ['og:title','og:description','og:image:alt'].every(k => altFor(docs.get(CASES[0]),k) !== altFor(docs.get(CASES[1]),k)),
      'Separate readiness and intake cards match their own titles, image sizes and alternatives.');
    check('V3_IRW_COMPATIBILITY_SHARE_CARD', matchingSocialPreview(docs.get('projects/implementation-readiness-support-transition.html'),irwImage,'Tyler Windes - Implementation Readiness Workspace, Jira acceptance testing'), 'The compatibility route declares the dimensions of the actual shared PNG.');
    const missing = docs.get('404.html');
    check('V3_404_METADATA', !!one(select(missing,'meta'), n=>n.attrs.name==='robots'&&n.attrs.content==='noindex, follow') &&
      !!one(select(missing,'link'),n=>n.attrs.rel==='canonical'&&n.attrs.href===ORIGIN+'/404.html'),
      'The error page remains canonical and discourages indexing.');
    check('V3_HOME_METADATA', one(select(home, 'html'), n => n.attrs.lang === 'en') &&
      /ERP, SQL & Workflow Automation/.test(title ?? '') && /Business Systems Analyst/.test(title ?? '') &&
      /width=device-width/.test(meta('viewport') ?? '') && meta('robots') === 'index, follow' &&
      /business/i.test(meta('description') ?? '') && !/Amkha/.test(meta('description') ?? '') &&
      meta('og:description', 'property') === meta('description') &&
      one(select(home, 'link'), n => n.attrs.rel === 'canonical')?.attrs.href === `${ORIGIN}/` &&
      meta('og:type', 'property') === 'website' && meta('og:url', 'property') === `${ORIGIN}/` &&
      meta('og:title', 'property') === title && meta('twitter:title') === title && matchingSocialPreview(home, HOME_IMAGE, alt) &&
      one(select(home, 'link'), n => n.attrs.rel === 'icon')?.attrs.href === 'assets/favicon.svg',
    'Homepage canonical, indexing and complete matching OG/Twitter metadata with actual 1200×630 portfolio image.');

    const integration = docs.get(CASES[2]);
    const integrationMeta = (key, attr = 'name') => one(select(integration, 'meta'), n => n.attrs[attr] === key)?.attrs.content;
    const integrationUrl = ORIGIN + '/' + CASES[2];
    check('V3_INTEGRATION_METADATA',
      !!one(select(integration, 'html'), n => n.attrs.lang === 'en') &&
      /width=device-width/.test(integrationMeta('viewport') ?? '') && integrationMeta('robots') === 'index, follow' &&
      /FastAPI and SQLite integration case/i.test(integrationMeta('description') ?? '') &&
      integrationMeta('og:description', 'property') === integrationMeta('description') &&
      integrationMeta('og:type', 'property') === 'article' && integrationMeta('og:url', 'property') === integrationUrl &&
      integrationMeta('og:title', 'property') === 'SaaS Integration Reliability & Support Troubleshooting' &&
      one(select(integration, 'link'), n => n.attrs.rel === 'canonical')?.attrs.href === integrationUrl &&
      one(select(integration, 'link'), n => n.attrs.rel === 'icon')?.attrs.href === '../assets/favicon.svg' &&
      matchingSocialPreview(integration, INTEGRATION_IMAGE, 'SaaS Integration Reliability case study with retries, replay and reconciliation'),
    'Integration canonical, indexing and complete matching OG/Twitter metadata with actual 1200×630 case image.');

    const ids = home.nodes.filter(n => 'id' in n.attrs).map(n => n.attrs.id);
    check('V3_HOME_ACCESSIBILITY', select(home, 'h1').length === 1 && new Set(ids).size === ids.length &&
      one(select(home, 'main'), n => n.attrs.id === 'main') &&
      one(select(home, 'a'), n => hasClass(n, 'skip') && n.attrs.href === '#main' && /^Skip to/i.test(n.text)) &&
      one(select(home, 'nav'), n => n.attrs['aria-label'] === 'Primary navigation'),
    'One H1, unique IDs, a real skip-to-main target and labeled navigation in the accepted layout.');
    const work = one(select(home, 'section'), n => n.attrs.id === 'work');
    const articles = select(home, 'article').filter(n => under(n, work));
    check('V3_THREE_PROJECTS', articles.length === 3 && hasClass(articles[0], 'featured') &&
      /Jira acceptance testing/.test(articles[0].text) &&
      articles.every((n, i) => (i === 0 || hasClass(n, 'case')) &&
        select(home, 'a').some(a => under(a, n) && a.attrs.href === (i === 0 ? 'irw/' : CASES[i])) &&
        select(home, 'a').some(a => under(a, n) && a.attrs.href === REPOSITORIES[i])),
    'Exactly three distinct case articles, IRW first, each linked to its own local case and authentic repository.');
    const irw = docs.get('irw/index.html').text;
    check('V3_IRW_SCOPE', /Jira test and handoff/i.test(irw) && /The results cover the ten Jira acceptance tests/i.test(irw) &&
      /earned the Atlassian Credentialed in Forge Fundamentals certificate/i.test(irw) &&
      /Jira reporting and the Forge readiness view remain planned/i.test(irw) &&
      /original eight validation cases/i.test(irw) && /ten IRW cases/i.test(irw) &&
      !/I am completing the Atlassian Forge certification path/i.test(irw),
    'Awarded certificate distinguished from unimplemented Forge/dashboard, fictional/customer scope and separate 8/10 evidence sets.');

    check('V3_HOMEPAGE_STYLESHEET_SCOPE', HTML.every(p => {
      const d = docs.get(p); return d && select(d, 'link').filter(n => n.attrs.rel === 'stylesheet' && /(?:^|\/)homepage\.css$/.test(n.attrs.href ?? '')).length === (p === 'index.html' ? 1 : 0);
    }), 'Homepage stylesheet exists, is built with parity and loads only on the homepage.');
    const homeCss = text('dist/homepage.css');
    check('V3_HOME_CSS_ACCESSIBILITY', /:focus-visible/.test(homeCss) && /prefers-reduced-motion/.test(homeCss) && /@media/.test(homeCss), 'Homepage focus, reduced-motion and responsive controls preserved.');
    check('V3_EVIDENCE_DISCLOSURES', /Results for 30 requests/.test(home.text) && /Rules satisfied\s*21/.test(home.text) && /More context needed\s*9/.test(home.text) &&
      /Illustration of the Jira test workflow/.test(home.text) && /The ten Jira cases and eight foundation cases are separate/.test(home.text) &&
      /12\/12 expected outcomes; no live SaaS or n8n execution/.test(home.text),
    'The three illustrations identify their actual test settings and distinguish the evidence sets.');
    check('V3_CREDENTIAL_SCOPE', ['Forge Fundamentals', 'Jira Service Management (JSM) Fundamentals with AI', 'SQL Analytics on Databricks', 'Derive Insights from BigQuery Data', 'Google Cloud hands-on skill badge', 'Databricks Academy accreditation'].every(s => home.text.includes(s)) &&
      !/PL-900|Workato|Looker skill badge earned/.test(home.text), 'Accepted compact awards remain distinct from planned awards; host evidence authenticity is an Owner preflight responsibility.');
    const issuerProofLabels = {"https://credentials.databricks.com/964eacdb-df02-4f5e-9863-2e137986d860": "Generative AI Fundamentals", "https://cp.certmetrics.com/atlassian/en/public/verify/credential/30431ed80038496e866ece0a11c52cd1": "Jira Service Management (JSM) Fundamentals with AI", "https://cp.certmetrics.com/atlassian/en/public/verify/credential/6f7b4d1ee8af4deeaa69b2919721f2af": "Forge Fundamentals", "https://www.credly.com/badges/23df599a-d7f4-46f5-be7c-6fef0ef5c958": "Derive Insights from BigQuery Data"};
    Object.assign(issuerProofLabels,{"https://credentials.databricks.com/5f205b4a-3830-44d0-9428-5dcc2a380d53": "SQL Analytics on Databricks", "https://credentials.databricks.com/dab0ff85-c58d-41b9-bfcb-cb36a9a463dd": "AI/BI for Data Analysts"});
    const issuerProofs = select(home, 'a').filter(a => Object.hasOwn(issuerProofLabels,a.attrs.href));
    check('V3_APPROVED_ISSUER_PROOF_LINKS', issuerProofs.length === Object.keys(issuerProofLabels).length && same(issuerProofs.map(a => a.attrs.href), Object.keys(issuerProofLabels)) && issuerProofs.every(a => a.text.trim() === issuerProofLabels[a.attrs.href]), 'Homepage pairs each approved exact issuer URL with its named award.');
    const contact = one(home.nodes, n => hasClass(n, 'connect-links'));
    check('V3_CONTACT_CHANNELS', contact && same(select(home, 'a').filter(a => under(a, contact)).map(a => a.attrs.href), ['resume/', LINKEDIN, PROFILE]), 'Homepage contact block has the internal résumé and the two approved professional links.');


    // Current navigation and exact evidence destinations are a bounded successor
    // to the five newly migrated legacy assertions. Other legacy failures carry forward.
    const substantive = ['index.html', ...CASES];
    const routePaths = ['/irw/', '/projects/workflow-intake-analysis.html', '/projects/saas-integration-reliability-support-troubleshooting.html'];
    const navNames = ['Implementation readiness', 'Data quality', 'Integration reliability'];
    const tidy = s => s.replace(/\s+/g, ' ').trim();
    const routeOf = (a, p) => new URL(a.attrs.href, `${ORIGIN}/${p}`).pathname.replace(/index\.html$/, '');
    const navLinks = (d, label) => { const n = one(select(d, 'nav'), x => x.attrs['aria-label'] === label); return n ? select(d, 'a').filter(a => under(a, n)) : []; };
    check('V3_PRIMARY_NAVIGATION', substantive.every((p, i) => {
      const d = docs.get(p), links = navLinks(d, 'Primary navigation');
      if (i === 0) return same(links.map(a => tidy(a.text)), ['Work', 'Résumé']) &&
        links[0]?.attrs.href === '#independent-work' && links[1]?.attrs.href === 'resume/' &&
        links.every(a => a.attrs['aria-current'] === undefined);
      if (links.length !== 3 || links.some((a, j) => routeOf(a, p) !== routePaths[j] || tidy(a.text) !== navNames[j] || a.attrs.href.startsWith('#'))) return false;
      const current = links.filter(a => a.attrs['aria-current'] !== undefined);
      return i === 0 ? current.length === 0 : current.length === 1 && current[0].attrs['aria-current'] === 'page' && routeOf(current[0], p) === routePaths[i - 1];
    }), 'Three consistently ordered direct case destinations, with correct active-page semantics.');
    check('V3_PROFESSIONAL_LINKS', substantive.every(p => {
      const links = navLinks(docs.get(p), 'Professional links');
      return links.length === 2 && links[0].attrs.href === LINKEDIN && links[1].attrs.href === PROFILE;
    }), 'LinkedIn and GitHub remain separately labeled professional destinations.');
    const homeSections = ['#independent-work', '#work', '#background', '#approach', '#learning', '#connect'];
    check('V3_PAGE_OUTLINES', substantive.every(p => {
      const d = docs.get(p), links = navLinks(d, 'On this page');
      return links.length >= 5 && links.every(a => a.attrs.href.startsWith('#') && d.nodes.some(n => n.attrs.id === a.attrs.href.slice(1))) &&
        (p !== 'index.html' || links.map(a => a.attrs.href).join('|') === homeSections.join('|'));
    }), 'Clearly labeled page outlines use existing fragments in the intended order.');
    const heroActions = one(home.nodes, n => hasClass(n, 'hero-actions'));
    const opening = select(home, 'a').filter(a => heroActions && under(a, heroActions));
    check('V3_OPENING_CASE_ACTIONS', opening.length === 2 && opening[0].attrs.href === 'work/storefront-rules/' &&
      /Check available stock/.test(opening[0].text) && opening[1].attrs.href === 'work/delivering-search/' && /See how staff verify a receipt/.test(opening[1].text),
    'Opening actions link to the real storefront rule and the delivered search tool.');
    check('V3_CASE_DISCOVERY', articles.every((n, i) => {
      const links = select(home, 'a').filter(a => under(a, n));
      return links.filter(a => routeOf(a, 'index.html') === routePaths[i]).length === 2 &&
        links.some(a => a.attrs.href === REPOSITORIES[i] && /View .* evidence on GitHub/.test(tidy(a.text)));
    }), 'Each card offers a linked case label, a case action and a readable source action.');
    const expectedArtifacts = DOWNLOADS.map(([caseIndex, file]) => [caseIndex, exhibitUrl(caseIndex, file)]);
    expectedArtifacts.push([2, RECONCILIATION_EXHIBIT]);
    check('V3_DIRECT_ARTIFACTS', expectedArtifacts.every(([caseIndex, url]) => {
      const viewer = one(select(docs.get(CASES[caseIndex]), 'a'), a => a.attrs.href === url);
      return viewer && !Object.hasOwn(viewer.attrs, 'download') && /^View .+ on GitHub \((?:CSV|JSON|JSONL)\)$/.test(viewer.text.trim());
    }), 'Each of the six selected public evidence files has one clearly labeled version-pinned GitHub viewer.');
    for (const [caseIndex, rawPath, expectedBytes, expectedSha] of DOWNLOADS) {
      const name = evidenceFile(rawPath);
      const asset = 'assets/evidence/' + name;
      const landing = docs.get(CASES[caseIndex]);
      const file = existsSync(absolute(asset)) ? bytes(asset) : null;
      const served = existsSync(absolute('dist/' + asset)) ? bytes('dist/' + asset) : null;
      const viewer = one(select(landing, 'a'), a => a.attrs.href === exhibitUrl(caseIndex, rawPath));
      const link = one(select(landing, 'a'), a => a.attrs.href === '../' + asset && a.attrs.download === name);
      const uses = [...docs.values()].flatMap(d => select(d, 'a')).filter(a => a.attrs.href === '../' + asset);
      check('V3_DOWNLOAD_' + id(name),
        file && served && file.length === expectedBytes && sha(file) === expectedSha && file.equals(served) &&
        viewer && link && link.parent === viewer.parent && link.parent.tag === 'li' &&
        uses.length === 1 && /^Download .+ \((?:CSV|JSONL)\)$/.test(link.text.trim()),
        name + ': approved source bytes, exact build copy and one descriptive same-case download beside its GitHub viewer.');
    }
    const features = [
      [CASES[0], IRW_EXHIBIT, 'Read the failure, correction and retest'],
      [CASES[2], RUNBOOK_EXHIBIT, 'See the failed delivery and replay'],
    ];
    check('V3_FEATURED_EXHIBITS', features.every(([path, href, label]) => {
      const doc = docs.get(path);
      const hero = one(doc.nodes, n => hasClass(n, 'project-hero'));
      const exhibit = one(doc.nodes, n => n.tag === 'aside' && hasClass(n, 'featured-exhibit'));
      const a = one(select(doc, 'a'), n => n.attrs.href === href && n.text.trim() === label);
      const reconciliation = select(doc, 'a').filter(n => n.attrs.href === RECONCILIATION_EXHIBIT);
      return hero && exhibit && a && under(exhibit, hero) && under(a, exhibit) &&
        (path !== CASES[2] || (reconciliation.length === 1 && under(reconciliation[0], exhibit)));
    }), 'Each opening case feature links to its readiness evidence or incident anchor. Integration also links to final reconciliation.');
    const foundation = one(docs.get('irw/index.html').nodes, n => n.attrs.id === 'foundation-artifacts');
    check('V3_ARTIFACT_CONTEXT', foundation && hasClass(foundation.parent, 'case-copy') && /eight-case platform-neutral model/.test(foundation.text) &&
      /UAT-004 passed the assignment and reassignment check/.test(foundation.text) && /separate ten-case Jira and Confluence implementation/.test(foundation.text),
    'Foundation assignment evidence is separate from the Atlassian dependency test.');
    const readingNotes = select(docs.get(CASES[0]), 'dl').find(n => hasClass(n, 'evidence-reading-notes'));
    const intakeArtifacts = one(docs.get(CASES[1]).nodes, n => n.attrs.id === 'validation-artifacts');
    check('V3_EVIDENCE_READER_CONTEXT', readingNotes && under(readingNotes, foundation) &&
      ['UAT-002 / DEF-001', 'ClarificationRequested', 'Recalculation returned it to Submitted',
        'DEF-002 / UAT-007', 'allowed closure without a requester decision', 'corrected rule rejected that attempt',
        'UAT-005', 'all four fields', 'contains no test of a Blocked transition with a field missing'].every(value => readingNotes.text.includes(value)) &&
      intakeArtifacts && ['17 distinct findings', '20 observations', 'WF-005 (source CSV row 6)'].every(value => intakeArtifacts.text.includes(value)),
    'Original evidence is paired with the reader notes on expected behavior, observed failures, retests and distinct intake totals.');
    check('V3_NO_EM_DASHES', HTML.every(p => !/\u2014|&mdash;?|&#0*8212;?|&#x0*2014;?/i.test(text(`src/${p}`) + text(`dist/${p}`))),
    'Site HTML and metadata contain no literal or encoded em dash.');
    const legacyRedirect = text('dist/projects/implementation-readiness-support-transition.html');
    check('V3_CANONICAL_CASE_LINKS', substantive.every(p => select(docs.get(p), 'a').every(a => !a.attrs.href?.includes('implementation-readiness-support-transition.html'))) &&
      /http-equiv="refresh" content="0; url=\.\.\/irw\/"/.test(legacyRedirect),
    'New internal links use the direct IRW route while the original legacy redirect remains available.');

    const prohibited = [], linkErrors = [];
    const allowed = new Set(['https://tyler-windes.com/','https://credentials.databricks.com/5f205b4a-3830-44d0-9428-5dcc2a380d53','https://credentials.databricks.com/dab0ff85-c58d-41b9-bfcb-cb36a9a463dd',...REPOSITORIES, LINKEDIN, PROFILE, RUNBOOK_EXHIBIT, 'https://github.com/Tyler-Windes/saas-integration-reliability-support-troubleshooting/blob/2329e6a24319a693106433a159ff099f622eeb25/docs/SUPPORT_RUNBOOK.md#decide-whether-another-delivery-is-safe', 'https://tyler-windes.atlassian.net/wiki/external/ZTAyNWZlYmYyYTJiNGUwMzkyNGEyZWY4YmI3NGNhOTM', 'https://tyler-windes.atlassian.net/wiki/spaces/~7120203b004a0c07184b39860e66e497b78dd0/pages/426169',
      'https://credentials.databricks.com/964eacdb-df02-4f5e-9863-2e137986d860',
      'https://cp.certmetrics.com/atlassian/en/public/verify/credential/30431ed80038496e866ece0a11c52cd1',
      'https://cp.certmetrics.com/atlassian/en/public/verify/credential/cf108b7d839f4bcf8cba703acee104e9',
      'https://cp.certmetrics.com/atlassian/en/public/verify/credential/6f7b4d1ee8af4deeaa69b2919721f2af',
      'https://www.credly.com/badges/23df599a-d7f4-46f5-be7c-6fef0ef5c958',
      'https://app.leg.wa.gov/WAC/default.aspx?cite=16-752-610',
      'https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30359846-2',
      'https://www.ams.usda.gov/rules-regulations/fsa',
      'https://www.ams.usda.gov/sites/default/files/media/StateNoxiousWeedsSeedList.pdf',
      ...expectedArtifacts.map(([, url]) => url),
      ...['YTM0YTYwNjRhOWNmNDE5OGExZTcxNjk5ZTJkOGVkZjg','OWM2MmVlMTk3MTdkNDBlMjlhMjYxMjFlY2Y0Y2Y4ZmI','YWUwNmMyZTM3ZDEwNDI1ZWI3OWVjZWEwNzNjMGY2Nzg']
        .map(id => 'https://tyler-windes.atlassian.net/wiki/external/' + id),
      ...['tests/fixtures/workflow_edge_cases.csv#L7','tests/test_core_validation.py#L136-L154',
        'data/raw/workflow_intake_sample.csv#L6','data/examples/validation_findings.csv#L5-L6'].map(file => exhibitUrl(1,file)),
      ...['#L24-L30','#L42-L44'].map(lines => exhibitUrl(2,'evidence/structured-execution-trace.jsonl'+lines)),
    ]);
    for (const [path, doc] of docs) {
      for (const n of doc.nodes) {
        const safeSearchElement = path === SEARCH && (
          (n.tag === 'form' && n.attrs.id === 'search-form' && Object.keys(n.attrs).length === 1) ||
          (n.tag === 'script' && SEARCH_SCRIPTS.includes(n.attrs.src) && Object.keys(n.attrs).length === 1 && !n.text.trim())
        );
        const receivingScript = path === RECEIVING && n.tag === 'script' && n.attrs.src === 'app.js' &&
          n.attrs.type === 'module' && Object.keys(n.attrs).length === 2 && !n.text.trim();
        const exerciseForm = (path==='work/storefront-rules/index.html' && n.tag==='form' && n.attrs.id==='buyer' && Object.hasOwn(n.attrs,'hidden') && Object.keys(n.attrs).length===2) || Object.hasOwn(EXERCISES,path) && n.tag === 'form' &&
          n.attrs['data-exercise'] === EXERCISES[path] && Object.hasOwn(n.attrs,'hidden') && Object.keys(n.attrs).length === 2;
        const exerciseScript = Object.hasOwn(EXERCISES,path) && n.tag === 'script' &&
          n.attrs.src === '../decision-exercises.js' && n.attrs.type === 'module' &&
          Object.keys(n.attrs).length === 2 && !n.text.trim();
        if ((['script','form','iframe','object','embed','base'].includes(n.tag) && !safeSearchElement && !receivingScript && !exerciseForm && !exerciseScript) ||
            Object.keys(n.attrs).some(k => /^on/i.test(k) || ['srcdoc','srcset','action','formaction'].includes(k))) prohibited.push(`${path}: ${n.tag}`);
        for (const attribute of ['href','src','poster']) {
          if (!(attribute in n.attrs)) continue;
          const value = n.attrs[attribute];
          const url = new URL(value, `${ORIGIN}/${path}`);
          if (/^(?:https?:)?\/\//i.test(value)) {
            const canonical = n.tag === 'link' && n.attrs.rel === 'canonical' && url.origin === ORIGIN;
            if (!canonical && !(n.tag === 'a' && allowed.has(value))) linkErrors.push(`${path}: unapproved external ${value}`);
            continue;
          }
          if (url.origin !== ORIGIN || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(value)) { linkErrors.push(`${path}: prohibited URL ${value}`); continue; }
          let target = decodeURIComponent(url.pathname).slice(1);
          if (!target || target.endsWith('/')) target += 'index.html';
          const fragment = decodeURIComponent(url.hash.slice(1));
          const directReceipt = n.tag==='a' && attribute==='href' &&
          ((path==='index.html' && value==='work/document-search/records/GR-0417.pdf#page=2') ||
          (path==='work/delivering-search/index.html' && ['../document-search/records/GR-0417.pdf#page=2','../document-search/records/GR-0421.pdf#page=1'].includes(value)));
          const scanPage = path === SEARCH && n.tag === 'a' && attribute === 'href' &&
            value === 'records/GR-0417.pdf#page=2' && target === 'work/document-search/records/GR-0417.pdf';
          const exhibitPdfPage = path === RECEIVING && n.tag === 'a' && attribute === 'href' &&
            ['../document-search/records/GR-0417.pdf#page=2','../document-search/records/GR-0421.pdf#page=1',
              'records/PO-0512.pdf#page=1','records/GR-0513.pdf#page=1','records/GR-0517.pdf#page=1',
              'records/GR-0518.pdf#page=1','records/GR-0513-R1.pdf#page=1'].includes(value);
          const referenceScanPage = path === 'work/delivering-search/index.html' && n.tag === 'a' && attribute === 'href' &&
            value === '../../assets/project-evidence/scan-demo-702.pdf#page=1';
          const retestPage = path === CASES[0] && n.tag === 'a' && attribute === 'href' &&
            value === '../' + IRW_PDF + '#page=4' && target === IRW_PDF;
          if (!built.includes(target) || (fragment && !directReceipt && !scanPage && !exhibitPdfPage && !referenceScanPage && !retestPage && !docs.get(target)?.nodes.some(x => x.attrs.id === fragment))) {
            linkErrors.push(path + ': missing ' + value);
          }
        }
      }
    }
    const safeNames = new Set(SEARCH_SCRIPTS);
    const searchDoc = docs.get(SEARCH);
    const foundScripts = select(searchDoc, 'script').map(n => n.attrs.src);
    const foundForm = select(searchDoc, 'form').filter(n => n.attrs.id === 'search-form');
    if (!same(foundScripts, [...safeNames]) || foundForm.length!==1) prohibited.push('Search must use only the three approved local scripts and one search form');
    const assetText = [...files('src'), ...files('assets'), ...files('dist')]
      .filter(p => /\.(?:css|svg|html)$/.test(p)).map(p => {
        const body = text(p);
        return p.endsWith('/' + SEARCH)
          ? body.replace(/<script src="(?:catalog|engine|app)\.js"><\/script>/g, '')
          : p.endsWith('/' + RECEIVING) ? body.replace('<script type="module" src="app.js"></script>', '')
          : Object.keys(EXERCISES).some(name=>p.endsWith('/'+name)) ? body.replace('<script type="module" src="../decision-exercises.js"></script>', '') : body;
      }).join('\n');
    if (/<\s*(?:script|iframe|object|embed)\b|\bon\w+\s*=|@import\b|url\(\s*["']?\s*(?:https?:|\/\/|data:)|javascript:/i.test(assetText)) prohibited.push('Active or external asset content');
    for (const [path,type] of Object.entries(EXERCISES)) {
      const doc=docs.get(path);
      if (select(doc,'form').filter(n=>n.attrs['data-exercise']===type).length!==1 ||
          select(doc,'script').filter(n=>n.attrs.src==='../decision-exercises.js').length!==1) prohibited.push(path + ': exact local exercise contract missing');
    }
    const exerciseJs=text('dist/'+EXERCISE_SCRIPT)+text('dist/work/storefront-rules/buyer.js');
    if (/(?:https?:|import\s*\(|\beval\s*\(|XMLHttpRequest|WebSocket|sendBeacon)/i.test(exerciseJs)) prohibited.push('Exercise script contains disallowed external or dynamic execution.');
    check('V3_STATIC_ONLY', prohibited.length === 0, prohibited.join('; ') || 'Only the approved local search route uses scripts and a search form.');
    const recovery = one(searchDoc.nodes,n=>n.attrs.id==='search-fallback');
    const staticSources = one(searchDoc.nodes,n=>n.attrs.id==='static-source-list');
    const controls = one(searchDoc.nodes,n=>n.attrs.id==='search-interface');
    check('V3_SEARCH_FALLBACK', recovery && staticSources && controls && Object.hasOwn(controls.attrs,'hidden') &&
      under(foundForm[0],controls) && !!one(searchDoc.nodes,n=>n.attrs.id==='signed-count-transcript') &&
      same(select(searchDoc,'a').filter(a=>under(a,recovery)).map(a=>a.attrs.href),
        ['#signed-count-transcript','records/GR-0417.pdf#page=2','#static-source-list']) &&
      same(select(searchDoc,'a').filter(a=>under(a,staticSources)).map(a=>a.attrs.href),
        Object.keys(SEARCH_PINS).filter(name=>name.startsWith('records/'))) &&
      !!one(searchDoc.nodes,n=>n.attrs.id==='source-transcript'&&n.text.includes('108 received and 12 short')&&n.text.includes('April 21')),
      'Static recovery, signed page 2, and seven source records remain usable before search initialization.');
    check('BUYER_EXAMPLE', select(docs.get('work/storefront-rules/index.html'),'form').filter(n=>n.attrs.id==='buyer').length===1 && text('src/work/storefront-rules/buyer.js').includes('function solve(') && text('dist/work/storefront-rules/buyer.js')===text('src/work/storefront-rules/buyer.js'), 'One local purchasing exercise.');
    const resume = docs.get(RESUME);
    const resumeSyntax = bytes(RESUME_PDF).toString('latin1');
    check('V3_PUBLIC_RESUME_PDF', resumeSyntax.startsWith('%PDF-') && /\/Lang\s*\(en\)/.test(resumeSyntax) &&
      /\/StructTreeRoot\b/.test(resumeSyntax) && /\/Outlines\b/.test(resumeSyntax) &&
      (resumeSyntax.match(/\/Type\s*\/Page\b/g) ?? []).length === 1 &&
      !/\/(?:Encrypt|JavaScript|Launch|EmbeddedFiles|OpenAction|AA)\b|(?:file:|127\.0\.0\.1|localhost|mailto:|tel:)/i.test(resumeSyntax) &&
      !!one(select(resume,'a'),n=>n.attrs.href==='../'+RESUME_PDF),
      'One-page English tagged public résumé derived from the local semantic source; no local or private links.');
    check('V3_PUBLIC_RESUME', select(resume,'h1').length===1 && /Business Systems Analyst \| ERP, SQL, Data Integration & Workflow Automation/.test(resume.text) &&
      !/(?:mailto:|tel:|@|\b\d{3}[-.]\d{3}[-.]\d{4}\b)/i.test(text('dist/'+RESUME)),
      'Dedicated public résumé contains professional links and no private contact fields.');
    check('V3_LINKS_AND_ASSETS', linkErrors.length === 0, linkErrors.join('; ') || 'Case-sensitive local targets/fragments/assets exist; external channels are exactly allowlisted.');
  } catch (error) {
    check('V3_EXECUTION', false, `${error.name}: ${error.message}`);
  }

  const failed = checks.filter(c => c.result === 'FAIL');
  const inputPaths = ['package.json', '.github/workflows/pages.yml', ...files('scripts'), ...files('src'), ...files('assets'), ...files('content')];
  const report = { schema_version: '3.0.0', validator: 'PortablePortfolioValidatorV3', started_at,
    completed_at: new Date().toISOString(), run_id, result: failed.length ? 'HOLD' : 'PASS',
    terminal: failed.length ? 'HOLD_PORTABLE_PUBLIC_SITE_V3' : 'PASS_PORTABLE_PUBLIC_SITE_V3',
    check_count: checks.length, passed_count: checks.length - failed.length, failed_count: failed.length,
    runtime: { node: process.version, platform: process.platform }, replacements, coverage,
    legacy_fresh: legacy, input_manifest: inputPaths.map(p => ({ relative_path: p, size_bytes: bytes(p).length, sha256: sha(bytes(p)) })), checks };
  const output = absolute('validation/portable-v3');
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'public-validation.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}
