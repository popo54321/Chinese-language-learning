// Uses the Android app like a person would, on a phone or emulator with no internet.
// Run: node tools/test-android.js build/speak-chinese-test.apk     Needs adb, one connected phone and a --test build.
// It talks to the pages through the test build's debugging door, and to Android's own windows by tapping.
const { execFileSync } = require('child_process'), fs = require('fs'), assert = require('assert/strict');
const APK = process.argv[2], APP = 'app.speakchinese', SHOTS = 'build/shots';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 });
const sh = (line) => adb('shell', line);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn, ms = 40000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { const x = await fn(); if (x) return x; } catch (e) { last = e; }
    await wait(300);
  }
  throw new Error('Waited too long for: ' + what + (last ? ' (' + last.message + ')' : ''));
}
let n = 0;
const shot = async (name) => (await wait(1500), fs.writeFileSync(`${SHOTS}/${++n}-${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })));

let socket, ask = 0;
const answers = new Map();
async function connect() {
  if (socket) socket.close();
  const pid = await until('the app to run', () => sh('pidof ' + APP + ' || true').trim());
  adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  const page = await until('the page', async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find((p) => p.type === 'page' && p.url.includes('appassets')));
  socket = new WebSocket(page.webSocketDebuggerUrl);
  socket.onmessage = (m) => { const d = JSON.parse(m.data); if (answers.has(d.id)) { answers.get(d.id)(d); answers.delete(d.id); } };
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
}
async function js(code) {
  const id = ++ask;
  const d = await new Promise((ok) => {
    answers.set(id, ok);
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } }));
  });
  if (d.error || d.result.exceptionDetails) throw new Error(JSON.stringify(d.error || d.result.exceptionDetails).slice(0, 500));
  return d.result.result.value;
}
const shows = (text) => until('“' + text + '”', () => js(`document.body.innerText.includes(${JSON.stringify(text)})`));
const press = (name) => js(`(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.ariaLabel || x.textContent).trim() === ${JSON.stringify(name)}); if (!b) throw new Error('no button ' + ${JSON.stringify(name)}); b.click(); })()`);
const start = async () => { sh(`am start -W -n ${APP}/.MainActivity`); await connect(); await shows('Where are you?'); };

/* Android's own windows: read what is on screen, then tap the middle of it. */
async function tapWindow(what, match, up = 0) {
  const spot = await until(what, () => {
    sh('uiautomator dump /sdcard/window.xml >/dev/null');
    const node = [...sh('cat /sdcard/window.xml').matchAll(/<node [^>]*>/g)].map((m) => m[0]).find((x) => match.test(x) && !/bounds="\[0,0\]\[0,0\]"/.test(x));
    return node && node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number);
  });
  // Held for a moment, as a finger is. Android 11's file list ignores an instant tap.
  const at = `${(spot[0] + spot[2]) >> 1} ${((spot[1] + spot[3]) >> 1) + up}`;
  sh(`input swipe ${at} ${at} 90`);
}
const ticks = () => js(`Object.values(JSON.parse(localStorage.getItem('speak-chinese-v1') || '{"words":{}}').words).filter((w) => w.say).length`);

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  // No aeroplane-mode icon counts as proof on its own, so the test also asks the phone to reach a website and wants it to fail.
  sh('cmd connectivity airplane-mode enable'); sh('svc wifi disable'); sh('svc data disable');
  await until('the internet to be off', () => /unreachable|unknown host|100% packet loss/i.test(sh('ping -c 1 -W 2 8.8.8.8 2>&1 || true')));
  assert.doesNotMatch(sh('dumpsys package ' + APP + ' || true'), /versionCode/, 'start without the app');
  adb('install', APK);
  assert.doesNotMatch(sh('dumpsys package ' + APP), /android\.permission\.INTERNET/, 'the app must not be able to use the internet');

  await start();
  await js(`window.faults = []; addEventListener('error', (e) => faults.push(e.message)); addEventListener('unhandledrejection', (e) => faults.push(String(e.reason)))`);
  await wait(1500);
  await shot('start');
  console.log('ok   opens with no internet, page engine ' + (await js('navigator.userAgent')).match(/Chrome\/\S+/)[0]);
  assert.equal(await js(`document.fonts.ready.then(() => document.fonts.check('16px Nunito'))`), true, 'fonts');

  const find = (text) => js(`(() => { const f = document.querySelector('#find'); f.value = ${JSON.stringify(text)}; f.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await find('ห้องน้ำ');
  await shows('cèsuǒ');
  await shot('search');
  await find('butterfly');
  await shows('蝴蝶');
  console.log('ok   Thai search and the big dictionary');

  await find('ห้องน้ำ');
  await shows('cèsuǒ');
  await js(`window.heard = 0; const real = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.addEventListener('ended', () => { heard = this.currentTime; }, { once: true }); return real.call(this); }; document.querySelector('.row .round').click()`);
  await until('a recording to play to its end', () => js('heard > 0.2'));
  console.log('ok   a recording plays to its end');

  await js(`location.hash = '#/levels/20'`);
  await until('level 20', () => js(`location.hash === '#/levels/20' && document.querySelectorAll('.item').length >= 50`));
  await shot('level-20');
  sh('input keyevent BACK');
  await until('the back button to go back', () => js(`location.hash !== '#/levels/20'`));
  console.log('ok   level 20 opens and the back button goes back');

  await js(`localStorage.setItem('speak-chinese-v1', JSON.stringify({ v: 1, words: { '你好': { say: 1 } } })); location.hash = '#/settings'`);
  await shows('Everything is inside this app');
  await wait(500);
  await shot('settings');
  await press('Save a copy');
  await tapWindow('the Save button', /text="save"/i);
  await shows('Saved a copy.');
  const name = sh('ls /sdcard/Download /sdcard/Documents 2>/dev/null').match(/my-chinese-words-\S+\.json/);
  assert.ok(name, 'the copy is on the phone');
  console.log('ok   saves a copy of the ticks');

  sh('rm -f /sdcard/Download/my-chinese-words-*.json /sdcard/Documents/my-chinese-words-*.json'); // so only one file can be chosen below
  // The same kind of file, as the web version makes it, with two other ticks.
  fs.writeFileSync('build/from-web.json', JSON.stringify({ app: 'speak-chinese', saved: '2026-12-28T00:00:00Z', data: { v: 1, words: { '谢谢': { say: 1 }, '水': { say: 1 } } } }));
  adb('push', 'build/from-web.json', '/sdcard/Download/from-web.json');
  sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/from-web.json >/dev/null');
  await wait(1500);
  // A real tap, because a page may only open the file chooser when it is touched.
  const at = await js(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Load a copy'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return [(r.x + r.width / 2) * devicePixelRatio, (r.y + r.height / 2) * devicePixelRatio]; })()`);
  await tapWindow('Load a copy', /text="Load a copy"/).catch(() => sh(`input tap ${at.map(Math.round).join(' ')}`));
  await wait(2500);
  await shot('choose-file');
  // Android 11's file list on an emulator does not answer a tap on the name, so then try the ways a person would next:
  // the picture above the name, the keyboard, and the same file shown as a list.
  const picking = () => /PickActivity/.test(sh('dumpsys activity activities | grep -i resumed'));
  const ways = {
    'its name': () => tapWindow('the file from the web version', /text="from-web\.json"/),
    'its picture': () => tapWindow('the file from the web version', /text="from-web\.json"/, -220),
    'the keyboard': async () => {
      // Move until the file itself has the focus, then press Enter.
      for (let i = 0; i < 15; i++) {
        sh('input keyevent ' + (i % 3 ? 'DPAD_DOWN' : 'TAB'));
        sh('uiautomator dump /sdcard/window.xml >/dev/null');
        const on = (sh('cat /sdcard/window.xml').match(/<node [^>]*focused="true"[^>]*>/g) || []).pop() || '';
        console.log('     focus: ' + on.slice(0, 420));
        if (/item_root|dir_list|LinearLayout/.test(on)) break;
      }
      sh('input keyevent ENTER');
    },
    'its name in a list': async () => { await tapWindow('the list button', /content-desc="List view"/); await wait(1000); await tapWindow('the file from the web version', /text="from-web\.json"/); },
  };
  for (const [way, choose] of Object.entries(ways)) {
    if ((await ticks()) === 3 || !picking()) break;
    await choose();
    await wait(2500);
    console.log('     chose the file by ' + way + ': ' + (picking() ? 'nothing happened' : 'done') + ', the app says: ' + (await js(`document.querySelector('#say').textContent`)) + ', on screen: ' + sh('dumpsys activity activities | grep -i resumed | head -1').trim());
  }
  await until('the ticks from the web version', async () => (await ticks()) === 3);
  await wait(500);
  await shot('ticks-loaded');
  console.log('ok   ticks from the web version load, and the ones already here stay');
  assert.deepEqual(await js('faults'), []);

  await wait(6000); // Android writes the ticks to disk a few seconds after a change
  sh('am force-stop ' + APP);
  await start();
  assert.equal(await ticks(), 3, 'ticks after closing');
  adb('install', '-r', APK);
  await start();
  assert.equal(await ticks(), 3, 'ticks after an update');
  console.log('ok   ticks stay after closing the app and after installing an update');
  assert.doesNotMatch(adb('logcat', '-d', '-b', 'crash'), new RegExp(APP), 'no crashes');
  process.exit(0);
})().catch(async (e) => {
  console.log('FAIL ' + e.stack);
  try { await shot('failed'); console.log(adb('logcat', '-d', '-t', '300')); } catch (e2) { /* the phone is gone */ }
  process.exit(1);
});
