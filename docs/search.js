/* Finds words from Thai, English, pinyin or characters. No screen code. */
(function (root) {
  'use strict';
  const THAI = /[\u0e00-\u0e7f]/, HAN = /[\u3400-\u9fff]/;
  const DULL = new Set('a an the is are am i my me to do does it of in on at for you your where what how please can want need have some'.split(' '));

  const LOOSE = 25; // scores up to this count only when nothing better is found

  /* nǐ hǎo, ni hao, nihao and ni3hao3 all become nihao. */
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b([ln])v/g, '$1u').replace(/[^a-z]/g, '');
  const terms = (s) => s.toLowerCase().split(/[,;]|\s\/\s/).map((x) => x.replace(/\([^)]*\)/g, '').replace(/^\s*(to|a|an|the)\s+/, '').replace(/[?!.…]/g, '').trim()).filter(Boolean);

  function textScore(list, q) {
    let best = 0;
    for (const t of list) {
      if (t === q) return 100;
      if (t.startsWith(q)) best = Math.max(best, /[a-z]/.test(q) && /^[a-z]/.test(t.slice(q.length)) ? 55 : 75);
      else if ((' ' + t + ' ').includes(' ' + q + ' ')) best = Math.max(best, 65);
      else if (THAI.test(q) && t.includes(q)) best = Math.max(best, 60);
      else if (q.length > 2 && t.includes(' ' + q)) best = Math.max(best, 45);
      // ห้องน้ำอยู่ไหน has ห้องน้ำ in it. Marked loose: ช้าง also has ช้า in it.
      else if (THAI.test(q) && t.length > 2 && q.includes(t)) best = Math.max(best, Math.min(LOOSE, 5 + t.length));
    }
    return best;
  }

  class Search {
    /* cards: the app's own words and phrases, best checked, always shown first. */
    constructor(cards) {
      this.cards = cards.map((c, i) => ({ c, i, th: terms(c.th || ''), en: terms(c.en), py: plain(c.py) }));
      this.own = new Map(this.cards.map((x) => [x.c.zh, x]));
      this.rows = [];
      this.thai = new Map();
      this.thaiKeys = [];
      this.byZh = new Map();
    }
    /* The big dictionary is read in slices so the screen never freezes. */
    addRows(lines, from, to) {
      for (let i = from; i < to && i < lines.length; i++) {
        const cut = lines[i].split('\t');
        if (cut.length < 3) continue;
        const row = { zh: cut[0], py: cut[1], en: cut[2], key: plain(cut[1]), low: cut[2].toLowerCase(), rank: this.rows.length };
        this.rows.push(row);
        if (!this.byZh.has(row.zh)) this.byZh.set(row.zh, row);
      }
    }
    addThai(text) {
      for (const line of text.split('\n')) {
        const [th, zh] = line.split('\t');
        if (zh) this.thai.set(th, zh.split(' '));
      }
      this.thaiKeys = [...this.thai.keys()];
    }
    find(input, limit = 40) {
      const q = input.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[?!.]+$/, '').normalize('NFC');
      if (!q) return [];
      let out = [...this.cardsFor(q), ...this.rowsFor(q)];
      if (out.some((x) => x.score > LOOSE)) out = out.filter((x) => x.score > LOOSE);
      out.sort((a, b) => b.score - a.score || a.order - b.order);
      if (!out.length && /^[a-z' ]+$/.test(q)) {
        const parts = q.split(' ').filter((w) => w.length > 1 && !DULL.has(w));
        if (parts.length && parts.join(' ') !== q)
          for (const p of parts) out.push(...this.cardsFor(p), ...this.rowsFor(p).slice(0, 8));
        out.sort((a, b) => b.score - a.score || a.order - b.order);
      }
      const seen = new Set(), list = [];
      for (const { card } of out) {
        const id = card.zh + card.py.toLowerCase();
        if (seen.has(id)) continue;
        seen.add(id);
        list.push(card);
        if (list.length >= limit) break;
      }
      return list;
    }
    cardsFor(q) {
      const out = [], py = THAI.test(q) || HAN.test(q) ? '' : plain(q);
      for (const { c, i, th, en, py: key } of this.cards) {
        let score = 0;
        if (THAI.test(q)) score = textScore(th, q);
        else if (HAN.test(q)) score = c.zh === q ? 100 : c.zh.includes(q) ? 60 : 0;
        else {
          score = textScore(en, q);
          if (py && key === py) score = Math.max(score, 98);
          else if (py.length > 1 && key.startsWith(py)) score = Math.max(score, 58);
        }
        if (score) out.push({ card: c, score: score > LOOSE ? score + 6 : score, order: i });
      }
      return out;
    }
    rowsFor(q) {
      const out = [], own = this.own;
      const push = (r, score, extra) => {
        if (!own.has(r.zh)) out.push({ card: { zh: r.zh, py: r.py, en: r.en, dict: true, ...extra }, score, order: 1e4 + r.rank });
      };
      if (THAI.test(q)) {
        const add = (key, score) => (this.thai.get(key) || []).forEach((zh, i) => {
          const r = this.byZh.get(zh);
          if (r) push(r, score - i * 2, { th: key, unsure: true });
        });
        if (this.thai.has(q)) add(q, 95);
        if (q.length > 1) {
          let n = 0;
          for (const k of this.thaiKeys) if (k !== q && k.startsWith(q) && n++ < 25) add(k, 50 - k.length / 4);
        }
        return out;
      }
      if (HAN.test(q)) {
        for (const r of this.rows) {
          if (r.zh === q) push(r, 100);
          else if (r.zh.includes(q)) push(r, r.zh.startsWith(q) ? 55 : 40);
          else if (r.zh.length > 1 && q.includes(r.zh)) push(r, 30 + r.zh.length);
          if (out.length > 400) break;
        }
        return out;
      }
      const py = plain(q);
      if (q.length < 2) return out;
      for (const r of this.rows) {
        const common = Math.max(0, 12 - Math.log2(r.rank + 1)); // 12 for the commonest, 0 past 4,000
        if (r.key === py) push(r, 88 + common);
        else if (r.low.includes(q)) {
          const s = textScore(terms(r.low.replace(/ \/ /g, ';')), q);
          if (!s) continue;
          push(r, s - 20 + common);
          // our words also answer to the dictionary's other English: "subway" for metro
          const mine = own.get(r.zh);
          if (mine && mine.py === r.key) out.push({ card: mine.c, score: s - 7 + common, order: mine.i });
        } else if (py.length > 2 && r.key.startsWith(py)) push(r, 38 + common);
      }
      return out;
    }
  }

  const api = { Search, plain };
  if (typeof module !== 'undefined') module.exports = api;
  else root.ChineseSearch = api;
})(typeof self !== 'undefined' ? self : this);
