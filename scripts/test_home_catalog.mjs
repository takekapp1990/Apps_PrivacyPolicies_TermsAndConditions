// Run with node scripts/test_home_catalog.mjs from a checkout of the site.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFileSync(root + name, 'utf8');
const files = new Set(execFileSync('git', ['ls-files', '--cached', '--others',
    '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 8e6 }).split('\0'));
const page = read('index.html');
const scripts = [...page.matchAll(/<script src="\/(js\/(?:apps_data|home_\w+)\.js)(?:\?v=\d+)?"/g)];
const source = scripts.map(match => read(match[1])).join('\n');
const url = 'https://takekapp.com/';
const { appsData, homeLocales, homeMedia, homePitches, homeLabels, featureOrder, matchHomeLanguage } =
    runInNewContext(source + '\n;({ appsData, homeLocales, homeMedia, homePitches, homeLabels, featureOrder, matchHomeLanguage })',
        { matchMedia: () => ({matches: false}), location: new URL(url), URL, URLSearchParams }, { timeout: 2000 });

const sameKeys = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const appIds = Array.from(appsData, app => app.id);
sameKeys(appIds, Object.keys(homeMedia));
sameKeys(appIds, Object.keys(homePitches));
sameKeys(appIds, featureOrder);
const fallback = page.match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
const fallbackOrder = Array.from(fallback.matchAll(/<li><a href="\/([^/]+)\//g), match => match[1]);
assert.deepEqual(fallbackOrder, [...featureOrder], 'Keep the noscript app list in display order');
sameKeys(Object.keys(homeLabels), Object.keys(homeLocales));
for (const language of Object.keys(homeLocales)) {
    assert.equal(matchHomeLanguage(language), language);
    assert.equal(homeLabels[language].length, homeLabels.ja.length);
    assert(homeLabels[language].every(label => label.trim()));
    assert(appsData.some(app => app.locales[language]), language);
}
const requireFile = path => assert(files.has(path), 'Missing or incorrectly capitalized file: ' + path);
let count = 0;
for (const {id, locales} of appsData) {
    const media = homeMedia[id];
    sameKeys(Object.keys(homePitches[id]), Object.keys(locales));
    if (media.localizedShort) {
        for (const [language, text] of Object.entries(media.localizedShort)) {
            assert(locales[language] && text.trim(), 'Invalid card description: ' + id + '/' + language);
        }
    }
    requireFile('commonImages/home/icons/' + id + '.webp');
    for (const [language, copy] of Object.entries(locales)) {
        assert(homeLocales[language] && homePitches[id][language].trim() && copy.title, id + '/' + language);
        const lp = new URL(copy.lp, url);
        assert.equal(lp.origin, new URL(url).origin);
        for (const link of [lp, ...(media.trial ? [new URL(media.trial, lp)] : [])]) {
            const file = decodeURIComponent(link.pathname.slice(1));
            requireFile(file.endsWith('/') ? file + 'index.html' : file);
        }
        const lang = media.images[language] ? language : 'en';
        const shots = media.images[lang] || '';
        for (const digit of shots) requireFile(`commonImages/home/shots/${id}-${lang}${digit}.webp`);
        if (!shots) assert.equal(id, 'LearningStatistics');
        count++;
    }
}
console.log('Checked', appIds.length, 'apps and', count, 'localized app entries in', Object.keys(homeLocales).length, 'languages.');
