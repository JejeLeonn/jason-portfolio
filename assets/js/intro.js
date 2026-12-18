(() => {
  const logo = document.querySelector('.edu-badge .binus-svg');
  if (!logo || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = document.createElement('dialog');
  intro.className = 'binus-intro';
  intro.setAttribute('aria-label', 'Jason Leonard Gunawan introduction');
  intro.setAttribute('autofocus', '');

  const artwork = logo.cloneNode(true);
  artwork.setAttribute('aria-hidden', 'true');

  // Keep the guides and reveal mask inside the intro copy only. All points
  // are in the original artwork's 123 × 73 viewBox.
  artwork.insertAdjacentHTML('afterbegin', `
    <defs>
      <radialGradient id="intro-amber" cx="35%" cy="29%" r="78%">
        <stop stop-color="#ffa943"/>
        <stop offset="1" stop-color="#e77d22"/>
      </radialGradient>
      <mask id="intro-crescent" maskUnits="userSpaceOnUse" x="0" y="0" width="55" height="52">
        <path class="intro-trace" d="M46 15 Q23 14 12 32 C4 47 31 47 47 32"
              pathLength="100" fill="none" stroke="white" stroke-width="13"/>
      </mask>
    </defs>
    <g class="intro-guides">
      <path d="M-800 30.3H1.31 M105.34 30.3H800 M29.63 -800V1.41 M29.63 59.37V800"/>
      <circle cx="1.31" cy="30.3" r=".9" style="--x:-84px"/>
      <circle cx="105.34" cy="30.3" r=".9" style="--x:84px"/>
      <circle cx="29.63" cy="1.41" r=".9" style="--y:-56px"/>
      <circle cx="29.63" cy="59.37" r=".9" style="--y:56px"/>
    </g>`);
  artwork.querySelector('.binus-swoosh').setAttribute('mask', 'url(#intro-crescent)');

  function staggerInk(selector, start, interval) {
    artwork.querySelectorAll(selector).forEach((part, index) => {
      part.style.setProperty('--ink-time', `${start + index * interval}ms`);
    });
  }
  staggerInk('.binus-pixels path', 1050, 12);
  staggerInk('.binus-wordmark path', 1280, 55);
  staggerInk('.binus-sub path', 1450, 32);

  // Route a single signal through the gap between the logo and the school
  // name. On stacked layouts it follows the vertical arm to the date.
  const education = logo.closest('.edu-strip');
  const head = education.querySelector('.edu-head');
  const details = education.querySelector('.edu-details');
  const track = head.querySelector('.link-track');
  const pulse = head.querySelector('.link-pulse');
  const headDot = head.querySelector('.link-head');
  const stacked = matchMedia('(max-width: 780px)');

  function placeSignal() {
    const box = logo.getBoundingClientRect();
    const frame = head.getBoundingClientRect();
    if (!box.width || !frame.width) return;
    const target = details.querySelector(stacked.matches ? '.section-kicker' : 'h3');
    if (!target) return;
    const text = target.getBoundingClientRect();
    const unit = box.width / 123;
    const left = box.left - frame.left;
    const top = box.top - frame.top;
    let start, joint, tail;
    if (stacked.matches) {
      const x = left + 29.63 * unit;
      const end = text.top - frame.top - 8;
      const dot = top + 59.37 * unit;
      start = `M${x.toFixed(2)} ${(top + 45 * unit).toFixed(2)}`;
      joint = `${x.toFixed(2)} ${(dot + 4).toFixed(2)}`;
      tail = `V${end.toFixed(2)}`;
    } else {
      const y = top + 30.3 * unit;
      const x = left + 105.34 * unit + 5;
      const endX = text.left - frame.left - 12;
      const lineH = parseFloat(getComputedStyle(target).lineHeight) || text.height;
      const endY = text.top - frame.top + Math.min(text.height, lineH) / 2;
      const mid = (x + endX) / 2;
      start = `M${(left + 51.83 * unit).toFixed(2)} ${y.toFixed(2)}`;
      joint = `${x.toFixed(2)} ${y.toFixed(2)}`;
      tail = `C${mid.toFixed(2)} ${y.toFixed(2)} ${mid.toFixed(2)} ${endY.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    }
    const trackD = `M${joint} ${tail}`;
    const pulseD = `${start} L${joint} ${tail}`;
    track.setAttribute('d', trackD);
    pulse.setAttribute('d', pulseD);
    if (headDot) {
      headDot.style.offsetPath = `path("${pulseD}")`;
    }
  }
  placeSignal();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(placeSignal);
    [head, logo, details].forEach(el => observer.observe(el));
  } else {
    window.addEventListener('resize', placeSignal);
  }
  stacked.addEventListener('change', placeSignal);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(placeSignal);
  }
  window.addEventListener('load', placeSignal, { once: true });

  // Stagger clockwise endpoint ignition (top -> right -> bottom -> left) and pixel wave.
  const dotOrder = { top: 0, right: 1, bottom: 2, left: 3 };
  logo.querySelectorAll('.binus-dots path').forEach((dot, index) => {
    const pos = dotOrder[dot.dataset.dot] ?? index;
    dot.style.setProperty('--dot-delay', `${pos * 150}ms`);
  });
  logo.querySelectorAll('.binus-pixels path').forEach((pixel, index) => {
    pixel.style.setProperty('--pixel-delay', `${120 + index * 11}ms`);
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      education.classList.toggle('in-view', entry.intersectionRatio >= .3);
    }, { threshold: .3 });
    observer.observe(education);
  } else {
    education.classList.add('in-view');
  }

  // Hovering or focusing the card can cue the sequence again during its resting phase.
  function cueSignal() {
    if (reduced.matches || !education.classList.contains('in-view')) return;
    const cycle = pulse.getAnimations()[0];
    if (!cycle || cycle.currentTime % cycle.effect.getTiming().duration < 2600) return;
    for (const animation of education.getAnimations({ subtree: true })) {
      if (animation.animationName?.startsWith('edu-') && animation.effect.getTiming().iterations === Infinity) {
        animation.currentTime = 0;
      }
    }
  }
  education.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch' && matchMedia('(hover: hover) and (pointer: fine)').matches) cueSignal();
  });
  education.addEventListener('focusin', cueSignal);

  const stage = document.createElement('div');
  stage.className = 'intro-stage';

  const binusWrap = document.createElement('div');
  binusWrap.className = 'intro-binus';
  binusWrap.append(artwork);

  const identity = document.createElement('div');
  identity.className = 'intro-identity';
  identity.innerHTML = `
    <span class="intro-rule" aria-hidden="true"></span>
    <p class="intro-name"><span class="intro-name-line">Jason Leonard Gunawan</span></p>
    <p class="intro-sub"><span>Business Analyst</span><i>·</i><span>Product Designer</span><i>·</i><span>Jakarta</span></p>`;

  const makeDivider = (delayMs) => {
    const d = document.createElement('span');
    d.className = 'intro-divider';
    d.style.setProperty('--div-t', `${delayMs}ms`);
    d.setAttribute('aria-hidden', 'true');
    return d;
  };

  const bcaWrap = document.createElement('div');
  bcaWrap.className = 'intro-current-item intro-bca';
  bcaWrap.setAttribute('aria-hidden', 'true');
  bcaWrap.innerHTML = `
    <svg class="bca-intro-svg" viewBox="0 0 1000 314" fill="#0060AF">
      <path class="bca-intro-frame" d="m 156.69305,313.40296 c -41.28452,0 -83.71334,-10.1684 -126.085648,-30.2796 l -1.039728,-0.5113 -0.497275,-1.0595 C 10.055561,241.41496 0,197.51416 0,154.56275 0,111.67615 9.6430481,69.654125 28.67202,29.570445 l 0.522703,-1.06518 1.05952,-0.53118 C 69.45081,9.4056654 111.61685,-4.4667969e-5 155.61942,-4.4667969e-5 c 40.99069,0 84.7672,10.470869667969 126.57727,30.333339667969 l 1.07365,0.47749 0.49444,1.08494 c 19.37931,40.87763 29.59874,84.767165 29.59874,127.006815 0,42.07562 -9.81258,84.13432 -29.2145,124.98642 l -0.51139,1.0737 -1.07929,0.4974 c -38.5976,18.2716 -82.12548,27.9429 -125.86529,27.9429 M 34.529044,277.61956 c 41.163036,19.3623 82.215886,29.1411 122.164006,29.1411 42.3582,0 84.4847,-9.259 121.98321,-26.8101 18.62776,-39.5866 28.07019,-80.3286 28.07019,-121.04802 0,-40.88347 -9.85493,-83.411095 -28.49683,-123.085165 -40.57537,-19.0742 -82.95049,-29.1890696 -122.6302,-29.1890696 -42.60116,0 -83.43363,9.0355796 -121.446374,26.8609396 C 15.926699,72.341065 6.6396702,113.05204 6.6396702,154.56275 c 0,41.58951 9.6515028,84.13431 27.8893738,123.05681"/>
      <path class="bca-intro-petal" style="--bca-p:2450ms" d="m 155.61942,28.465705 c -27.15761,0 -50.61679,17.91012 -50.53203,48.90172 0.0848,26.061425 21.04348,40.013175 28.52227,49.978385 11.30153,15.01678 17.4185,32.79128 18.05421,59.98852 0.49444,21.64533 0.46901,43.01923 0.5792,50.59413 l 5.99548,0 c -0.10447,-7.9252 -0.37579,-30.6158 -0.0651,-51.26375 0.40685,-27.20571 6.7442,-44.30212 18.05139,-59.3189 7.54378,-9.96521 28.48553,-23.91696 28.53075,-49.978385 0.10171,-30.9916 -23.34334,-48.90172 -50.47836,-48.90172"/>
      <path class="bca-intro-petal" style="--bca-p:2520ms" d="m 162.51335,237.88336 c 0,-12.4911 -0.14134,-45.8787 0.16105,-49.99236 -0.26558,-49.68172 35.83437,-84.72767 58.67478,-81.99559 15.79108,1.37038 29.01106,7.8093 36.13669,26.33267 6.58032,17.26296 0.6583,40.22487 -21.213,45.61295 -23.42528,5.78646 -37.08037,10.60092 -47.00029,17.39303 -12.10961,8.3152 -21.31472,24.2022 -21.59725,42.669"/>
      <path class="bca-intro-petal" style="--bca-p:2590ms" d="m 172.29202,237.90306 c -0.0848,-16.0114 8.84911,-30.1694 20.49535,-37.7782 10.40306,-6.7244 24.32939,-11.1434 46.74882,-16.83366 6.95045,-1.77427 14.19756,-5.71569 16.40418,-10.73929 5.97006,5.98692 7.04653,19.44705 6.00112,27.31295 -1.24034,9.1034 -11.84967,24.1062 -27.83852,24.694 -9.77866,0.3926 -22.21035,-2.1051 -28.11541,-3.365 -10.19116,-2.2096 -26.423,4.1984 -29.01106,16.6895"/>
      <path class="bca-intro-petal" style="--bca-p:2660ms" d="m 137.56237,237.90306 c 0.0763,-16.0114 -8.86041,-30.1694 -20.54055,-37.7782 -10.36068,-6.7244 -24.270055,-11.1434 -46.70926,-16.83366 -6.936336,-1.77427 -14.191926,-5.71569 -16.438108,-10.73929 -5.941786,5.98692 -7.021076,19.44705 -5.97569,27.31295 1.21493,9.1034 11.852506,24.1062 27.869603,24.694 9.781485,0.3926 22.148198,-2.1051 28.078685,-3.365 10.23073,-2.2096 26.41735,4.1984 28.9941,16.6895"/>
      <path class="bca-intro-petal" style="--bca-p:2730ms" d="m 147.34669,237.88336 c 0,-12.4911 0.13562,-45.8787 -0.17228,-49.99236 0.26842,-49.68172 -35.85414,-84.72767 -58.674773,-81.99559 -15.79108,1.37038 -29.025179,7.8093 -36.131016,26.33267 -6.585974,17.26296 -0.697885,40.22487 21.198868,45.61295 23.413963,5.78646 37.086001,10.60092 46.980501,17.39303 12.12372,8.3152 22.02105,24.2022 22.28381,42.669"/>
      <g class="bca-intro-sub">
        <path d="m 180.66928,289.59346 -3.47522,-25.3577 8.38857,-1.2714 c 2.04276,-0.2798 4.52909,0.076 5.52362,1.3561 1.09908,1.3363 1.43531,2.4412 1.64721,4.1928 0.31644,2.1671 -0.3108,4.6733 -2.75193,5.9221 l 0,0.076 c 2.7265,0 4.3737,1.958 4.85118,5.2637 0.0706,0.6978 0.27689,2.3846 0.0706,3.7916 -0.55379,3.3481 -2.55132,4.4246 -5.92201,4.8965 z m 5.39931,-4.5403 c 0.99453,-0.142 2.00319,-0.1949 2.79148,-0.698 1.20645,-0.7883 1.09626,-2.475 0.92956,-3.7265 -0.42099,-2.752 -1.13863,-3.7973 -4.05726,-3.3651 l -1.83367,0.2825 1.16123,7.6483 z m -1.75738,-11.717 c 1.11038,-0.1801 2.61629,-0.3136 3.24353,-1.3674 0.32775,-0.7035 0.74874,-1.263 0.47185,-2.8283 -0.34187,-1.8563 -0.95781,-3.0061 -3.31418,-2.5598 l -2.19533,0.3533 0.86457,6.4984"/>
        <path d="m 217.00657,274.34206 c 0.065,0.4719 0.14134,0.9974 0.16952,1.4691 0.67809,4.6253 -0.16952,8.4537 -5.36823,9.5075 -7.68505,1.4806 -9.15709,-3.2944 -10.51043,-9.9792 l -0.72047,-3.6165 c -1.05952,-6.3968 -1.51442,-11.2394 5.9785,-12.7312 4.22395,-0.7713 7.01544,0.9097 8.17668,5.1139 0.18075,0.6272 0.40685,1.2489 0.49161,1.8789 l -4.59691,0.9494 c -0.53116,-1.5794 -1.23468,-4.4019 -3.30286,-4.1646 -3.71256,0.4463 -2.48636,5.0658 -2.10493,6.9956 l 1.38161,6.942 c 0.41533,2.0993 1.24036,5.4529 4.45282,4.8059 2.60782,-0.5227 1.47202,-4.5856 1.24034,-6.2496"/>
        <path d="m 224.38364,282.01576 -1.59068,-26.2422 6.17628,-1.8845 12.94875,22.8236 -4.8625,1.4549 -3.06836,-5.8004 -5.39932,1.6217 0.69789,6.5944 z m 3.75212,-12.265 3.90185,-1.1301 -5.18175,-10.6179"/>
        <path d="m 71.835428,262.17606 c 1.932564,-6.1876 3.66454,-10.7423 11.038775,-8.7192 3.947071,1.1019 6.393862,2.8422 6.278014,7.4278 -0.01907,1.0201 -0.355999,2.0597 -0.576379,3.0684 l -4.591259,-1.2685 c 0.601808,-2.5316 0.983235,-4.5404 -2.135991,-5.501 -3.605185,-0.9889 -4.483866,3.382 -4.981141,5.2692 l -1.867573,6.8799 c -0.593331,2.0428 -1.305328,5.419 1.867573,6.2893 2.621951,0.7063 4.21265,-1.8675 5.16198,-5.6254 l -3.212464,-0.8504 1.110377,-3.981 7.552256,2.4299 -3.585415,13.2595 -3.475224,-0.9437 0.782625,-2.8028 -0.09896,0 c -1.599155,2.2915 -3.551489,2.5316 -5.260854,2.2038 -7.552256,-2.0428 -6.763973,-6.9786 -4.96137,-13.5731"/>
        <path d="m 99.945183,273.37576 -2.274429,10.7874 -5.119598,-1.1076 5.455826,-25.1884 8.727598,1.9722 c 5.10831,1.1019 6.65097,3.3763 5.92768,8.0581 -0.41252,2.6869 -1.73761,5.5828 -4.97269,5.3484 l -0.0339,-0.044 c 2.73498,0.9578 2.96665,2.3365 2.48917,4.7213 -0.20618,1.0141 -1.62742,7.1708 -0.64703,8.1652 l 0.0339,0.7544 -5.2976,-1.3816 c -0.22038,-1.7064 0.52836,-4.7748 0.82502,-6.473 0.29949,-1.503 0.77697,-3.6221 -0.74874,-4.4188 -1.19513,-0.6358 -1.63871,-0.6046 -2.98924,-0.9155 z m 0.873047,-3.9018 3.44697,0.9295 c 2.09361,0.3023 3.25767,-0.7826 3.67018,-3.3113 0.37295,-2.3197 -0.11019,-3.2266 -1.98908,-3.6759 l -3.6956,-0.7486"/>
        <path d="m 132.78181,263.49536 5.06311,0.5878 -2.18121,17.7067 c -1.05952,5.614 -3.22942,8.0693 -9.4057,7.3007 -6.28367,-0.794 -7.77547,-3.656 -7.39405,-9.3153 l 2.19533,-17.6925 5.10265,0.5849 -2.18967,17.2969 c -0.23168,1.8789 -0.6668,4.6618 2.67565,4.9981 2.96381,0.2261 3.63627,-1.7376 3.96966,-4.1787"/>
        <path d="m 143.42787,290.05966 1.52289,-25.3211 9.72781,0.4211 c 4.59689,0.2259 5.80051,3.9808 5.65641,7.5635 -0.13286,2.1783 -0.81371,4.611 -2.71237,5.9305 -1.55679,1.1216 -3.55717,1.3871 -5.41344,1.2969 l -3.17009,-0.1759 -0.63287,10.6121 z m 5.75531,-14.1467 2.57675,0.1441 c 2.09361,0.076 3.48088,-0.7515 3.6617,-3.8255 0.10171,-2.9525 -1.0143,-3.4526 -3.72667,-3.5713 l -2.04275,-0.07"/>
      </g>
      <path class="bca-intro-ltr" style="--bca-l:2760ms" d="m 528.93477,27.010645 c 40.34935,0.22602 63.15021,22.12841 63.15021,53.76716 0,29.166455 -24.04686,54.984825 -50.44445,68.334775 27.1774,9.99042 29.52811,34.51491 29.52811,51.86558 0,41.9174 -42.06151,81.0857 -96.73556,81.0857 l -119.23691,0 46.51149,-179.59282 -19.10526,-0.11019 39.05531,-75.350205 c 0,0 74.46586,-0.22604 107.27706,0 M 489.3483,130.41969 c 8.3462,0 23.08339,-2.11332 26.7677,-18.26612 4.03747,-17.534195 -9.79278,-18.006105 -16.42679,-18.006105 l -23.70499,-0.10383 -8.26707,36.376905 z m -33.51472,45.07069 -10.91448,41.91738 27.91199,0 c 10.98228,0 25.94835,-5.4502 29.61569,-19.0911 3.62216,-13.68051 -6.84026,-22.82628 -17.78298,-22.82628"/>
      <path class="bca-intro-ltr" style="--bca-l:2850ms" d="m 829.5219,52.939205 -38.66259,70.174035 c -14.5931,-11.84967 -32.41283,-20.57163 -55.1487,-20.57163 -53.80382,0 -75.65817,40.10642 -75.65817,68.35745 0,20.97 13.73137,51.9107 61.60471,51.9107 20.09415,0 48.66161,-13.9799 56.88348,-20.3398 l -38.23876,81.4135 c -18.22657,3.6363 -24.21356,5.8909 -39.64298,6.3684 -85.68547,2.557 -120.31057,-50.0799 -120.28514,-103.86686 0.0566,-71.10373 63.27451,-157.577415 168.07371,-157.577415 6.42209,0 14.27667,2.22076 20.9926,4.68166 l 6.78658,-8.67958"/>
      <path class="bca-intro-ltr" style="--bca-l:2940ms" d="M 989.05162,27.010645 1000,282.06386 l -81.47846,0 -0.0481,-43.7427 -55.55839,0 -18.28589,43.7427 -88.36393,0 92.38163,-182.129935 -20.83157,-0.13562 39.58083,-72.78766 z m -71.10645,78.025925 -31.41264,74.18607 32.35913,0"/>
    </svg>
    <span class="intro-role">Business Analyst Intern</span>`;

  const venroWrap = document.createElement('div');
  venroWrap.className = 'intro-current-item intro-venro';
  venroWrap.setAttribute('aria-hidden', 'true');
  venroWrap.innerHTML = `
    <svg class="venro-intro-mark" viewBox="24 34 132 112" fill="none">
      <g class="venro-guides">
        <path d="M24 39.35H156 M24 140.65H156 M24 80.05H156"/>
        <path d="M26 32.6L96 150.7 M154 32.6L84 150.7"/>
      </g>
      <path class="venro-shard-l" d="M30 39.35H58.9L104.6 116.25L90 140.65L30 39.35Z" fill="currentColor"/>
      <path class="venro-shard-r" d="M121.8 39.35H150L125.6 80.05H97.5L121.8 39.35Z" fill="currentColor"/>
    </svg>
    <svg class="venro-intro-word" viewBox="20 20 385 60" fill="none">
      <path class="venro-ltr" style="--venro-t:3500ms" d="M25.16 25.76H32.57L51.17 63.76L69.71 25.76H76.82L52.98 75.01H49.67L25.16 25.76Z" fill="currentColor"/>
      <path class="venro-ltr" style="--venro-t:3570ms" d="M110.23 25.77H149.79V32.01H116.7V46.81H145.7V53.15H116.7V68.84H149.79V74.99H110.23V25.77Z" fill="currentColor"/>
      <path class="venro-ltr" style="--venro-t:3640ms" d="M187.39 25.81H191.49L226.74 62.52V25.81H233.27V74.99H229.84L193.79 37.74V74.99H187.39V25.81Z" fill="currentColor"/>
      <path class="venro-ltr" style="--venro-t:3710ms" d="M271.84 25.76H298.59C307.442 25.76 314.62 32.31 314.62 40.385C314.62 48.46 307.442 55.01 298.59 55.01L315.48 75.01H307.04L290.5 55.01H278.57V75.01H271.84V25.76ZM278.57 32.01V48.81H298.57C303.679 48.81 307.82 45.049 307.82 40.41C307.82 35.771 303.679 32.01 298.57 32.01H278.57Z" fill="currentColor"/>
      <path class="venro-ltr" style="--venro-t:3780ms" d="M372.96 25.16C387.866 25.16 399.95 36.424 399.95 50.32C399.95 64.216 387.866 75.48 372.96 75.48C358.054 75.48 345.97 64.216 345.97 50.32C345.97 36.424 358.054 25.16 372.96 25.16ZM373.07 31.51C361.776 31.51 352.62 39.968 352.62 50.4C352.62 60.832 361.776 69.29 373.07 69.29C384.364 69.29 393.52 60.832 393.52 50.4C393.52 39.968 384.364 31.51 373.07 31.51Z" fill="currentColor"/>
    </svg>
    <span class="intro-role">Founder · Product Lead</span>`;

  const sejukWrap = document.createElement('div');
  sejukWrap.className = 'intro-current-item intro-sejuk';
  sejukWrap.setAttribute('aria-hidden', 'true');
  sejukWrap.innerHTML = `
    <svg class="sejuk-intro-svg" viewBox="2 0 110 70" fill="none">
      <defs>
        <radialGradient id="intro-sejuk-grad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0.179498 67.3348) rotate(-28.4115) scale(108.942 108.942)">
          <stop stop-color="#090B10"/>
          <stop offset="1" stop-color="#5826E6"/>
        </radialGradient>
      </defs>
      <path class="sejuk-shard" style="--sejuk-t:4120ms" d="M6.46119 60.4384C4.78877 62.8407 3.95256 64.0419 4.00208 65.0405C4.0452 65.9102 4.47361 66.7169 5.17303 67.2454C5.97611 67.8522 7.45025 67.8522 10.3985 67.8522H23.5754C24.1391 67.8522 24.421 67.8522 24.6766 67.775C24.9029 67.7068 25.1133 67.5948 25.2957 67.4457C25.5018 67.2773 25.6572 67.0446 25.9682 66.5794L44.0629 39.5039C46.2411 36.2447 47.3302 34.6151 47.2053 33.3612C47.0967 32.2714 46.4856 31.2922 45.5493 30.7081C44.4722 30.0361 42.5118 30.2698 38.5911 30.7372L29.5281 31.8176C28.2669 31.9679 27.6362 32.0431 27.0673 32.2642C26.5631 32.4601 26.0962 32.7394 25.6866 33.0901C25.2243 33.4858 24.864 34.0034 24.1434 35.0386L6.46119 60.4384Z" fill="url(#intro-sejuk-grad)"/>
      <path class="sejuk-shard" style="--sejuk-t:4210ms" d="M36.3494 62.9734C35.343 64.6176 34.8398 65.4397 34.9016 66.1166C34.9555 66.7068 35.2625 67.2458 35.7448 67.5971C36.2979 68 37.2693 68 39.212 68H55.2979C55.7635 68 55.9963 68 56.2078 67.9367C56.395 67.8807 56.5693 67.7889 56.7208 67.6664C56.8919 67.5281 57.0218 67.3369 57.2816 66.9546L62.8456 58.7681C63.4964 57.8105 63.8218 57.3317 63.9474 56.8137C64.0584 56.3561 64.0574 55.8788 63.9444 55.4217C63.8166 54.9043 63.4891 54.4269 62.8342 53.472L56.0965 43.6491C54.704 41.6191 54.0078 40.6041 53.1471 40.2696C52.3951 39.9773 51.5555 39.9988 50.8197 40.3292C49.9777 40.7073 49.3354 41.7566 48.051 43.8551L36.3494 62.9734Z" fill="url(#intro-sejuk-grad)"/>
      <path class="sejuk-shard" style="--sejuk-t:4300ms" d="M79.5442 66.094C80.0107 66.7908 80.244 67.1391 80.5529 67.3914C80.8264 67.6147 81.1418 67.7823 81.481 67.8845C81.8641 68 82.2865 68 83.1312 68H97.0222C99.3218 68 100.472 68 101.11 67.525C101.666 67.1111 102.012 66.4779 102.058 65.7909C102.111 65.0024 101.482 64.05 100.224 62.1454L77.5718 27.8501C76.4381 26.1337 75.8712 25.2754 75.0971 24.7474C74.4139 24.2813 73.6198 23.9993 72.793 23.9289C71.8562 23.8493 70.8671 24.1548 68.8888 24.7659L62.0795 26.8692C59.6052 27.6335 58.3681 28.0156 57.6993 28.782C57.1135 29.4533 56.8031 30.3174 56.8293 31.2039C56.8591 32.216 57.5749 33.285 59.0065 35.423L79.5442 66.094Z" fill="url(#intro-sejuk-grad)"/>
      <path class="sejuk-shard" style="--sejuk-t:4390ms" d="M80.6146 16.8295C80.026 17.7486 79.7317 18.2081 79.6173 18.7017C79.5161 19.1381 79.5165 19.5916 79.6183 20.0278C79.7334 20.5212 80.0284 20.9804 80.6182 21.8987L87.75 33.0006C88.5618 34.2644 88.9677 34.8963 89.4838 35.1116C89.9346 35.2997 90.4435 35.2973 90.8924 35.1051C91.4065 34.885 91.8064 34.2494 92.6062 32.9781L106.986 10.1224C109.065 6.81774 110.104 5.1654 109.992 3.80223C109.894 2.61396 109.282 1.52524 108.315 0.814896C107.205 0 105.237 0 101.303 0H94.5482C93.3955 0 92.8192 0 92.2986 0.160365C91.8378 0.302308 91.4107 0.534829 91.0428 0.843995C90.6273 1.19329 90.3188 1.675 89.7019 2.63842L80.6146 16.8295Z" fill="url(#intro-sejuk-grad)"/>
    </svg>
    <span class="sejuk-intro-word">SEJUK</span>
    <span class="intro-role">BA &amp; Product Designer</span>`;

  const zameelyWrap = document.createElement('div');
  zameelyWrap.className = 'intro-current-item intro-zameely';
  zameelyWrap.setAttribute('aria-hidden', 'true');
  zameelyWrap.innerHTML = `
    <svg class="zameely-intro-svg" viewBox="56 18 488 594" fill="none">
      <g class="zameely-mark" transform="translate(120 4) scale(1.2)">
        <g transform="translate(-300 -70)">
          <path class="zameely-journey" fill="#0D1B2A" d="M346 185 C360 146 416 130 511 129 C531 127 541 132 536 146 C532 162 516 180 499 196 L397 290 C380 306 374 319 388 322 C401 325 421 321 436 321 C448 320 451 323 445 339 C432 373 399 402 357 416 C382 395 405 372 416 349 C394 350 369 351 354 344 C334 336 332 320 342 296 C351 276 368 259 388 240 L474 164 C431 160 380 167 346 185 Z"/>
          <path class="zameely-companion" fill="#C89A3C" fill-rule="evenodd" d="M379 416 C415 399 437 374 451 338 L463 303 C471 277 489 262 514 263 C543 263 561 282 562 307 C563 327 555 349 541 360 C534 366 527 365 518 360 L501 352 C489 347 481 349 474 360 C450 391 420 408 379 416 Z M480 331 C494 325 506 326 521 335 C529 340 534 337 537 329 C545 309 536 286 519 286 C500 284 488 303 480 331 Z"/>
          <circle class="zameely-dot" cx="524" cy="237" r="16" fill="#C89A3C"/>
          <path class="zameely-star" fill="#C89A3C" d="M480 88 C483 101 486 104 500 108 C486 111 483 115 480 128 C477 115 474 111 461 108 C474 104 477 101 480 88 Z"/>
        </g>
      </g>
      <g class="zameely-wordmark" fill="#0D1B2A" fill-rule="evenodd" transform="translate(73.5 451)">
        <g transform="translate(0 0)"><path class="zameely-ltr" style="--zameely-t:5220ms" d="M0 0H49V9L12 61H50V70H0V61L37 9H0Z"/></g>
        <g transform="translate(63 0)"><path class="zameely-ltr" style="--zameely-t:5265ms" d="M0 70L25 0H36L62 70H50L44 52H17L11 70ZM20 43H41L30.5 13Z"/></g>
        <g transform="translate(138 0)"><path class="zameely-ltr" style="--zameely-t:5310ms" d="M0 70V0H13L33 48L53 0H66V70H55V20L37 62H29L11 20V70Z"/></g>
        <g transform="translate(217 0)"><path class="zameely-ltr" style="--zameely-t:5355ms" d="M0 0H47V10H11V29H43V39H11V60H47V70H0Z"/></g>
        <g transform="translate(277 0)"><path class="zameely-ltr" style="--zameely-t:5400ms" d="M0 0H47V10H11V29H43V39H11V60H47V70H0Z"/></g>
        <g transform="translate(337 0)"><path class="zameely-ltr" style="--zameely-t:5445ms" d="M0 0H11V60H45V70H0Z"/></g>
        <g transform="translate(395 0)"><path class="zameely-ltr" style="--zameely-t:5490ms" d="M0 0H13L29 29L45 0H58L35 41V70H23V41Z"/></g>
      </g>
      <g class="zameely-tagline" fill="#C89A3C">
        <path d="M83 550H134V551H83Z"/>
        <path d="M466 550H517V551H466Z"/>
        <text x="300" y="557" text-anchor="middle" font-family="var(--sans, sans-serif)" font-size="20" font-weight="500" letter-spacing="4">YOUR COMPANION</text>
        <path d="M300 580Q303 589 311 592Q303 595 300 604Q297 595 289 592Q297 589 300 580Z"/>
      </g>
    </svg>
    <span class="intro-role">Product Designer</span>`;

  const careerStrip = document.createElement('div');
  careerStrip.className = 'intro-career';

  const prevChapter = document.createElement('div');
  prevChapter.className = 'intro-prev';
  const prevLabel = document.createElement('p');
  prevLabel.className = 'intro-group-label';
  prevLabel.textContent = 'Previously at';
  prevChapter.append(prevLabel, bcaWrap);

  const chapterSep = document.createElement('span');
  chapterSep.className = 'intro-chapter-sep';
  chapterSep.setAttribute('aria-hidden', 'true');

  const currentChapter = document.createElement('div');
  currentChapter.className = 'intro-current';

  const currentLabel = document.createElement('p');
  currentLabel.className = 'intro-group-label is-current';
  currentLabel.innerHTML = `<span class="intro-live-dot" aria-hidden="true"></span><span>Currently at</span>`;

  const currentGrid = document.createElement('div');
  currentGrid.className = 'intro-current-grid';
  currentGrid.append(venroWrap, makeDivider(4050), sejukWrap, makeDivider(4900), zameelyWrap);

  currentChapter.append(currentLabel, currentGrid);
  careerStrip.append(prevChapter, chapterSep, currentChapter);
  stage.append(binusWrap, identity, careerStrip);

  const COUNTDOWN_SECONDS = 5;
  const continuePrompt = document.createElement('div');
  continuePrompt.className = 'intro-continue';
  continuePrompt.setAttribute('aria-live', 'polite');
  continuePrompt.innerHTML = `
    <span class="intro-continue-cta">Tap to continue</span>
    <span class="intro-continue-sep" aria-hidden="true">·</span>
    <span class="intro-continue-timer">Continuing in <b class="intro-countdown">${COUNTDOWN_SECONDS}</b>s</span>`;
  const countdownEl = continuePrompt.querySelector('.intro-countdown');

  const skip = document.createElement('button');
  skip.className = 'intro-skip';
  skip.type = 'button';
  skip.textContent = 'Skip intro';
  intro.append(stage, continuePrompt, skip);

  let readyTimer;
  let countdownInterval;
  let exitFallback;

  function clearIntroTimers() {
    clearTimeout(readyTimer);
    clearInterval(countdownInterval);
    clearTimeout(exitFallback);
  }

  function finish() {
    clearIntroTimers();
    const wasOpen = intro.open || document.documentElement.classList.contains('intro-open');
    document.documentElement.classList.remove('intro-open');
    intro.classList.remove('is-ready', 'is-exiting');
    continuePrompt.classList.remove('is-ready');
    if (countdownEl) countdownEl.textContent = String(COUNTDOWN_SECONDS);
    if (intro.open) intro.close();
    intro.remove();
    if (wasOpen) {
      window.dispatchEvent(new CustomEvent('binus-intro:closed'));
    }
  }

  function startExit() {
    if (!intro.open || intro.classList.contains('is-exiting')) return;
    intro.classList.add('is-exiting');
    // Safety fallback if animations are disabled or animationend doesn't fire.
    exitFallback = setTimeout(finish, 950);
  }

  function play() {
    if (intro.open || reduced.matches) return;
    clearIntroTimers();
    intro.classList.remove('is-ready', 'is-exiting');
    continuePrompt.classList.remove('is-ready');
    if (countdownEl) countdownEl.textContent = String(COUNTDOWN_SECONDS);

    document.documentElement.classList.add('intro-open');
    document.body.append(intro);
    intro.showModal();

    readyTimer = setTimeout(() => {
      if (!intro.open) return;
      let remaining = COUNTDOWN_SECONDS;
      if (countdownEl) countdownEl.textContent = String(remaining);
      intro.classList.add('is-ready');
      continuePrompt.classList.add('is-ready');

      countdownInterval = setInterval(() => {
        if (!intro.open) {
          clearIntroTimers();
          return;
        }
        remaining -= 1;
        if (remaining > 0) {
          if (countdownEl) countdownEl.textContent = String(remaining);
        } else {
          clearInterval(countdownInterval);
          startExit();
        }
      }, 1000);
    }, 5750);
  }

  intro.addEventListener('animationend', event => {
    if (event.target === intro && intro.classList.contains('is-exiting')) finish();
  });
  intro.addEventListener('click', finish);
  intro.addEventListener('cancel', finish);
  intro.addEventListener('wheel', finish, { passive: true });
  intro.addEventListener('touchmove', finish, { passive: true });
  intro.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      finish();
    }
  });
  reduced.addEventListener('change', finish);

  const replay = document.createElement('button');
  replay.className = 'binus-replay';
  replay.type = 'button';
  replay.title = 'Replay intro';
  replay.setAttribute('aria-label', 'Replay introduction');
  replay.addEventListener('click', play);
  logo.after(replay);

  if (reduced.matches || location.hash || window.scrollY > 0) return;
  try {
    if (sessionStorage.getItem('binus-intro-seen')) return;
    sessionStorage.setItem('binus-intro-seen', '1');
  } catch {
    // Storage blocked. Leave replay available without interrupting repeat visits.
    return;
  }
  play();
})();
