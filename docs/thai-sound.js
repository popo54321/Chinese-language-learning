/* Writes the sound of pinyin in Thai letters, for every word in the app.
   Tones use the nearest Thai tone: 1 สามัญ, 2 จัตวา, 3 เอก, 4 โท.
   Syllables with no tone in Chinese are written short where Thai allows it. */
(function (root) {
  'use strict';
  // Three kinds of first letter, because Thai spells tones differently for each.
  const PLAIN = { b: 'ป', d: 'ต', g: 'ก', j: 'จ', z: 'จ', zh: 'จ', '': 'อ' };
  const PAIRED = { p: ['พ', 'ผ'], t: ['ท', 'ถ'], k: ['ค', 'ข'], c: ['ช', 'ฉ'], ch: ['ช', 'ฉ'], q: ['ช', 'ฉ'], f: ['ฟ', 'ฝ'], h: ['ฮ', 'ห'], s: ['ซ', 'ส'], sh: ['ซ', 'ส'], x: ['ซ', 'ส'] };
  const LED = { m: 'ม', n: 'น', l: 'ล', r: 'ร', w: 'ว', y: 'ย' };
  // C is the first letter, T the tone mark. The second form is the short one.
  const ENDS = {
    a: ['CTา', 'Cะ'], o: ['CTอ', 'เCาะ'], e: ['เCTอ', 'เCอะ'], ai: ['ไCT'], ei: ['เCTย'], ao: ['เCTา'], ou: ['โCTว'],
    an: ['CTาน'], ang: ['CัTง'], en: ['เCิTน'], eng: ['เCิTง'], ong: ['CTง'], er: ['เCTอร์'],
    i: ['CีT', 'Cิ'], ih: ['CืTอ'], ia: ['เCีTย'], ie: ['เCีTย', 'เCียะ'], iao: ['เCีTยว'], iu: ['CิTว'], ian: ['เCีTยน'], in: ['CิTน'], iang: ['เCีTยง'], ing: ['CิTง'], iong: ['CยTง'],
    u: ['CูT', 'Cุ'], ua: ['CวTา'], uo: ['CัTว'], uai: ['ไCวT'], ui: ['CุTย'], uan: ['CวTน'], un: ['CุTน'], uang: ['CวTง'], ueng: ['เCิTง'],
    ü: ['CวีT'], üe: ['เCวีTย'], üan: ['เCวีTยน'], ün: ['CวิTน'],
  };
  // Sounds with no vowel, such as 嗯.
  const HUMS = { m: 'อึม', n: 'อึน', ng: 'อึง', hm: 'ฮึม', hng: 'ฮึง' };
  const FIRST = ['zh', 'ch', 'sh', ...'bpmfdtnlgkhjqxrzcsyw', ''];
  const MARKS = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };

  /* Splits one bare syllable into its first letter and its end, or null. */
  function parts(s) {
    if (s === 'r') return ['r', 'r'];
    if (HUMS[s]) return [s, 'hum'];
    for (const first of FIRST) {
      if (!s.startsWith(first)) continue;
      let end = s.slice(first.length), c = first;
      if (!first && !/^[aeo]/.test(end)) return null;
      if (/^(z|c|s|zh|ch|sh|r)$/.test(first) && end === 'i') end = 'ih';
      if (/^[jqx]$/.test(first) && end[0] === 'u') end = 'ü' + end.slice(1);
      if (first === 'y') {
        if (end[0] === 'u') end = 'ü' + end.slice(1);
        else if (end === 'e') end = 'ie';
        else if (end === 'an') end = 'ian';
        else if (/^i/.test(end)) c = '';
      }
      if (first === 'w' && end === 'u') c = '';
      return ENDS[end] ? [c, end] : null;
    }
    return null;
  }
  /* Cuts a word into syllables: longest first, stepping back when the rest
     does not fit. list holds { c: letter, t: tone }. */
  function split(list) {
    if (!list.length) return [];
    if (list[0].c === "'") return split(list.slice(1));
    for (let n = Math.min(6, list.length); n > 0; n--) {
      const rest = list.slice(n);
      if (rest.length && /[aeo]/.test(rest[0].c)) continue; // pinyin puts ' before these
      const piece = list.slice(0, n), p = parts(piece.map((x) => x.c).join('')), more = p && split(rest);
      if (more) return [{ first: p[0], end: p[1], tone: Math.max(...piece.map((x) => x.t)) }, ...more];
    }
    return null;
  }
  function letters(word) {
    const out = [];
    for (const ch of word.toLowerCase().normalize('NFD')) {
      if (MARKS[ch] && out.length) out[out.length - 1].t = MARKS[ch];
      else if (ch === '\u0308' && out.length) out[out.length - 1].c = 'ü';
      else out.push({ c: ch === '’' ? "'" : ch, t: 0 });
    }
    return out;
  }
  function spell({ first, end, tone }) {
    if (end === 'r') return 'ร์';
    if (end === 'hum') return HUMS[first];
    if (end === 'abc') return first;
    const forms = ENDS[end], short = !tone && forms[1];
    let c, mark = '';
    if (first in PLAIN) { c = PLAIN[first]; mark = ['', '', '๋', '่', '้'][tone]; }
    else if (PAIRED[first]) { c = PAIRED[first][tone === 2 || tone === 3 ? 1 : 0]; mark = tone > 2 ? '่' : ''; }
    else { c = (tone === 2 || tone === 3 ? 'ห' : '') + LED[first]; mark = tone > 2 ? '่' : ''; }
    if (first === 'h' && end === 'ao') return c + mark + 'าว'; // เห่า means bark
    if (!first && end === 'ai') return c + mark + 'าย'; // ไอ้ is a rude word
    return (short || forms[0]).replace('C', c).replace('T', mark);
  }

  /* nǐ hǎo becomes หนี ห่าว. Returns '' if any part is not pinyin. */
  function thaiSound(pinyin) {
    const groups = pinyin.split(/([,，;；:：.。?？!！…]+)/); // a pause ends the rule for two low tones
    let out = '';
    for (let i = 0; i < groups.length; i += 2) {
      const words = [];
      for (const w of groups[i].split(/[\s·\-]+/).filter(Boolean)) {
        // K歌 and B超 are written with a capital letter, which is read as a letter.
        const [, before, middle, after] = /^([A-Z]*?)([A-Z]?[^A-Z]*)([A-Z]*)$/.exec(w) || [, '', w, ''];
        const abc = (t) => (t ? [{ first: t, end: 'abc', tone: 0 }] : []);
        let s = split(letters(middle)), lead = before;
        if (!s && /^[A-Z]/.test(middle)) { s = split(letters(middle.slice(1))); lead += middle[0]; }
        s = s && [...abc(lead), ...s, ...abc(after)];
        if (!s) return '';
        words.push(s);
      }
      const flat = words.flat().filter((s) => s.end !== 'r');
      flat.forEach((s, k) => { if (s.tone === 3 && flat[k + 1] && flat[k + 1].tone === 3) s.low = true; });
      const text = words.map((w) => w.map((s, k) => (k && s.end !== 'r' ? '-' : '') + spell(s.low ? { ...s, tone: 2 } : s)).join('')).join(' ');
      if (text) out += (out ? ', ' : '') + text;
    }
    return out;
  }

  if (typeof module !== 'undefined') module.exports = { thaiSound, syllables: (p) => p.split(/[\s·\-]+/).flatMap((w) => split(letters(w)) || [null]) };
  else root.thaiSound = thaiSound;
})(typeof self !== 'undefined' ? self : this);
