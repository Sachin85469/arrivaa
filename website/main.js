(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)').matches;

  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById('arrivaa-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'arrivaa-toast';
      toast.className = 'arrivaa-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      var dot = document.createElement('span');
      dot.className = 'status-dot dot-available';
      dot.setAttribute('aria-hidden', 'true');
      var txt = document.createElement('span');
      txt.id = 'arrivaa-toast-text';
      toast.appendChild(dot);
      toast.appendChild(txt);
      document.body.appendChild(toast);
    }
    var label = document.getElementById('arrivaa-toast-text');
    if (label) label.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2200);
  }

  function triggerBounce(el, cls) {
    if (!el || reducedMotion) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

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
    if (reducedMotion || !('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach(function (el) {
        el.classList.add('revealed');
      });
      return;
    }

    // Auto-tag below-the-fold tactile elements for staggered 3D scroll flip-in
    var candidateSelectors = [
      '.section-head',
      '.section-head-row',
      '.card-3d',
      '.hardware-shot',
      '.arch-step',
      '.timeline-item',
      '.accordion-item',
      '.steps-list li',
      '.dashed-slot',
      '.release-strip',
      '.chip-list',
      '.footer-col'
    ].join(', ');

    var firstMainBlock = document.querySelector('main > :first-child');
    var groupCounters = new WeakMap();

    document.querySelectorAll(candidateSelectors).forEach(function (el) {
      if (el.closest('.legal-body')) return;
      if (el.closest('.site-header')) return;
      if (firstMainBlock && firstMainBlock.contains(el) && el.getBoundingClientRect().top < window.innerHeight * 0.92) {
        return;
      }
      if (el.getBoundingClientRect().top < window.innerHeight * 0.94) {
        el.classList.add('revealed');
        return;
      }
      el.classList.add('reveal');
      var parent = el.parentElement;
      if (parent) {
        var idx = groupCounters.get(parent) || 0;
        groupCounters.set(parent, idx + 1);
        el.style.setProperty('--reveal-delay', Math.min(idx * 55, 220) + 'ms');
      }
    });

    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

    items.forEach(function (el) {
      if (el.classList.contains('revealed')) return;
      if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
        el.classList.add('revealed');
      } else {
        io.observe(el);
      }
    });
  }

  function initIdleFloatStages() {
    // Handled inside bindSpringTilt() gimbal loop so idle sway & cursor tilt blend smoothly with zero snap
  }

  function initScrollParallax() {
    if (reducedMotion) return;
    var stages = Array.prototype.slice.call(document.querySelectorAll('.stage-3d'));
    if (!stages.length) return;
    var ticking = false;

    function update() {
      ticking = false;
      var vh = window.innerHeight || 800;
      stages.forEach(function (st) {
        var r = st.getBoundingClientRect();
        if (r.bottom < -120 || r.top > vh + 120) return;
        var norm = ((r.top + r.height * 0.5) / vh) - 0.5;
        var shift = Math.max(-12, Math.min(12, norm * -18));
        st.style.setProperty('--grid-shift', shift.toFixed(1) + 'px');
      });
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  function bindSpringTilt(el, opts) {
    var baseRx = opts.baseRx || 0;
    var baseRy = opts.baseRy || 0;
    var baseZ = opts.baseZ || 0;
    var hoverZ = opts.hoverZ || 0;
    var curX = baseRy, curY = baseRx, tgtX = baseRy, tgtY = baseRx;
    var curZ = baseZ, tgtZ = baseZ;
    var curLift = 0, tgtLift = 0;
    var curScale = 1, tgtScale = 1;
    var hoverBlend = 0, raf = 0;
    var maxRx = opts.maxRx;
    var maxRy = opts.maxRy;
    var liftZ = opts.liftZ || 0;
    var perspective = opts.perspective || 0;
    var targetScale = opts.scale || 1;
    var easeIn = opts.easeIn || 0.105;
    var easeOut = opts.easeOut || 0.045;
    var host = opts.host || el;
    var idleFloat = Boolean(opts.idleFloat);
    var phase = opts.phase || 0;
    var hovering = false;

    function frame(now) {
      var ease = hovering ? easeIn : easeOut;
      var blendTarget = hovering ? 1 : 0;
      hoverBlend += (blendTarget - hoverBlend) * (hovering ? 0.095 : 0.04);

      var idleX = 0, idleY = 0, idleLift = 0;
      if (idleFloat) {
        var t = (now || 0) * 0.001 + phase;
        var w = 1 - hoverBlend;
        idleLift = Math.sin(t * 1.15) * 3.5 * w;
        idleX = Math.sin(t * 0.85) * 0.9 * w;
        idleY = Math.cos(t * 0.95) * 0.8 * w;
      }

      curX += (tgtX - curX) * ease;
      curY += (tgtY - curY) * ease;
      curZ += (tgtZ - curZ) * ease;
      curLift += (tgtLift - curLift) * ease;
      curScale += (tgtScale - curScale) * ease;

      var settled = !idleFloat
        && !hovering
        && Math.abs(curX - baseRy) < 0.02
        && Math.abs(curY - baseRx) < 0.02
        && Math.abs(curZ - baseZ) < 0.05
        && Math.abs(curLift) < 0.03
        && Math.abs(curScale - 1) < 0.0005;

      if (settled) {
        el.style.transform = '';
        el.classList.remove('is-tilting');
        raf = 0;
        return;
      }

      var rx = curY + idleY;
      var ry = curX + idleX;
      var ly = curLift + idleLift;
      var parts = [];
      if (perspective) parts.push('perspective(' + perspective + 'px)');
      parts.push('rotateX(' + rx.toFixed(2) + 'deg)');
      parts.push('rotateY(' + ry.toFixed(2) + 'deg)');
      if (Math.abs(curZ) > 0.05) parts.push('translateZ(' + curZ.toFixed(2) + 'px)');
      if (Math.abs(ly) > 0.01) parts.push('translateY(' + (-ly).toFixed(2) + 'px)');
      if (Math.abs(curScale - 1) > 0.0004) parts.push('scale(' + curScale.toFixed(4) + ')');
      el.style.transform = parts.join(' ');
      raf = window.requestAnimationFrame(frame);
    }

    function kick() {
      if (!raf) raf = window.requestAnimationFrame(frame);
    }

    if (idleFloat) kick();

    host.addEventListener('pointerenter', function () {
      if (opts.skipWhen && opts.skipWhen()) return;
      hovering = true;
      tgtZ = baseZ + hoverZ;
      tgtLift = liftZ;
      tgtScale = targetScale;
      el.classList.add('is-tilting');
      kick();
    });

    host.addEventListener('pointermove', function (e) {
      if (opts.skipWhen && opts.skipWhen()) {
        hovering = false;
        tgtX = baseRy;
        tgtY = baseRx;
        tgtZ = baseZ;
        tgtLift = 0;
        tgtScale = 1;
        kick();
        return;
      }
      var r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      var py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      hovering = true;
      el.classList.add('is-tilting');
      tgtX = baseRy + (px - 0.5) * 2 * maxRy;
      tgtY = baseRx - (py - 0.5) * 2 * maxRx;
      tgtZ = baseZ + hoverZ;
      tgtLift = liftZ;
      tgtScale = targetScale;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      kick();
    });

    host.addEventListener('pointerleave', function () {
      hovering = false;
      tgtX = baseRy;
      tgtY = baseRx;
      tgtZ = baseZ;
      tgtLift = 0;
      tgtScale = 1;
      el.classList.remove('is-tilting');
      kick();
    });
  }

  function initStageTilt() {
    if (reducedMotion || !finePointer) return;
    document.querySelectorAll('[data-tilt-stage]').forEach(function (stage, idx) {
      var target = stage.querySelector('[data-tilt-target]');
      if (!target) return;
      var isMainStage = target.id === 'stage-rig';
      var isErr = target.classList.contains('err-hw');
      bindSpringTilt(target, {
        host: stage,
        perspective: 0,
        baseRx: isErr ? 4 : 0,
        baseRy: isErr ? -6 : 0,
        maxRx: isMainStage ? 5 : 6,
        maxRy: isMainStage ? 6.5 : 7.5,
        baseZ: isMainStage ? 28 : 0,
        hoverZ: isMainStage ? 54 : 46,
        liftZ: 0,
        scale: 1.03,
        easeIn: 0.10,
        easeOut: 0.042,
        idleFloat: true,
        phase: idx * 1.3
      });
    });
  }

  function initUniversal3DTilt() {
    if (reducedMotion || !finePointer) return;
    var selectors = [
      '.card-3d',
      '.hardware-shot',
      '.arch-step',
      '.dashed-slot',
      '.release-strip',
      '.steps-list li',
      '.profile-plate-well',
      '.callout',
      '.tg-mini-tile',
      '.accordion-item'
    ].join(', ');

    document.querySelectorAll(selectors).forEach(function (el) {
      if (el.closest('[data-tilt-stage]')) return;
      if (el.closest('.legal-body')) return;
      if (el.classList.contains('toc')) return;
      el.classList.add('tilt-3d');

      var isAccordion = el.classList.contains('accordion-item');
      var isCompact = el.classList.contains('arch-step') || el.classList.contains('tg-mini-tile') || el.classList.contains('profile-plate-well');

      bindSpringTilt(el, {
        perspective: 950,
        maxRx: isCompact ? 8 : 5.5,
        maxRy: isCompact ? 9 : 6.5,
        baseZ: 0,
        hoverZ: isCompact ? 16 : 12,
        liftZ: 4,
        scale: isCompact ? 1.02 : 1.012,
        easeIn: 0.105,
        easeOut: 0.048,
        skipWhen: function () {
          if (isAccordion && el.hasAttribute('open')) return true;
          return el.getBoundingClientRect().height > 540;
        }
      });
    });
  }

  function init3DButtonsAndRipples() {
    var controls = document.querySelectorAll('.btn, .stage-pill, .filter-pill, .topic-btn, .keycap-3d, .menu-toggle, .drawer-close, .back-to-top');
    var navLinks = document.querySelectorAll('.main-nav a');

    controls.forEach(function (btn) {
      if (!reducedMotion && finePointer) {
        btn.addEventListener('pointerenter', function () {
          btn.style.transition = 'transform 120ms ease-out, background-color 240ms ease, border-bottom-width 90ms ease-out, box-shadow 240ms ease';
        });
        btn.addEventListener('pointermove', function (e) {
          var r = btn.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          var py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
          var rx = -(py - 0.5) * 7;
          var ry = (px - 0.5) * 8;
          var tx = (px - 0.5) * 2.8;
          var ty = (py - 0.5) * 2 - 1.8;
          btn.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
          btn.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          btn.style.transform = 'perspective(500px) translate3d(' + tx.toFixed(1) + 'px, ' + ty.toFixed(1) + 'px, 0) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg)';
        });

        btn.addEventListener('pointerleave', function () {
          btn.style.transition = 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), background-color 240ms ease, border-bottom-width 140ms ease-out, box-shadow 240ms ease';
          btn.style.transform = '';
          btn.classList.remove('is-pressing');
        });
      }

      btn.addEventListener('pointerdown', function (e) {
        btn.classList.add('is-pressing');
        if (reducedMotion) return;
        var r = btn.getBoundingClientRect();
        var ring = document.createElement('span');
        ring.className = 'tap-ring';
        ring.style.left = (e.clientX - r.left) + 'px';
        ring.style.top = (e.clientY - r.top) + 'px';
        btn.appendChild(ring);
        setTimeout(function () {
          if (ring.parentNode) ring.parentNode.removeChild(ring);
        }, 560);
      });

      ['pointerup', 'pointercancel', 'blur'].forEach(function (evt) {
        btn.addEventListener(evt, function () {
          btn.classList.remove('is-pressing');
        });
      });
    });

    navLinks.forEach(function (a) {
      a.addEventListener('pointerdown', function () {
        a.classList.add('is-pressing');
      });
      ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (evt) {
        a.addEventListener(evt, function () {
          a.classList.remove('is-pressing');
        });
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
    var allKeycaps = document.querySelectorAll('.keycap-3d');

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

    allKeycaps.forEach(function (cap) {
      cap.addEventListener('click', function () {
        cap.classList.add('is-pressed');
        setTimeout(function () { cap.classList.remove('is-pressed'); }, 220);
        showToast('Shortcut: ' + cap.textContent.trim());
      });
    });
  }

  function initTeamFilter() {
    var grid = document.getElementById('team-grid');
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-projects]'));
    var btns = document.querySelectorAll('[data-team-proj]');
    var note = document.getElementById('team-filter-note');
    var notes = {
      'all': 'Showing all 5 studio members. Filter by project to see each build\'s assigned contributors.',
      'tourist-guide': 'Showing the 3 assigned contributors for Tourist Guide: Sachin Bableshwar, Srushti Bagad & Atharva Jaju.',
      'voxa': 'Showing the 2 assigned contributors for Voxa: Sachin Bableshwar & Srushti Bagad.',
      'nexus': 'Showing the 2 assigned contributors for NEXUS: Sachin Bableshwar & Srushti Bagad.',
      'orvix': 'Showing the 2 assigned contributors for ORVIX: Sachin Bableshwar & Srushti Bagad.'
    };

    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var proj = btn.getAttribute('data-team-proj') || 'all';
        btns.forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        cards.forEach(function (card) {
          var list = (card.getAttribute('data-projects') || '').split(/\s+/);
          var show = proj === 'all' || list.indexOf(proj) !== -1;
          card.hidden = !show;
          if (show) triggerBounce(card, 'is-filtering-in');
        });
        if (note && notes[proj]) note.textContent = notes[proj];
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

    function apply(animate) {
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
        if (ok) {
          if (animate) triggerBounce(card, 'is-filtering-in');
          visible++;
        }
      });
      if (emptyMsg) emptyMsg.hidden = visible > 0;
    }

    platBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activePlat = btn.getAttribute('data-plat') || 'all';
        platBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        apply(true);
      });
    });
    if (statusSel) statusSel.addEventListener('change', function () { apply(true); });
    if (searchInp) searchInp.addEventListener('input', function () { apply(false); });
  }

  function initSupportFaq() {
    var list = document.getElementById('faq-list');
    if (!list) return;

    var items = Array.prototype.slice.call(list.querySelectorAll('[data-cat]'));
    var tabs = document.querySelectorAll('[data-faq-tab]');
    var searchInp = document.getElementById('faq-search');
    var emptyMsg = document.getElementById('faq-empty');
    var activeCat = 'voxa';

    function apply(animate) {
      var q = searchInp ? searchInp.value.trim().toLowerCase() : '';
      var visible = 0;
      items.forEach(function (item) {
        var cat = item.getAttribute('data-cat');
        var matchesCat = q ? true : (cat === activeCat);
        var matchesQuery = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
        var show = matchesCat && matchesQuery;
        item.hidden = !show;
        if (show) {
          if (animate) triggerBounce(item, 'is-filtering-in');
          visible++;
        }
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
        apply(true);
      });
    });
    if (searchInp) searchInp.addEventListener('input', function () { apply(false); });
    apply(false);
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
        var subj = 'ARRIVAA: ' + topic;
        preview.textContent = subj;
        triggerBounce(preview, 'is-bouncing');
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
          triggerBounce(btn, 'is-bouncing');
          showToast(ok ? 'Copied to clipboard' : 'Could not copy automatically');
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
    initIdleFloatStages();
    initScrollParallax();
    initStageTilt();
    initUniversal3DTilt();
    init3DButtonsAndRipples();
    initHomeStageSwitcher();
    initTouristPhoneSwitcher();
    initVoxaKeycaps();
    initProductCatalogFilter();
    initTeamFilter();
    initSupportFaq();
    initContactTopics();
    initCopyButtons();
    initTocHighlight();
    initBackToTop();
  });
})();
