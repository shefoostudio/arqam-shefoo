(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var enc = new TextEncoder(), dec = new TextDecoder();
  var KEYSTORE = 'lw-key.v1';
  function b64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function tob64(a) { var s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  async function fetchBlob() {
    var r = await fetch('data.enc.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('load');
    return r.json();
  }
  async function derive(pass, blob) {
    var base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(blob.salt), iterations: blob.iter }, base, 512);
    return new Uint8Array(bits);
  }
  async function open(raw, blob) {
    var ek = await crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-CBC', false, ['decrypt']);
    var mk = await crypto.subtle.importKey('raw', raw.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    var iv = b64(blob.iv), ct = b64(blob.ct), msg = new Uint8Array(iv.length + ct.length);
    msg.set(iv, 0); msg.set(ct, iv.length);
    var ok = await crypto.subtle.verify('HMAC', mk, b64(blob.mac), msg);
    if (!ok) throw new Error('bad');
    var pt = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: iv }, ek, ct);
    return JSON.parse(dec.decode(pt));
  }

  function statHtml(s) { return '<div class="dash-stat"><span class="dash-stat-label">' + esc(s.label) + '</span><strong class="dash-stat-value' + (s.empty ? ' is-empty' : '') + '">' + esc(s.value) + '</strong><span class="dash-stat-note">' + esc(s.note) + '</span></div>'; }
  function platHtml(p) {
    if (p.pending) return '<li class="dash-plat"><span class="dash-plat-name">' + esc(p.name) + '</span><span class="dash-plat-nums dash-plat-pending">لسه</span></li>';
    var n = '<b>' + esc(p.followers) + '</b> متابع';
    if (p.views) n += '<i>·</i><b>' + esc(p.views) + '</b> مشاهدة';
    if (p.videos) n += '<i>·</i><b>' + esc(p.videos) + '</b> فيديو';
    if (p.likes) n += '<i>·</i><b>' + esc(p.likes) + '</b> لايك';
    return '<li class="dash-plat"><span class="dash-plat-name">' + esc(p.name) + (p.handle ? '<span class="dash-plat-handle">' + esc(p.handle) + '</span>' : '') + '</span><span class="dash-plat-nums">' + n + '</span></li>';
  }
  function chHtml(c) { return '<section class="dash-ch"><header class="dash-ch-head"><h3 class="dash-ch-name">' + esc(c.name) + '</h3><span class="dash-ch-tag">' + esc(c.tag) + '</span></header><ul class="dash-plats">' + c.platforms.map(platHtml).join('') + '</ul></section>'; }
  function vidHtml(v) { return '<article class="dash-vid"><div class="dash-vid-top"><span class="dash-time">' + esc(v.time) + '</span><span class="dash-badge">' + esc(v.status) + '</span></div><h4 class="dash-vid-title">' + esc(v.title) + '</h4><p class="dash-vid-meta" style="margin:0">' + esc(v.channel) + '</p></article>'; }
  function grp(l, h, body) { return '<section class="grp"><p class="grp-l">' + esc(l) + '</p><h2 class="grp-h">' + esc(h) + '</h2>' + body + '</section>'; }
  function pend(s) { return String(s).indexOf('قيد الإعداد') >= 0 ? ' is-pending' : ''; }

  function render(d, tab) {
    var tabs = d.workTabs.concat([{ id: 'stats', name: 'الأرقام' }]);
    var cur = tabs.filter(function (t) { return t.id === tab; })[0] || tabs[0];
    var h = '<h1>لوحة شيفو</h1><p class="updated">' + esc(d.updated) + '</p><p class="intro">كل قناة في تابة: فيديوهاتها وجدولها. الأرقام في تابة لوحدها في الآخر.</p><div class="dash-rule"></div>';
    h += '<div class="map-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" class="map-tab' + (t.id === cur.id ? ' is-on' : '') + '" aria-selected="' + (t.id === cur.id) + '" data-t="' + t.id + '">' + esc(t.name) + '</button>'; }).join('') + '</div>';
    if (cur.id === 'stats') {
      var max = Math.max.apply(null, d.topVideos.map(function (v) { return v.value; }));
      h += grp('نظرة سريعة', 'الإجمالي', '<div class="dash-stats">' + d.stats.map(statHtml).join('') + '</div>');
      h += grp('منصات كل قناة', 'القنوات', '<div class="dash-chs">' + d.channels.map(chHtml).join('') + '</div>');
      h += grp('مشاهدات كل فيديو', 'أعلى الفيديوهات', '<ul class="dash-bars">' + d.topVideos.map(function (v) { return '<li class="dash-bar"><div class="dash-bar-head"><span class="dash-bar-title">' + esc(v.title) + '</span><span class="dash-bar-value">' + esc(v.views) + '</span></div><div class="dash-bar-track"><div class="dash-bar-fill" style="width:' + Math.max(6, Math.round(v.value / max * 100)) + '%"></div></div><span class="dash-bar-ch">' + esc(v.channel) + '</span></li>'; }).join('') + '</ul>');
      h += '<p class="dash-hint">' + esc(d.hint) + '</p>';
    } else {
      if (cur.rows && cur.rows.length) h += grp(cur.id === 'blog' ? 'المدونة' : 'مصدر الصوت', cur.id === 'blog' ? 'عالم شيفو' : 'الصوت جاي منين', '<section class="dash-ch"><dl class="map-rows">' + cur.rows.map(function (r) { return '<div class="map-row">' + (r.label ? '<dt class="map-slots">' + esc(r.label) + '</dt>' : '') + '<dd class="map-val' + (r.pending ? ' is-pending' : '') + '"><bdi>' + esc(r.value) + '</bdi></dd></div>'; }).join('') + '</dl></section>');
      var vids = cur.vid ? d.todayVideos.filter(function (v) { return v.channel === cur.vid; }).concat(d.upcomingVideos.filter(function (v) { return v.channel === cur.vid; })) : [];
      if (vids.length) h += grp('الفيديوهات', 'نزل وجاي', '<div class="dash-vids">' + vids.map(vidHtml).join('') + '</div>');
      if (cur.week) h += grp('الجدول', 'الأسبوع يوم بيوم', '<div class="map-week">' + cur.week.map(function (w) { return '<div class="map-day"><strong>' + esc(w.day) + '</strong><span class="map-slots">' + esc(w.slots) + '</span><span class="map-val' + pend(w.content) + '">' + esc(w.content) + '</span></div>'; }).join('') + '</div>');
      if (cur.sections) h += grp('المدونة', 'الأقسام', '<div class="map-week">' + cur.sections.map(function (x) { return '<div class="map-day"><strong>' + esc(x.name) + '</strong><span class="map-val' + pend(x.what) + '">' + esc(x.what) + '</span></div>'; }).join('') + '</div>');
    }
    h += '<button type="button" class="lockbtn" id="lk">قفل</button>';
    var app = $('app'); app.innerHTML = h;
    app.querySelectorAll('.map-tab').forEach(function (b) { b.addEventListener('click', function () { render(d, b.getAttribute('data-t')); window.scrollTo(0, 0); }); });
    $('lk').addEventListener('click', function () { localStorage.removeItem(KEYSTORE); location.reload(); });
  }
  function show(d) { $('lock').classList.add('hide'); $('app').classList.remove('hide'); render(d, 'shefoo'); }

  async function tryStored() {
    var s = localStorage.getItem(KEYSTORE);
    if (!s) return;
    try { var blob = await fetchBlob(); show(await open(b64(s), blob)); } catch (e) { localStorage.removeItem(KEYSTORE); }
  }
  $('f').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var pw = $('pw').value; if (!pw) return;
    $('err').textContent = ''; $('go').disabled = true; $('go').textContent = '...';
    try {
      var blob = await fetchBlob(), raw = await derive(pw, blob), d;
      try { d = await open(raw, blob); } catch (e) { $('err').textContent = 'كلمة السر غلط'; return; }
      if ($('rem').checked) localStorage.setItem(KEYSTORE, tob64(raw));
      $('pw').value = ''; show(d);
    } catch (e) { $('err').textContent = 'مش قادر يحمّل. جرّب تاني.'; }
    finally { $('go').disabled = false; $('go').textContent = 'فتح'; }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  tryStored();
})();
