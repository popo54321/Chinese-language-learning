// Uses the app like a person would, on phone and computer sizes, with and without internet.
// Run: node tools/test-app.js [name of one part]   Needs Playwright with Chromium.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const assert = require('assert/strict');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

/* A small website that can be changed, broken or switched off. */
async function site() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chinese-'));
  fs.cpSync(path.join(ROOT, 'docs'), path.join(dir, 'docs'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'tools'), path.join(dir, 'tools'), { recursive: true });
  const s = { dir: path.join(dir, 'docs'), broken: new Set(), off: false, slow: 0 };
  const server = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/app\//, '');
    if (!p) p = 'index.html';
    const file = path.join(s.dir, p);
    if (s.off || s.broken.has(p)) return q.socket.destroy();
    if (!fs.existsSync(file)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    const body = fs.readFileSync(file);
    if (!s.slow || body.length < 2e5) return r.end(body);
    let at = 0; // a slow connection: large files arrive in pieces
    const more = () => { if (at >= body.length) return r.end(); r.write(body.subarray(at, at += Math.ceil(body.length / s.slow))); setTimeout(more, 150); };
    more();
  });
  await new Promise((ok) => server.listen(0, ok));
  s.url = `http://localhost:${server.address().port}/app/`;
  s.edit = (file, fn) => fs.writeFileSync(path.join(s.dir, file), fn(fs.readFileSync(path.join(s.dir, file), 'utf8')));
  s.rebuild = () => execFileSync('python3', [path.join(dir, 'tools', 'build-offline.py')]);
  s.close = () => { server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true }); };
  return s;
}
const PHONE = devices['Pixel 7'], SMALL = { ...PHONE, viewport: { width: 360, height: 640 } }, COMPUTER = { viewport: { width: 1280, height: 900 } };
let browser;
async function open(s, device, faults) {
  const context = await browser.newContext(device);
  await context.addInitScript(() => {
    window.played = [];
    const real = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.played.push(this.playbackRate); return real.call(this); };
  });
  const page = await context.newPage();
  watch(page, s, faults);
  await page.goto(s.url);
  return { context, page };
}
function watch(page, s, faults) {
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('request', (r) => { if (!r.url().startsWith(s.url) && !/^(blob|data):/.test(r.url())) faults.push('asked another website: ' + r.url()); });
}
const ready = (page) => page.waitForFunction(() => document.documentElement.dataset.offline === 'ready', null, { timeout: 20000 });
const has = (page, text) => page.locator('#app').getByText(text, { exact: false }).first().waitFor({ timeout: 6000 });
const tap = (page, name, exact = true) => page.getByRole('button', { name, exact }).first().click();
const lastRate = (page, n) => page.waitForFunction((n) => window.played.length >= n && window.played.at(-1), n).then((h) => h.jsonValue());
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('speak-chinese-v1')));

async function layout(page, where) {
  const bad = await page.evaluate(() => {
    const out = [], seen = (el) => { const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
    if (document.documentElement.scrollWidth > innerWidth) out.push('page is wider than the screen');
    const over = document.querySelector('#over');
    const root = over && over.children.length ? over : document;
    for (const el of root.querySelectorAll('button, input')) {
      const r = seen(el);
      if (r && (r.height < 43.5 || r.width < 43.5)) out.push('small button: ' + (el.ariaLabel || el.textContent).trim());
      if (r && !(el.ariaLabel || el.textContent.trim() || el.id)) out.push('button without a name');
      if (el.nodeName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1) out.push('text cut off: ' + el.textContent.trim());
    }
    // Wherever pinyin is shown, its sound in Thai letters is shown too.
    for (const el of root.querySelectorAll('.py, .card .big, .ex b')) if (seen(el) && !(el.nextElementSibling && el.nextElementSibling.matches('.hint') && el.nextElementSibling.textContent)) out.push('no Thai sound: ' + el.textContent);
    for (const el of root.querySelectorAll('[lang=th], .th')) if (seen(el) && parseFloat(getComputedStyle(el).fontSize) < 15) out.push('small Thai: ' + el.textContent);
    return out;
  });
  assert.deepEqual(bad, [], where);
}

const parts = {
  async 'phone tour'(s, faults) {
    for (const device of [PHONE, SMALL]) {
      const { context, page } = await open(s, device, faults);
      await has(page, 'Where are you?');
      await ready(page);
      await layout(page, 'dictionary');
      await page.fill('#find', 'ห้องน้ำ');
      await has(page, 'cèsuǒ');
      await page.locator('.row .round').first().click();
      assert.equal(await lastRate(page, 1), 1);
      await layout(page, 'results');
      await page.locator('.row .open').first().click();
      await layout(page, 'word card');
      await tap(page, 'Play slowly');
      assert.equal(await lastRate(page, 2), 0.65);
      await tap(page, 'Show it to someone');
      await layout(page, 'show it');
      await page.goBack();
      await has(page, 'Show it to someone');
      await page.goBack();
      await page.waitForFunction(() => !document.querySelector('.sheet'));
      assert.equal(await page.inputValue('#find'), 'ห้องน้ำ');
      await tap(page, 'Clear the search');
      for (const place of ['Taxi', 'Restaurant', 'Shops', 'Paying', 'Train and metro', 'Hotel', 'Help and illness', 'With family', 'Time and numbers', 'Useful words']) {
        await tap(page, place);
        await has(page, 'All places');
        await layout(page, place);
        await tap(page, 'All places');
      }
      for (const tab of ['Practise', 'Levels', 'Settings']) { await tap(page, tab); await page.waitForTimeout(100); await layout(page, tab); }
      await tap(page, 'Levels');
      for (const n of Array.from({ length: 20 }, (_, i) => i + 1)) { await page.locator('.shop').nth(n - 1).click(); await layout(page, 'level ' + n); await tap(page, 'All levels'); }
      // scroll position survives opening a word
      await page.locator('.shop').first().click();
      await page.evaluate(() => scrollTo(0, 1500));
      const where = await page.evaluate(() => scrollY);
      await page.locator('.item .open').nth(14).evaluate((el) => el.click());
      await tap(page, 'Back');
      await page.waitForFunction(() => !document.querySelector('.sheet'));
      assert.ok(Math.abs(await page.evaluate(() => scrollY) - where) < 5);
      await context.close();
    }
  },
  async 'a whole day'(s, faults) {
    const { context, page } = await open(s, PHONE, faults);
    await ready(page);
    await tap(page, 'Practise');
    await tap(page, 'Add reading characters, as an extra');
    await page.locator('.btn', { hasText: 'Start today' }).click();
    for (let i = 0; i < 5; i++) {
      await page.locator('#over .hint').first().waitFor(); // opens on the word itself, nothing to listen for
      await layout(page, 'new word');
      if (i < 2) await page.locator('#over').getByText('I can say it').click();
      await page.locator('#over .foot button').click();
    }
    for (const job of ['Say it in Chinese', 'Read characters']) {
      await page.locator('#over h1', { hasText: job }).waitFor();
      for (let i = 0; i < 5; i++) {
        await layout(page, job);
        await tap(page, 'Show the word');
        if (i === 1 && job === 'Read characters') { // change the answer to the card before
          await tap(page, 'Back'); await tap(page, 'Back');
          await page.locator('#over .foot button', { hasText: 'Hard' }).click();
          await tap(page, 'Show the word');
        }
        await page.locator('#over .foot button', { hasText: i ? 'Easy' : 'Hard' }).click();
      }
    }
    await has(page, 'You can say 2 words');
    await layout(page, 'end');
    await tap(page, 'Back to today');
    await has(page, 'Today is done.');
    let d = await saved(page);
    assert.deepEqual(d.day.did, { new: 5, say: 5, read: 5 });
    assert.deepEqual(await page.evaluate(() => window.played), [], 'the voice plays only when asked');
    await page.reload();
    await has(page, 'Today is done.');
    await tap(page, 'Learn 5 more words');
    await has(page, 'Carry on');
    // tomorrow
    await page.clock.setFixedTime(new Date(Date.now() + 864e5));
    await page.reload();
    await has(page, 'Start today');
    assert.equal(await page.locator('.job .n').nth(1).textContent(), '10');
    // a word from the big dictionary
    await tap(page, 'Dictionary');
    await page.fill('#find', 'tiger');
    await page.locator('.row .open', { hasText: 'lǎohǔ' }).first().click();
    await page.locator('#over').getByText('Add to my practice words').click();
    await tap(page, 'Play slowly'); // no recording: must say so or use the device's voice, not fail
    await tap(page, 'Back');
    await tap(page, 'Practise');
    await page.locator('.job').first().click();
    await has(page, 'lǎohǔ');
    // a word link opened by itself
    const link = await context.newPage();
    watch(link, s, faults);
    await link.goto(s.url + '#/word/' + encodeURIComponent('象 xiàng'));
    await has(link, 'xiàng');
    await tap(link, 'Back');
    await has(link, 'Where are you?');
    await context.close();
  },
  async 'without internet'(s, faults) {
    const { context, page } = await open(s, PHONE, faults);
    await ready(page);
    await page.close();
    s.off = true;
    const again = await context.newPage();
    watch(again, s, faults);
    await again.goto(s.url);
    await has(again, 'Where are you?');
    await again.fill('#find', 'เสือ');
    await has(again, 'lǎohǔ');
    await again.fill('#find', 'toilet');
    await has(again, 'cèsuǒ');
    await again.locator('.row .round').first().click();
    assert.equal(await lastRate(again, 1), 1);
    assert.equal(await again.evaluate(() => document.fonts.check('700 20px Nunito', 'ǒ')), true);
    await again.goto(s.url + 'credits.html');
    await again.getByText('CC-CEDICT').first().waitFor();
    await context.close();
    s.off = false;
  },
  async 'download cut off'(s, faults) {
    s.broken.add('data/dictionary.txt'); s.broken.add('data/sound.bin');
    const { context, page } = await open(s, PHONE, faults);
    await page.fill('#find', 'toilet');
    await has(page, 'cèsuǒ');
    await has(page, 'has not been downloaded yet');
    await page.locator('#saving', { hasText: 'Saving stopped at' }).waitFor();
    s.broken.clear();
    await page.locator('.row .round').first().click(); // asking for a sound also starts the saving again
    await ready(page);
    await page.locator('#saving', { hasText: 'Finished' }).waitFor();
    await page.fill('#find', 'museum');
    await has(page, 'bówùguǎn');
    await context.close();
  },
  async 'saving bar'(s, faults) {
    s.slow = 12;
    for (const device of [SMALL, COMPUTER]) {
      const { context, page } = await open(s, device, faults);
      const bar = page.locator('#saving');
      await bar.getByText('Stay online until this is finished').waitFor();
      await layout(page, 'while saving');
      const seen = new Set();
      while (await page.evaluate(() => document.documentElement.dataset.offline) !== 'ready') {
        seen.add(await page.evaluate(() => { const m = document.querySelector('#saving .meter'); return m ? +m.getAttribute('aria-valuenow') : 99; }));
        await page.waitForTimeout(60);
      }
      const list = [...seen];
      assert.ok(list.length > 5, 'the bar must move: ' + list);
      assert.deepEqual(list, [...list].sort((a, b) => a - b), 'the bar must not go back');
      await bar.getByText('Finished. Everything is saved on this device.').waitFor();
      await layout(page, 'saved');
      await bar.getByRole('button', { name: 'OK' }).click();
      await bar.waitFor({ state: 'hidden' });
      await page.reload();
      await ready(page);
      assert.equal(await bar.isVisible(), false, 'a later visit shows no bar');
      await context.close();
    }
    s.slow = 0;
  },
  async 'first visit fails, then works'(s, faults) {
    s.broken.add('icons/icon-512.png'); s.broken.add('data/sound.bin'); // the helper itself cannot start
    const { context, page } = await open(s, PHONE, faults);
    const bar = page.locator('#saving');
    await bar.getByText('Saving stopped').waitFor();
    await layout(page, 'stopped');
    s.broken.clear();
    await bar.getByRole('button', { name: 'Try again' }).click();
    await ready(page);
    await bar.getByText('Finished').waitFor();
    await context.close();
  },
  async 'browser that cannot save'(s, faults) {
    const context = await browser.newContext(PHONE);
    await context.addInitScript(() => { delete Navigator.prototype.serviceWorker; });
    const page = await context.newPage();
    watch(page, s, faults);
    await page.goto(s.url);
    await page.locator('#saving', { hasText: 'can’t save the app' }).waitFor();
    await page.fill('#find', 'museum');
    await has(page, 'bówùguǎn');
    await context.close();
  },
  async 'updates by itself'(s, faults) {
    const { context, page } = await open(s, PHONE, faults);
    await ready(page);
    const first = await page.evaluate(() => document.documentElement.dataset.version);
    await tap(page, 'Practise');
    await page.locator('.btn', { hasText: 'Start today' }).click();
    await page.locator('#over').getByText('I can say it').click();
    // half of an update arrives: the new list of files, but one old file
    s.edit('data/words.json', (t) => t.replace('"en":"toilet, restroom"', '"en":"loo"'));
    s.rebuild();
    const fresh = fs.readFileSync(path.join(s.dir, 'data/words.json'));
    fs.copyFileSync(path.join(ROOT, 'docs/data/words.json'), path.join(s.dir, 'data/words.json'));
    await page.reload();
    await has(page, 'Next word');
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.version), first, 'a half update must not be used');
    // the rest arrives while the person is in the middle of practice
    fs.writeFileSync(path.join(s.dir, 'data/words.json'), fresh);
    await tap(page, 'Next word');
    await page.evaluate(() => { window.same = 1; return navigator.serviceWorker.getRegistration().then((r) => r.update()).catch(() => {}); });
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.same), 1, 'must not reload during practice');
    // next time the app is opened
    await page.goto('about:blank');
    await page.goto(s.url);
    await page.waitForFunction((v) => document.documentElement.dataset.version && document.documentElement.dataset.version !== v, first, { timeout: 15000 });
    await ready(page);
    await page.fill('#find', 'loo');
    await has(page, 'cèsuǒ');
    assert.ok((await saved(page)).words['我'].say, 'ticks must survive an update');
    assert.equal((await page.evaluate(() => caches.keys())).length, 1);
    await context.close();
  },
  async 'copy to another device'(s, faults) {
    const { context, page } = await open(s, PHONE, faults);
    await tap(page, 'Levels');
    await page.locator('.shop').first().click();
    await page.locator('.tick').first().click();
    await tap(page, 'Settings');
    const [file] = await Promise.all([page.waitForEvent('download'), tap(page, 'Save a copy')]);
    const at = await file.path();
    const b = await open(s, COMPUTER, faults);
    await b.page.locator('#picker').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') });
    await b.page.getByText('Nothing was changed').waitFor();
    await b.page.locator('#picker').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: fs.readFileSync(at) });
    await b.page.waitForFunction(() => document.querySelector('.stats b').textContent === '1');
    await context.close(); await b.context.close();
  },
  // The same pages inside the Android app. tools/test-android.js tries the app itself.
  async 'inside the Android app'(s, faults) {
    const context = await browser.newContext(PHONE);
    await context.addInitScript(() => {
      window.asked = [];
      window.Phone = { save: (name, text) => window.asked.push(['save', name, text]), speak: (text, slow) => window.asked.push(['speak', text, slow]) };
    });
    const page = await context.newPage();
    watch(page, s, faults);
    await page.goto(s.url);
    await page.waitForFunction(() => document.documentElement.dataset.offline === 'inside');
    assert.equal(await page.locator('#saving').isVisible(), false, 'no saving bar');
    await page.goto(s.url + '#/settings');
    await has(page, 'Everything is inside this app. It never uses the internet.');
    await has(page, 'To bring your ticks from the web version');
    await layout(page, 'settings in the Android app');
    await tap(page, 'Save a copy');
    const [what, name, text] = (await page.evaluate(() => window.asked))[0];
    assert.equal(what, 'save');
    assert.match(name, /^my-chinese-words-.*\.json$/);
    assert.equal(JSON.parse(text).app, 'speak-chinese');
    await page.evaluate(() => dispatchEvent(new CustomEvent('phone-saved', { detail: true })));
    await page.locator('#say').getByText('Saved a copy.').waitFor();
    await page.goto(s.url + '#/');
    await page.fill('#find', '蝴蝶');
    await has(page, 'butterfly');
    await page.locator('.row .round').first().click();
    await page.waitForFunction(() => window.asked.length === 2);
    assert.deepEqual((await page.evaluate(() => window.asked))[1], ['speak', '蝴蝶', false]);
    await page.evaluate(() => dispatchEvent(new CustomEvent('phone-spoke', { detail: false })));
    await page.locator('#say').getByText('this phone has no Chinese voice').waitFor();
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'no web helper');
    await context.close();
  },
  async 'computer'(s, faults) {
    const { context, page } = await open(s, COMPUTER, faults);
    await ready(page);
    await layout(page, 'computer');
    await page.keyboard.press('Tab');
    await page.fill('#find', 'hospital');
    await has(page, 'yīyuàn');
    await page.locator('.row .open').first().click();
    const box = await page.locator('.sheet .inner').boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 900);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.sheet'));
    await tap(page, 'Hotel');
    await has(page, 'You may hear');
    await tap(page, 'Hotel');
    await has(page, 'First words');
    await page.locator('.shop').nth(1).click();
    await page.locator('h1', { hasText: 'Family and being a guest' }).waitFor();
    await tap(page, 'Take my new words from this level');
    await page.locator('.job').first().click();
    await layout(page, 'practice');
    await has(page, 'jiā');
    await tap(page, 'Stop');
    await page.waitForFunction(() => !document.querySelector('.session'));
    await page.setViewportSize({ width: 700, height: 800 });
    await page.locator('.nav').waitFor();
    await layout(page, 'narrow window');
    await context.close();
  },
};

(async () => {
  browser = await chromium.launch();
  const only = process.argv[2];
  const done = await Promise.all(Object.entries(parts).filter(([n]) => !only || n === only).map(async ([name, run]) => {
    const s = await site(), faults = [];
    try {
      await run(s, faults);
      assert.deepEqual(faults, []);
      console.log('ok   ' + name);
      return true;
    } catch (e) {
      console.log('FAIL ' + name + '\n' + e.stack.split('\n').slice(0, 12).join('\n'), faults);
      return false;
    } finally { s.close(); }
  }));
  await browser.close();
  process.exit(done.every(Boolean) ? 0 : 1);
})();
