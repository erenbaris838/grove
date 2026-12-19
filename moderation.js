/* Grove nickname moderation.
   Catches swear words, slurs and impersonation in leaderboard nicknames, also when they are hidden with
   look-alike letters (0r0spu, cyka), spaces or dots between letters (s.i.k.t.i.r), repeated letters
   (orrrospuuu), Turkish suffixes (aposiken) or one swapped letter (orosbu).
   check(name) → { bad, sure, why }   ·   safeName(seed, lang) → a friendly replacement nickname
   An optional AI review (Gemini through Firebase AI Logic) runs on new nicknames when the project has it
   turned on; without it the local rules decide on their own. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- normalising
  var LOOK = {   // Cyrillic and Greek letters that look like Latin ones
    'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'з': '3', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x',
    'і': 'i', 'ї': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ӏ': 'l', 'ү': 'y',
    'α': 'a', 'β': 'b', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w'
  };
  var LEET = { '0': 'o', '1': 'i', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e', '+': 't', '¡': 'i' };
  var EXTRA = { 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ł': 'l', 'þ': 'th' };

  // lower case that keeps the Turkish dotless ı apart from i (sık- "tight" is not sik-)
  function lowerTr(s) { return String(s || '').replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase().replace(/i̇/g, 'i'); }
  function stripMarks(s) { return s.replace(/ı/g, '\u0000').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\u0000/g, 'ı'); }
  function collapse(s) { return s.replace(/(.)\1+/g, '$1'); }

  // every reading of a name we test: the words, the letters run together, with and without look-alikes.
  // A capital I is ambiguous (Turkish ı or i), so a name with one is read both ways.
  function reading(low) {
    var plain = stripMarks(low);
    var latin = plain.replace(/./g, function (c) { return LOOK[c] || EXTRA[c] || c; });
    var lt = latin.replace(/[0-9@$!|€+¡]/g, function (c) { return LEET[c] || c; });
    var tokens = lt.split(/[^\p{L}]+/u).filter(Boolean);
    // single letters typed apart ("s i k t i r", "o.ç") are read as one word
    var merged = [], run = '';
    tokens.forEach(function (tk) { if (tk.length === 1) run += tk; else { if (run) merged.push(run); run = ''; merged.push(tk); } });
    if (run) merged.push(run);
    var variants = function (w) { var a = [w, collapse(w)]; var q = w.replace(/q/g, 'k').replace(/w/g, 'v').replace(/x/g, 'ks'); if (q !== w) a.push(q, collapse(q)); return a; };
    var words = []; merged.concat(tokens).forEach(function (w) { variants(w).forEach(function (v) { if (words.indexOf(v) < 0) words.push(v); }); });
    var squash = lt.replace(/[^\p{L}]+/gu, '');
    // the original letters (ç, ö, ı kept) as words, for the Turkish short words
    var native = low.replace(/[0-9@$!|€+¡]/g, function (c) { return LEET[c] || c; }).split(/[^\p{L}]+/u).filter(Boolean), nm = [], nrun = '';
    native.forEach(function (tk) { if (tk.length === 1) nrun += tk; else { if (nrun) nm.push(nrun); nrun = ''; nm.push(tk); } });
    if (nrun) nm.push(nrun);
    return { low: low, words: words, joined: variants(squash), native: nm.concat(native) };
  }
  function forms(name) {
    var s = String(name || ''), out = [reading(lowerTr(s))];
    if (/I/.test(s)) out.push(reading(s.replace(/İ/g, 'i').toLowerCase()));
    return out;
  }

  // ---------------------------------------------------------------- word lists
  // anywhere in the letters run together (long and unambiguous; checked against Fukuoka, Therapist, Debate, Thorny, Niger …)
  var SUB = [
    // Turkish
    'orospu', 'orspu', 'orosbu', 'oruspu', 'orosp', 'siktir', 'sikerim', 'sikeyim', 'sikko',
    'yarrak', 'yarak', 'yarram', 'dalyarak', 'amcik', 'amcuk', 'aminako', 'aminakoy', 'aminikoy', 'ananisik', 'anasinisik',
    'pezevenk', 'pezeveng', 'kahpe', 'kaltak', 'gavat', 'gotveren', 'gotlek', 'gotunu', 'yavsak', 'serefsiz', 'fahise', 'surtuk', 'kancik', 'ibnetor', 'ipne',
    'tasak', 'tassak', 'gerizekali',
    // English
    'fuck', 'fvck', 'phuck', 'fck', /s+h+i+t+(?!a)/, 'bitch', 'biatch', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'asshole', 'ashole', 'arsehole', 'pussy', 'bastard', 'motherf',
    'retard', 'hitler', /p+e+n+i+s+(?!t)/, 'vagina', 'dildo', 'jizz', 'wanker', 'blowjob', 'porn', 'milf', 'boobs', 'cocksuck', 'dickhead', 'killyourself',
    // German
    'scheisse', 'scheise', 'arschloch', 'hurensohn', 'fotze', 'wichser', 'schlampe', 'missgeburt', 'schwuchtel', 'nutte', 'ficken', 'fickdich',
    // Spanish, French, Italian, Portuguese
    'mierda', 'cabron', 'pendejo', 'gilipollas', 'maricon', 'chinga', 'hijueputa', 'hijodeputa', 'malparido', 'putamadre', 'culero',
    'putain', 'salope', 'connard', 'connasse', 'encule', 'niquetamere',
    'cazzo', 'stronzo', 'stronza', 'vaffanculo', 'puttana', 'frocio', 'minchia', 'coglione', 'porcodio',
    'caralho', 'buceta', 'arrombado', 'piroca', 'fodase', 'filhodaputa',
    // Russian written in Latin letters
    'pizd', 'blyat', 'blyad', 'mudak', 'pidor', 'pidar', 'zalup', 'cykablyat'
  ];
  // whole words only (short ones that also occur inside harmless names)
  var TOK = [
    'am', 'amk', 'amq', 'aq', 'ibne', 'yarak', 'pust', 'puşt',
    'fuk', 'fdp', 'horny', 'rapist', 'shit', 'cunt', 'dick', 'cock', 'fag', 'cum', 'tits', 'ass', 'anal', 'anus', 'rape', 'sex', 'nazi', 'heil', 'kkk', 'kys', 'stfu', 'twat', 'wank',
    'puta', 'puto', 'merde', 'porra', 'foda', 'viado', 'verga', 'nique', 'batard', 'pute', 'ntm', 'hdp', 'pqp', 'vsf', 'figa', 'perra', 'zorra', 'polla', 'joder',
    'fick', 'hure', 'spast', 'huy', 'xuy', 'cyka', 'blya', 'bliat',
    'admin', 'administrator', 'moderator', 'moderatör', 'yonetici', 'yönetici', 'grove', 'official', 'resmi', 'destek', 'support'
  ];
  // Turkish short words, only when written with their own letters (göt, not "got"; piç, not "pic"; oç, not "OC")
  var TOK_TR = ['göt', 'piç', 'oç', 'aq', 'amk', 'amq', 'sik'];
  // in their own scripts
  var NATIVE = ['хуй', 'хуе', 'хуё', 'хуя', 'пизд', 'ебат', 'ебан', 'ебал', 'ебл', 'ёб', 'бляд', 'блят', 'сука', 'суки', 'мудак', 'мудил', 'пидор', 'пидар', 'залуп', 'гандон', 'шлюх', 'дроч',
    'まんこ', 'ちんこ', 'ちんぽ', '死ね', '殺す', 'セックス', 'ファック', 'くたばれ', 'きちがい', 'キチガイ', 'レイプ',
    '操你', '肏', '傻逼', '煞笔', '他妈', '妈的', '你妈', '屄', '鸡巴', '婊子', '草泥马', '去死', '王八蛋', '日你', '狗日', '贱人', '屌'];
  var NUMS = ['1488'];
  // one swapped letter is still caught in these (orosbu, pezevenq, siktır …)
  var NEAR = ['orospu', 'pezevenk', 'gotveren', 'hurensohn', 'arschloch', 'vaffanculo', 'gilipollas', 'caralho', 'cocksuck'];

  // the sik- family, only with a dotted i (sık- "tight" is fine): at the start of a word or after a letter
  // that does not make aşık, ışık, kasık, klasik, müsik …; the rudest endings are caught anywhere
  var SIK = /(^|[^aiıu])si+k+(e+n|e+r|e+y|i+y|i+c|i+s|i+k|k+o|t+[iı]|m+i+s|i+m|e+c|e+m|i+n)/;
  var SIK_ANY = /si+k+(t+[iı]+r|e+r+i+m|e+y+i+m|i+y+i+m|i+c+i+|i+s|e+c+e+m|t+i+m)/;

  function near(hay, w) {   // w with at most one letter swapped
    for (var i = 0; i + w.length <= hay.length; i++) {
      var miss = 0;
      for (var j = 0; j < w.length && miss < 2; j++) if (hay.charCodeAt(i + j) !== w.charCodeAt(j)) miss++;
      if (miss < 2) return true;
    }
    return false;
  }
  function key(w) { return collapse(stripMarks(lowerTr(w)).replace(/ı/g, 'i')); }
  // each letter may repeat (orrrospuuu); a letter that is doubled in the word must stay doubled (nigger ≠ Niger, boobs ≠ Bobs)
  function pattern(w) {
    if (w instanceof RegExp) return w;
    w = stripMarks(lowerTr(w)).replace(/ı/g, 'i');
    var re = '', i = 0;
    while (i < w.length) { var c = w[i], n = 1; while (w[i + n] === c) n++; re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (n > 1 ? '{' + n + ',}' : '+'); i += n; }
    return new RegExp(re);
  }
  var SUB_RE = SUB.map(pattern), NEAR_C = NEAR.map(key);
  var TOK_C = TOK.map(function (w) { return stripMarks(lowerTr(w)).replace(/ı/g, 'i'); });

  function check(name) {
    var rs = forms(name), i, k;
    for (var n = 0; n < rs.length; n++) {
      var f = rs[n], cyr = f.low.replace(/ё/g, 'е').replace(/[^\p{L}]+/gu, '');
      if (!f.joined[0] && !cyr) continue;
      for (i = 0; i < NATIVE.length; i++) if (f.low.indexOf(NATIVE[i]) >= 0 || cyr.indexOf(NATIVE[i]) >= 0) return { bad: true, sure: true, why: NATIVE[i] };
      for (i = 0; i < f.native.length; i++) if (TOK_TR.indexOf(collapse(f.native[i])) >= 0 || TOK_TR.indexOf(f.native[i]) >= 0) return { bad: true, sure: true, why: f.native[i] };
      for (i = 0; i < f.words.length; i++) {
        var w = f.words[i];
        if (w === 'sik') return { bad: true, sure: true, why: w };   // s1k, s.i.k (a dotted i only)
        if (TOK_C.indexOf(w) >= 0 || TOK_C.indexOf(w.replace(/ı/g, 'i')) >= 0) return { bad: true, sure: true, why: w };
      }
      for (i = 0; i < f.joined.length; i++) {
        var j = f.joined[i], jd = collapse(j.replace(/ı/g, 'i'));
        var ji = j.replace(/ı/g, 'i');
        for (k = 0; k < SUB_RE.length; k++) if (SUB_RE[k].test(ji)) return { bad: true, sure: true, why: String(SUB[k]) };
        if (SIK.test(j) || SIK_ANY.test(j)) return { bad: true, sure: true, why: 'sik-' };
        for (k = 0; k < NEAR_C.length; k++) if (near(jd, NEAR_C[k])) return { bad: true, sure: true, why: '~' + NEAR[k] };
      }
    }
    for (i = 0; i < NUMS.length; i++) if (String(name).replace(/\D/g, '').indexOf(NUMS[i]) >= 0) return { bad: true, sure: true, why: NUMS[i] };
    return { bad: false };
  }

  // ---------------------------------------------------------------- friendly replacement names
  var NOUN = {
    en: ['Sprout', 'Oak', 'Pine', 'Maple', 'Olive', 'Cherry', 'Willow', 'Fern', 'Acorn', 'Birch'],
    tr: ['Fidan', 'Meşe', 'Çam', 'Akçaağaç', 'Zeytin', 'Kiraz', 'Söğüt', 'Eğrelti', 'Palamut', 'Huş'],
    de: ['Setzling', 'Eiche', 'Kiefer', 'Ahorn', 'Olive', 'Kirsche', 'Weide', 'Farn', 'Eichel', 'Birke'],
    es: ['Brote', 'Roble', 'Pino', 'Arce', 'Olivo', 'Cerezo', 'Sauce', 'Helecho', 'Bellota', 'Abedul'],
    fr: ['Pousse', 'Chêne', 'Pin', 'Érable', 'Olivier', 'Cerisier', 'Saule', 'Fougère', 'Gland', 'Bouleau'],
    it: ['Germoglio', 'Quercia', 'Pino', 'Acero', 'Ulivo', 'Ciliegio', 'Salice', 'Felce', 'Ghianda', 'Betulla'],
    pt: ['Broto', 'Carvalho', 'Pinho', 'Bordo', 'Oliveira', 'Cerejeira', 'Salgueiro', 'Samambaia', 'Bolota', 'Bétula'],
    ru: ['Росток', 'Дуб', 'Сосна', 'Клён', 'Олива', 'Вишня', 'Ива', 'Папоротник', 'Жёлудь', 'Берёза'],
    ja: ['ふたば', 'オーク', 'マツ', 'カエデ', 'オリーブ', 'サクラ', 'ヤナギ', 'シダ', 'ドングリ', 'シラカバ'],
    zh: ['新芽', '橡树', '松树', '枫树', '橄榄', '樱桃', '柳树', '蕨', '橡果', '白桦']
  };
  function hash(s) { var h = 2166136261; s = String(s || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function safeName(seed, lang) {
    var list = NOUN[lang] || NOUN.en, h = hash(seed), name = '';
    for (var k = 0; k < 40; k++) {   // skip numbers that read as a word (455 → "ass")
      name = list[(h + k) % list.length] + ' ' + (100 + ((Math.floor(h / list.length) + k * 37) % 900));
      if (!check(name).bad) break;
    }
    return name;
  }

  // ---------------------------------------------------------------- AI review (Gemini through Firebase AI Logic)
  var AI = { project: '', key: '', models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'], off: false };
  var CACHE_KEY = 'grove-mod-ai';
  function cache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function remember(k, v) { try { var c = cache(); c[k] = v; var keys = Object.keys(c); if (keys.length > 300) delete c[keys[0]]; localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {} }
  function aiAvailable() {
    if (!AI.project || !AI.key || AI.off) return false;
    var c = cache(); return !(c._offUntil && c._offUntil > Date.now());
  }
  var PROMPT = 'You moderate nicknames on the public weekly leaderboard of Grove, a focus timer used by students and workers of all ages in many languages. ' +
    'Decide whether the nickname is acceptable. Reject it if, in any language or spelling (look-alike letters, numbers for letters, spaces, dots, suffixes, abbreviations, reversed words), it contains or clearly hints at: swear words or vulgar words, sexual content, insults aimed at someone, slurs or hate, violence or self-harm, drugs, extremist names or symbols, or pretends to be staff (admin, moderator, Grove team). ' +
    'Accept ordinary names, usernames, words, famous names and harmless jokes; do not reject a name just because a short harmless part looks like a bad word (for example Işık, Aşkım, Klasik, Kamil, Scunthorpe, Amine). ' +
    'Answer only with JSON: {"ok": true} or {"ok": false}.';
  function aiCheck(name) {
    if (!aiAvailable()) return Promise.resolve(null);
    var k = 'n:' + lowerTr(name).trim(), c = cache();
    if (k in c) return Promise.resolve(c[k]);
    var body = JSON.stringify({
      systemInstruction: { parts: [{ text: PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: 'Nickname: ' + JSON.stringify(String(name).slice(0, 40)) }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 64, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } }, required: ['ok'] } }
    });
    function tryModel(i) {
      if (i >= AI.models.length) return Promise.resolve(null);
      var url = 'https://firebasevertexai.googleapis.com/v1beta/projects/' + AI.project + '/models/' + AI.models[i] + ':generateContent';
      var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : 0;
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': AI.key }, body: body, signal: ctl ? ctl.signal : undefined })
        .then(function (r) {
          clearTimeout(timer);
          if (r.status === 404) return tryModel(i + 1);   // that model is gone: try the next one
          if (r.status === 403 || r.status === 401 || r.status === 400) { var c2 = cache(); c2._offUntil = Date.now() + 12 * 3600e3; try { localStorage.setItem(CACHE_KEY, JSON.stringify(c2)); } catch (e) {} return null; }
          if (!r.ok) return null;
          return r.json().then(function (j) {
            var txt = (((((j.candidates || [])[0] || {}).content || {}).parts || [])[0] || {}).text || '';
            var v = null; try { v = JSON.parse(txt).ok; } catch (e) { var mm = /"ok"\s*:\s*(true|false)/.exec(txt); if (mm) v = mm[1] === 'true'; }
            if (typeof v !== 'boolean') return null;
            remember(k, v); return v;
          });
        })
        .catch(function () { clearTimeout(timer); return null; });
    }
    return tryModel(0);
  }

  // Full review for a nickname someone wants to use: local rules first, then the AI when it is on.
  // Resolves to { ok, by: 'rules' | 'ai' | 'none' }
  function review(name) {
    var r = check(name);
    if (r.bad && r.sure) return Promise.resolve({ ok: false, by: 'rules', why: r.why });
    return aiCheck(name).then(function (v) {
      if (v === false) return { ok: false, by: 'ai' };
      if (v === true) return { ok: true, by: 'ai' };
      return r.bad ? { ok: false, by: 'rules', why: r.why } : { ok: true, by: 'none' };
    });
  }

  window.GroveMod = { check: check, review: review, aiCheck: aiCheck, safeName: safeName, config: function (o) { Object.keys(o || {}).forEach(function (k) { AI[k] = o[k]; }); }, _forms: forms };
})();
