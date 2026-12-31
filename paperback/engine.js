/* Newsletter to Paperback: typesetting engine. Runs only in the browser. */
(function () {
'use strict';
const IN = 72;
const TRIMS = { '5x8': [5, 8], '5.25x8': [5.25, 8], '5.5x8.5': [5.5, 8.5], '6x9': [6, 9] };
// Amazon KDP minimum inside (gutter) margin by page count, in inches
const gutterMin = n => n <= 150 ? .375 : n <= 300 ? .5 : n <= 500 ? .625 : n <= 700 ? .75 : .875;
const SPINE = { white: .002252, cream: .0025 };

/* ---------- reading the export ---------- */
function parseCSV(s) {
  s = s.replace(/^\uFEFF/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = [];
    } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
  return { head, rows: rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) };
}
async function readExport(data) {
  let zip;
  try { zip = await JSZip.loadAsync(data); } catch (e) { throw new Error('That file is not a readable .zip. Upload the export exactly as Substack gave it to you, without unzipping it.'); }
  const names = Object.keys(zip.files).filter(n => !zip.files[n].dir && !/(^|\/)(__MACOSX|\._)/.test(n));
  const csvName = names.filter(n => /(^|\/)posts\.csv$/i.test(n)).sort((a, b) => a.length - b.length)[0];
  if (!csvName) throw new Error('There is no posts.csv in that zip, so it does not look like a Substack export. In Substack, go to Settings, then Exports, and create a new export.');
  const { head, rows } = parseCSV(await zip.files[csvName].async('string'));
  if (!head.includes('post_id')) throw new Error('posts.csv has no post_id column, so the posts cannot be matched to their text.');
  const html = {};
  names.filter(n => /\.html?$/i.test(n)).forEach(n => { html[n.split('/').pop().replace(/\.html?$/i, '')] = n; });
  const byNum = {}; Object.keys(html).forEach(k => { const m = k.match(/^(\d+)/); if (m) byNum[m[1]] = html[k]; });
  const posts = [], skipped = [];
  for (const r of rows) {
    const id = (r.post_id || '').trim(); if (!id) continue;
    const num = (id.match(/^(\d+)/) || [])[1];
    const file = html[id] || byNum[num];
    const title = (r.title || '').replace(/\s+/g, ' ').trim() || 'Untitled';
    if (!file) { skipped.push(title); continue; }
    const body = await zip.files[file].async('string');
    const d = new Date(r.post_date);
    const text = body.replace(/<[^>]+>/g, ' ');
    posts.push({
      id, slug: (id.replace(/^\d+\.?/, '') || file.split('/').pop().replace(/^\d+\.?|\.html?$/gi, '')).toLowerCase(),
      title, subtitle: (r.subtitle || '').replace(/\s+/g, ' ').trim(), date: isNaN(d) ? null : d,
      published: String(r.is_published).toLowerCase() === 'true', type: r.type || 'newsletter',
      paid: /paid|founding/i.test(r.audience || ''), html: body, words: (text.match(/\S+/g) || []).length
    });
  }
  if (!posts.length) throw new Error('No posts with text were found in that export.');
  return { posts, skipped };
}

/* ---------- fonts ---------- */
const Fonts = {};
async function loadFonts(base) {
  if (Fonts.r) return;
  await Promise.all(['r', 'i', 'b', 'bi', 'm', 'e'].map(async k => {
    const res = await fetch(base + 'fonts/' + k + '.ttf'); if (!res.ok) throw new Error('A font could not be loaded. Check your connection and try again.');
    const bytes = new Uint8Array(await res.arrayBuffer());
    const fk = fontkit.create(bytes);
    Fonts[k] = { bytes, fk, upm: fk.unitsPerEm, cache: new Map() };
    try { const ff = new FontFace('n2p-' + k, bytes); await ff.load(); document.fonts.add(ff); } catch (e) { }
  }));
}
function width(fk, text) { // per 1pt of size
  const F = Fonts[fk]; let w = F.cache.get(text);
  if (w === undefined) { w = 0; for (const p of F.fk.layout(text).positions) w += p.xAdvance; w /= F.upm; F.cache.set(text, w); }
  return w;
}

/* ---------- html to blocks ---------- */
const DROP = /subscription-widget|subscribe-widget|image-link-expand|paywall-jump|community-chat|install-substack|directMessage|share-dialog|post-ufi|comments-/i;
const attrs = el => { try { return JSON.parse(el.getAttribute('data-attrs') || '{}') || {}; } catch (e) { return {}; } };
const cls = el => (el.getAttribute && el.getAttribute('class')) || '';
const safeURL = h => { try { const u = new URL(h); return /^(https?|mailto):$/.test(u.protocol) ? u : null; } catch (e) { return null; } };
function prettyURL(h) {
  const u = safeURL(h); if (!u) return '';
  if (u.protocol === 'mailto:') return decodeURIComponentSafe(u.pathname);
  [...u.searchParams.keys()].forEach(k => { if (/^(utm_.*|fbclid|gclid|mc_cid|mc_eid|igshid|ref_src|triedRedirect|r|s|si)$/i.test(k)) u.searchParams.delete(k); });
  let s = u.host.replace(/^www\./, '') + u.pathname + u.search + u.hash;
  return decodeURIComponentSafe(s).replace(/\s/g, '%20').replace(/\/$/, '');
}
function decodeURIComponentSafe(s) { try { return decodeURI(s); } catch (e) { return s; } }
function slugOf(h) {
  const u = safeURL(h); if (!u || u.protocol === 'mailto:') return null;
  const m = u.pathname.match(/^(?:\/pub\/([^/]+))?\/p\/([^/]+)/); if (!m) return null;
  let slug = m[2]; try { slug = decodeURIComponent(slug); } catch (e) { }
  return { host: m[1] ? m[1].toLowerCase() + '.substack.com' : u.host.replace(/^www\./, '').toLowerCase(), slug: slug.toLowerCase() };
}
function findOwnHost(posts) {
  const slugs = new Set(posts.map(p => p.slug)), n = {};
  for (const p of posts) for (const m of p.html.matchAll(/href="([^"]+)"/g)) {
    const s = slugOf(m[1].replace(/&amp;/g, '&')); if (s && slugs.has(s.slug)) n[s.host] = (n[s.host] || 0) + 1;
  }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || null;
}

function parsePost(post, env) {
  const doc = new DOMParser().parseFromString(post.html, 'text/html');
  const rep = env.report, notesSrc = {}, notes = [], seenURL = new Map();
  // Substack footnotes: pull the text out first, then attach it where the number appears
  doc.querySelectorAll('.footnote').forEach(el => {
    const a = el.querySelector('a.footnote-number,a[id^="footnote-"]');
    const id = a ? a.id : el.id; const c = el.querySelector('.footnote-content') || el;
    if (id) { if (a && c === el) a.remove(); notesSrc[id] = c; }
    el.remove();
  });
  const addNote = inl => { const n = { n: notes.length + 1, inl }; notes.push(n); return n; };

  function link(el, st, out) {
    const href = el.getAttribute('href') || '', isFn = /footnote-anchor/.test(cls(el)) || /#footnote-\d/.test(href);
    if (isFn) {
      const id = href.split('#')[1], src = notesSrc[id];
      if (src) {
        const inl = []; const ps = [...src.children].filter(x => /^(P|UL|OL|BLOCKQUOTE|DIV)$/.test(x.tagName));
        (ps.length ? ps : [src]).forEach((p, i) => { if (i) inl.push({ t: ' ' }); inline(p, {}, inl, true); });
        out.push({ note: addNote(inl) }); rep.footnotes++;
      }
      return;
    }
    if (/^(#|javascript:)/i.test(href) || !href) return inline(el, st, out);
    const before = out.length; inline(el, st, out);
    const txt = out.slice(before).map(x => x.t || '').join('').trim();
    if (!txt) return;
    const s = slugOf(href);
    if (s && env.slugs.has(s.slug) && (!env.ownHost || s.host === env.ownHost || s.host === 'substack.com')) {
      if (s.slug !== post.slug) { out.push({ t: ' (page\u00a0' }, { ref: s.slug }, { t: ')' }); rep.pageRefs++; }
      return;
    }
    const url = prettyURL(href); if (!url) return;
    if (/\/subscribe(\?|$)|action=share|\/account(\?|$)/i.test(href)) return;
    if (st.inNote || env.opt.links === 'drop') { if (st.inNote && norm(txt) !== norm(url)) { out.push({ t: ', ' }); pushURL(url, out); } else if (!st.inNote) rep.linksDropped++; return; }
    if (norm(txt) === norm(url)) return;
    if (seenURL.has(url)) return;
    const inl = []; pushURL(url, inl); seenURL.set(url, 1);
    out.push({ note: addNote(inl) }); rep.linkNotes++;
  }
  const norm = s => s.toLowerCase().replace(/^https?:\/\/(www\.)?|^mailto:|^www\.|\/$/g, '');
  const pushURL = (u, out) => out.push({ url: u });

  function inline(node, st, out, inNote) {
    if (inNote) st = { ...st, inNote: true };
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { if (c.data) out.push({ t: c.data, b: st.b, i: st.i, m: st.m, sup: st.sup, sub: st.sub, pre: st.pre }); continue; }
      if (c.nodeType !== 1) continue;
      const T = c.tagName;
      if (/^(SCRIPT|STYLE|SVG|BUTTON|FORM|INPUT|IFRAME|SOURCE)$/i.test(T) || DROP.test(cls(c))) continue;
      if (T === 'BR') out.push({ br: 1 });
      else if (T === 'A') link(c, st, out);
      else if (T === 'STRONG' || T === 'B') inline(c, { ...st, b: 1 }, out);
      else if (T === 'EM' || T === 'I' || T === 'CITE') inline(c, { ...st, i: st.i ? 0 : 1 }, out);
      else if (T === 'CODE' || T === 'KBD') inline(c, { ...st, m: 1 }, out);
      else if (T === 'SUP') inline(c, { ...st, sup: 1 }, out);
      else if (T === 'SUB') inline(c, { ...st, sub: 1 }, out);
      else if (T === 'IMG') { /* inline images are handled as blocks */ }
      else if (/latex/.test(cls(c))) { const a = attrs(c); out.push({ t: a.persistentExpression || c.textContent, m: 1 }); rep.math++; }
      else inline(c, st, out);
      if (st.inNote && /^(P|LI|DIV)$/.test(T)) out.push({ t: ' ' });
    }
  }
  const empty = inl => !inl.some(x => x.note || x.ref || x.url || (x.t && x.t.replace(/[\s\u00a0\u200b\ufeff]/g, '')));

  function image(el, cap, out) {
    const a = attrs(el); let src = el.getAttribute('src') || a.src; if (!src) return;
    const h = +el.getAttribute('height') || 0, w = +el.getAttribute('width') || 0;
    if (w && w < 40 && h && h < 40) return;
    out.push({ k: 'img', src, alt: a.src, cap: cap && !empty(cap) ? cap : null });
  }
  function mediaBox(kind, title, href, out) {
    const url = prettyURL(href); if (!url) { rep.removed.media++; return; }
    out.push({ k: 'qr', label: kind, title: title || '', url, href: href.split('&')[0].length < 200 ? href : href }); rep.qr++;
  }
  function blocks(node, out, depth) {
    let run = []; const flush = () => { if (!empty(run)) out.push({ k: 'p', inl: run }); run = []; };
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { if (c.data.trim() || run.length) run.push({ t: c.data }); continue; }
      if (c.nodeType !== 1) continue;
      const T = c.tagName, C = cls(c), A = c.hasAttribute('data-attrs') ? attrs(c) : {};
      if (/^(SCRIPT|STYLE|SVG|FORM|INPUT)$/i.test(T)) continue;
      if (DROP.test(C)) { flush(); if (/subscri/i.test(C)) rep.removed.subscribe++; continue; }
      if (/button-wrapper|captioned-button/.test(C)) {
        flush(); const b = c.querySelector('a'), t = (A.text || (b && b.textContent) || '').trim(), u = A.url || (b && b.getAttribute('href')) || '';
        if (!t || /subscri|share|comment|upgrade|refer|gift|donate|leave a|get the app|message/i.test(t) || /action=share|\/subscribe|\/comments/i.test(u) || !prettyURL(u)) rep.removed.buttons++;
        else out.push({ k: 'p', align: 'center', inl: [{ t: t + ': ', b: 1 }, { url: prettyURL(u) }] });
        continue;
      }
      if (/poll-embed/.test(C)) { flush(); rep.removed.polls++; continue; }
      if (/\btweet\b|twitter-embed/.test(C)) {
        flush(); const t = A.full_text || c.textContent.trim();
        if (t) { out.push({ k: 'quote', kids: [{ k: 'p', inl: [{ t }] }, { k: 'p', inl: [{ t: '\u2014 ' + [A.name, A.username && '@' + A.username].filter(Boolean).join(', ') || 'Post on X', i: 1 }] }] }); }
        continue;
      }
      if (/embedded-post-wrap|digest-post-embed|embedded-publication/.test(C)) {
        flush(); const te = c.querySelector('.embedded-post-title,h3,h4'), t = A.title || (te && te.textContent) || A.name || '', a = c.querySelector('a[href]'), u = A.canonical_url || A.url || (a && a.getAttribute('href')) || '';
        if (!t) { rep.removed.media++; continue; }
        const s = slugOf(u), inl = [{ t: 'Related: ', b: 1 }, { t: t.trim(), i: 1 }];
        if (s && env.slugs.has(s.slug) && (!env.ownHost || s.host === env.ownHost)) { inl.push({ t: ' (page\u00a0' }, { ref: s.slug }, { t: ')' }); rep.pageRefs++; }
        else if (prettyURL(u)) inl.push({ t: ', ' }, { url: prettyURL(u) });
        out.push({ k: 'p', inl, noindent: 1, gap: 1 }); continue;
      }
      if (/youtube-wrap/.test(C)) {
        flush(); const f = c.querySelector('iframe'), id = A.videoId || ((c.id || '').match(/youtube2-([\w-]{11})/) || [])[1] || (f && ((f.getAttribute('src') || '').match(/embed\/([\w-]{11})/) || [])[1]);
        if (id) mediaBox('Watch', (f && f.getAttribute('title')) || '', 'https://youtu.be/' + id, out); else rep.removed.media++; continue;
      }
      if (/vimeo-wrap/.test(C)) { flush(); const id = A.videoId; if (id) mediaBox('Watch', '', 'https://vimeo.com/' + id, out); else rep.removed.media++; continue; }
      if (/(spotify|apple-podcast|soundcloud|bandcamp|instagram|tiktok|bluesky|datawrapper|github-gist|prediction|comment)[\w-]*/.test(C) && c.hasAttribute('data-attrs')) {
        flush(); const u = A.url || A.episodeUrl || A.embed_url || A.targetUrl || ''; if (/instagram/.test(C) && A.instagram_id) { mediaBox('See', A.title || '', 'https://www.instagram.com/p/' + A.instagram_id, out); continue; }
        if (safeURL(u)) mediaBox(/spotify|podcast|sound|band/.test(C) ? 'Listen' : 'See', A.title || '', u, out); else rep.removed.media++; continue;
      }
      if (/native-(video|audio)-embed|file-embed|audio-embed|video-embed/.test(C)) { flush(); rep.removed.media++; continue; }
      if (/image-gallery-embed/.test(C)) { flush(); const im = (A.gallery && A.gallery.images) || []; im.forEach(g => g.src && out.push({ k: 'img', src: g.src })); const cp = A.gallery && A.gallery.caption; if (cp && im.length) out[out.length - 1].cap = [{ t: cp }]; continue; }
      if (/latex-rendered/.test(C)) { flush(); out.push({ k: 'p', align: 'center', inl: [{ t: A.persistentExpression || c.textContent, m: 1 }] }); rep.math++; continue; }
      if (/^(P|H[1-6])$/.test(T)) {
        flush(); const im = [...c.querySelectorAll('img')], inl = []; inline(c, {}, inl);
        if (!empty(inl)) out.push(T === 'P' ? { k: 'p', inl } : { k: 'h', lv: +T[1], inl });
        im.forEach(x => image(x, null, out)); continue;
      }
      if (T === 'FIGURE' || /captioned-image-container/.test(C)) {
        flush(); const im = [...c.querySelectorAll('img')], fc = c.querySelector('figcaption'); let cap = null;
        if (fc) { cap = []; inline(fc, { i: 1 }, cap); }
        im.forEach((x, i) => image(x, i === im.length - 1 ? cap : null, out)); continue;
      }
      if (T === 'IMG') { flush(); image(c, null, out); continue; }
      if (T === 'HR') { flush(); out.push({ k: 'hr' }); continue; }
      if (/pullquote/.test(C)) { flush(); const inl = []; inline(c, { i: 1 }, inl); if (!empty(inl)) out.push({ k: 'p', align: 'center', big: 1, gap: 1, inl }); continue; }
      if (T === 'BLOCKQUOTE') { flush(); const kids = []; blocks(c, kids, depth + 1); if (kids.length) out.push({ k: 'quote', kids }); continue; }
      if (T === 'UL' || T === 'OL') {
        flush(); const items = []; for (const li of c.children) if (li.tagName === 'LI') { const kids = []; blocks(li, kids, depth + 1); if (kids.length) items.push(kids); }
        if (items.length) out.push({ k: 'list', ol: T === 'OL', start: +c.getAttribute('start') || 1, items }); continue;
      }
      if (T === 'PRE') { flush(); const code = c.querySelector('code') || !/\btext\b/.test(C); const txt = c.textContent.replace(/\n$/, ''); if (txt.trim()) out.push({ k: 'pre', code: !!code, lines: txt.replace(/\t/g, '    ').split('\n') }); continue; }
      if (T === 'TABLE') { flush(); rep.tables++; [...c.rows].forEach(r => { const inl = []; [...r.cells].forEach((d, i) => { if (i) inl.push({ t: '  |  ' }); inline(d, d.tagName === 'TH' ? { b: 1 } : {}, inl); }); if (!empty(inl)) out.push({ k: 'p', noindent: 1, inl }); }); continue; }
      if (T === 'IFRAME') { flush(); rep.removed.media++; continue; }
      if (/^(DIV|SECTION|ARTICLE|ASIDE|DETAILS|SUMMARY|MAIN|HEADER|FOOTER|DL|DT|DD)$/.test(T)) { flush(); blocks(c, out, depth); continue; }
      const im = c.querySelectorAll ? [...c.querySelectorAll('img')] : [];
      const tmp = doc.createElement('span'); c.replaceWith(tmp); tmp.appendChild(c); inline(tmp, {}, run); if (im.length) { flush(); im.forEach(x => image(x, null, out)); }
    }
    flush();
  }
  const out = []; blocks(doc.body, out, 0);
  while (out.length && out[out.length - 1].k === 'hr') out.pop();
  while (out.length && out[0].k === 'hr') out.shift();
  return { post, blocks: out, notes };
}

/* ---------- inline content to boxes ---------- */
function clean(s) { return s.replace(/[\u200b\u200c\u2060\ufeff\u00ad]/g, '').normalize('NFC'); }
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
const hasG = (f, c) => Fonts[f].fk.hasGlyphForCodePoint(c);
function pieces(text, font, env) { // split by which font can print each character
  let plain = true; for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) > 126) { plain = false; break; }
  if (plain) return [{ f: font, s: text }];
  const out = []; const add = (f, s) => { const l = out[out.length - 1]; if (l && l.f === f) l.s += s; else out.push({ f, s }); };
  const gs = graphemes ? [...graphemes.segment(text)].map(x => x.segment) : [...text];
  for (const g of gs) {
    const cps = [...g].map(c => c.codePointAt(0)).filter(c => c !== 0xfe0f && c !== 0xfe0e && c !== 0x200d && !(c >= 0x1f3fb && c <= 0x1f3ff));
    if (!cps.length) continue;
    if (cps.every(c => c === 0xa0 || hasG(font, c))) { add(font, cps.map(c => c === 0xa0 ? ' ' : String.fromCodePoint(c)).join('')); continue; }
    if (hasG('r', cps[0]) && cps.every(c => hasG('r', c))) { add('r', String.fromCodePoint(...cps)); continue; }
    if (cps.every(c => hasG('m', c))) { add('m', String.fromCodePoint(...cps)); continue; }
    if (hasG('e', cps[0])) { add('e', String.fromCodePoint(cps[0])); continue; }
    if (env.miss) cps.forEach(c => { const ch = String.fromCodePoint(c); env.miss[ch] = (env.miss[ch] || 0) + 1; }); add(font, '?');
  }
  return out;
}
function toBoxes(inl, size, env, base) {
  base = base || {}; const boxes = []; let cur = null;
  const start = () => cur || (cur = { fr: [], notes: [] });
  const end = kind => { if (cur && cur.fr.length) { cur.end = kind; boxes.push(cur); } else if (kind === 'br') boxes.push({ fr: [], notes: [], end: 'br' }); else if (kind === 'sp' && boxes.length && boxes[boxes.length - 1].end === 'z') boxes[boxes.length - 1].end = 'sp'; cur = null; };
  const push = (text, o) => {
    const b = o.b || base.b, i = o.i ? !base.i : base.i, f = o.m ? 'm' : b && i ? 'bi' : b ? 'b' : i ? 'i' : 'r';
    const small = o.sup || o.sub, sz = (o.m ? .82 : 1) * (small ? .64 : 1) * size;
    for (const p of pieces(text, f, env)) if (p.s) start().fr.push({ f: p.f, s: p.s, z: p.f === 'e' ? sz * .86 : sz, r: o.sup ? size * .33 : o.sub ? -size * .12 : 0 });
  };
  for (const x of inl) {
    if (x.br) { end('br'); continue; }
    if (x.note) { start().fr.push({ f: 'r', s: String(x.note.n), z: size * .64, r: size * .33 }); cur.notes.push(x.note); continue; }
    if (x.ref) { push(String(env.refs[x.ref] || '000'), {}); continue; }
    if (x.url) { x.url.split(/(?<=[\/?&=._#%+-])(?=.)/).forEach((p, k, a) => { push(clean(p), {}); if (k < a.length - 1) end('z'); }); continue; }
    const parts = clean(x.t).split(/([ \t\r\n\u2028\u2029]+)/);
    for (const p of parts) { if (!p) continue; if (/^[ \t\r\n\u2028\u2029]+$/.test(p)) end('sp'); else p.split(/(?<=[\u2014\u2013](?=[^\s,.;:!?”’)])|(?<=[A-Za-z]-)(?=[A-Za-z]))/).forEach((q, k, a) => { push(q, x); if (k < a.length - 1) end('z'); }); }
  }
  end('sp'); return boxes;
}
const fw = fr => { let w = 0; for (const f of fr) w += width(f.f, f.s) * f.z; return w; };
function prep(boxes, max, hyph) { // measure, add hyphenation points, split anything too wide
  const out = [];
  for (const b of boxes) {
    b.w = fw(b.fr);
    if (b.w > max && b.fr.length) {
      let part = { fr: [], notes: [], end: 'z' }, pw = 0;
      for (const f of b.fr) for (const ch of f.s) { const cw = width(f.f, ch) * f.z; if (pw + cw > max && part.fr.length) { part.w = fw(part.fr); out.push(part); part = { fr: [], notes: [], end: 'z' }; pw = 0; } const l = part.fr[part.fr.length - 1]; if (l && l.f === f.f && l.z === f.z && l.r === f.r) l.s += ch; else part.fr.push({ ...f, s: ch }); pw += cw; }
      part.notes = b.notes; part.end = b.end; part.w = fw(part.fr); out.push(part); continue;
    }
    if (hyph) {
      const k = b.fr.findIndex(f => f.f !== 'm' && f.f !== 'e' && !f.r && /[a-z]{6,}/.test(f.s));
      if (k >= 0) {
        const f = b.fr[k], m = f.s.match(/^([^A-Za-z]*)([A-Za-z]?[a-z]{5,})(.*)$/);
        if (m && !/[A-Za-z0-9@/]/.test(m[3])) {
          const syl = hyph(m[2]).split('\u00ad');
          if (syl.length > 1) {
            syl.forEach((s, i) => {
              const last = i === syl.length - 1, fr = [];
              if (i === 0) { fr.push(...b.fr.slice(0, k)); } fr.push({ ...f, s: (i === 0 ? m[1] : '') + s + (last ? m[3] : '') }); if (last) fr.push(...b.fr.slice(k + 1));
              out.push({ fr, notes: last ? b.notes : [], end: last ? b.end : 'hy', w: fw(fr), hw: last ? 0 : width(f.f, '-') * f.z });
            }); continue;
          }
        }
      }
    }
    out.push(b);
  }
  return out;
}
function breakLines(boxes, W, o) { // total-fit line breaking
  const sw = width('r', ' ') * o.size, n = boxes.length, res = [];
  let s0 = 0;
  while (s0 < n) { // each forced-break segment on its own
    let e0 = s0; while (e0 < n - 1 && boxes[e0].end !== 'br') e0++;
    const m = e0 - s0 + 1, best = new Array(m + 1).fill(Infinity), prev = new Array(m + 1).fill(-1), hyEnd = new Array(m + 1).fill(false); best[0] = 0;
    for (let i = 0; i < m; i++) {
      if (best[i] === Infinity) continue;
      let w = 0, sp = 0; const av = W - (i === 0 && s0 === 0 ? o.indent || 0 : 0);
      for (let j = i; j < m; j++) {
        const b = boxes[s0 + j]; w += b.w;
        const last = j === m - 1, hy = b.end === 'hy', nat = w + sp * sw + (hy ? b.hw : 0);
        if (nat - sp * sw * (o.just ? .18 : 0) > av + .01 && j > i) break;
        let c; const slack = av - nat;
        if (last) c = o.bal && slack >= 0 ? 300 * Math.pow(slack / av, 2) : 0;
        else if (slack < 0) c = 60 * Math.pow(-slack / (sp * sw * .18 || 1), 2);
        else if (o.just) { const r = sp ? slack / (sp * sw) : slack / av * 12; c = 90 * r * r + (r > 1.2 ? 400 * (r - 1.2) : 0); }
        else c = 300 * Math.pow(slack / av, 2);
        if (hy) c += 55 + (hyEnd[i] ? 90 : 0) + (j === m - 2 ? 40 : 0);
        c += 8;
        if (best[i] + c < best[j + 1]) { best[j + 1] = best[i] + c; prev[j + 1] = i; hyEnd[j + 1] = hy; }
        if (b.end === 'sp') sp++;
      }
    }
    const cuts = []; for (let k = m; k > 0; k = prev[k]) cuts.unshift([prev[k], k]);
    cuts.forEach(([a, b], ci) => res.push(makeLine(boxes.slice(s0 + a, s0 + b), W, sw, { ...o, first: ci === 0 && s0 === 0, last: ci === cuts.length - 1 })));
    s0 = e0 + 1;
  }
  return res;
}
function makeLine(bs, W, sw, o) {
  const words = []; let cur = null, notes = [];
  bs.forEach((b, i) => {
    if (!cur) words.push(cur = { fr: [] });
    b.fr.forEach(f => { const l = cur.fr[cur.fr.length - 1]; if (l && l.f === f.f && l.z === f.z && l.r === f.r) l.s += f.s; else cur.fr.push({ ...f }); });
    if (i === bs.length - 1 && b.end === 'hy') { const l = cur.fr[cur.fr.length - 1]; l.s += '-'; }
    notes = notes.concat(b.notes); if (b.end === 'sp') cur = null;
  });
  let tot = 0; words.forEach(w => { w.w = fw(w.fr); tot += w.w; });
  const ind = o.first ? o.indent || 0 : 0, av = W - ind, gaps = words.length - 1; let gap = sw;
  const slack = av - tot - gaps * sw;
  if (gaps > 0 && ((o.just && !o.last && slack < sw * 3.2 * gaps) || slack < 0)) gap = (av - tot) / gaps;
  let x = ind; if (o.align === 'center') x = Math.max(0, (W - tot - gaps * gap) / 2);
  const runs = []; for (const w of words) { for (const f of w.fr) { runs.push({ f: f.f, s: f.s, z: f.z, r: f.r, x }); x += width(f.f, f.s) * f.z; } x += gap; }
  return { runs, notes, over: x - gap > W + .6 };
}

/* ---------- blocks to a flow of fixed-height items ---------- */
function flowOf(ch, env) {
  const G = env.geo, S = env.opt.size, L = S * 1.36, W0 = G.w, items = [];
  const hy = env.opt.hyph ? env.hyph : null;
  function para(inl, o) {
    const size = o.size || S, lead = o.lead || size * 1.36, W = W0 - (o.left || 0) - (o.right || 0);
    const key = W.toFixed(2) + '|' + (o.indent || 0) + '|' + size, hasRef = inl.some(x => x.ref);
    let c = inl._c; if (!c || c.key !== key || hasRef) {
      const bx = prep(toBoxes(inl, size, env, o.base), W, o.just !== false && o.align !== 'center' ? hy : null);
      c = { key, lines: bx.length ? breakLines(bx, W, { size, indent: o.indent, just: o.just !== false && o.align !== 'center', align: o.align }) : [] };
      Object.defineProperty(inl, '_c', { value: c, configurable: true, enumerable: false });
    }
    const n = c.lines.length;
    c.lines.forEach((l, i) => items.push({ k: 'line', h: lead, size, x: o.left || 0, runs: l.runs, notes: l.notes, bullet: i === 0 ? o.bullet : null, keep: o.keepAll || (n > 1 && (i === 0 || i === n - 2)) || (o.keepLast && i === n - 1) }));
    return n;
  }
  const space = h => items.push({ k: 'sp', h });
  let first = true;
  function walk(bl, left, right, inList) {
    bl.forEach((b, bi) => {
      if (b.k === 'p') {
        if (b.align === 'center' || b.gap) {
          space(L * .5); para(b.inl, { left: left + (b.big ? 22 : 0), right: right + (b.big ? 22 : 0), align: b.align, size: b.big ? S * 1.16 : S, just: b.align !== 'center' && !b.noindent, keepAll: b.big }); space(L * .5); first = true;
        } else if (inList) { if (bi) space(L * .2); para(b.inl, { left, right, bullet: bi === 0 ? inList : null }); }
        else { para(b.inl, { left, right, indent: first || b.noindent ? 0 : S * 1.3 }); first = false; }
      } else if (b.k === 'h') {
        const z = b.lv <= 2 ? S * 1.24 : b.lv === 3 ? S * 1.1 : S; space(L * .95); para(b.inl, { left, right, size: z, lead: z * 1.25, just: false, base: b.lv >= 4 ? { b: 1, i: 1 } : { b: 1 }, keepAll: true }); space(L * .3); items[items.length - 1].keep = true; first = true;
      } else if (b.k === 'quote') { space(L * .5); first = true; const n0 = items.length; walk(b.kids, left + 20, right + 14, false); if (items.length === n0) items.pop(); space(L * .5); first = true; }
      else if (b.k === 'list') { space(L * .3); b.items.forEach((it, i) => { if (i) space(L * .14); walk(it, left + (b.ol ? 20 : 15), right, b.ol ? (b.start + i) + '.' : '\u2022'); }); space(L * .3); first = true; }
      else if (b.k === 'hr') { space(L * .5); items.push({ k: 'orn', h: L, keep: false }); space(L * .5); first = true; }
      else if (b.k === 'pre') {
        space(L * .4); const z = b.code ? S * .78 : S, lead = b.code ? z * 1.4 : L, W = W0 - left - right - 12;
        b.lines.forEach(t => {
          if (!t.trim()) return space(lead); const lead0 = t.match(/^ */)[0].length, f = b.code ? 'm' : 'r', ind = Math.min(lead0 * width(f, ' ') * z, W * .4);
          const bx = prep(toBoxes([{ t: t.trim(), m: b.code ? 1 : 0 }], b.code ? z / .82 : z, env), W - ind, null); breakLines(bx, W - ind, { size: z, just: false }).forEach(l => items.push({ k: 'line', h: lead, size: z, x: left + 12 + ind, runs: l.runs, notes: [] }));
        }); space(L * .4); first = true;
      } else if (b.k === 'img') {
        const im = env.images[b.src];
        if (im && im.ok && env.opt.images) {
          const maxH = G.h * .62, maxW = W0 - left - right; let w = Math.min(maxW, im.w / 150 * IN), h = w * im.h / im.w; if (h > maxH) { h = maxH; w = h * im.w / im.h; }
          const it = { k: 'img', src: b.src, w, ih: h, x: left + (maxW - w) / 2, pad: L * .5, cap: [], h: 0 };
          if (b.cap) { const n0 = items.length; para(b.cap, { left: left + 10, right: right + 10, size: S * .84, just: false, align: 'center' }); it.cap = items.splice(n0); }
          it.notes = it.cap.flatMap(c => c.notes); it.h = h + it.pad * 2 + it.cap.reduce((a, c) => a + c.h, 0) + (it.cap.length ? 4 : 0);
          im.dpi = Math.min(im.dpi || 1e9, im.srcW / (w / IN)); items.push(it);
        } else if (b.cap && env.opt.images) { space(L * .4); para([{ t: 'Picture: ' }, ...b.cap], { left: left + 10, right: right + 10, size: S * .84, just: false, align: 'center' }); space(L * .4); }
        first = true;
      } else if (b.k === 'qr') {
        const q = qrcode(0, 'M'); q.addData(b.href); q.make(); const Q = 58, n0 = items.length;
        if (b.title) para([{ t: b.title, b: 1 }], { left: left + Q + 14, right, size: S * .9, just: false });
        para([{ t: b.label + ': ', i: 1 }, { url: b.url }], { left: left + Q + 14, right, size: S * .9, just: false });
        const ls = items.splice(n0), th = ls.reduce((a, c) => a + c.h, 0), bh = Math.max(Q, th);
        items.push({ k: 'qr', h: bh + L, x: left, Q, m: q, lines: ls, top: L * .5 + (bh - th) / 2, qt: L * .5 + (bh - Q) / 2, notes: [] }); first = true;
      }
    });
  }
  walk(ch.blocks, 0, 0, false);
  while (items.length && items[items.length - 1].k === 'sp') items.pop();
  items.forEach((it, i) => { if (it.k === 'sp' && i && items[i - 1].k === 'sp' && items[i - 1].keep) it.keep = true; }); // a heading never sits alone at the foot of a page
  return items;
}
function noteLines(n, env) {
  if (n._w === env.geo.w) return n._l;
  const z = Math.max(7.5, env.opt.size * .8);
  const bx = prep(toBoxes([{ t: n.n + '.\u00a0' }, ...n.inl], z, env), env.geo.w, null);
  Object.defineProperty(n, '_l', { value: breakLines(bx, env.geo.w, { size: z, just: false }).map(l => ({ runs: l.runs, h: z * 1.28, size: z })), configurable: true });
  Object.defineProperty(n, '_w', { value: env.geo.w, configurable: true }); return n._l;
}

/* ---------- flow to pages ---------- */
function paginate(items, env, sink) {
  const H = env.geo.h, pages = []; let pg, y, foot, footH, queue = [], floats = [];
  const base = (y, h, z) => y + (h - z) / 2 + z * .82;
  const drawRuns = (runs, x, y, h, z) => runs.forEach(r => pg.ops.push({ k: 't', f: r.f, s: r.s, z: r.z, x: x + r.x, y: base(y, h, z) - r.r }));
  const nh = ls => ls.reduce((a, l) => a + l.h, 0);
  const room = extra => H - y - (footH + extra ? footH + extra + 9 : 0);
  function close() {
    if (foot.length) { let fy = H - footH; pg.ops.push({ k: 'rule', x: 0, y: fy - 5, w: 48 }); foot.forEach(l => { drawRuns(l.runs, 0, fy, l.h, l.size); fy += l.h; }); }
  }
  function open(s) {
    pg = { ops: [] }; pages.push(pg); y = s || 0; foot = []; footH = 0;
    if (queue.length) { const q = queue; queue = []; addNotes(q, H * .6); }
    while (floats.length && (y === (s || 0) || floats[0].h <= room(0))) put(floats.shift());
  }
  function addNotes(ls, cap) { for (let i = 0; i < ls.length; i++) { if (footH + ls[i].h > cap) { queue = queue.concat(ls.slice(i)); return; } foot.push(ls[i]); footH += ls[i].h; } }
  const next = () => { close(); open(0); };
  function put(it) {
    if (it.k === 'sp') { if (y > 0) y += it.h; return; }
    if (it.k === 'line') {
      if (it.bullet) { const bw = width('r', it.bullet) * it.size; pg.ops.push({ k: 't', f: 'r', s: it.bullet, z: it.size, x: it.x - 5 - bw, y: base(y, it.h, it.size) }); }
      drawRuns(it.runs, it.x, y, it.h, it.size); y += it.h;
    } else if (it.k === 'orn') { const s = '* * *', z = env.opt.size; pg.ops.push({ k: 't', f: 'r', s, z, x: (env.geo.w - width('r', s) * z) / 2, y: base(y, it.h, z) }); y += it.h; }
    else if (it.k === 'img') { let yy = y + (y > 0 ? it.pad : 0); pg.ops.push({ k: 'img', src: it.src, x: it.x, y: yy, w: it.w, h: it.ih }); yy += it.ih + 4; it.cap.forEach(c => { drawRuns(c.runs, c.x, yy, c.h, c.size); yy += c.h; }); y = yy + it.pad; }
    else if (it.k === 'qr') { pg.ops.push({ k: 'qr', m: it.m, x: it.x, y: y + it.qt, w: it.Q }); let yy = y + it.top; it.lines.forEach(l => { drawRuns(l.runs, l.x, yy, l.h, l.size); yy += l.h; }); y += it.h; }
    if (it.notes && it.notes.length) addNotes(it.notes.flatMap(n => noteLines(n, env)), Math.max(footH, H - y - 9));
  }
  open(sink);
  for (let i = 0; i < items.length;) {
    let j = i; while (j < items.length - 1 && items[j].keep) j++;
    const grp = items.slice(i, j + 1), h = grp.reduce((a, g) => a + (g.k === 'sp' && y === 0 && g === grp[0] ? 0 : g.h), 0);
    const f = nh(grp.flatMap(g => (g.notes || []).flatMap(n => noteLines(n, env))));
    const it = items[i], top = y <= (pages.length === 1 ? sink : 0) + .1;
    if (it.k === 'sp' && grp.length === 1) { if (it.h > room(0)) next(); else put(it); i++; continue; }
    if (h <= room(f) + .01) { grp.forEach(put); i = j + 1; continue; }
    if (it.k === 'img' && !top && room(0) > env.opt.size * 1.36 * 3) { floats.push(it); i++; continue; } // let text fill the gap, picture goes to the next page
    if (!top && y > H * (f > H * .3 ? .5 : .12)) { next(); continue; }
    if (!top && it.h > room(0)) { next(); continue; }
    if (it.h > room(0) && top && it.k === 'line') { next(); continue; }
    put(it); i++; // too big to keep together: place one piece, long notes run over to the next page
  }
  while (floats.length) next();
  while (queue.length) next();
  close(); return pages;
}

/* ---------- the whole book ---------- */
const tick = () => new Promise(r => setTimeout(r));
async function loadImages(srcs, opt, geoIn, onp) {
  const out = {}; let done = 0; const q = [...srcs];
  async function one(src) {
    const cands = [src]; const m = src.match(/https%3A%2F%2F[^?]+$/); if (m) { try { cands.push(decodeURIComponent(m[0])); } catch (e) { } }
    if (/^https:\/\/(substack-post-media|bucketeer)[^/]*\.amazonaws\.com\//.test(src)) cands.unshift('https://substackcdn.com/image/fetch/w_1456,c_limit,f_auto,q_auto:good,fl_progressive:steep/' + encodeURIComponent(src));
    for (const u of cands) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000); const r = await fetch(u, { mode: 'cors', credentials: 'omit', signal: ctl.signal }); if (!r.ok) { clearTimeout(t); continue; }
        const blob = await r.blob(); clearTimeout(t); let bm;
        try { bm = await createImageBitmap(blob); } catch (e) { bm = await new Promise((ok, no) => { const im = new Image(), o = URL.createObjectURL(blob); im.onload = () => ok(im); im.onerror = () => { URL.revokeObjectURL(o); no(new Error('decode')); }; im.src = o; }); }
        const sw = bm.width, sh = bm.height; if (!sw || !sh) continue;
        const k = Math.min(1, geoIn.w * 300 / sw, geoIn.h * 300 / sh), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(bm, 0, 0, w, h);
        if (opt.grey) { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = .299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2]; x.putImageData(d, 0, 0); }
        const jb = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); return { ok: true, w: sw, h: sh, srcW: sw, jpg: new Uint8Array(await jb.arrayBuffer()), canvas: c };
      } catch (e) { }
    }
    return { ok: false };
  }
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const s = q.shift(); out[s] = await one(s); onp(++done, srcs.size); } }));
  return out;
}
function eachImg(bl, f) { bl.forEach(b => { if (b.k === 'img') f(b); if (b.kids) eachImg(b.kids, f); if (b.items) b.items.forEach(i => eachImg(i, f)); }); }

async function makeBook(posts, opt, onp) {
  onp = onp || (() => { });
  await loadFonts(opt.base || '');
  const report = { footnotes: 0, linkNotes: 0, linksDropped: 0, pageRefs: 0, qr: 0, math: 0, tables: 0, missing: {}, removed: { subscribe: 0, buttons: 0, polls: 0, media: 0 }, imgFail: [], lowRes: 0, images: 0 };
  const env = { opt, report, refs: {}, images: {}, slugs: new Set(posts.map(p => p.slug)), ownHost: opt.host || findOwnHost(posts), hyph: null };
  if (opt.hyph) { const h = createHyphenator(hyphenationPatternsEnUs, { hyphenChar: '\u00ad', minWordLength: 6 }); const memo = new Map(); env.hyph = w => { let v = memo.get(w); if (v === undefined) { v = h(w); v = v.split('\u00ad'); while (v.length > 1 && v[0].length < 2) v.splice(0, 2, v[0] + v[1]); while (v.length > 1 && v[v.length - 1].length < 3) v.splice(-2, 2, v[v.length - 2] + v[v.length - 1]); v = v.join('\u00ad'); memo.set(w, v); } return v; }; }
  const chapters = []; for (let i = 0; i < posts.length; i++) { onp('Reading posts', i / posts.length); chapters.push(parsePost(posts[i], env)); if (i % 8 === 0) await tick(); }
  // count characters the fonts cannot print, once, over all the text
  env.miss = report.missing; const scan = v => { if (!v) return; if (Array.isArray(v)) return v.forEach(scan); if (typeof v === 'object') { if (typeof v.t === 'string') pieces(clean(v.t).replace(/\s/g, ' '), 'r', env); if (v.k === 'qr') scan([{ t: v.title }]); if (v.lines) v.lines.forEach(t => pieces(clean(t), 'r', env)); scan(v.inl); scan(v.cap); scan(v.kids); scan(v.items); } };
  chapters.forEach(c => { scan([{ t: c.post.title }, { t: c.post.subtitle }]); scan(c.blocks); c.notes.forEach(n => scan(n.inl)); }); scan([{ t: opt.title }, { t: opt.author }, { t: opt.subtitle || '' }, { t: opt.newsletter || '' }]); env.miss = null;
  const [tw, th] = TRIMS[opt.trim];
  if (opt.images) { const srcs = new Set(); chapters.forEach(c => eachImg(c.blocks, b => srcs.add(b.src))); if (srcs.size) { env.images = await loadImages(srcs, opt, { w: tw - 1.2, h: th * .62 }, (d, n) => onp('Fetching pictures ' + d + ' of ' + n, d / n)); Object.entries(env.images).forEach(([s, v]) => { if (v.ok) report.images++; else report.imgFail.push(s); }); } }
  const S = opt.size, top = .82, bot = .78, out = .55;
  let total = Math.max(24, Math.round(posts.reduce((a, p) => a + p.words, 0) / 330)), book;
  let maxTier = 0, settled = false;
  for (let pass = 0; pass < 8; pass++) {
    const g = Math.max(gutterMin(total), maxTier), inside = g + .3125; env.geo = { w: (tw - inside - out) * IN, h: (th - top - bot) * IN, inside: inside * IN, outside: out * IN, top: top * IN, W: tw * IN, H: th * IN };
    const body = []; const starts = {}; let clash = false;
    for (let i = 0; i < chapters.length; i++) {
      const c = chapters[i]; onp('Setting pages', (i + pass * chapters.length) / (chapters.length * (pass + 1.5))); if (i % 4 === 0) await tick();
      if (opt.recto && body.length % 2) body.push({ ops: [], blank: 1 });
      starts[c.post.slug] = body.length + 1;
      const head = titleOps(c.post, env); const pp = paginate(flowOf(c, env), env, head.h); pp[0].ops.unshift(...head.ops); pp[0].open = 1; pp.forEach(p => { p.title = c.post.title; body.push(p); });
    }
    const front = frontMatter(chapters, starts, env); if (front.length % 2) front.push({ ops: [], blank: 1 });
    front.forEach(p => p.front = 1); const pages = front.concat(body); if (pages.length % 2) pages.push({ ops: [], blank: 1 });
    clash = Object.keys(starts).some(k => env.refs[k] !== starts[k]); env.refs = starts; const newTier = gutterMin(pages.length);
    book = { pages, front: front.length, geo: env.geo, tier: g, starts };
    if (!clash && newTier <= g) { settled = true; break; }
    if (newTier > g || pass > 4) maxTier = Math.max(maxTier, newTier); total = pages.length;
    if (!clash && newTier < g && pass > 4) { settled = true; break; }
  }
  // running heads and page numbers
  const G = book.geo;
  book.pages.forEach((p, i) => {
    p.n = i + 1; p.right = i % 2 === 0; const num = i - book.front + 1; if (p.blank || p.front || num < 1) return;
    const z = S * .82, sN = String(num), wN = width('r', sN) * z;
    if (p.open) { p.ops.push({ k: 't', f: 'r', s: sN, z, x: (G.w - wN) / 2, y: G.h + 26 }); return; }
    let t = p.right ? p.title : opt.title; const ps = s => pieces(clean(s), 'i', env); let run = ps(t), w = () => run.reduce((a, r) => a + width(r.f, r.s) * z, 0);
    while (w() > G.w - 40 && t.length > 8) { t = t.replace(/\s*\S+$|.$/, '').replace(/[\s,:;–—-]+$/, ''); run = ps(t + '\u2026'); }
    let x = p.right ? G.w - 26 - w() : 26; run.forEach(r => { p.ops.push({ k: 't', f: r.f, s: r.s, z, x, y: -20 }); x += width(r.f, r.s) * z; });
    p.ops.push({ k: 't', f: 'r', s: sN, z, x: p.right ? G.w - wN : 0, y: -20 });
  });
  Object.values(env.images).forEach(v => { if (v.ok && v.dpi && v.dpi < 200) report.lowRes++; });
  const n = book.pages.length;
  return Object.assign(book, { images: env.images, report, opt, trim: [tw, th], count: n, settled, gutter: { min: gutterMin(n), used: G.inside / IN }, ownHost: env.ownHost, cover: Object.fromEntries(Object.entries(SPINE).map(([k, v]) => [k, { spine: n * v, w: tw * 2 + n * v + .25, h: th + .25 }])) });
}
function setLines(text, o, env) { const inl = [{ t: text }]; return breakLines(prep(toBoxes(inl, o.size, env, o.base), o.w || env.geo.w, null), o.w || env.geo.w, { size: o.size, just: false, align: o.align, bal: o.align === 'center' }); }
function stack(list, env, y0, x0) { const ops = []; let y = y0; for (const s of list) { if (s.gap) { y += s.gap; continue; } for (const l of setLines(s.t, s, env)) { const h = s.size * (s.lead || 1.2); l.runs.forEach(r => ops.push({ k: 't', f: r.f, s: r.s, z: r.z, x: (x0 || 0) + r.x, y: y + s.size * .95 - r.r })); y += h; } } return { ops, y }; }
function titleOps(p, env) {
  const S = env.opt.size, L = []; if (env.opt.dates && p.date) L.push({ t: p.date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }), size: S * .88, align: 'center', base: { i: 1 } }, { gap: S * .7 });
  L.push({ t: p.title, size: S * 1.9, align: 'center', lead: 1.14 }); if (p.subtitle) L.push({ gap: S * .6 }, { t: p.subtitle, size: S * 1.05, align: 'center', base: { i: 1 }, lead: 1.25 });
  const r = stack(L, env, env.geo.h * .1); return { ops: r.ops, h: Math.min(r.y + S * 2.6, env.geo.h * .75) };
}
function frontMatter(chapters, starts, env) {
  const S = env.opt.size, G = env.geo, pages = [], o = env.opt;
  pages.push({ ops: stack([{ t: o.title, size: S * 2.7, align: 'center', lead: 1.1 }, { gap: S }, ...(o.subtitle ? [{ t: o.subtitle, size: S * 1.3, align: 'center', base: { i: 1 } }] : []), { gap: S * 4 }, { t: o.author, size: S * 1.35, align: 'center' }], env, G.h * .22).ops });
  const z = S * .84, cp = ['Copyright \u00a9 ' + o.year + ' ' + o.author, 'All rights reserved.', ...(o.newsletter ? ['The pieces in this book first appeared in ' + o.newsletter + '.'] : [])].flatMap(t => [{ t, size: z, lead: 1.35 }, { gap: z * .5 }]);
  const m = stack(cp, env, 0); pages.push({ ops: stack(cp, env, G.h - m.y).ops });
  let pg = { ops: [] }, y = G.h * .06; pages.push(pg); pg.ops.push(...stack([{ t: 'Contents', size: S * 1.7, align: 'center' }], env, y).ops); y += S * 4.6;
  for (const c of chapters) {
    const ls = setLines(c.post.title, { size: S, w: G.w - 40 }, env), h = S * 1.32; if (y + ls.length * h > G.h) { pg = { ops: [] }; pages.push(pg); y = 0; }
    ls.forEach((l, i) => {
      l.runs.forEach(r => pg.ops.push({ k: 't', f: r.f, s: r.s, z: r.z, x: r.x + (i ? 12 : 0), y: y + S * .95 }));
      if (i === ls.length - 1) { const s = String(starts[c.post.slug]), w = width('r', s) * S, lr = l.runs[l.runs.length - 1], e = lr ? lr.x + (i ? 12 : 0) + width(lr.f, lr.s) * lr.z : 0; pg.ops.push({ k: 't', f: 'r', s, z: S, x: G.w - w, y: y + S * .95 }); const dw = width('r', '.') * S + 3; for (let x = G.w - w - 8 - dw; x > e + 6; x -= dw) pg.ops.push({ k: 't', f: 'r', s: '.', z: S, x: Math.round(x / dw) * dw, y: y + S * .95 }); }
      y += h;
    }); y += S * .34;
  }
  return pages;
}

/* ---------- output ---------- */
async function toPDF(book, onp, limit) {
  const { PDFDocument, PDFOperator, PDFNumber, PDFHexString, PDFName, rgb } = PDFLib, G = book.geo, doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(book.opt.title); doc.setAuthor(book.opt.author); doc.setCreator('Newsletter to Paperback'); doc.setLanguage('en');
  const pf = {}, im = {}; const op = (n, a) => PDFOperator.of(n, a), num = v => PDFNumber.of(Math.round(v * 1000) / 1000);
  const list = limit ? book.pages.slice(0, limit) : book.pages;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], pg = doc.addPage([G.W, G.H]), ox = p.right ? G.inside : G.outside, Y = y => G.H - G.top - y; if (i % 15 === 0) { onp && onp('Writing PDF', i / list.length); await tick(); }
    const text = p.ops.filter(o => o.k === 't'), ops = [];
    if (text.length) {
      ops.push(op('BT', [])); let last = '';
      for (const o of text) {
        const F = Fonts[o.f]; if (!pf[o.f]) {
          // embed the whole font, and record widths for ligatures too (pdf-lib only records single characters)
          const e = pf[o.f] = await doc.embedFont(F.bytes, { subset: false }), base = e.embedder.glyphCache.access(); e._used = new Map(base.map(g => [g.id, g]));
          e.embedder.glyphCache = { access: () => [...e._used.values()].sort((a, b) => a.id - b.id) };
        }
        const key = pf[o.f];
        if (!pg._k) pg._k = {}; if (!pg._k[o.f]) pg._k[o.f] = pg.node.newFontDictionary(key.name, key.ref);
        const st = o.f + o.z; if (st !== last) { ops.push(op('Tf', [pg._k[o.f], num(o.z)])); last = st; }
        ops.push(op('Tm', [num(1), num(0), num(0), num(1), num(ox + o.x), num(Y(o.y))]));
        const hex = key.encodeText(o.s).asString(), run = F.fk.layout(o.s); const arr = doc.context.obj([]); let buf = '';
        run.glyphs.forEach((g, k) => { if (!key._used.has(g.id)) key._used.set(g.id, g); buf += hex.substr(k * 4, 4); const d = (g.advanceWidth - run.positions[k].xAdvance) * 1000 / F.upm; if (Math.abs(d) > .5) { arr.push(PDFHexString.of(buf)); arr.push(num(d)); buf = ''; } }); if (buf) arr.push(PDFHexString.of(buf));
        ops.push(op('TJ', [arr]));
      }
      ops.push(op('ET', [])); pg.pushOperators(...ops);
    }
    for (const o of p.ops) {
      if (o.k === 'rule') pg.drawLine({ start: { x: ox + o.x, y: Y(o.y) }, end: { x: ox + o.x + o.w, y: Y(o.y) }, thickness: .5, color: rgb(0, 0, 0) });
      else if (o.k === 'img') { if (!im[o.src]) im[o.src] = await doc.embedJpg(book.images[o.src].jpg); pg.drawImage(im[o.src], { x: ox + o.x, y: Y(o.y + o.h), width: o.w, height: o.h }); }
      else if (o.k === 'qr') { const n = o.m.getModuleCount(), c = o.w / n; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (o.m.isDark(r, q)) { let e = q; while (e + 1 < n && o.m.isDark(r, e + 1)) e++; pg.drawRectangle({ x: ox + o.x + q * c, y: Y(o.y + (r + 1) * c), width: (e - q + 1) * c, height: c + .02, color: rgb(0, 0, 0) }); q = e; } }
    }
  }
  onp && onp('Saving', .98); return doc.save();
}
function drawPage(book, i, canvas, scale) {
  const p = book.pages[i], G = book.geo, c = canvas.getContext('2d'); canvas.width = Math.round(G.W * scale); canvas.height = Math.round(G.H * scale); c.setTransform(scale, 0, 0, scale, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, G.W, G.H); if (!p) return;
  const ox = p.right ? G.inside : G.outside; c.translate(ox, G.top); c.fillStyle = '#111'; c.textBaseline = 'alphabetic';
  for (const o of p.ops) {
    if (o.k === 't') { c.font = o.z + 'px "n2p-' + o.f + '"'; c.fillText(o.s, o.x, o.y); }
    else if (o.k === 'rule') c.fillRect(o.x, o.y, o.w, .5);
    else if (o.k === 'img') c.drawImage(book.images[o.src].canvas, o.x, o.y, o.w, o.h);
    else if (o.k === 'qr') { const n = o.m.getModuleCount(), s = o.w / n; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (o.m.isDark(r, q)) c.fillRect(o.x + q * s, o.y + r * s, s + .05, s + .05); }
  }
}
window.N2P = { readExport, makeBook, toPDF, drawPage, gutterMin, TRIMS, parseCSV, slugOf, prettyURL, findOwnHost };
})();
