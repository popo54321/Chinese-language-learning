/* Everything the app remembers, and the rules for what to practise each day.
   No screen code in here, so tools/test-store.js can run it on its own. */
(function (root) {
  'use strict';
  const KEY = 'speak-chinese-v1';
  const GAPS = [1, 3, 7, 16, 35, 80, 160]; // days until a word comes back, growing with each "Easy"
  const JOBS = ['say', 'read'];
  const SHORT = { say: 10, read: 0 };

  const today = (now = new Date()) =>
    Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const blank = () => ({ v: 1, words: {}, set: { per: 5, read: false, level: 1 }, day: { on: 0, fresh: [], did: {}, short: false } });

  /* Fills in whatever is missing and leaves fields it does not know alone,
     so an older or newer copy never loses anything. */
  function tidy(raw) {
    const base = blank();
    if (!isObject(raw)) return base;
    const out = { ...base, ...raw };
    out.words = isObject(raw.words) ? raw.words : {};
    for (const id of Object.keys(out.words)) if (!isObject(out.words[id])) delete out.words[id];
    out.set = { ...base.set, ...(isObject(raw.set) ? raw.set : {}) };
    if (![3, 5, 10].includes(out.set.per)) out.set.per = 5;
    out.day = { ...base.day, ...(isObject(raw.day) ? raw.day : {}) };
    if (!Array.isArray(out.day.fresh)) out.day.fresh = [];
    if (!isObject(out.day.did)) out.day.did = {};
    return out;
  }

  class Store {
    /* box: something like localStorage. lessons: word ids in teaching order,
       as [id, level] pairs. */
    constructor(box, lessons, clock = () => new Date()) {
      this.box = box;
      this.lessons = lessons;
      this.clock = clock;
      this.memory = null;
      this.failed = false;
    }
    read() {
      try {
        const text = this.box.getItem(KEY);
        if (text) return tidy(JSON.parse(text));
        if (!this.failed) return tidy(null);
      } catch (e) {
        // Keep the damaged text rather than write over it.
        try {
          const bad = this.box.getItem(KEY);
          if (bad && !this.box.getItem(KEY + '-damaged')) this.box.setItem(KEY + '-damaged', bad);
        } catch (e2) { /* storage is switched off */ }
      }
      return this.memory || tidy(null);
    }
    /* Reads the newest copy first, so two open tabs do not undo each other. */
    change(fn) {
      const data = this.read();
      fn(data);
      this.memory = data;
      try {
        this.box.setItem(KEY, JSON.stringify(data));
        this.failed = false;
      } catch (e) {
        this.failed = true;
      }
      return data;
    }
    word(data, id) {
      return (data.words[id] = data.words[id] || {});
    }
    flip(id, field) {
      return this.change((d) => {
        const w = this.word(d, id);
        if (w[field]) delete w[field];
        else w[field] = 1;
        if (!Object.keys(w).length) delete d.words[id];
      });
    }
    /* A word from the dictionary carries its own text, because the lesson
       lists do not have it. */
    addMine(id, copy) {
      return this.change((d) => {
        const w = this.word(d, id);
        if (w.mine) {
          delete w.mine;
          d.day.fresh = d.day.fresh.filter((x) => x !== id || w.seen);
        } else {
          w.mine = 1;
          if (copy) w.copy = copy;
        }
      });
    }
    set(field, value) {
      return this.change((d) => { d.set[field] = value; });
    }

    /* ---- practice ---- */
    unseen(d) {
      const mine = Object.keys(d.words).filter((id) => d.words[id].mine && !d.words[id].seen);
      const level = d.set.level;
      const order = [...this.lessons.filter((x) => x[1] === level), ...this.lessons.filter((x) => x[1] !== level)];
      const free = order.map((x) => x[0]).filter((id) => {
        const w = d.words[id];
        return !w || (!w.seen && !w.say && !w.mine);
      });
      return [...mine, ...free];
    }
    /* Picks today's new words once a day. Changing the number a day, or the
       level, re-picks only the ones not opened yet. */
    startDay(again) {
      const day = today(this.clock());
      const now = this.read();
      if (now.day.on === day && !again) return now;
      return this.change((d) => {
        if (d.day.on !== day) d.day = { on: day, fresh: [], did: {}, short: false, extra: 0 };
        const kept = d.day.fresh.filter((id) => d.words[id] && d.words[id].seen);
        const want = d.set.per + (d.day.extra || 0);
        const more = this.unseen(d).filter((id) => !kept.includes(id));
        d.day.fresh = [...kept, ...more.slice(0, Math.max(0, want - kept.length))];
      });
    }
    moreToday() {
      this.change((d) => { d.day.extra = (d.day.extra || 0) + d.set.per; });
      return this.startDay(true);
    }
    /* Ids still to do today in one job. */
    queue(d, job) {
      const day = today(this.clock());
      const w = (id) => d.words[id] || {};
      if (job === 'new') return d.day.fresh.filter((id) => !w(id).seen);
      // A word met on an earlier day but never asked is asked now, so it is not
      // forgotten. For reading, an extra, that goes back a week at most.
      const when = (id) => {
        const q = w(id)['q-' + job];
        if (isObject(q)) return q.due;
        return w(id).seen < day && (job === 'say' || w(id).seen >= day - 7) ? w(id).seen : Infinity;
      };
      const due = Object.keys(d.words).filter((id) => when(id) <= day).sort((a, b) => when(a) - when(b));
      const fresh = d.day.fresh.filter((id) => !w(id)['q-' + job] && !due.includes(id));
      if (!d.day.short) return [...due, ...fresh];
      const left = Math.max(0, SHORT[job] - ((d.day.did && d.day.did[job]) || 0));
      return [...due, ...fresh].slice(0, left);
    }
    seen(id) {
      return this.change((d) => {
        const day = today(this.clock());
        const w = this.word(d, id);
        if (!w.seen) w.seen = day;
        d.day.did.new = (d.day.did.new || 0) + 1;
      });
    }
    /* before: the word's record for this job as it was when the card opened,
       so changing an answer does not count twice. */
    grade(id, job, easy, before, again) {
      return this.change((d) => {
        const day = today(this.clock());
        const w = this.word(d, id);
        const step = before && Number.isInteger(before.step) ? before.step : -1;
        const next = easy ? Math.min(step + 1, GAPS.length - 1) : 0;
        w['q-' + job] = { step: easy ? next : -1, due: day + (easy ? GAPS[next] : 1) };
        if (!again) d.day.did[job] = (d.day.did[job] || 0) + 1;
      });
    }

    /* ---- a copy to keep or move ---- */
    copyOut() {
      return JSON.stringify({ app: 'speak-chinese', saved: this.clock().toISOString(), data: this.read() }, null, 1);
    }
    /* Adds a saved copy to what is here. Ticks from both are kept, and for
       repeats the later date wins. */
    copyIn(text) {
      const file = JSON.parse(text);
      if (!file || file.app !== 'speak-chinese' || !isObject(file.data)) throw new Error('not a copy from this app');
      const from = tidy(file.data);
      return this.change((d) => {
        for (const [id, w] of Object.entries(from.words)) {
          const here = this.word(d, id);
          for (const [k, v] of Object.entries(w)) {
            const newer = k.startsWith('q-') && isObject(v) && (!isObject(here[k]) || v.due > here[k].due);
            if (here[k] === undefined || newer) here[k] = v;
          }
        }
        if (!Object.keys(d.day.did).length) d.set = { ...d.set, ...from.set };
      });
    }
    counts(d) {
      let say = 0, used = 0;
      for (const w of Object.values(d.words)) {
        if (w.say) say++;
        if (w.used) used++;
      }
      return { say, used };
    }
  }

  const api = { Store, KEY, GAPS, JOBS, today, tidy };
  if (typeof module !== 'undefined') module.exports = api;
  else root.ChineseStore = api;
})(typeof self !== 'undefined' ? self : this);
