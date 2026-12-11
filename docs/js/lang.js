/* Cloud Gallery: English / Korean. The page holds both; html[lang] hides one. Choice is kept in localStorage. */
(function () {
  'use strict';
  var root = document.documentElement, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  window.CG_L = function (en, ko) { return root.lang === 'ko' ? ko : en; };       // for text made by script
  $$('img[data-ko-alt]').forEach(function (i) { i.dataset.enAlt = i.alt; });
  $$('[data-ko-aria]').forEach(function (e) { e.dataset.enAria = e.getAttribute('aria-label'); });
  function text(n, l) {                                                            // the words of one language, also for headings that are off screen
    return [].map.call(n.childNodes, function (k) {
      if (k.nodeType === 3) return k.textContent;
      if (k.nodeType !== 1) return '';
      var a = k.getAttribute('lang'); return a && a !== l ? '' : text(k, l);
    }).join('');
  }
  function apply(l) {
    root.lang = l;
    $$('img[data-ko-alt]').forEach(function (i) { i.alt = l === 'ko' ? i.dataset.koAlt : i.dataset.enAlt; });
    $$('[data-ko-aria]').forEach(function (e) { e.setAttribute('aria-label', l === 'ko' ? e.dataset.koAria : e.dataset.enAria); });
    $$('[data-split]').forEach(function (h) { if (h.querySelector('span[lang]')) h.setAttribute('aria-label', text(h, l).replace(/\s+/g, ' ').trim()); });
    $$('#langs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === l ? 'true' : 'false'); });
  }
  $$('#langs button').forEach(function (b) {
    b.onclick = function () {
      var l = b.dataset.lang; if (l === root.lang) return;
      try { localStorage.setItem('cg-lang', l); } catch (e) { /* storage blocked */ }
      apply(l); window.dispatchEvent(new Event('cg-lang'));
    };
  });
  apply(root.lang === 'ko' ? 'ko' : 'en');
})();
