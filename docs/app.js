/* The screens. Saving is in store.js, searching in search.js. */
(async function () {
  'use strict';
  const app = document.getElementById('app'), toast = document.getElementById('say');
  const wide = matchMedia('(min-width: 900px)');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = async (path) => {
    const r = await fetch(path);
    if (!r.ok) throw new Error(path);
    return r;
  };

  let words;
  try {
    words = await (await load('data/words.json')).json();
  } catch (e) {
    app.innerHTML = '<div class="wait"><p>The words could not be loaded. Check your internet and try again.</p><p style="margin-top:16px"><button class="btn" style="margin:auto" onclick="location.reload()">Try again</button></p></div>';
    return;
  }
  const { levels, situations, cards } = words;
  const byZh = new Map(cards.map((c) => [c.zh, c]));
  const lessons = cards.filter((c) => c.level);
  const sizes = levels.map((_, i) => lessons.filter((c) => c.level === i + 1).length);
  const firstZh = (c) => c.zh.split(' / ')[0];

  let box;
  try { box = window.localStorage; } catch (e) { box = null; }
  const store = new ChineseStore.Store(box || { getItem() { throw 0; }, setItem() { throw 0; } }, lessons.map((c) => [c.zh, c.level]));
  const search = new ChineseSearch.Search(cards);

  /* ---- finding a card by its id ---- */
  const met = new Map();
  const idOf = (c) => (byZh.has(c.zh) ? c.zh : c.zh + ' ' + c.py);
  function cardOf(id) {
    if (byZh.has(id)) return byZh.get(id);
    if (met.has(id)) return met.get(id);
    const own = store.read().words[id];
    if (own && own.copy) return own.copy;
    const cut = id.indexOf(' ');
    if (cut < 0) return null;
    const zh = id.slice(0, cut), py = id.slice(cut + 1);
    return byZh.get(zh) || search.rows.find((r) => r.zh === zh && r.py === py) || null;
  }

  /* ---- sound ---- */
  const player = new Audio();
  let clips = null, places = null, waiting = null, playing = '', link = '';
  player.addEventListener('ended', () => { playing = ''; draw(); });
  player.addEventListener('error', () => { if (playing) { playing = ''; draw(); } });
  function voice(text, slow) {
    const s = window.speechSynthesis;
    const v = s && s.getVoices().find((x) => /^(zh|cmn)/i.test(x.lang) && !/HK|TW|yue/i.test(x.lang));
    if (!v) return tell('There is no recording for this word, and this device has no Chinese voice. Use “Show it to someone”.');
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = v.lang; u.voice = v; u.rate = slow ? 0.55 : 0.9;
    s.speak(u);
  }
  function play(text, slow) {
    if (places && !places[text]) return voice(text, slow);
    if (!clips || !places) {
      waiting = [text, slow];
      if (soundFailed) saveAll();
      return tell('The recordings are still loading…');
    }
    const [at, size] = places[text];
    if (link) URL.revokeObjectURL(link);
    link = URL.createObjectURL(new Blob([clips.slice(at, at + size)], { type: 'audio/mpeg' }));
    player.src = link;
    player.playbackRate = player.defaultPlaybackRate = slow ? 0.65 : 1;
    player.preservesPitch = player.webkitPreservesPitch = true;
    playing = text;
    player.play().catch((e) => { if (e.name !== 'AbortError') { playing = ''; draw(); tell('Tap again to hear it.'); } });
    draw();
  }

  /* ---- messages ---- */
  let toastTimer;
  function tell(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
  }
  function changed() {
    if (store.failed) tell('This browser is not letting the app save. Your ticks will be lost when you close it.');
    else if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  /* ---- what is on screen ---- */
  const JOBS = {
    new: ['New words', 'Hear each one, then say it aloud'],
    say: ['Say it in Chinese', 'You see Thai and English, you say it'],
    hear: ['Understand it', 'You hear Chinese, you say what it means'],
    read: ['Read characters', 'Extra. You see the character, you say it'],
  };
  const ui = { find: '', filter: 'all', run: null, dictionary: 'loading', offline: '', version: '', touched: false };
  let route = {}, under = { page: 'dict' }, depth = 0, replacing = false; // depth: how many screens back stay inside the app

  function parse() {
    const [page, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
    let arg = '';
    try { arg = decodeURIComponent(rest.join('/')); } catch (e) { /* a broken link opens the dictionary */ }
    if (page === 'at' && situations[+arg - 1]) return { page, arg: +arg - 1 };
    if (page === 'levels') return { page, arg: levels[+arg - 1] ? +arg : 0 };
    if (page === 'learn' && JOBS[arg]) return { page, arg };
    if ((page === 'word' || page === 'show') && arg) return { page, arg };
    if (['practise', 'settings', 'end'].includes(page)) return { page };
    return { page: 'dict' };
  }
  const go = (hash) => {
    if (location.hash === hash) return;
    location.hash = hash;
  };
  const leave = (hash) => { // back if we came from inside the app, else to a safe page
    if (depth > 0) history.back(); else swap(hash);
  };
  const swap = (hash) => { replacing = true; location.replace(hash); };

  /* ---- pieces ---- */
  const attr = (name, arg) => `data-do="${name}"` + (arg === undefined ? '' : ` data-arg="${esc(arg)}"`);
  const PLAY = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 8v6h4l5 4V4L7 8z" fill="currentColor"/><path d="M15 7q3 4 0 8M17.500 4.500q5 6.500 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const BOX = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1" y="1" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M4 9.500l3.500 3.500 7-7.500" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LEFT = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>';
  const RIGHT = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>';
  const zh = (c) => `<span lang="zh-CN" class="zh">${esc(c.zh)}</span>`;
  const on = (text) => (playing === text ? ' playing' : '');
  const speaker = (c, soft) => `<button class="round${soft ? ' soft' : ''}${on(firstZh(c))}" ${attr('play', firstZh(c))} aria-label="Play ${esc(c.py)}">${PLAY}</button>`;
  const short = (c) => (c.dict ? c.en.split(' / ').slice(0, 3).join(' / ') : c.en);
  // The sound in Thai letters. It goes wherever pinyin is shown.
  const sound = (py) => { const t = thaiSound(py); return t ? `<span class="hint" lang="th">${esc(t)}</span>` : ''; };
  const thaiLine = (c) => (c.th ? `<span class="th" lang="th">${esc(c.th)}${c.unsure ? ' <span class="grey" lang="en">(not checked)</span>' : ''}</span>` : '');
  function row(c) {
    const id = idOf(c);
    met.set(id, c);
    return `<div class="row" data-key="${esc(id)}">${speaker(c)}<button class="open" ${attr('open', id)}><span class="en cap">${esc(short(c))}</span>${thaiLine(c)}<span class="py">${esc(c.py)} ${zh(c)}</span>${sound(c.py)}</button></div>`;
  }
  const tick = (d, id, c, field, label, about) =>
    `<button class="tick" ${attr(field, id)} aria-pressed="${!!(d.words[id] || {})[field]}" aria-label="${esc(about)}">${BOX}<span>${label}</span></button>`;
  const ticks = (d, id, c) => `<div class="pair">${tick(d, id, c, 'say', 'I can say it', 'I can say ' + c.py)}${tick(d, id, c, 'used', 'I used it', 'I used ' + c.py + ' with a person')}</div>`;

  function details(d, c) {
    const size = c.py.length > 16 ? ' long' : c.py.length > 9 ? ' mid' : '';
    const meanings = c.dict ? c.en.split(' / ').slice(0, 6).join(' / ') : c.en;
    const ex = c.ex ? `<div class="ex"><button class="round${on(c.ex[0])}" ${attr('play', c.ex[0])} aria-label="Play the phrase ${esc(c.ex[1])}">${PLAY}</button><div><b>${esc(c.ex[1])}</b>${sound(c.ex[1])}<p>${esc(c.ex[2])} <span lang="zh-CN" class="zh grey">${esc(c.ex[0])}</span></p>${c.ex[3] ? `<p>${esc(c.ex[3]).replace(/\(([^()]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^()]*)\)/g, (all, py) => (thaiSound(py) ? `(${py}, ${sound(py)})` : all))}</p>` : ''}</div></div>` : '';
    return `<div class="card"><div class="big${size}">${esc(c.py)}</div>${sound(c.py)}${thaiLine(c)}<div class="en cap">${esc(meanings)}</div><div class="zh" lang="zh-CN">${esc(c.zh)}</div></div>${ex}`;
  }
  const playPair = (c, main) => `<div class="pair"><button class="${main ? 'btn' : 'alt'}${on(firstZh(c))}" ${attr('play', firstZh(c))}>${PLAY}<span>Play</span></button><button class="alt" ${attr('slow', firstZh(c))}>Play slowly</button></div>`;

  function sheet(d, id) {
    const c = cardOf(id);
    const back = `<button class="alt low" ${attr('close')}>${wide.matches ? 'Close' : 'Back'}</button>`;
    if (!c) return `<div class="sheet"><div class="inner"><div class="top">${back}</div><div class="body"><p class="note">${ui.dictionary === 'loading' ? 'Looking it up…' : 'That word is not in this dictionary.'}</p></div></div></div>`;
    const w = d.words[id] || {};
    const join = c.level ? '' : `<button class="tick" ${attr('mine', id)} aria-pressed="${!!w.mine}">${BOX}<span>Add to my practice words</span></button>`;
    return `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(c.py)}" ${attr('close-behind')}><div class="inner"><div class="top">${back}</div><div class="body">${details(d, c)}${playPair(c, true)}<button class="alt yellow" ${attr('show', id)}>Show it to someone</button>${ticks(d, id, c)}${join}</div></div></div>`;
  }
  function show(id) {
    const c = cardOf(id);
    if (!c) return '';
    const n = firstZh(c).length;
    return `<div class="show" role="dialog" aria-modal="true" aria-label="Show ${esc(c.py)}"><button class="alt low" ${attr('close')}>Close</button><div lang="zh-CN" class="zh ${n > 8 ? 'l' : n > 3 ? 'm' : ''}">${esc(firstZh(c))}</div><p>${esc(c.py)}<br>${sound(c.py)}</p><p class="cap">${esc(short(c))}</p><button class="btn${on(firstZh(c))}" ${attr('play', firstZh(c))}>${PLAY}<span>Play</span></button></div>`;
  }

  const lit = (d, n) => lessons.filter((c) => c.level === n && (d.words[c.zh] || {}).say).length;
  const WALL = ['#0d5c63', '#b3261a', '#7a3b69', '#23689b'];
  function street(d) {
    const first = Math.min(Math.max(1, d.set.level - 1), levels.length - 2);
    const shop = (i, x, h) => {
      const n = first + i, y = 196 - h, on = Math.ceil(lit(d, n) / 10), sign = levels[n - 1][1];
      const wins = [0, 1, 2, 3, 4].map((k) => `<rect x="${x + 8 + k * 17.6}" y="${y + 54}" width="14" height="28" rx="2" fill="${k < on ? '#ffe27a' : '#24383b'}"/>`).join('');
      return `<path d="M${x - 10} ${y + 12}Q${x + 2} ${y + 6} ${x + 8} ${y - 12}H${x + 94}Q${x + 100} ${y + 6} ${x + 112} ${y + 12}Z" fill="#1c2b2d"/><rect x="${x}" y="${y + 12}" width="102" height="${h - 12}" fill="${WALL[(n - 1) % 4]}"/><rect x="${x + 27}" y="${y + 18}" width="48" height="28" rx="3" fill="#fff"/><text x="${x + 51}" y="${y + 39}" text-anchor="middle" font-size="20" fill="#1c2b2d" class="sign">${sign}</text>${wins}<rect x="${x + 38}" y="${y + h - 32}" width="26" height="32" fill="#1c2b2d"/>`;
    };
    const lamp = (x, y) => `<path d="M${x} ${y - 16}v6" stroke="#1c2b2d" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="13" ry="10" fill="#d9321c"/><path d="M${x} ${y + 10}v9" stroke="#ffb400" stroke-width="3"/>`;
    return `<svg class="street" viewBox="0 0 390 210" role="img" aria-label="A street of shops. Each shop is a level, and its windows light up as you learn."><circle cx="318" cy="46" r="26" fill="#ffe27a"/><path d="M0 110Q60 60 130 96T270 84T390 100V210H0Z" fill="#f79a84"/>${shop(0, 22, 132)}${shop(1, 146, 146)}${shop(2, 270, 126)}<path d="M0 18Q100 52 195 24T390 22" fill="none" stroke="#1c2b2d" stroke-width="2"/>${lamp(60, 48)}${lamp(134, 54)}${lamp(254, 40)}<rect y="196" width="390" height="14" fill="#1c2b2d"/></svg>`;
  }

  /* ---- the saving bar ---- */
  const strip = document.getElementById('saving');
  let bytes = {}, got = {};
  const percent = () => {
    const all = Object.keys(bytes), total = all.reduce((a, p) => a + bytes[p], 0);
    const have = all.reduce((a, p) => a + Math.min(bytes[p], got[p] || 0), 0);
    return total ? Math.min(99, Math.floor(have / total * 100)) : 0;
  };
  const meter = () => `<div class="meter" role="progressbar" aria-label="Saving the app" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent()}"><i style="width:${percent()}%"></i></div>`;
  function drawSaving() {
    const ok = `<button class="alt low" ${attr('saving-ok')}>OK</button>`;
    const html = {
      saving: `<p><b>Saving for use without internet: ${percent()}%</b>Stay online until this is finished. You can use the app now.</p>${meter()}`,
      stopped: `<p><b>Saving stopped at ${percent()}%</b>Connect to the internet to finish. Until then, the app may not open without it.</p><button class="alt low" ${attr('retry')}>Try again</button>${meter()}`,
      ready: ui.sawSaving ? `<p><b>Finished. Everything is saved on this device.</b>The app now opens without internet.</p>${ok}` : '',
      none: ui.hideNone ? '' : `<p><b>This browser can’t save the app.</b>It will need internet each time. To save it, open this page in Chrome or Safari.</p>${ok}`,
    }[ui.offline] || '';
    if (['saving', 'stopped'].includes(ui.offline)) ui.sawSaving = true;
    strip.hidden = !html;
    strip.className = 'saving' + (ui.offline === 'ready' ? ' done' : '');
    const next = document.createElement('div');
    next.innerHTML = html ? `<div>${html}</div>` : '';
    morph(strip, next);
  }

  /* ---- pages ---- */
  const searchBox = () => `<div><label class="find" for="find">What do you want to say?</label><div class="box" style="margin-top:10px"><input id="find" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="toilet, ห้องน้ำ or cesuo" value="${esc(ui.find)}">${ui.find ? `<button ${attr('clear')} aria-label="Clear the search"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg></button>` : ''}</div></div>`;
  const places8 = (now) => `<div class="sits">${situations.map((s, i) => `<button class="sit" ${attr('at', i + 1)} aria-pressed="${now === i}"><span class="sign" lang="zh-CN" aria-hidden="true">${s[1]}</span><span>${s[0]}</span></button>`).join('')}</div>`;

  function results() {
    const found = search.find(ui.find);
    const state = { loading: '<p class="note">The big dictionary is still loading. More words will appear here.</p>', failed: `<div class="warn"><p>The big dictionary has not been downloaded yet. It needs internet once.</p><button class="alt" ${attr('retry')}>Try again</button></div>`, ready: '' }[ui.dictionary];
    const none = !found.length && ui.dictionary === 'ready' ? '<p class="note">Nothing found. Try a shorter word, or the same word in Thai or English.</p>' : '';
    const old = found.some((c) => c.dict) ? '<p class="grey" style="font-size:14px">Words from the big dictionary have English only. A Thai meaning marked “not checked” comes from a free word list.</p>' : '';
    return `<p class="hide" role="status">${found.length} words found</p>${state}${none}<div class="rows">${found.map(row).join('')}</div>${old}`;
  }
  function situation(i) {
    const here = (kind) => cards.filter((c) => c.at && c.at.some((a) => a[0] === i && a[1] === kind));
    return [['say', 'You say'], ['hear', 'You may hear'], ['word', 'Words']].map(([kind, title]) => {
      const list = here(kind);
      return list.length ? `<section><h2 style="margin-top:10px">${title}</h2><div class="rows">${list.map(row).join('')}</div></section>` : '';
    }).join('');
  }
  const stuck = () => `<section><h2 style="margin-top:8px">When you are stuck</h2><div class="rows">${words.stuck.map((z) => row(byZh.get(z))).join('')}</div></section>`;

  const jobList = (d) => ['new', 'say', 'hear', ...(d.set.read ? ['read'] : [])];
  function todayPart(d) {
    const list = jobList(d), left = Object.fromEntries(list.map((j) => [j, store.queue(d, j).length]));
    const total = left.say + left.hear, next = list.find((j) => left[j]);
    const some = Object.keys(d.day.did).length > 0;
    const secs = list.reduce((a, j) => a + left[j] * (j === 'new' ? 40 : 12), 0);
    const busy = !d.day.short && total > 40 ? `<div class="warn"><p><b>Words have piled up.</b> You can do a few and leave the rest for another day.</p><button class="alt" ${attr('short', 1)}>Just 10 to repeat today</button></div>` : '';
    const cut = d.day.short ? `<div style="display:flex;align-items:center;gap:8px;font-size:15px"><span style="flex:1">Cut to 10 for today. The rest wait for another day.</span><button class="link" ${attr('short', '')}>Undo</button></div>` : '';
    const start = next
      ? `<button class="btn" ${attr('learn', next)}><span>${some ? 'Carry on' : 'Start today'}</span><small>About ${Math.max(1, Math.round(secs / 60))} minute${Math.round(secs / 60) > 1 ? 's' : ''}</small></button>`
      : `<div class="good">Today is done.</div>${store.unseen(d).length ? `<button class="alt" ${attr('more')}>Learn ${d.set.per} more words</button>` : ''}`;
    const jobs = list.map((j) => {
      const n = left[j], did = d.day.did[j];
      return `<button class="job" ${attr('learn', j)} aria-label="${JOBS[j][0]}, ${n ? n + ' to do' : 'done'}"><span class="n${n ? '' : ' done'}">${n || (did ? 'Done' : '0')}</span><span><b>${JOBS[j][0]}</b><span>${JOBS[j][1]}</span></span>${RIGHT}</button>`;
    }).join('');
    return `${busy}${cut}${start}<div>${jobs}</div>${d.set.read ? '' : `<button class="alt" style="border-style:dashed" ${attr('switch', 'read')}>Add reading characters, as an extra</button>`}`;
  }
  const stats = (d) => { const n = store.counts(d); return `<div class="stats"><div><b>${n.say}</b> you can say</div><div><b>${n.used}</b> used with a person</div></div>`; };
  const shops = (d, now) => `<div class="shops">${levels.map((l, i) => {
    const n = i + 1, c = lit(d, n);
    return `<button class="shop" ${attr('level', n)}${now === n ? ' aria-current="true"' : ''}><span class="roof"></span><span class="wall" style="background:${WALL[i % 4]}"><span class="sign" lang="zh-CN" aria-hidden="true">${l[1]}</span><span class="wins" aria-hidden="true">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= Math.ceil(c / 10) ? 'lit' : ''}"></i>`).join('')}</span></span><span class="about"><span class="grey">Level ${n}</span><b>${l[0]}</b><span>${sizes[i] ? c + ' of ' + sizes[i] : 'Words to come'}</span></span></button>`;
  }).join('')}</div>`;

  function levelPart(d, n) {
    if (!sizes[n - 1]) return '<p class="note">The words for this level have not been written yet. They will appear by themselves when they are.</p>';
    const list = lessons.filter((c) => c.level === n), w = (c) => d.words[c.zh] || {};
    const keep = list.filter((c) => ui.filter === 'all' || (ui.filter === 'say' ? !w(c).say : !w(c).used));
    const chips = [['all', 'All'], ['say', 'Can’t say yet'], ['used', 'Not used yet']].map(([k, t]) => `<button class="chip" ${attr('filter', k)} aria-pressed="${ui.filter === k}">${t}</button>`).join('');
    const from = d.set.level === n ? '<p class="grey">Your new words come from this level.</p>' : `<button class="alt low" ${attr('from', n)}>Take my new words from this level</button>`;
    const groups = [...new Set(keep.map((c) => c.group))].map((g) => `<section><h3>${esc(g)}</h3>${keep.filter((c) => c.group === g).map((c) =>
      `<div class="item" data-key="${esc(c.zh)}"><div>${speaker(c, true)}<button class="open" ${attr('open', c.zh)}><span class="py">${esc(c.py)} ${zh(c)}</span>${sound(c.py)}<span class="mean"><span class="th" lang="th">${esc(c.th)}</span> · ${esc(c.en)}</span></button></div>${ticks(d, c.zh, c)}</div>`).join('')}</section>`).join('');
    return `<div>${from}</div><div class="chips" role="group" aria-label="Which words to show">${chips}</div>${groups || '<p class="good">No words left under this filter.</p>'}`;
  }
  const levelHead = (d, n) => `<h1>${levels[n - 1][0]}</h1><p>${levels[n - 1][2]}</p>${sizes[n - 1] ? `<p><b>${lit(d, n)} of ${sizes[n - 1]}</b> you can say</p>` : ''}`;

  function settingsPart(d) {
    const flip = (k, name, about) => `<div class="opt"><div><b>${name}</b><p>${about}</p></div><button class="switch" role="switch" aria-checked="${!!d.set[k]}" aria-label="${name}" ${attr('switch', k)}></button></div>`;
    const bar = ['saving', 'stopped'].includes(ui.offline) ? meter() : '';
    const net = { stopped: `Saving stopped at ${percent()}%. It needs internet to finish.`, ready: 'Everything is saved on this device. The app opens without internet.', saving: 'Saving the app on this device: ' + percent() + '%. Stay online until it is finished.', none: 'This browser can’t keep the app for use without internet.', '': 'Checking…' }[ui.offline];
    return `<div class="opt col"><b>New words a day</b><div class="chips" role="group" aria-label="New words a day">${[3, 5, 10].map((n) => `<button class="chip big" ${attr('per', n)} aria-pressed="${d.set.per === n}">${n}</button>`).join('')}</div></div>${flip('read', 'Read characters', 'An extra part of each day. Speaking still comes first.')}
      <div class="opt col"><b>Use without internet</b><p>${net}</p>${bar}${ui.offline === 'stopped' ? `<button class="alt low" ${attr('retry')}>Try again</button>` : ''}${ui.install ? `<button class="alt low" ${attr('install')}>Put it on my home screen</button>` : ''}</div>
      <div class="opt col"><b>Your ticks</b><p>They stay on this device. Save a copy to keep them safe or move them to another device.</p><div class="chips"><button class="alt" ${attr('save')}>Save a copy</button><button class="alt" ${attr('load')}>Load a copy</button></div></div>
      <p style="font-size:15px"><a href="credits.html">Who made the words, voice and letters</a></p>`;
  }

  function session(d) {
    const r = ui.run;
    if (!r) return '';
    const id = r.list[r.i], c = cardOf(id);
    if (!c) return '';
    const n = firstZh(c).length, job = route.arg, size = n > 6 ? ' l' : n > 3 ? ' m' : '';
    const lantern = `<button class="lantern${on(firstZh(c))}" ${attr('play', firstZh(c))} aria-label="Play the word"><svg width="150" height="188" viewBox="0 0 160 200" aria-hidden="true"><path d="M80 0v22" stroke="#1c2b2d" stroke-width="4"/><rect x="52" y="20" width="56" height="14" rx="4" fill="#0d5c63"/><ellipse class="glow" cx="80" cy="90" rx="74" ry="58"/><path d="M80 32Q18 90 80 148M80 32Q142 90 80 148M80 32v116" fill="none" stroke="#1c2b2d" stroke-opacity=".22" stroke-width="3"/><rect x="52" y="146" width="56" height="14" rx="4" fill="#0d5c63"/><path d="M68 160v30M80 160v38M92 160v30" stroke="#ffb400" stroke-width="5" stroke-linecap="round"/><g class="ink" transform="translate(52 62) scale(2.500)"><path d="M3 8v6h4l5 4V4L7 8z" fill="currentColor"/><path d="M15 7q3 4 0 8M17.500 4.500q5 6.500 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></g></svg></button>`;
    const ask = {
      new: `${lantern}<strong>Tap the lantern and listen</strong><span class="grey">Say it back aloud before you look at it.</span>`,
      hear: `${lantern}<strong>What did they say?</strong><span class="grey">Tap to hear it. Say the meaning in Thai or English.</span>`,
      say: `<span class="grey">Say this in Chinese, aloud</span>${c.th ? `<span class="th" lang="th">${esc(c.th)}</span>` : ''}<strong class="cap">${esc(short(c))}</strong>`,
      read: `<span class="grey">Read this aloud</span><span class="zh${size}" lang="zh-CN">${esc(firstZh(c))}</span>`,
    }[job];
    const mid = r.shown ? details(d, c) + playPair(c) + ticks(d, id, c) : `<div class="ask">${ask}</div>`;
    const foot = !r.shown ? `<button class="btn" ${attr('reveal')}>Show the word</button>`
      : job === 'new' ? `<button class="btn" ${attr('next')}>${r.i + 1 < r.list.length ? 'Next word' : 'Finish'}</button>`
        : `<div class="pair"><button class="alt" ${attr('grade', 0)}><span>Hard</span><small>Ask me tomorrow</small></button><button class="btn" ${attr('grade', 1)}><span>Easy</span><small>Ask me later</small></button></div>`;
    return `<div class="session" role="dialog" aria-modal="true" aria-label="${JOBS[job][0]}"><div class="inner"><div class="top"><div class="bar"><button class="back" ${attr('step-back')} aria-label="Back">${LEFT}</button><h1>${JOBS[job][0]}</h1><span><b>${r.i + 1} of ${r.list.length}</b></span><button class="link" ${attr('stop')}>Stop</button></div><div class="meter"><i style="width:${Math.round((r.i + (r.shown ? 0.7 : 0.2)) / r.list.length * 100)}%"></i></div></div><div class="mid" data-top="${r.i}${r.shown}">${mid}</div><div class="foot">${foot}</div></div></div>`;
  }
  function ending(d) {
    const n = store.counts(d).say;
    const line = n ? `You can say ${n} word${n === 1 ? '' : 's'}. Try one of today’s on a real person, then tick “I used it”.` : 'Go through them once more and tick “I can say it” on the ones you managed.';
    return `<div class="end" role="dialog" aria-modal="true" aria-label="Today is done"><div class="inner"><svg width="220" height="150" viewBox="0 0 220 150" aria-hidden="true"><path d="M0 20Q110 60 220 20" fill="none" stroke="#1c2b2d" stroke-width="3"/><g stroke="#0d5c63" stroke-width="6" fill="#ffe27a"><ellipse cx="45" cy="70" rx="30" ry="25"/><ellipse cx="110" cy="84" rx="34" ry="29"/><ellipse cx="175" cy="70" rx="30" ry="25"/></g><path d="M45 98v18M110 116v20M175 98v18" stroke="#c22a17" stroke-width="5" stroke-linecap="round"/></svg><h1>That’s today done</h1><p>${line}</p><button class="btn" ${attr('home')}>Back to today</button></div></div>`;
  }

  const TABS = [['dict', '#/', 'Dictionary', 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L20 20'], ['practise', '#/practise', 'Practise', 'M4 11l8-7 8 7v9H4z'], ['levels', '#/levels', 'Levels', 'M4 9h16M6 9v11h12V9M4 9l2-5h12l2 5M10 20v-6h4v6'], ['settings', '#/settings', 'Settings', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6']];
  function phonePage(d, at) {
    let html = '';
    if (at.page === 'practise') html = `${street(d)}<div class="body"><h1>${levels[d.set.level - 1][0]}</h1>${stats(d)}${todayPart(d)}</div>`;
    else if (at.page === 'levels' && at.arg) html = `<div class="top"><button class="alt low" ${attr('go', '#/levels')}>All levels</button>${levelHead(d, at.arg)}</div><div class="body">${levelPart(d, at.arg)}</div>`;
    else if (at.page === 'levels') html = `<div class="top"><h1>Levels</h1><p>Every shop is open. One window lights up for each 10 words you can say.</p></div>${shops(d, d.set.level)}`;
    else if (at.page === 'settings') html = `<div class="top"><h1>Settings</h1></div><div class="body">${settingsPart(d)}</div>`;
    else if (at.page === 'at') html = `<div class="top"><button class="alt low" ${attr('go', '#/')}>All places</button><h1>${situations[at.arg][0]}</h1></div><div class="body">${situation(at.arg)}</div>`;
    else html = `<div class="top">${searchBox()}</div><div class="body">${ui.find.trim() ? results() : `<h2>Where are you?</h2>${places8(-1)}${stuck()}`}</div>`;
    const tab = at.page === 'at' ? 'dict' : at.page;
    const nav = TABS.map(([k, to, name, path]) => `<button ${attr('go', to)}${tab === k ? ' aria-current="page"' : ''}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>${name}</button>`).join('');
    return `<main class="main" data-key="${at.page}${at.arg || ''}">${html}</main><nav class="nav" aria-label="Main">${nav}</nav>`;
  }
  function widePage(d, at) {
    const n = (at.page === 'levels' && at.arg) || d.set.level;
    const looking = ui.find.trim() ? `<h2>Found</h2>${results()}` : at.page === 'at' ? `<h1>${situations[at.arg][0]}</h1>${situation(at.arg)}` : '';
    const list = looking
      ? `${looking}<button class="alt low" ${attr('all')}>Back to the lessons</button>`
      : `${levelHead(d, n)}${levelPart(d, n)}`;
    return `<main class="main"><div class="top"><div class="wide"><div class="headline">${searchBox()}${stats(d)}</div>${places8(at.page === 'at' ? at.arg : -1)}</div></div><div class="strip"><div class="wide">${shops(d, n)}</div></div><div class="wide cols"><div class="panel"><h2>Today</h2>${todayPart(d)}<h2 style="margin-top:10px">Settings</h2>${settingsPart(d)}</div><div class="body" style="padding:0">${list}</div></div></main>`;
  }

  /* ---- drawing: change only what differs, so typing and focus survive ---- */
  function morph(from, to) {
    const a = from.childNodes, b = to.childNodes;
    for (let i = 0; i < b.length; i++) {
      const x = a[i], y = b[i];
      if (!x) { from.appendChild(y.cloneNode(true)); continue; }
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || (x.nodeType === 1 && x.getAttribute('data-key') !== y.getAttribute('data-key'))) { from.replaceChild(y.cloneNode(true), x); continue; }
      if (x.nodeType !== 1) { if (x.data !== y.data) x.data = y.data; continue; }
      if (x.isEqualNode(y)) continue;
      for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name);
      for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
      if (x.nodeName === 'INPUT') { if (x.value !== y.getAttribute('value')) x.value = y.getAttribute('value'); continue; }
      morph(x, y);
    }
    while (a.length > b.length) from.removeChild(from.lastChild);
  }
  const holder = document.createElement('div');
  function draw() {
    const d = store.startDay();
    let top = '';
    if (route.page === 'word') top = sheet(d, route.arg);
    else if (route.page === 'show') top = show(route.arg);
    else if (route.page === 'learn') top = session(d);
    else if (route.page === 'end') top = ending(d);
    // The page stays in place behind a card, so its scroll position is kept.
    holder.innerHTML = `<div id="page"${top ? ' inert' : ''}>${wide.matches ? widePage(d, under) : phonePage(d, under)}</div><div id="over">${top}</div>`;
    const mid = app.querySelector('.mid'), was = mid && mid.dataset.top;
    morph(app, holder);
    drawSaving();
    const now = app.querySelector('.mid');
    if (now && now.dataset.top !== was) now.scrollTop = 0;
    document.documentElement.style.overflow = top ? 'hidden' : '';
  }

  /* ---- moving about ---- */
  const scrolls = {};
  const place = (r) => r.page + (r.arg || '');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function arrive() {
    if (!history.state) history.replaceState({ depth: replacing || !route.page ? depth : depth + 1 }, '');
    depth = history.state.depth || 0;
    replacing = false;
    const before = under, was = route;
    if (!['word', 'show', 'learn', 'end'].includes(was.page)) scrolls[place(under)] = scrollY;
    route = parse();
    if (route.page === 'learn' || route.page === 'end') under = { page: 'practise' };
    else if (!['word', 'show'].includes(route.page)) under = route;
    if (route.page === 'learn') {
      if (!ui.run || ui.run.job !== route.arg) begin(route.arg);
      if (!ui.run) return swap('#/practise');
    } else ui.run = null;
    draw();
    if (place(before) !== place(under)) scrollTo(0, wide.matches ? scrollY : scrolls[place(under)] || 0);
    const box = app.querySelector('#over button');
    if (box && was.page !== route.page) box.focus({ preventScroll: true });
    if (!box && last && last.isConnected) last.focus({ preventScroll: true });
  }

  /* ---- practice ---- */
  function begin(job) {
    const d = store.startDay();
    let list = store.queue(d, job).filter(cardOf);
    if (!list.length) list = [...new Set(d.day.fresh)].filter(cardOf); // go through today's words again
    ui.run = list.length ? { job, list, i: 0, shown: false, before: {} } : null;
  }
  function onward() {
    const r = ui.run;
    if (r.i + 1 < r.list.length) { r.i++; r.shown = false; return draw(); }
    const d = store.read(), next = jobList(d).find((j) => j !== r.job && store.queue(d, j).length);
    ui.run = null;
    swap(next ? '#/learn/' + next : '#/end');
  }

  const doing = {
    go: (to) => { if (to === '#/') ui.find = ''; go(to); draw(); },
    home: () => leave('#/practise'),
    at: (n) => { ui.find = ''; if (wide.matches && under.page === 'at' && under.arg === n - 1) go('#/'); else go('#/at/' + n); draw(); },
    level: (n) => { ui.find = ''; ui.filter = 'all'; go('#/levels/' + n); draw(); },
    all: () => { ui.find = ''; go('#/'); draw(); },
    open: (id) => go('#/word/' + encodeURIComponent(id)),
    show: (id) => go('#/show/' + encodeURIComponent(id)),
    close: () => leave('#/'),
    clear: () => { ui.find = ''; draw(); document.getElementById('find').focus(); },
    play: (text) => play(text),
    slow: (text) => play(text, true),
    say: (id) => { store.flip(id, 'say'); keepCopy(id); changed(); draw(); },
    used: (id) => { store.flip(id, 'used'); keepCopy(id); changed(); draw(); },
    mine: (id) => { store.addMine(id, copyOf(id)); store.startDay(true); changed(); draw(); if (store.read().words[id] && store.read().words[id].mine) tell('Added. It will be one of your next new words.'); },
    filter: (k) => { ui.filter = k; draw(); },
    from: (n) => { store.set('level', +n); store.startDay(true); changed(); draw(); },
    per: (n) => { store.set('per', +n); store.startDay(true); changed(); draw(); },
    switch: (k) => { store.set(k, !store.read().set[k]); changed(); draw(); },
    short: (v) => { store.change((d) => { d.day.short = !!v; }); draw(); },
    more: () => { store.moreToday(); changed(); draw(); },
    learn: (job) => go('#/learn/' + job),
    stop: () => leave('#/practise'),
    'step-back': () => {
      const r = ui.run;
      if (r.shown) r.shown = false;
      else if (r.i) { r.i--; r.shown = true; } else return leave('#/practise');
      draw();
    },
    reveal: () => {
      const r = ui.run;
      r.shown = true;
      draw();
      if (r.job === 'say' || r.job === 'read') play(firstZh(cardOf(r.list[r.i])));
    },
    next: () => { store.seen(ui.run.list[ui.run.i]); changed(); onward(); },
    grade: (easy) => {
      const r = ui.run, id = r.list[r.i], again = id in r.before;
      if (!again) r.before[id] = (store.read().words[id] || {})['q-' + r.job] || null;
      store.grade(id, r.job, !!+easy, r.before[id], again);
      changed();
      onward();
    },
    save: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([store.copyOut()], { type: 'application/json' }));
      a.download = 'my-chinese-words-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
      tell('Saved a copy to your downloads.');
    },
    load: () => picker.click(),
    retry: () => saveAll(),
    'saving-ok': () => { ui.sawSaving = false; ui.hideNone = true; draw(); },
    install: () => { const e = ui.install; ui.install = null; e.prompt(); draw(); },
  };
  const copyOf = (id) => {
    const c = cardOf(id);
    return c && !byZh.has(id) ? { zh: c.zh, py: c.py, en: c.en, dict: true, ...(c.th ? { th: c.th, unsure: true } : {}) } : null;
  };
  // A ticked dictionary word keeps its own text, so practice never depends on the big file.
  function keepCopy(id) {
    const copy = copyOf(id);
    if (copy && store.read().words[id]) store.change((d) => { d.words[id].copy = d.words[id].copy || copy; });
  }

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.hidden = true;
  picker.id = 'picker';
  document.body.appendChild(picker);
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    try {
      store.copyIn(await file.text());
      store.startDay(true);
      changed();
      tell('Loaded. Ticks from both devices are kept.');
    } catch (e) { tell('That file is not a copy from this app. Nothing was changed.'); }
    draw();
  });

  let last = null;
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do]');
    if (!el) return;
    ui.touched = true;
    const name = el.dataset.do;
    if (name === 'close-behind') { if (e.target === el && wide.matches) leave('#/'); return; }
    if (['open', 'learn'].includes(name)) last = el;
    doing[name](el.dataset.arg);
  });
  let typing;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'find') return;
    ui.touched = true;
    ui.find = e.target.value;
    clearTimeout(typing);
    typing = setTimeout(draw, ui.find ? 130 : 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'find') e.target.blur(); // hides the phone keyboard
    if (e.key !== 'Escape') return;
    if (['word', 'show'].includes(route.page)) doing.close();
    else if (['learn', 'end'].includes(route.page)) leave('#/practise');
  });
  addEventListener('hashchange', arrive);
  addEventListener('storage', () => draw());
  wide.addEventListener('change', () => draw());
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ui.install = e; draw(); });
  let day = ChineseStore.today();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ChineseStore.today() !== day) { day = ChineseStore.today(); if (!ui.run) draw(); }
  });

  /* ---- the large files ---- */
  let soundFailed = false, failedOnce = false;
  async function loadSound() {
    try {
      places = places || await (await load('data/sound.json')).json();
      clips = await (await load('data/sound.bin')).arrayBuffer();
      if (waiting) { const [t, s] = waiting; waiting = null; toast.hidden = true; play(t, s); }
    } catch (e) { soundFailed = true; }
  }
  async function loadDictionary() {
    try {
      const [rows, thai] = await Promise.all(['data/dictionary.txt', 'data/thai.txt'].map(async (p) => (await load(p)).text()));
      const lines = rows.split('\n');
      search.rows = []; search.byZh.clear();
      for (let i = 0; i < lines.length; i += 6000) {
        search.addRows(lines, i, i + 6000);
        await new Promise((r) => setTimeout(r));
      }
      search.addThai(thai);
      ui.dictionary = 'ready';
    } catch (e) { ui.dictionary = 'failed'; }
    if (ui.find || ui.dictionary === 'failed' || route.page === 'word') draw();
  }
  addEventListener('online', () => {
    if (ui.offline === 'stopped' || ui.dictionary === 'failed' || soundFailed) saveAll();
  });

  /* ---- use without internet, and updates ---- */
  let mayReload = false;
  function reloadIfQuiet() {
    // Never swaps the app under someone who is using it.
    if (mayReload && (document.hidden || !ui.touched) && !ui.run) location.reload();
  }
  /* Asks the helper which files are not on the device yet. */
  function whatIsMissing() {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return Promise.resolve(null);
    return new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      const timer = setTimeout(() => done(null), 5000);
      port1.onmessage = (e) => {
        clearTimeout(timer);
        const { missing, version } = e.data;
        bytes = e.data.sizes || {};
        for (const p of Object.keys(bytes)) if (!missing.includes(p)) got[p] = bytes[p];
        ui.version = version;
        document.documentElement.dataset.version = version;
        done(missing);
      };
      sw.postMessage('what-is-missing', [port2]);
    });
  }
  function setOffline(state) {
    ui.offline = state;
    document.documentElement.dataset.offline = state;
    draw();
  }
  /* Loads the large files, then makes sure every file really is on the device. */
  let saving = false;
  async function saveAll() {
    if (saving) return;
    saving = true;
    await startHelper();
    let missing = await whatIsMissing();
    if (missing) setOffline(missing.length ? 'saving' : 'ready');
    const jobs = [];
    if (!clips) { soundFailed = false; jobs.push(loadSound()); }
    if (ui.dictionary !== 'ready') { ui.dictionary = 'loading'; draw(); jobs.push(loadDictionary()); }
    await Promise.all(jobs);
    missing = await whatIsMissing();
    if (missing && missing.length) {
      await Promise.all(missing.map((p) => fetch(p).then((r) => r.arrayBuffer()).catch(() => {})));
      missing = await whatIsMissing();
    }
    if (missing) setOffline(missing.length ? 'stopped' : 'ready');
    else if (ui.offline === 'saving') setOffline('stopped');
    saving = false;
  }
  function keepOnDevice() {
    if (!('serviceWorker' in navigator)) return setOffline('none');
    let due = 0;
    navigator.serviceWorker.addEventListener('message', (e) => {
      // An update downloads quietly. Only the first save shows the bar.
      if (!e.data || !e.data.saving || !['saving', 'stopped'].includes(ui.offline)) return;
      bytes = e.data.sizes;
      got[e.data.saving] = e.data.got;
      if (!due) due = setTimeout(() => { due = 0; if (route.page === 'settings') draw(); else drawSaving(); }, 100);
    });
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (had) { mayReload = true; reloadIfQuiet(); }
      had = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) useWaiting();
      else if (reg) reg.update().catch(() => {});
      reloadIfQuiet();
    });
  }
  let reg = null;
  const useWaiting = () => { if (reg && reg.waiting && !ui.run && (document.hidden || !ui.touched)) reg.waiting.postMessage('use-now'); };
  /* Starts the helper that keeps the files. On a first visit it waits until
     the helper is in charge, so the large files are saved as they load. */
  async function startHelper() {
    const sw = navigator.serviceWorker;
    if (!sw || ui.offline === 'none') return;
    if (!sw.controller) setOffline('saving');
    try {
      const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) useWaiting(); });
      const again = !!reg;
      reg = await sw.register('sw.js');
      if (!again) reg.addEventListener('updatefound', () => watch(reg.installing));
      watch(reg.installing);
    } catch (e) {
      // Without internet this can fail and work later. Otherwise the browser does not allow it.
      return setOffline(sw.controller ? ui.offline : e.name === 'SecurityError' ? 'none' : 'stopped');
    }
    useWaiting();
    if (sw.controller) return;
    const first = reg.installing || reg.waiting;
    await Promise.race([
      new Promise((r) => sw.addEventListener('controllerchange', r, { once: true })),
      new Promise((r) => first && first.addEventListener('statechange', () => { if (first.state === 'redundant') r(); })),
      new Promise((r) => setTimeout(r, 60000)),
    ]);
  }

  arrive();
  keepOnDevice();
  saveAll();
})();
