/* spa-detect.js: paste into the browser console on an authorized target */
(async () => {
  const results = new Map();
  const RANK = { high: 3, medium: 2, low: 1 };

  // exact = real version string, guess = range inferred from behaviour
  const add = (name, { version, guess, confidence = 'medium', evidence } = {}) => {
    const r = results.get(name) ||
      { versions: new Set(), guesses: new Set(), confidence: 'low', evidence: new Set() };
    if (version) r.versions.add(String(version));
    if (guess) r.guesses.add(guess);
    if (evidence) r.evidence.add(evidence);
    if (RANK[confidence] > RANK[r.confidence]) r.confidence = confidence;
    results.set(name, r);
  };
  const safe = (fn) => { try { fn(); } catch (e) { console.debug('check failed:', e.message); } };
  const q = (s) => document.querySelector(s);
  const w = window;

  /* 1) DOM properties */
  safe(() => {
    for (const el of document.querySelectorAll('*')) {
      const keys = Object.keys(el);
      if (keys.some(k => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')))
        add('React', { guess: '>=17', confidence: 'high', evidence: 'fiber key on DOM' });
      if (keys.some(k => k.startsWith('__reactInternalInstance$')))
        add('React', { guess: '<=16', confidence: 'high', evidence: 'internalInstance key' });
      if (el._reactRootContainer)
        add('React', { guess: '<=18 (legacy render)', confidence: 'high', evidence: '_reactRootContainer' });
      if (el.__vue_app__) {
        add('Vue', { version: el.__vue_app__.version, guess: '3.x', confidence: 'high', evidence: '__vue_app__' });
        const nuxt = el.__vue_app__.config?.globalProperties?.$nuxt;
        if (nuxt) add('Nuxt', { version: nuxt.versions?.nuxt, guess: '>=3', confidence: 'high', evidence: '$nuxt' });
      }
      if (el.__vue__) {
        let C = el.__vue__.constructor;
        while (C.super) C = C.super;
        add('Vue', { version: C.version, guess: '2.x', confidence: 'high', evidence: '__vue__' });
      }
      if ([...el.classList].some(c => /^svelte-[a-z0-9]{4,}$/.test(c)))
        add('Svelte', { evidence: 'svelte-* class' });
    }
  });

  /* 2) Globals */
  const globals = [
    ['React', () => w.React, () => w.React.version],
    ['Vue', () => w.Vue, () => w.Vue.version],
    ['AngularJS', () => w.angular, () => w.angular.version?.full],
    ['Ember', () => w.Ember, () => w.Ember.VERSION],
    ['Next.js', () => w.next?.version || w.__NEXT_DATA__ || w.__next_f, () => w.next?.version],
    ['Nuxt', () => w.__NUXT__, () => null],
    ['Svelte', () => w.__svelte, () => [...(w.__svelte.v || [])].join(', ')],
    ['SvelteKit', () => Object.keys(w).some(k => k.startsWith('__sveltekit')), () => null],
    ['Remix', () => w.__remixContext, () => null],
    ['React Router', () => w.__reactRouterContext, () => null],
    ['Solid', () => w._$HY, () => null],
    ['Backbone', () => w.Backbone, () => w.Backbone.VERSION],
    ['Knockout', () => w.ko?.applyBindings, () => w.ko.version],
    ['Alpine.js', () => w.Alpine, () => w.Alpine.version],
    ['htmx', () => w.htmx, () => w.htmx.version],
    ['Meteor', () => w.Meteor, () => w.Meteor.release],
    ['Lit', () => w.litElementVersions, () => w.litElementVersions.join(', ')],
    ['jQuery', () => w.jQuery, () => w.jQuery.fn?.jquery],
    ['Lodash/Underscore', () => w._?.VERSION, () => w._.VERSION],
  ];
  for (const [name, test, ver] of globals)
    safe(() => { if (test()) add(name, { version: ver(), confidence: 'high', evidence: 'global' }); });

  safe(() => w.__REACT_DEVTOOLS_GLOBAL_HOOK__?.renderers?.forEach(r =>
    add('React', { version: r.version, confidence: 'high', evidence: 'devtools hook' })));
  safe(() => {
    // classic Ember builds (4.x+) without window.Ember
    if (typeof w.require === 'function' && w.require.entries?.ember)
      add('Ember', { version: w.require('ember').default?.VERSION, confidence: 'high', evidence: 'AMD loader' });
  });

  /* 3) HTML markers */
  safe(() => {
    const ng = q('[ng-version]');
    if (ng) add('Angular', { version: ng.getAttribute('ng-version'), confidence: 'high', evidence: 'ng-version' });
    const qw = q('[q\\:version]');
    if (qw) add('Qwik', { version: qw.getAttribute('q:version'), confidence: 'high', evidence: 'q:version' });
    const markers = [
      ['AngularJS', '[ng-app], [ng-controller], .ng-scope'],
      ['Ember', '.ember-application, .ember-view'],
      ['Next.js', '#__next, script[src*="/_next/"]'],
      ['Nuxt', '#__nuxt, script[src*="/_nuxt/"]'],
      ['SvelteKit', '[data-sveltekit-preload-data], script[src*="/_app/immutable/"]'],
      ['Gatsby', '#___gatsby'],
      ['Astro', 'astro-island'],
      ['Alpine.js', '[x-data]'],
    ];
    for (const [name, sel] of markers)
      if (q(sel)) add(name, { evidence: 'HTML: ' + sel });
    const gen = q('meta[name="generator"]')?.content;
    if (gen) add('meta generator', { version: gen, evidence: 'meta tag' });
  });

  /* 4) Version strings inside script URLs and bundle contents */
  const urlRe = /(?:^|\/)(react-dom|react|vue|angularjs|angular\.js|jquery|lodash\.js|lodash|ember|backbone|knockout|alpinejs|htmx\.org)(?:@|\/|-)(\d+\.\d+\.\d+)/i;
  const alias = { 'react-dom': 'React', react: 'React', vue: 'Vue', angularjs: 'AngularJS', 'angular.js': 'AngularJS',
    jquery: 'jQuery', lodash: 'Lodash/Underscore', 'lodash.js': 'Lodash/Underscore', ember: 'Ember',
    backbone: 'Backbone', knockout: 'Knockout', alpinejs: 'Alpine.js', 'htmx.org': 'htmx' };
  const codeSigs = [
    ['React', /version:\s*"(\d+\.\d+\.\d+[\w.-]*)",\s*rendererPackageName:\s*"react-dom"/],
    ['React', /reconcilerVersion:\s*"(\d+\.\d+\.\d+[\w.-]*)"/],
    ['Vue', /(?:Vue\.js|@vue\/[\w-]+)\s+v(\d+\.\d+\.\d+)/],
    ['Angular', /@license Angular v(\d+\.\d+\.\d+)/],
    ['AngularJS', /@license AngularJS\s+v(1\.\d+\.\d+)/],
    ['jQuery', /jQuery (?:JavaScript Library )?v(\d+\.\d+\.\d+)/],
    ['Lodash/Underscore', /@license\s+\*?\s*Lodash[\s\S]{0,300}?VERSION\s*=\s*['"](\d+\.\d+\.\d+)/i],
    ['Backbone', /Backbone\.js (\d+\.\d+\.\d+)/],
  ];

  const urls = new Set([...document.scripts].map(s => s.src).filter(Boolean));
  safe(() => performance.getEntriesByType('resource')
    .filter(e => /\.m?js(\?|$)/.test(e.name)).forEach(e => urls.add(e.name)));

  const sourceMaps = [], unread = [];
  const scan = (text, where) => {
    for (const [name, re] of codeSigs) {
      const m = text.match(re);
      if (m) add(name, { version: m[1], confidence: 'medium', evidence: 'code: ' + where });
    }
  };
  for (const url of urls) {
    const u = url.split('?')[0];
    const m = u.match(urlRe);
    if (m) add(alias[m[1].toLowerCase()], { version: m[2], evidence: 'URL: ' + u });
    try {
      const res = await fetch(url);
      if (!res.ok) { unread.push(url); continue; }
      const text = await res.text();
      scan(text, u.split('/').pop());
      const map = [...text.matchAll(/^\/\/[#@] sourceMappingURL=(\S+)/gm)].pop();
      if (map && !map[1].startsWith('data:')) sourceMaps.push(new URL(map[1], url).href);
    } catch { unread.push(url); }
  }
  [...document.scripts].filter(s => !s.src).forEach(s => scan(s.textContent, 'inline script'));

  /* 5) Report */
  const table = [...results].map(([name, r]) => ({
    name,
    version: [...r.versions].filter(Boolean).join(' | ') || '?',
    guess: [...r.guesses].join(' & ') || '-',
    confidence: r.confidence,
    evidence: [...r.evidence].slice(0, 3).join(' ; '),
  })).sort((a, b) => RANK[b.confidence] - RANK[a.confidence]);

  console.table(table);
  if (!table.length) console.log('Nothing detected.');
  if (sourceMaps.length) console.log('Source map references (check if accessible):', sourceMaps);
  if (unread.length) console.log('Could not read (CORS/CSP/HTTP), check in Burp:', unread);
  w.__spaReport = { table, sourceMaps, unread };
})();
