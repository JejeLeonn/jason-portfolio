/* ==========================================================================
   Jason Leonard Gunawan — Portfolio Interactions & Keynote Motion Engine
   Zero-dependency vanilla JS inspired by VENRO's 120 BPM motion engine:
   1. Unified rAF ticker & Apple-style spring physics (prefers-reduced-motion aware)
   2. Adaptive light/dark navbar polarity, active section highlight & mobile menu
   3. Presentation Deck navigation (#deck-progress, #deck-nav, dots, prev/next, ← →)
   4. Smooth brand-eased anchor scrolling & scroll reveal
   5. Hero parallax, Jakarta clock and animation visibility
   6. Case study metric counters and interactive tool map
   7. Segmented work filter with spring sliding underline
   8. Interactive 5-stage Process keynote switcher (hover, click, keyboard, auto-play)
   9. Case-study detail drawer/modal (triggers, backdrop, Esc, anchor scroll, focus trap)
  10. Subtle magnetic hover on [data-magnetic] buttons (pointer-fine only)
  11. VENRO Construction Mode (G key + nav toggle + live bounding-box inspector)
  12. Copy-to-clipboard contact actions with VENRO floating toast pill
   ========================================================================== */
(() => {
  'use strict';

  const docEl = document.documentElement;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');

  let reducedMotion = mqReduce.matches;
  let finePointer = mqFine.matches;

  const syncEnv = () => {
    docEl.classList.toggle('reduced-motion', reducedMotion);
    docEl.classList.toggle('fine-pointer', finePointer);
  };
  syncEnv();

  const onReduceChange = (e) => {
    reducedMotion = e.matches;
    syncEnv();
  };
  const onFineChange = (e) => {
    finePointer = e.matches;
    syncEnv();
  };
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
  if (mqFine.addEventListener) mqFine.addEventListener('change', onFineChange);

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* ------------------------------------------------------------------------
     0. Unified rAF Ticker & Spring Physics (120 BPM / Apple fluid response)
     ------------------------------------------------------------------------ */
  const BEAT = 500;
  const SIXTEENTH = 125;
  const tasks = [];
  let rafId = 0;
  let lastFrameTime = 0;

  function tickFrame(now) {
    const dt = lastFrameTime ? Math.min(64, now - lastFrameTime) : 16.67;
    lastFrameTime = now;
    const snapshot = tasks.slice();
    for (let i = 0; i < snapshot.length; i++) {
      const fn = snapshot[i];
      let keep = false;
      try {
        keep = fn(now, dt);
      } catch (err) {
        console.error(err);
      }
      if (keep === false) {
        const idx = tasks.indexOf(fn);
        if (idx > -1) tasks.splice(idx, 1);
      }
    }
    if (tasks.length) {
      rafId = requestAnimationFrame(tickFrame);
    } else {
      rafId = 0;
      lastFrameTime = 0;
    }
  }

  const ticker = {
    add(fn) {
      if (tasks.indexOf(fn) < 0) tasks.push(fn);
      if (!rafId) rafId = requestAnimationFrame(tickFrame);
      return fn;
    },
    remove(fn) {
      const i = tasks.indexOf(fn);
      if (i > -1) tasks.splice(i, 1);
    }
  };

  class Spring {
    constructor({
      value = 0,
      response = 0.36,
      damping = 0.84,
      precision = 0.05,
      onUpdate = null,
      onRest = null
    } = {}) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.precision = precision;
      this.onUpdate = onUpdate;
      this.onRest = onRest;
      this.running = false;
      const w = (2 * Math.PI) / Math.max(0.016, response);
      this.k = w * w;
      this.c = 2 * damping * w;
      this._step = (_t, dt) => this.step(dt / 1000);
    }

    set(target) {
      this.target = target;
      if (reducedMotion) {
        this.jump(target);
        return;
      }
      if (!this.running) {
        this.running = true;
        ticker.add(this._step);
      }
    }

    jump(v) {
      this.value = v;
      this.target = v;
      this.velocity = 0;
      if (this.running) {
        this.running = false;
        ticker.remove(this._step);
      }
      if (this.onUpdate) this.onUpdate(v);
      if (this.onRest) this.onRest(this);
    }

    step(dt) {
      const substeps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / substeps;
      for (let i = 0; i < substeps; i++) {
        const force = -this.k * (this.value - this.target) - this.c * this.velocity;
        this.velocity += force * h;
        this.value += this.velocity * h;
      }
      const atRest =
        Math.abs(this.velocity) < this.precision * 12 &&
        Math.abs(this.value - this.target) < this.precision;
      if (atRest) {
        this.value = this.target;
        this.velocity = 0;
        this.running = false;
      }
      if (this.onUpdate) this.onUpdate(this.value);
      if (atRest && this.onRest) this.onRest(this);
      return !atRest;
    }
  }

  /* ------------------------------------------------------------------------
     Toast Helper (VENRO Floating Pill)
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(message, duration = 2200) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-show');
    }, duration);
  }

  /* ------------------------------------------------------------------------
     1. Adaptive Light/Dark Navbar Polarity, Active Section & Mobile Menu
     ------------------------------------------------------------------------ */
  const nav = document.getElementById('nav');
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const themedSections = [...document.querySelectorAll('section[data-theme]')];
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  let navQueued = false;

  const menuBtn = document.getElementById('nav-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  let menuOpen = false;
  let menuCloseTimer = null;

  /* ------------------------------------------------------------------------
     Presentation Deck State (#deck-progress & #deck-nav)
     ------------------------------------------------------------------------ */
  const deckProgress = document.getElementById('deck-progress');
  const deckProgressBar =
    deckProgress?.querySelector('.deck-progress-bar, #deck-progress-bar') || null;
  const deckNav = document.getElementById('deck-nav');
  const deckCurrentEl = deckNav?.querySelector('#deck-current') || null;
  const deckLabelEl = deckNav?.querySelector('#deck-label, [data-deck-label]') || null;
  const deckIndicatorEl = deckNav?.querySelector('#deck-indicator, .deck-indicator') || null;
  const deckPrevBtn = deckNav?.querySelector('[data-deck-prev]');
  const deckNextBtn = deckNav?.querySelector('[data-deck-next]');
  const deckDots = deckNav
    ? [...deckNav.querySelectorAll('.deck-dot, [data-deck-dot], [data-slide-to]')]
    : [];

  const slideSections = (() => {
    const explicit = [...document.querySelectorAll('section[data-slide]')];
    return explicit.length ? explicit : themedSections;
  })();

  const defaultSlideLabels = ['HERO', 'WORK', 'PROCESS', 'CAPABILITIES', 'CONTACT'];
  let activeSlideIdx = 0;

  function getSlideLabel(sec, idx) {
    const raw =
      sec?.dataset.slideName ||
      sec?.dataset.slideLabel ||
      sec?.getAttribute('aria-label') ||
      defaultSlideLabels[idx] ||
      sec?.id ||
      `SLIDE ${idx + 1}`;
    return raw.toUpperCase();
  }

  function updateDeckUI(slideIdx) {
    activeSlideIdx = clamp(slideIdx, 0, Math.max(0, slideSections.length - 1));
    const total = slideSections.length;
    const sec = slideSections[activeSlideIdx];

    if (total > 0) {
      const curStr = String(activeSlideIdx + 1).padStart(2, '0');
      const totStr = String(total).padStart(2, '0');
      const name = getSlideLabel(sec, activeSlideIdx);

      if (deckCurrentEl && deckLabelEl) {
        deckCurrentEl.textContent = `${curStr} / ${totStr}`;
        deckLabelEl.textContent = name;
      } else if (deckLabelEl) {
        deckLabelEl.textContent = `${curStr} / ${totStr} · ${name}`;
      } else if (deckIndicatorEl) {
        deckIndicatorEl.textContent = `${curStr} / ${totStr} · ${name}`;
      }
    }

    deckDots.forEach((dot, i) => {
      const rawIdx = dot.dataset.slideTo ?? dot.dataset.slide;
      const dotSlide = rawIdx != null ? Number(rawIdx) : i;
      const isCurrent = dotSlide === activeSlideIdx;
      dot.classList.toggle('is-active', isCurrent);
      if (isCurrent) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });

    if (deckPrevBtn) deckPrevBtn.disabled = activeSlideIdx <= 0;
    if (deckNextBtn) deckNextBtn.disabled = activeSlideIdx >= total - 1;

    if (deckNav && sec) {
      deckNav.setAttribute('data-theme', sec.dataset.theme || 'light');
    }
  }

  function updateScrollMetrics() {
    navQueued = false;

    const y = window.scrollY;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    const progress = clamp(y / maxScroll, 0, 1);

    if (deckProgress) {
      deckProgress.style.setProperty('--progress', progress.toFixed(4));
      deckProgress.style.setProperty('--deck-progress', progress.toFixed(4));
      if (deckProgressBar) {
        deckProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    }

    // Active slide detection (probe at 36% of viewport height; bottom-of-page snaps to last)
    if (slideSections.length) {
      let detectedIdx = activeSlideIdx;
      if (y + window.innerHeight >= docEl.scrollHeight - 24) {
        detectedIdx = slideSections.length - 1;
      } else {
        const slideProbe = window.innerHeight * 0.36;
        for (let i = 0; i < slideSections.length; i++) {
          const r = slideSections[i].getBoundingClientRect();
          if (r.top <= slideProbe && r.bottom > slideProbe) {
            detectedIdx = i;
            break;
          }
        }
      }
      updateDeckUI(detectedIdx);
    }

    if (!nav) return;

    nav.classList.toggle('is-scrolled', y > 12);

    const probe = 34;
    let theme = 'light';
    let currentSection = null;

    for (let i = 0; i < themedSections.length; i++) {
      const sec = themedSections[i];
      const rect = sec.getBoundingClientRect();
      if (rect.top <= probe && rect.bottom > probe) {
        currentSection = sec;
        theme = sec.dataset.theme || 'light';
        break;
      }
    }

    if (y >= maxScroll - 2) currentSection = themedSections.at(-1);
    if (menuOpen) theme = 'dark';

    const isDark = theme === 'dark';
    nav.classList.toggle('is-dark', isDark);
    nav.setAttribute('data-theme', theme);
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#090B10' : '#F7F7F4');

    const activeId = currentSection && currentSection.id ? `#${currentSection.id}` : '';
    navLinks.forEach((link) => {
      const match = Boolean(activeId && link.getAttribute('href') === activeId);
      link.classList.toggle('is-current', match);
      if (match) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function queueScrollUpdate() {
    if (!navQueued) {
      navQueued = true;
      requestAnimationFrame(updateScrollMetrics);
    }
  }

  window.addEventListener('scroll', queueScrollUpdate, { passive: true });
  window.addEventListener('resize', queueScrollUpdate, { passive: true });
  updateScrollMetrics();

  function setMobileMenu(open) {
    if (!menuBtn || !mobileMenu) return;
    menuOpen = Boolean(open);
    clearTimeout(menuCloseTimer);
    menuBtn.setAttribute('aria-expanded', String(menuOpen));
    docEl.classList.toggle('menu-open', menuOpen);

    if (menuOpen) {
      mobileMenu.hidden = false;
      requestAnimationFrame(() => {
        mobileMenu.classList.add('is-open');
      });
      const firstLink = mobileMenu.querySelector('a, button');
      if (firstLink) firstLink.focus({ preventScroll: true });
    } else {
      mobileMenu.classList.remove('is-open');
      const finish = () => {
        if (!menuOpen) mobileMenu.hidden = true;
      };
      if (reducedMotion) finish();
      else menuCloseTimer = setTimeout(finish, 260);
    }
    updateScrollMetrics();
  }

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => setMobileMenu(!menuOpen));
    mobileMenu.addEventListener('click', (e) => {
      if (e.target.closest('a, [data-menu-close]')) {
        setMobileMenu(false);
      }
    });
    window.addEventListener(
      'resize',
      () => {
        if (menuOpen && window.innerWidth > 860) setMobileMenu(false);
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     Smooth Anchor & Slide Scrolling (120 BPM quantized, reduced-motion safe)
     ------------------------------------------------------------------------ */
  let activeScrollStop = null;

  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function smoothScrollTo(targetEl) {
    if (!targetEl) return;
    if (activeScrollStop) activeScrollStop();

    const navH = targetEl.matches("main > section") ? 0 : nav.offsetHeight;
    const isTop = targetEl.id === 'top' || targetEl === slideSections[0];
    const destY = isTop
      ? 0
      : Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - navH + 2);
    const startY = window.scrollY;
    const dist = destY - startY;

    if (reducedMotion || Math.abs(dist) < 2) {
      window.scrollTo(0, destY);
      return;
    }

    const rawDur = clamp(Math.abs(dist) * 0.36, BEAT * 0.75, BEAT * 1.75);
    const dur = Math.round(rawDur / SIXTEENTH) * SIXTEENTH;
    let startTime = null;
    let cancelled = false;

    const cancel = () => {
      cancelled = true;
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      activeScrollStop = null;
    };
    activeScrollStop = cancel;
    window.addEventListener('wheel', cancel, { passive: true, once: true });
    window.addEventListener('touchstart', cancel, { passive: true, once: true });

    ticker.add((now) => {
      if (cancelled) return false;
      if (startTime === null) startTime = now;
      const p = clamp((now - startTime) / dur, 0, 1);
      window.scrollTo(0, startY + dist * easeInOutQuart(p));
      if (p >= 1) {
        cancel();
        return false;
      }
      return true;
    });
  }

  function goToSlide(index) {
    if (!slideSections.length) return;
    const nextIdx = clamp(index, 0, slideSections.length - 1);
    const targetSec = slideSections[nextIdx];
    if (!targetSec) return;
    updateDeckUI(nextIdx);
    smoothScrollTo(targetSec);
    if (targetSec.id && history.replaceState) {
      history.replaceState(null, '', `#${targetSec.id}`);
    }
  }

  if (deckNav) {
    deckPrevBtn?.addEventListener('click', () => goToSlide(activeSlideIdx - 1));
    deckNextBtn?.addEventListener('click', () => goToSlide(activeSlideIdx + 1));
    deckDots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const rawIdx = dot.dataset.slideTo ?? dot.dataset.slide;
        if (rawIdx != null) {
          goToSlide(Number(rawIdx));
        } else if (dot.dataset.slideTarget || dot.dataset.deckTarget) {
          const targetId = (dot.dataset.slideTarget || dot.dataset.deckTarget).replace(/^#/, '');
          const targetEl = document.getElementById(targetId);
          const idx = slideSections.indexOf(targetEl);
          if (idx >= 0) goToSlide(idx);
          else if (targetEl) smoothScrollTo(targetEl);
        } else {
          goToSlide(i);
        }
      });
    });
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-no-smooth') || e.defaultPrevented) return;
    const href = link.getAttribute('href');
    if (!href || href.length < 2) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    e.preventDefault();
    smoothScrollTo(target);
    if (history.replaceState) history.replaceState(null, '', href);
  });

  /* ------------------------------------------------------------------------
     Scroll Reveal ([data-reveal])
     ------------------------------------------------------------------------ */
  const revealEls = [...document.querySelectorAll('[data-reveal]')];
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else if (revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -24px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  // Cover graphics and local time
  const clock = document.getElementById('local-time');
  const jakarta = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit'
  });
  function showLocalTime() {
    clock.textContent = jakarta.format(new Date()) + ' WIB';
    setTimeout(showLocalTime, 60000 - Date.now() % 60000);
  }
  showLocalTime();

  /* ------------------------------------------------------------------------
     3. Hero Geometric SVG Motion Backdrop Parallax (Pointer-Fine & Motion-Safe)
     ------------------------------------------------------------------------ */
  const heroSection = document.querySelector('.hero');
  const heroBg = document.querySelector('.hero-motion-bg');

  if (heroSection && heroBg) {
    const pxSpring = new Spring({ response: 0.55, damping: 0.9, precision: 0.05 });
    const pySpring = new Spring({ response: 0.55, damping: 0.9, precision: 0.05 });
    let scrollOffset = 0;

    const renderHeroBg = () => {
      if (reducedMotion) {
        heroBg.style.transform = '';
        return;
      }
      const x = pxSpring.value;
      const y = pySpring.value + scrollOffset;
      heroBg.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      heroBg.style.setProperty('--px', `${x.toFixed(2)}px`);
      heroBg.style.setProperty('--py', `${y.toFixed(2)}px`);
    };
    pxSpring.onUpdate = renderHeroBg;
    pySpring.onUpdate = renderHeroBg;

    if (finePointer) {
      heroSection.addEventListener(
        'pointermove',
        (e) => {
          if (!finePointer || reducedMotion || e.pointerType === 'touch') return;
          const r = heroSection.getBoundingClientRect();
          const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
          const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
          pxSpring.set(nx * -22);
          pySpring.set(ny * -16);
        },
        { passive: true }
      );
      heroSection.addEventListener('pointerleave', () => {
        pxSpring.set(0);
        pySpring.set(0);
      });
    }

    let heroScrollQueued = false;
    window.addEventListener(
      'scroll',
      () => {
        if (reducedMotion || heroScrollQueued) return;
        heroScrollQueued = true;
        requestAnimationFrame(() => {
          heroScrollQueued = false;
          const h = heroSection.offsetHeight || window.innerHeight;
          const y = clamp(window.scrollY, 0, h);
          scrollOffset = y * 0.14;
          renderHeroBg();
        });
      },
      { passive: true }
    );
  }

  // Stop decorative motion outside the viewport.
  if ('IntersectionObserver' in window) {
    const motionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('offscreen', !entry.isIntersecting));
    });
    document.querySelectorAll('.hero, .spec-stage').forEach(el => motionObserver.observe(el));
  }

  /* ------------------------------------------------------------------------
     2. Animated KPI Count-Up ([data-count-to])
     Supports both `data-count-to="980+"` / `"3.5×"` and separate prefix/suffix
     ------------------------------------------------------------------------ */
  const countEls = [...document.querySelectorAll('[data-count-to]')];

  function parseCountSpec(el) {
    const raw = (el.getAttribute('data-count-to') || '').trim();
    const match = raw.match(/^([^0-9.-]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
    if (!match) return null;
    const prefix = el.getAttribute('data-count-prefix') ?? match[1] ?? '';
    const numStr = match[2];
    const suffix = el.getAttribute('data-count-suffix') ?? match[3] ?? '';
    const target = parseFloat(numStr);
    const explicitDecimals = el.getAttribute('data-count-decimals');
    const decimals =
      explicitDecimals != null
        ? parseInt(explicitDecimals, 10) || 0
        : numStr.includes('.')
          ? numStr.split('.')[1].length
          : 0;
    return { prefix, target, decimals, suffix };
  }

  function formatCount(spec, val) {
    const num =
      spec.decimals > 0
        ? val.toFixed(spec.decimals)
        : Math.round(val).toLocaleString('en-US');
    return `${spec.prefix}${num}${spec.suffix}`;
  }

  function runCountUp(el) {
    if (el.__counted) return;
    el.__counted = true;
    const spec = parseCountSpec(el);
    if (!spec) return;

    if (reducedMotion) {
      el.textContent = formatCount(spec, spec.target);
      return;
    }

    const duration = el.closest('#case-drawer') ? 420 : 700;
    let startTime = null;
    ticker.add((now) => {
      if (startTime === null) startTime = now;
      const p = reducedMotion ? 1 : clamp((now - startTime) / duration, 0, 1);
      const eased = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = formatCount(spec, spec.target * eased);
      return p < 1;
    });
  }

  let countersStarted = false;
  function startCounters() {
    if (countersStarted) return;
    countersStarted = true;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      countEls.forEach(runCountUp);
    } else {
      const countIO = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              runCountUp(entry.target);
              countIO.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.25 }
      );
      countEls.forEach((el) => countIO.observe(el));
    }
  }

  // Let the visitor see the count-up after the intro curtain lifts.
  const opening = document.querySelector('.binus-intro[open]');
  if (opening || docEl.classList.contains('intro-open')) {
    window.addEventListener('binus-intro:closed', startCounters, { once: true });
    if (opening) opening.addEventListener('close', startCounters, { once: true });
  } else {
    startCounters();
  }

  // Interactive orbital tool map
  const compactOrbit = window.matchMedia("(max-width: 780px)");
  const orbitStage = document.getElementById('orbit-stage');
  const orbitButton = document.querySelector('.orbit-toggle');
  orbitButton.addEventListener('click', () => {
    orbitStage.hidden = !orbitStage.hidden;
    orbitButton.setAttribute('aria-expanded', String(!orbitStage.hidden));
    orbitButton.textContent = orbitStage.hidden ? 'Show tool map' : 'Hide tool map';
  });
  if (orbitStage) {
    const orbitCanvas = document.getElementById('orbit-particles');
    const orbitCtx = orbitCanvas?.getContext('2d') || null;
    const orbitChips = [...orbitStage.querySelectorAll('.orbit-chip')];
    const orbitHudLabel = document.getElementById('orbit-active-label');
    const defaultHudText = orbitHudLabel ? orbitHudLabel.textContent.trim() : 'HOVER NODE TO INSPECT';

    const ACCENT_RGB = {
      cobalt: [59, 130, 246],
      emerald: [16, 185, 129],
      cyan: [6, 182, 212],
      amber: [249, 115, 22]
    };

    const RING_SPEC = {
      1: { rxRatio: 0.69, ryRatio: 0.70, tiltDeg: -4.0 },
      2: { rxRatio: 0.84, ryRatio: 0.84, tiltDeg: 3.0 },
      3: { rxRatio: 0.99, ryRatio: 0.98, tiltDeg: -1.8 }
    };

    // Seeded PRNG so initial starfield composition is always balanced & deterministic
    const makeRng = (seed) => {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    const rng = makeRng(20260808);
    const accentKeys = Object.keys(ACCENT_RGB);
    const PARTICLE_COUNT = 64;
    const particles = Array.from({ length: PARTICLE_COUNT }, () => {
      const tinted = rng() < 0.28;
      const rgb = tinted
        ? ACCENT_RGB[accentKeys[(rng() * accentKeys.length) | 0]]
        : [226, 232, 240];
      return {
        x: rng(),
        y: rng(),
        vx: (rng() - 0.5) * 0.009,
        vy: (rng() - 0.5) * 0.007,
        r: 0.75 + rng() * 1.45,
        alpha: 0.1 + rng() * 0.34,
        phase: rng() * Math.PI * 2,
        twinkle: 0.6 + rng() * 1.2,
        rgb
      };
    });

    const nodes = orbitChips.map((el, i) => {
      const ring = clamp(parseInt(el.dataset.orbitRing || String((i % 3) + 1), 10) || 1, 1, 3);
      const spec = RING_SPEC[ring];
      const accent = el.dataset.orbitAccent || 'cobalt';
      const label =
        el.querySelector('.orbit-chip-label')?.textContent?.trim() ||
        el.textContent.trim();
      const role = el.dataset.orbitRole || '';
      el.setAttribute('aria-label', [label, role].filter(Boolean).join(', '));

      return {
        el,
        ring,
        spec,
        // Interleave the three tracks with a constant angular gap.
        phase: Number(el.dataset.orbitSlot) * 2 * Math.PI / orbitChips.length,
        bobPhase: i * 1.17,
        pulseOffset: (i * 0.27) % 1,
        accent,
        rgb: ACCENT_RGB[accent] || ACCENT_RGB.cobalt,
        label,
        role,
        x: 0,
        y: 0,
        z: 0,
        scale: 1
      };
    });

    let stageW = orbitStage.clientWidth || 960;
    let stageH = orbitStage.clientHeight || 540;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let hoveredNode = null;
    let orbitVisible = true;
    let orbitRunning = false;
    let simTime = 0;
    let speedScale = 1;

    // Subtle pointer parallax on orbital plane & gentle canvas dust drift
    let pointerActive = false;
    let pointerX = stageW / 2;
    let pointerY = stageH / 2;
    let planeNx = 0;
    let planeNy = 0;
    let targetPlaneNx = 0;
    let targetPlaneNy = 0;

    function resizeOrbit() {
      stageW = orbitStage.clientWidth || 960;
      stageH = orbitStage.clientHeight || 540;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (orbitCanvas) {
        orbitCanvas.width = Math.max(1, Math.round(stageW * dpr));
        orbitCanvas.height = Math.max(1, Math.round(stageH * dpr));
      }
      renderOrbitFrame(0);
    }

    function setActiveNode(node) {
      hoveredNode = node;
      nodes.forEach((n) => n.el.classList.toggle('is-active', n === node));
      if (orbitHudLabel) {
        if (node) {
          orbitHudLabel.textContent = node.role
            ? `${node.label.toUpperCase()} · ${node.role.toUpperCase()}`
            : node.label.toUpperCase();
        } else {
          orbitHudLabel.textContent = defaultHudText;
        }
      }
      if (reducedMotion) renderOrbitFrame(0);
    }

    nodes.forEach((node) => {
      node.el.addEventListener('pointerenter', event => {
        if (finePointer && event.pointerType !== 'touch') setActiveNode(node);
      });
      node.el.addEventListener('click', () => setActiveNode(node));
      node.el.addEventListener('pointerleave', () => {
        if (hoveredNode === node && node.el !== document.activeElement) setActiveNode(null);
      });
      node.el.addEventListener('focus', () => setActiveNode(node));
      node.el.addEventListener('blur', () => {
        if (hoveredNode === node) setActiveNode(null);
      });
    });

    if (finePointer) {
      orbitStage.addEventListener(
        'pointermove',
        (e) => {
          if (!finePointer || reducedMotion || e.pointerType === 'touch') return;
          const r = orbitStage.getBoundingClientRect();
          pointerActive = true;
          pointerX = e.clientX - r.left;
          pointerY = e.clientY - r.top;
          targetPlaneNx = clamp((pointerX / Math.max(1, r.width) - 0.5) * 2, -1, 1);
          targetPlaneNy = clamp((pointerY / Math.max(1, r.height) - 0.5) * 2, -1, 1);
        },
        { passive: true }
      );
      orbitStage.addEventListener('pointerleave', () => {
        pointerActive = false;
        targetPlaneNx = 0;
        targetPlaneNy = 0;
      });
    }

    function renderOrbitFrame(dtSec) {
      const targetSpeed = hoveredNode ? 0.14 : 1;
      speedScale += (targetSpeed - speedScale) * Math.min(1, dtSec * 6 || 1);
      planeNx += (targetPlaneNx - planeNx) * Math.min(1, dtSec * 5 || 1);
      planeNy += (targetPlaneNy - planeNy) * Math.min(1, dtSec * 5 || 1);
      simTime += dtSec * speedScale;

      const isCompact = compactOrbit.matches;
      const padX = isCompact ? Math.max(38, stageW * 0.10) : Math.max(94, stageW * 0.08);
      const padY = isCompact ? 68 : Math.min(54, Math.max(40, stageH * 0.09));
      const maxRx = Math.max(84, stageW / 2 - padX);
      const maxRy = Math.max(96, stageH / 2 - padY);
      const cx = stageW / 2;
      const cy = stageH / 2;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const angle = n.phase + simTime * .18;
        const rx = isCompact ? maxRx : maxRx * n.spec.rxRatio;
        const ry = isCompact ? maxRy : Math.max(156, maxRy * n.spec.ryRatio);
        const tilt = isCompact ? 0 : (n.spec.tiltDeg * Math.PI) / 180;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);

        const rawX = Math.cos(angle) * rx;
        const rawY = Math.sin(angle) * ry;
        const rotX = rawX * cosT - rawY * sinT;
        const rotY = rawX * sinT + rawY * cosT;

        const z = Math.sin(angle); // -1 (back behind core) -> +1 (front of core)
        const depthNorm = (z + 1) * 0.5;
        const bob = reducedMotion ? 0 : Math.sin(simTime * 1.15 + n.bobPhase) * 4.5;
        const parallaxScale = 0.55 + n.ring * 0.28;
        const px = reducedMotion || isCompact ? 0 : planeNx * 14 * parallaxScale;
        const py = reducedMotion ? 0 : planeNy * 10 * parallaxScale;

        const isActive = n === hoveredNode;
        const x = rotX + px;
        const y = rotY + py + bob;
        const scale = isActive ? 1.08 : (isCompact ? 0.8 : 0.86) + depthNorm * 0.2;
        const opacity = isActive ? 1 : 0.62 + depthNorm * 0.38;
        const zIndex = isActive ? 40 : z >= 0 ? 28 + Math.round(z * 6) : 8 + Math.round(depthNorm * 8);

        n.x = cx + x;
        n.y = cy + y;
        n.z = z;
        n.scale = scale;

        n.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), 0) scale(${scale.toFixed(3)})`;
        n.el.style.opacity = opacity.toFixed(3);
        n.el.style.zIndex = String(zIndex);
      }

      if (!orbitCtx) return;

      orbitCtx.save();
      orbitCtx.scale(dpr, dpr);
      orbitCtx.clearRect(0, 0, stageW, stageH);

      // 1. Atmospheric dust/star particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion && dtSec > 0) {
          p.x += p.vx * dtSec * (0.45 + 0.55 * speedScale);
          p.y += p.vy * dtSec * (0.45 + 0.55 * speedScale);
          if (p.x < -0.02) p.x = 1.02;
          if (p.x > 1.02) p.x = -0.02;
          if (p.y < -0.02) p.y = 1.02;
          if (p.y > 1.02) p.y = -0.02;
        }

        let px = p.x * stageW + planeNx * 8 * (p.r - 0.5);
        let py = p.y * stageH + planeNy * 6 * (p.r - 0.5);

        if (pointerActive && !reducedMotion) {
          const dx = px - pointerX;
          const dy = py - pointerY;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 14400) {
            const dist = Math.sqrt(distSq);
            const push = (1 - dist / 120) * 10;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
          }
        }

        const twinkle = reducedMotion
          ? 0.85
          : 0.55 + 0.45 * Math.sin(simTime * p.twinkle + p.phase);
        const a = p.alpha * twinkle;
        orbitCtx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${a.toFixed(3)})`;
        orbitCtx.beginPath();
        orbitCtx.arc(px, py, p.r, 0, Math.PI * 2);
        orbitCtx.fill();
      }

      // 2. Dynamic hairline tethers & moving signal pulse dots to foreground / hovered nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isActive = n === hoveredNode;
        if (!isActive && n.z < 0.12) continue;

        const strength = isActive ? 1 : (n.z - 0.12) / 0.88;
        const lineAlpha = isActive ? 0.42 : 0.05 + strength * 0.11;
        const [r, g, b] = n.rgb;

        const grad = orbitCtx.createLinearGradient(cx, cy, n.x, n.y);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
        grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${(lineAlpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${lineAlpha.toFixed(3)})`);

        orbitCtx.strokeStyle = grad;
        orbitCtx.lineWidth = isActive ? 1.25 : 0.85;
        orbitCtx.beginPath();
        orbitCtx.moveTo(cx, cy);
        orbitCtx.lineTo(n.x, n.y);
        orbitCtx.stroke();

        // Moving signal pulse dot along active or strongly foreground tethers
        if (!reducedMotion && (isActive || (n.z > 0.58 && i % 2 === 0))) {
          const t = (simTime * 0.36 + n.pulseOffset) % 1;
          const dotX = cx + (n.x - cx) * t;
          const dotY = cy + (n.y - cy) * t;
          const fade = Math.sin(t * Math.PI);
          orbitCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(fade * (isActive ? 0.95 : 0.65)).toFixed(3)})`;
          orbitCtx.beginPath();
          orbitCtx.arc(dotX, dotY, isActive ? 2.4 : 1.7, 0, Math.PI * 2);
          orbitCtx.fill();
        }
      }

      orbitCtx.restore();
    }

    const orbitTick = (_now, dt) => {
      if (!orbitVisible || reducedMotion || document.hidden) {
        orbitRunning = false;
        return false;
      }
      renderOrbitFrame(Math.min(0.05, dt / 1000));
      return true;
    };

    function startOrbit() {
      if (reducedMotion) {
        renderOrbitFrame(0);
        return;
      }
      if (!orbitRunning && orbitVisible && !document.hidden) {
        orbitRunning = true;
        ticker.add(orbitTick);
      }
    }

    function stopOrbit() {
      if (orbitRunning) {
        orbitRunning = false;
        ticker.remove(orbitTick);
      }
    }

    mqReduce.addEventListener('change', () => {
      if (reducedMotion) stopOrbit();
      else if (orbitVisible) startOrbit();
    });
    resizeOrbit();

    if ('ResizeObserver' in window) {
      const orbitRO = new ResizeObserver(resizeOrbit);
      orbitRO.observe(orbitStage);
    } else {
      window.addEventListener('resize', resizeOrbit, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      const orbitIO = new IntersectionObserver(
        (entries) => {
          orbitVisible = Boolean(entries[0]?.isIntersecting);
          if (orbitVisible) startOrbit();
          else stopOrbit();
        },
        { rootMargin: '120px 0px' }
      );
      orbitIO.observe(orbitStage);
    } else {
      startOrbit();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopOrbit();
      else if (orbitVisible) startOrbit();
    });
  }

  /* ------------------------------------------------------------------------
     4. Segmented Work Filter with VENRO Spring Sliding Pill Thumb
     ------------------------------------------------------------------------ */
  const seg = document.querySelector('.segmented');
  const segThumb = seg?.querySelector('.seg-thumb');
  const segBtns = seg ? [...seg.querySelectorAll('button[data-filter]')] : [];
  const cards = [...document.querySelectorAll('.case-card')];
  const countEl = document.getElementById('work-count');

  if (seg && segBtns.length) {
    if (segThumb) segThumb.style.transition = 'none';

    const thumbX = new Spring({ response: 0.36, damping: 0.84, precision: 0.08 });
    const thumbW = new Spring({ response: 0.36, damping: 0.84, precision: 0.08 });

    const renderThumb = () => {
      if (!segThumb) return;
      segThumb.style.transform = `translateX(${thumbX.value.toFixed(2)}px)`;
      segThumb.style.width = `${thumbW.value.toFixed(2)}px`;
    };
    thumbX.onUpdate = renderThumb;
    thumbW.onUpdate = renderThumb;

    const getActiveBtn = () =>
      segBtns.find((b) => b.getAttribute('aria-checked') === 'true') || segBtns[0];

    const measureBtn = (btn) => {
      const segRect = seg.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      return {
        x: btnRect.left - segRect.left - seg.clientLeft + seg.scrollLeft,
        w: btnRect.width
      };
    };

    const placeThumb = (btn, instant = false) => {
      if (!segThumb || !btn) return;
      const { x, w } = measureBtn(btn);
      if (w <= 0) return;
      if (instant || reducedMotion) {
        thumbX.jump(x);
        thumbW.jump(w);
      } else {
        thumbX.set(x);
        thumbW.set(w);
      }
    };

    const syncRovingTabindex = () => {
      segBtns.forEach((b) => {
        b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
      });
    };

    function applyFilter(filter, btn, animate = true) {
      segBtns.forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
      syncRovingTabindex();
      placeThumb(btn, !animate);

      let shown = 0;
      cards.forEach((card) => {
        const cats = (card.dataset.category || '').trim().split(/\s+/);
        const match = filter === 'all' || cats.includes(filter);
        card.classList.toggle('is-hidden', !match);
        card.setAttribute('aria-hidden', String(!match));
        if (match) {
          card.classList.add('is-visible');
          if (animate && !reducedMotion && card.animate) {
            card.animate(
              [
                { opacity: 0, transform: 'translateY(10px)' },
                { opacity: 1, transform: 'translateY(0)' }
              ],
              {
                duration: 340,
                delay: shown * 45,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'backwards'
              }
            );
          }
          shown++;
        }
      });

      if (countEl) {
        countEl.textContent = `${shown} of ${cards.length} project${cards.length === 1 ? '' : 's'}`;
      }
      queueScrollUpdate();
    }

    segBtns.forEach((btn) => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter, btn, true));
    });

    seg.addEventListener('keydown', (e) => {
      const idx = segBtns.indexOf(getActiveBtn());
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = segBtns[(idx + 1) % segBtns.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = segBtns[(idx - 1 + segBtns.length) % segBtns.length];
      else if (e.key === 'Home') next = segBtns[0];
      else if (e.key === 'End') next = segBtns[segBtns.length - 1];

      if (next) {
        e.preventDefault();
        applyFilter(next.dataset.filter, next, true);
        next.focus();
      }
    });

    syncRovingTabindex();
    const refreshThumb = () => placeThumb(getActiveBtn(), true);
    refreshThumb();
    requestAnimationFrame(refreshThumb);
    window.addEventListener('resize', refreshThumb, { passive: true });
    window.addEventListener('load', refreshThumb, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshThumb);
    }
    if ('ResizeObserver' in window) {
      const segRO = new ResizeObserver(refreshThumb);
      segRO.observe(seg);
    }
  }

  /* ------------------------------------------------------------------------
     5. Interactive 5-Stage Process Keynote Switcher (Hands-Free Auto + Live)
     - Auto-Play ON by default (gated by IntersectionObserver when in view)
     - Smooth rAF countdown progress rail (.step-progress > i) synced to 5.5s
     - Pauses cleanly on hover/focus/off-screen and resumes automatically
     - Continuous micro-telemetry heartbeat inside active .stage-scene
     ------------------------------------------------------------------------ */
  const processSection = document.getElementById('process');
  const stepsList = processSection?.querySelector('.steps-list') || null;
  const stepItems = [...document.querySelectorAll('.step-item')];
  const specPanels = [...document.querySelectorAll('.spec-panel')];
  const stageLabel = document.getElementById('spec-stage-label');
  const autoPlayBtn = document.querySelector(
    '[data-process-autoplay], [data-process-auto], [data-process-play]'
  );

  if (stepItems.length) {
    const CYCLE_MS = 5500;
    const TELEMETRY_MS = 1150;
    const FIGMA_PROPS = [
      'Reviewer note',
      'Revised date',
      'Resubmit button'
    ];

    let activeStepIdx = Math.max(
      0,
      stepItems.findIndex((el) => el.classList.contains('is-active'))
    );
    let autoPlayOn = !reducedMotion;
    let processVisible = false;
    let processHovered = false;
    let processFocused = false;
    let processTickRunning = false;
    let cycleElapsed = 0;
    let telemetryElapsed = 0;
    let telemetryBeat = 0;

    function syncAutoBtnUI() {
      if (!autoPlayBtn) return;
      autoPlayBtn.hidden = reducedMotion;
      autoPlayBtn.setAttribute('aria-pressed', String(autoPlayOn));
      autoPlayBtn.classList.toggle('is-active', autoPlayOn);
      const labelSpan = autoPlayBtn.querySelector('[data-auto-label], span:last-child');
      const nextText = autoPlayOn ? 'AUTO · ON' : 'AUTO · OFF';
      if (labelSpan) {
        labelSpan.textContent = nextText;
      } else if (autoPlayBtn.childElementCount === 0) {
        autoPlayBtn.textContent = nextText;
      }
    }

    function renderStepProgress() {
      const p = autoPlayOn && !reducedMotion ? clamp(cycleElapsed / CYCLE_MS, 0, 1) : 1;
      stepItems.forEach((el, i) => {
        const bar = el.querySelector('.step-progress > i');
        if (!bar) return;
        bar.style.transform = i === activeStepIdx ? `scaleX(${p.toFixed(4)})` : 'scaleX(0)';
      });
    }

    function pulseSceneTelemetry(panel, beat) {
      if (!panel) return;
      const scene = panel.querySelector('.stage-scene, .mg-scene');
      if (!scene) return;

      const litGroups = [
        '.bpmn-node',
        '.fsd-line, .fsd-row',
        '.arch-box, .arch-node',
        '.uat-item, .uat-row'
      ];
      for (let g = 0; g < litGroups.length; g++) {
        const group = [...scene.querySelectorAll(litGroups[g])];
        if (group.length) {
          const activeIdx = beat % group.length;
          group.forEach((item, idx) => item.classList.toggle('is-lit', idx === activeIdx));
        }
      }

      if (scene.classList.contains('scene-03') || scene.classList.contains('mg-figma')) {
        const figmaIdx = beat % FIGMA_PROPS.length;
        scene.setAttribute('data-figma-focus', String(figmaIdx));
        const propEl = scene.querySelector('[data-figma-prop], .figma-prop');
        if (propEl) propEl.textContent = FIGMA_PROPS[figmaIdx];
      }
    }

    function restartSceneAnimation(panel) {
      if (!panel) return;
      const scene = panel.querySelector('.mg-scene, .stage-scene');
      if (!scene) return;
      if (!reducedMotion) {
        scene.classList.remove('is-playing');
        void scene.offsetWidth;
        scene.classList.add('is-playing');
      }
      telemetryBeat = 0;
      telemetryElapsed = 0;
      pulseSceneTelemetry(panel, 0);
    }

    function activateStep(stepKey, { moveFocus = false } = {}) {
      const idx = stepItems.findIndex((el) => el.dataset.step === String(stepKey));
      if (idx < 0) return;
      activeStepIdx = idx;
      cycleElapsed = 0;

      stepItems.forEach((el, i) => {
        const isCurrent = i === idx;
        el.classList.toggle('is-active', isCurrent);
        el.setAttribute('aria-selected', String(isCurrent));
        el.tabIndex = isCurrent ? 0 : -1;
      });

      specPanels.forEach((panel) => {
        const isCurrent = panel.dataset.panel === String(stepKey);
        panel.classList.toggle('is-active', isCurrent);
        panel.hidden = !isCurrent;
        if (isCurrent) restartSceneAnimation(panel);
      });

      if (stageLabel) {
        const num = String(idx + 1).padStart(2, '0');
        const total = String(stepItems.length).padStart(2, '0');
        stageLabel.textContent = `STAGE ${num} / ${total}`;
      }

      renderStepProgress();
      if (moveFocus) stepItems[idx].focus();
    }

    const processTick = (_now, dt) => {
      if (!processVisible || reducedMotion || document.hidden) {
        processTickRunning = false;
        return false;
      }

      const clampedDt = Math.min(80, dt);

      // Continuous living micro-telemetry inside the active .stage-scene
      telemetryElapsed += clampedDt;
      if (telemetryElapsed >= TELEMETRY_MS) {
        telemetryElapsed -= TELEMETRY_MS;
        telemetryBeat++;
        const activePanel = specPanels[activeStepIdx] || specPanels.find((p) => p.classList.contains('is-active'));
        pulseSceneTelemetry(activePanel, telemetryBeat);
      }

      // Hands-free stage cycling & synced progress rail (pauses on hover/focus)
      if (autoPlayOn && !processHovered && !processFocused && !drawerOpen && !menuOpen) {
        cycleElapsed += clampedDt;
        if (cycleElapsed >= CYCLE_MS) {
          const nextIdx = (activeStepIdx + 1) % stepItems.length;
          activateStep(stepItems[nextIdx].dataset.step);
        } else {
          renderStepProgress();
        }
      }

      return true;
    };

    function startProcessLoop() {
      if (reducedMotion || !processVisible || document.hidden) return;
      if (!processTickRunning) {
        processTickRunning = true;
        ticker.add(processTick);
      }
    }

    function stopProcessLoop() {
      if (processTickRunning) {
        processTickRunning = false;
        ticker.remove(processTick);
      }
    }

    function setAutoPlay(on) {
      autoPlayOn = Boolean(on) && !reducedMotion;
      cycleElapsed = 0;
      syncAutoBtnUI();
      renderStepProgress();
      if (processVisible) startProcessLoop();
    }

    mqReduce.addEventListener('change', () => setAutoPlay(!reducedMotion));
    if (autoPlayBtn) {
      autoPlayBtn.addEventListener('click', () => setAutoPlay(!autoPlayOn));
    }

    if (stepsList) {
      stepsList.addEventListener('pointerenter', (e) => {
        processHovered = finePointer && e.pointerType !== 'touch';
      });
      stepsList.addEventListener('pointerleave', () => {
        processHovered = false;
      });
      stepsList.addEventListener('focusin', () => {
        processFocused = true;
      });
      stepsList.addEventListener('focusout', (e) => {
        if (!stepsList.contains(e.relatedTarget)) {
          processFocused = false;
        }
      });
    }

    stepItems.forEach((el) => {
      if (!el.hasAttribute('tabindex') && el.tagName !== 'BUTTON') {
        el.setAttribute('tabindex', el.classList.contains('is-active') ? '0' : '-1');
      }

      el.addEventListener('click', () => {
        setAutoPlay(false);
        activateStep(el.dataset.step);
      });
      el.addEventListener('pointerenter', (e) => {
        if (finePointer && autoPlayOn && e.pointerType !== 'touch') {
          activateStep(el.dataset.step);
        }
      });
      el.addEventListener('keydown', (e) => {
        let targetIdx = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          targetIdx = (activeStepIdx + 1) % stepItems.length;
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          targetIdx = (activeStepIdx - 1 + stepItems.length) % stepItems.length;
        } else if (e.key === 'Home') {
          targetIdx = 0;
        } else if (e.key === 'End') {
          targetIdx = stepItems.length - 1;
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateStep(el.dataset.step);
          return;
        }
        if (targetIdx !== null) {
          e.preventDefault();
          activateStep(stepItems[targetIdx].dataset.step, { moveFocus: true });
        }
      });
    });

    syncAutoBtnUI();
    activateStep(stepItems[activeStepIdx].dataset.step);

    if (processSection && 'IntersectionObserver' in window) {
      const processIO = new IntersectionObserver(
        (entries) => {
          processVisible = Boolean(entries[0]?.isIntersecting);
          if (processVisible) startProcessLoop();
          else stopProcessLoop();
        },
        { threshold: 0.15 }
      );
      processIO.observe(processSection);
    } else {
      processVisible = true;
      startProcessLoop();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopProcessLoop();
      else if (processVisible) startProcessLoop();
    });
  }

  /* ------------------------------------------------------------------------
     6. Case-Study Detail Drawer / Modal (Focus Trap, Esc, Backdrop & Restore)
     ------------------------------------------------------------------------ */
  const drawer = document.getElementById('case-drawer');
  const drawerPanel = drawer?.querySelector('.case-drawer-panel, .drawer-panel') || drawer;
  const drawerBody = drawer?.querySelector('.drawer-body');
  const drawerKicker = document.getElementById('drawer-kicker');
  const drawerCasePanels = drawer ? [...drawer.querySelectorAll('[data-case-panel]')] : [];

  let drawerOpen = false;
  let lastOpener = null;
  let drawerCloseTimer = null;

  const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  function getDrawerFocusables() {
    if (!drawerPanel) return [];
    return [...drawerPanel.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => {
      if (el.closest('[hidden]')) return false;
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  function openCaseDrawer(caseId, openerEl = null) {
    if (!drawer || !caseId) return;

    const matchedPanel = drawerCasePanels.find((p) => p.dataset.casePanel === caseId);
    const tpl = !matchedPanel
      ? document.querySelector(`template[data-case-template="${caseId}"], template#case-${caseId}`)
      : null;

    if (!matchedPanel && !tpl) return;

    clearTimeout(drawerCloseTimer);
    lastOpener = openerEl || document.activeElement;

    if (matchedPanel) {
      drawerCasePanels.forEach((panel) => {
        const isMatch = panel === matchedPanel;
        panel.hidden = !isMatch;
        panel.classList.toggle('is-active', isMatch);
      });
      if (drawerKicker && matchedPanel.dataset.kicker) {
        drawerKicker.textContent = matchedPanel.dataset.kicker;
      }
      const titleEl = matchedPanel.querySelector('.drawer-title, h2, h3');
      if (titleEl) {
        const titleId = titleEl.id || `drawer-title-${caseId}`;
        titleEl.id = titleId;
        (drawerPanel || drawer).setAttribute('aria-labelledby', titleId);
      }
    } else if (tpl && drawerBody) {
      drawerBody.innerHTML = '';
      drawerBody.appendChild(tpl.content.cloneNode(true));
    }

    if (drawerBody) drawerBody.scrollTop = 0;

    drawerOpen = true;
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    docEl.classList.add('drawer-open');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!drawerOpen) return;
        drawer.classList.add('is-open');
        focusTarget?.focus({ preventScroll: true });
      });
    });

    const closeBtn = drawer.querySelector('button[data-drawer-close], button[data-case-close]');
    const focusTarget = closeBtn || getDrawerFocusables()[0];
  }

  function closeCaseDrawer({ restoreFocus = true } = {}) {
    if (!drawer || !drawerOpen) return;
    drawerOpen = false;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    docEl.classList.remove('drawer-open');

    const finishClose = () => {
      if (!drawerOpen) drawer.hidden = true;
    };

    if (reducedMotion) {
      finishClose();
    } else {
      drawerCloseTimer = setTimeout(finishClose, 360);
    }

    if (restoreFocus && lastOpener && typeof lastOpener.focus === 'function') {
      lastOpener.focus({ preventScroll: true });
    }
    lastOpener = null;
  }

  if (drawer) {
    document.addEventListener('click', (e) => {
      const openBtn = e.target.closest && e.target.closest('[data-case-open]');
      if (openBtn) {
        e.preventDefault();
        openCaseDrawer(openBtn.dataset.caseOpen, openBtn);
        return;
      }

      const card = e.target.closest && e.target.closest('.case-card[data-case]');
      if (card) {
        if (e.target.closest('a, button, input, select, textarea')) return;
        const sel = window.getSelection && window.getSelection();
        if (sel && sel.toString().trim().length > 0) return;
        openCaseDrawer(card.dataset.case, card.querySelector('[data-case-open]') || card);
      }
    });

    // Close via backdrop, close button, or in-drawer anchor link ([data-drawer-close] / [data-case-close])
    drawer.addEventListener('click', (e) => {
      const closeTrigger = e.target.closest && e.target.closest('[data-drawer-close], [data-case-close]');
      if (closeTrigger) {
        if (closeTrigger.matches('a[href^="#"]')) {
          closeCaseDrawer({ restoreFocus: false });
        } else {
          e.preventDefault();
          closeCaseDrawer();
        }
      }
    });

    // Focus trap inside open drawer
    drawer.addEventListener('keydown', (e) => {
      if (!drawerOpen || e.key !== 'Tab') return;
      const focusables = getDrawerFocusables();
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !drawerPanel.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !drawerPanel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Subtle Magnetic Hover on [data-magnetic] Buttons (Pointer-Fine Only)
     ------------------------------------------------------------------------ */
  function initMagnetic() {
    if (!finePointer) return;
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      if (el.__magneticBound) return;
      el.__magneticBound = true;

      const strength = parseFloat(el.getAttribute('data-magnetic')) || 0.2;
      const maxPull = 10;
      const sx = new Spring({ response: 0.32, damping: 0.64, precision: 0.04 });
      const sy = new Spring({ response: 0.32, damping: 0.64, precision: 0.04 });

      const applyTranslate = () => {
        el.style.translate = `${sx.value.toFixed(2)}px ${sy.value.toFixed(2)}px`;
      };
      sx.onUpdate = applyTranslate;
      sy.onUpdate = applyTranslate;

      el.addEventListener('pointermove', (e) => {
        if (reducedMotion || !finePointer || e.pointerType === 'touch') return;
        const r = el.getBoundingClientRect();
        const dx = clamp((e.clientX - (r.left + r.width / 2)) * strength, -maxPull, maxPull);
        const dy = clamp((e.clientY - (r.top + r.height / 2)) * strength, -maxPull, maxPull);
        sx.set(dx);
        sy.set(dy);
      });

      const reset = () => {
        sx.set(0);
        sy.set(0);
      };
      el.addEventListener('pointerleave', reset);
      el.addEventListener('blur', reset);
    });
  }
  initMagnetic();

  /* ------------------------------------------------------------------------
     8. VENRO Construction Mode (G key + Nav Toggle + Live Box Inspector)
     ------------------------------------------------------------------------ */
  const constructToggles = [...document.querySelectorAll('[data-construct]')];
  const constructExit = document.querySelector('[data-construct-exit]');
  const inspBox = document.querySelector('.inspector-box');
  const inspBadge = document.querySelector('.inspector-badge');

  let constructOn = false;
  let inspQueued = false;
  let lastPointerEvent = null;

  function describeElement(el) {
    const r = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const tag = el.tagName.toLowerCase();
    const firstClass = (el.getAttribute('class') || '').trim().split(/\s+/)[0];
    const parts = [
      `${tag}${firstClass ? `.${firstClass}` : ''}`,
      `${Math.round(r.width)} × ${Math.round(r.height)}`
    ];

    const hasDirectText = [...el.childNodes].some(
      (node) => node.nodeType === 3 && node.textContent.trim().length > 0
    );
    if (hasDirectText) {
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const size = Math.round(parseFloat(cs.fontSize));
      const lh = cs.lineHeight === 'normal' ? 'auto' : Math.round(parseFloat(cs.lineHeight));
      parts.push(`${fam} ${cs.fontWeight} ${size}/${lh}`);
    }

    const radius = Math.round(parseFloat(cs.borderTopLeftRadius));
    if (radius > 0) parts.push(`R${radius}`);

    return parts.join(' · ');
  }

  function hideInspector() {
    if (inspBox) {
      inspBox.style.opacity = '0';
      inspBox.style.width = '0px';
      inspBox.style.height = '0px';
    }
    if (inspBadge) {
      inspBadge.style.opacity = '0';
    }
  }

  function updateInspector() {
    inspQueued = false;
    if (!constructOn || !lastPointerEvent || !inspBox || !inspBadge) return;

    const el = document.elementFromPoint(lastPointerEvent.clientX, lastPointerEvent.clientY);
    if (!el || el === docEl || el === document.body || el.closest('.inspector-hint')) {
      hideInspector();
      return;
    }

    const r = el.getBoundingClientRect();
    inspBox.style.opacity = '1';
    inspBox.style.transform = `translate(${r.left}px, ${r.top}px)`;
    inspBox.style.width = `${r.width}px`;
    inspBox.style.height = `${r.height}px`;

    inspBadge.textContent = describeElement(el);
    inspBadge.style.opacity = '1';

    const bw = inspBadge.offsetWidth || 180;
    const bx = clamp(r.left, 8, Math.max(8, window.innerWidth - bw - 8));
    const by = r.top > 36 ? r.top - 30 : Math.min(r.bottom + 8, window.innerHeight - 32);
    inspBadge.style.transform = `translate(${bx}px, ${by}px)`;
  }

  function onConstructMove(e) {
    lastPointerEvent = e;
    if (!inspQueued) {
      inspQueued = true;
      requestAnimationFrame(updateInspector);
    }
  }

  function onConstructScroll() {
    if (lastPointerEvent && !inspQueued) {
      inspQueued = true;
      requestAnimationFrame(updateInspector);
    }
  }

  function setConstruct(on) {
    constructOn = Boolean(on);
    docEl.classList.toggle('construct', constructOn);
    constructToggles.forEach((btn) => btn.setAttribute('aria-pressed', String(constructOn)));

    if (constructOn) {
      window.addEventListener('pointermove', onConstructMove, { passive: true });
      window.addEventListener('scroll', onConstructScroll, { passive: true });
    } else {
      window.removeEventListener('pointermove', onConstructMove);
      window.removeEventListener('scroll', onConstructScroll);
      lastPointerEvent = null;
      hideInspector();
    }
  }

  constructToggles.forEach((btn) => {
    btn.addEventListener('click', () => setConstruct(!constructOn));
  });
  constructExit?.addEventListener('click', () => setConstruct(false));

  /* ------------------------------------------------------------------------
     Global Keyboard Shortcuts
     - Escape priority: Drawer -> Mobile Menu -> Construction Mode
     - G: Toggle Construction Mode
     - ArrowLeft / ArrowRight / PageUp / PageDown: Keynote Slide Stepping
     ------------------------------------------------------------------------ */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (drawerOpen) {
        e.preventDefault();
        closeCaseDrawer();
        return;
      }
      if (menuOpen) {
        e.preventDefault();
        setMobileMenu(false);
        menuBtn?.focus();
        return;
      }
      if (constructOn) {
        e.preventDefault();
        setConstruct(false);
      }
      return;
    }

    const target = e.target;
    const tag = target && target.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (target && target.isContentEditable)
    ) {
      return;
    }

    if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      setConstruct(!constructOn);
      return;
    }

    // Keynote slide stepping (only when no overlay or interactive widget owns arrows)
    if (drawerOpen || menuOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    if (target && target.closest && target.closest('.segmented, .steps-list, [role="tablist"], [role="radiogroup"]')) {
      return;
    }

    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      if (activeSlideIdx < slideSections.length - 1) {
        e.preventDefault();
        goToSlide(activeSlideIdx + 1);
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      if (activeSlideIdx > 0) {
        e.preventDefault();
        goToSlide(activeSlideIdx - 1);
      }
    }
  });

  /* ------------------------------------------------------------------------
     9. Copy-to-Clipboard Contact Actions with VENRO Floating Toast Pill
     ------------------------------------------------------------------------ */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = btn.dataset.copy;
      if (!val) return;
      try {
        await copyText(val);
        btn.setAttribute('data-copied', 'true');
        showToast(`Copied ${val}`);
        setTimeout(() => btn.removeAttribute('data-copied'), 1600);
      } catch {
        showToast(val);
      }
    });
  });
})();
