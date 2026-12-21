(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)').matches;

  function initHeaderAndDrawer() {
    var header = document.querySelector('.site-header');
    var gauge = document.getElementById('scroll-gauge');
    var toggle = document.getElementById('menu-toggle');
    var closeBtn = document.getElementById('drawer-close');
    var nav = document.getElementById('main-nav');
    var backdrop = document.getElementById('nav-backdrop');

    function onScroll() {
      var y = window.scrollY;
      if (header) header.classList.toggle('scrolled', y > 8);
      if (gauge) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
        gauge.style.width = pct.toFixed(1) + '%';
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (!toggle || !nav) return;

    function openDrawer() {
      nav.classList.add('is-open');
      if (backdrop) backdrop.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      var first = nav.querySelector('a, button');
      if (first) first.focus();
    }

    function closeDrawer(returnFocus) {
      nav.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      if (returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () {
      if (nav.classList.contains('is-open')) closeDrawer(true);
      else openDrawer();
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () { closeDrawer(true); });
    }
    if (backdrop) {
      backdrop.addEventListener('click', function () { closeDrawer(true); });
    }
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeDrawer(false);
    });

    document.addEventListener('keydown', function (e) {
      if (!nav.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeDrawer(true);
        return;
      }
      if (e.key === 'Tab') {
        var focusables = Array.prototype.slice.call(nav.querySelectorAll('a, button')).concat([toggle]);
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || focusables.indexOf(document.activeElement) === -1) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || focusables.indexOf(document.activeElement) === -1) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 768 && nav.classList.contains('is-open')) {
        closeDrawer(false);
      }
    });
  }

  function initReveals() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('revealed'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -24px 0px' });

    items.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
        el.classList.add('revealed');
      } else {
        io.observe(el);
      }
    });
  }

  function initStageTilt() {
    if (reducedMotion || !finePointer) return;
    document.querySelectorAll('[data-tilt-stage]').forEach(function (stage) {
      var target = stage.querySelector('[data-tilt-target]');
      if (!target) return;
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        target.style.transform = 'rotateY(' + (x * 10).toFixed(2) + 'deg) rotateX(' + (-y * 7).toFixed(2) + 'deg)';
      });
      stage.addEventListener('pointerleave', function () {
        target.style.transform = '';
      });
    });
  }

  function initHomeStageSwitcher() {
    var rig = document.getElementById('stage-rig');
    if (!rig) return;
    var pills = document.querySelectorAll('[data-stage-pick]');

    function select(name) {
      rig.setAttribute('data-focus', name);
      pills.forEach(function (btn) {
        if (btn.tagName === 'BUTTON' && btn.classList.contains('stage-pill')) {
          btn.setAttribute('aria-pressed', String(btn.getAttribute('data-stage-pick') === name));
        }
      });
    }

    pills.forEach(function (el) {
      el.addEventListener('click', function () {
        select(el.getAttribute('data-stage-pick'));
      });
    });
  }

  function initTouristPhoneSwitcher() {
    var rig = document.getElementById('tg-rig');
    if (!rig) return;
    var pills = document.querySelectorAll('[data-tg-pick]');

    function select(name) {
      rig.setAttribute('data-focus', name);
      pills.forEach(function (btn) {
        if (btn.classList.contains('stage-pill')) {
          btn.setAttribute('aria-pressed', String(btn.getAttribute('data-tg-pick') === name));
        }
      });
    }

    pills.forEach(function (el) {
      el.addEventListener('click', function () {
        select(el.getAttribute('data-tg-pick'));
      });
    });
  }

  function initVoxaKeycaps() {
    var keys = document.querySelectorAll('.keycap-3d[data-key]');
    if (!keys.length) return;
    document.addEventListener('keydown', function (e) {
      keys.forEach(function (k) {
        if (k.getAttribute('data-key') === e.key) k.classList.add('is-pressed');
      });
    });
    document.addEventListener('keyup', function (e) {
      keys.forEach(function (k) {
        if (k.getAttribute('data-key') === e.key) k.classList.remove('is-pressed');
      });
    });
  }

  function initProductCatalogFilter() {
    var grid = document.getElementById('catalog-grid');
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-platform]'));
    var platBtns = document.querySelectorAll('[data-plat]');
    var statusSel = document.getElementById('status-filter');
    var searchInp = document.getElementById('catalog-search');
    var emptyMsg = document.getElementById('catalog-empty');
    var activePlat = 'all';

    function apply() {
      var st = statusSel ? statusSel.value : 'all';
      var q = searchInp ? searchInp.value.trim().toLowerCase() : '';
      var visible = 0;
      cards.forEach(function (card) {
        var plats = (card.getAttribute('data-platform') || '').split(/\s+/);
        var cst = card.getAttribute('data-status') || '';
        var text = (card.getAttribute('data-search') || card.textContent || '').toLowerCase();
        var ok = (activePlat === 'all' || plats.indexOf(activePlat) !== -1)
          && (st === 'all' || cst === st)
          && (!q || text.indexOf(q) !== -1);
        card.hidden = !ok;
        if (ok) visible++;
      });
      if (emptyMsg) emptyMsg.hidden = visible > 0;
    }

    platBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activePlat = btn.getAttribute('data-plat') || 'all';
        platBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        apply();
      });
    });
    if (statusSel) statusSel.addEventListener('change', apply);
    if (searchInp) searchInp.addEventListener('input', apply);
  }

  function initSupportFaq() {
    var list = document.getElementById('faq-list');
    if (!list) return;

    var items = Array.prototype.slice.call(list.querySelectorAll('[data-cat]'));
    var tabs = document.querySelectorAll('[data-faq-tab]');
    var searchInp = document.getElementById('faq-search');
    var emptyMsg = document.getElementById('faq-empty');
    var activeCat = 'voxa';

    function apply() {
      var q = searchInp ? searchInp.value.trim().toLowerCase() : '';
      var visible = 0;
      items.forEach(function (item) {
        var cat = item.getAttribute('data-cat');
        var matchesCat = q ? true : (cat === activeCat);
        var matchesQuery = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
        var show = matchesCat && matchesQuery;
        item.hidden = !show;
        if (show) visible++;
      });
      if (emptyMsg) emptyMsg.hidden = visible > 0;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        activeCat = tab.getAttribute('data-faq-tab') || 'voxa';
        tabs.forEach(function (t) {
          t.setAttribute('aria-selected', String(t === tab));
        });
        if (searchInp && searchInp.value) searchInp.value = '';
        apply();
      });
    });
    if (searchInp) searchInp.addEventListener('input', apply);
    apply();
  }

  function initContactTopics() {
    var btns = document.querySelectorAll('[data-topic]');
    var preview = document.getElementById('subject-preview');
    var mailto = document.getElementById('mailto-btn');
    if (!btns.length || !preview || !mailto) return;

    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var topic = btn.getAttribute('data-topic') || 'General Inquiry';
        btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        var subj = 'ARRIVA: ' + topic;
        preview.textContent = subj;
        mailto.setAttribute('href', 'mailto:sachinbableshwar1828@gmail.com?subject=' + encodeURIComponent(subj));
      });
    });
  }

  function initCopyButtons() {
    document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      var timer = null;
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-copy-target');
        var src = targetId ? document.getElementById(targetId) : null;
        var text = src ? src.textContent.trim() : (btn.getAttribute('data-copy-text') || '');
        if (!text) return;

        var statusId = btn.getAttribute('data-status-target');
        var statusEl = statusId ? document.getElementById(statusId) : null;
        var labelSpan = btn.querySelector('[data-copy-label]');
        var origLabel = labelSpan ? labelSpan.textContent : '';

        function feedback(ok) {
          if (statusEl) statusEl.textContent = ok ? 'Copied to clipboard' : 'Copy failed';
          if (labelSpan) labelSpan.textContent = ok ? 'Copied!' : 'Failed';
          if (timer) clearTimeout(timer);
          timer = setTimeout(function () {
            if (statusEl) statusEl.textContent = '';
            if (labelSpan) labelSpan.textContent = origLabel;
          }, 1800);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { feedback(true); }).catch(fallback);
        } else {
          fallback();
        }

        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
          feedback(ok);
        }
      });
    });
  }

  function initTocHighlight() {
    var toc = document.querySelector('.toc');
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var items = links.map(function (link) {
      var sec = document.getElementById(link.getAttribute('href').slice(1));
      return sec ? { link: link, sec: sec } : null;
    }).filter(Boolean);
    if (!items.length) return;

    function update() {
      var active = items[0];
      if (document.documentElement.scrollHeight - (window.scrollY + window.innerHeight) <= 8) {
        active = items[items.length - 1];
      } else {
        for (var i = 0; i < items.length; i++) {
          if (items[i].sec.getBoundingClientRect().top <= 140) active = items[i];
          else break;
        }
      }
      items.forEach(function (it) { it.link.classList.toggle('is-active', it === active); });
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  function initBackToTop() {
    var btn = document.getElementById('back-to-top');
    if (!btn) return;
    function check() { btn.classList.toggle('is-visible', window.scrollY > 560); }
    window.addEventListener('scroll', check, { passive: true });
    check();
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    initHeaderAndDrawer();
    initReveals();
    initStageTilt();
    initHomeStageSwitcher();
    initTouristPhoneSwitcher();
    initVoxaKeycaps();
    initProductCatalogFilter();
    initSupportFaq();
    initContactTopics();
    initCopyButtons();
    initTocHighlight();
    initBackToTop();
  });
})();
