/* شاشة اختيار اللغة — أول حاجة بتظهر، والاختيار بيتحفظ وبيفتح اللعبة باللغة دي */
(function () {
  'use strict';
  if (window.KZLANG) return;
  var KEY = 'kz.lang';

  function cur() {
    try {
      var v = localStorage.getItem(KEY);
      return (v === 'en' || v === 'ph') ? v : 'ar';
    } catch (e) { return 'ar'; }
  }
  function has() {
    try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
  }
  function set(l) {
    try { localStorage.setItem(KEY, l); } catch (e) {}
    try { location.reload(); } catch (e) {}
  }

  var CSS = ''
    + '.kzl-ov{position:fixed;inset:0;z-index:2147483200;background:#12100E;color:#F5EFE6;'
    + 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;'
    + 'padding:28px 18px calc(28px + env(safe-area-inset-bottom));box-sizing:border-box;direction:rtl}'
    + '.kzl-title{font-size:24px;font-weight:800;color:#F0A21B;text-align:center;line-height:1.6}'
    + '.kzl-sub{font-size:13px;color:#A79C8E;text-align:center;margin-top:-12px}'
    + '.kzl-cards{display:flex;flex-direction:column;gap:14px;width:100%;max-width:420px}'
    + '.kzl-card{display:flex;flex-direction:column;align-items:center;gap:10px;background:#1B1712;'
    + 'border:1px solid #2C251C;border-radius:18px;padding:16px 12px;cursor:pointer;font-family:inherit}'
    + '.kzl-card:active{transform:scale(.99)}'
    + '.kzl-card.on{border-color:#F0A21B;background:#241C12}'
    + '.kzl-flag{width:76px;height:52px;border-radius:8px;overflow:hidden;position:relative;'
    + 'box-shadow:0 3px 10px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.12)}'
    + '.kzl-name{font-size:17px;font-weight:800;color:#F5EFE6}'
    + '.kzl-card.on .kzl-name{color:#F0A21B}'
    + '.kzl-quick{width:100%;max-width:420px;background:transparent;border:1px solid #3A3126;color:#C9BFB2;'
    + 'border-radius:14px;padding:13px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}'
    + '.f-eg{background:linear-gradient(#CE1126 0 33.3%,#F5F1E6 33.3% 66.6%,#12100E 66.6% 100%)}'
    + '.f-eg i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:11px;height:14px;'
    + 'background:#C09300;clip-path:polygon(50% 0,62% 35%,100% 35%,70% 57%,80% 100%,50% 74%,20% 100%,30% 57%,0 35%,38% 35%)}'
    + '.f-us{background:repeating-linear-gradient(#B22234 0 4px,#F5F1E6 4px 8px)}'
    + '.f-us i{position:absolute;left:0;top:0;width:42%;height:54%;background:#3C3B6E;'
    + 'background-image:radial-gradient(circle,#fff 1px,transparent 1.4px);background-size:7px 7px;'
    + 'background-position:2px 2px}'
    + '.f-ph{background:linear-gradient(#0038A8 0 50%,#CE1126 50% 100%)}'
    + '.f-ph i{position:absolute;left:0;top:0;width:0;height:0;border-top:26px solid transparent;'
    + 'border-bottom:26px solid transparent;border-left:34px solid #F5F1E6}';

  function css() {
    if (document.getElementById('kzl-css')) return;
    var st = document.createElement('style');
    st.id = 'kzl-css';
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);
  }

  var LANGS = [
    { id: 'ar', name: 'عربي', cls: 'f-eg' },
    { id: 'en', name: 'English', cls: 'f-us' },
    { id: 'ph', name: 'Filipino', cls: 'f-ph' }
  ];

  function hint() {
    if (!has()) return 'The game will open in this language';
    var l = cur();
    if (l === 'ar') return 'ستُفتح اللعبة بهذه اللغة';
    if (l === 'ph') return 'Bubukas ang laro sa wikang ito';
    return 'The game will open in this language';
  }

  function quickLabel() {
    var l = has() ? cur() : 'en';
    if (l === 'ar') return 'جولة سريعة';
    if (l === 'ph') return 'Mabilis na laro';
    return 'Quick round';
  }

  function open() {
    css();
    if (document.getElementById('kzl-ov')) return;
    var ov = document.createElement('div');
    ov.id = 'kzl-ov';
    ov.className = 'kzl-ov';
    ov.setAttribute('dir', 'rtl');
    ov.innerHTML = '<div class="kzl-title">اختر لغة اللعب<br>Choose your language<br>Pumili ng wika</div>'
      + '<div class="kzl-sub">' + hint() + '</div>'
      + '<div class="kzl-cards">' + LANGS.map(function (l) {
          return '<button class="kzl-card' + (cur() === l.id ? ' on' : '') + '" data-kzl="' + l.id + '">'
            + '<span class="kzl-flag ' + l.cls + '"><i></i></span>'
            + '<span class="kzl-name">' + l.name + '</span></button>';
        }).join('') + '</div>'
      + '<button class="kzl-quick" data-kzlq="1">'
      + '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F0A21B" stroke-width="2" stroke-linejoin="round" style="vertical-align:-2px;margin-inline-end:6px"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>'
      + quickLabel() + '</button>';
    ov.addEventListener('click', function (e) {
      var el = e.target, guard = 0;
      while (el && el !== ov && guard++ < 8) {
        if (el.getAttribute && el.getAttribute('data-kzl')) { set(el.getAttribute('data-kzl')); return; }
        if (el.getAttribute && el.getAttribute('data-kzlq')) {
          try {
            if (!has()) localStorage.setItem(KEY, 'ar');
            localStorage.setItem('kzp_quick', '1');
          } catch (e2) {}
          try { location.reload(); } catch (e3) {}
          return;
        }
        el = el.parentNode;
      }
    });
    document.body.appendChild(ov);
    try { document.body.style.overflow = 'hidden'; } catch (e) {}
  }

  function boot() {
    if (!has()) open();
  }

  window.KZLANG = { open: open, cur: cur, set: set, has: has };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
