/* Player view · video first, built on the reports:
   the hero replay of one ball → every report question answered as a clip → one finding in full.
   Every table row, dot, pitch-map ball and measure below drives the video. */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, C = window.BioClip, Fd = window.BioFindings, LEVEL = U.LEVEL;
  var val = U.val, signed = U.signed, rangeText = U.rangeText;

  /* ---- Which player ------------------------------------------------------------- */
  var params = new URLSearchParams(location.search);
  var RANKP = function (p) { var s = B.statusOf(p); return s === 'absent' ? -2 : B.RANK[s]; };
  var order = B.players.slice().sort(function (a, b) {
    return RANKP(b) - RANKP(a) || B.flagsFor(b.id).length - B.flagsFor(a.id).length || a.code.localeCompare(b.code);
  });
  var pl = B.byId(params.get('id')) || order[0];
  var sections = Fd.forPlayer(pl);
  function sec(id) { return sections.filter(function (s) { return s.id === id; })[0]; }

  /* ---- Header ----------------------------------------------------------------------- */
  document.title = pl.name + ' · ' + pl.code + ' · Meridian';
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  document.getElementById('title').innerHTML = pl.name + ' <span class="ph-code">' + pl.code + '</span>';
  document.getElementById('sub').textContent = F.join(B.roles[pl.role], pl.style, S.title, F.date(S.date), S.time);
  var idx = order.indexOf(pl);
  U.setNav();
  if (U.FROM === 'players') { var bk = document.getElementById('backLink'); bk.href = 'players.html'; bk.lastChild.textContent = 'Players'; }
  document.getElementById('prevBtn').href = U.playerUrl(order[(idx - 1 + order.length) % order.length].id);
  document.getElementById('nextBtn').href = U.playerUrl(order[(idx + 1) % order.length].id);
  document.getElementById('pos').textContent = (idx + 1) + ' of ' + order.length;
  document.getElementById('q').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var q = e.target.value.trim().toLowerCase(); if (!q) return;
    var hit = B.players.filter(function (p) { return (p.name + ' ' + p.code).toLowerCase().indexOf(q) > -1; })[0];
    if (hit) location.href = U.playerUrl(hit.id);
    else MeridianToast.show('No player called "' + e.target.value.trim() + '"', { type: 'error' });
  });

  /* ---- Start: the section in the URL, else the worst finding ----------------------- */
  var current = sec(params.get('s')) || sections.slice().sort(function (a, b) { return B.RANK[b.level] - B.RANK[a.level]; })[0];
  var start = Object.assign({}, current.clip);
  if (params.get('area') && params.get('i') !== null) { start = { area: params.get('area'), i: +params.get('i'), key: params.get('m') || start.key }; }

  var heroEl = document.getElementById('hero');
  var hero = BioReplay.create(heroEl, {
    pl: pl, area: start.area, i: start.i, key: start.key,
    onChange: function () { if (hero) renderAll(); },
    onMoment: function (m) { if (hero) renderMoment(m); }
  });

  /* ---- This ball: what it was, and the measures at this moment ------------------------ */
  var momRows = document.getElementById('momRows');
  var OUTCOME = { control: 'In control', false: 'False shot', left: 'Left' };
  function meta() { return hero.rows().meta[hero.state.i]; }
  function renderDelivery() {
    var st = hero.state, e = meta(), a = B.areas[st.area], opp = e.opp ? B.byId(e.opp) : null;
    document.getElementById('dEyebrow').textContent = 'This ' + a.event + ' · ' + a.label;
    document.getElementById('dTitle').textContent = e.label;
    document.getElementById('dSub').textContent = F.join((st.i + 1) + ' of ' + hero.count(), e.net, e.time);
    var chips = [];
    if (st.area === 'bowling') {
      chips.push(e.typeLabel, B.LENGTH[e.length] + ' length', e.vals.pace ? val(e.vals.pace, 'km/h', 1) : null, opp ? 'to ' + opp.code + ' ' + opp.name : null, OUTCOME[e.outcome] + (e.falseKind && e.outcome === 'false' ? ', ' + e.falseKind : ''), e.plan);
    } else if (st.area === 'batting') {
      chips.push(e.typeLabel, opp ? opp.code + ' ' + opp.name : null, val(e.speed, 'km/h', 1), e.shot, OUTCOME[e.outcome] + (e.falseKind && e.outcome === 'false' ? ', ' + e.falseKind : ''), e.note);
    } else chips.push(S.fieldingDrill);
    document.getElementById('dCtx').innerHTML = chips.filter(Boolean).map(function (c) {
      var bad = /False shot|dismissal/.test(c);
      return '<span class="pill' + (bad ? ' bad' : '') + '">' + c + '</span>';
    }).join('');
    var p = document.getElementById('dPrev'), n = document.getElementById('dNext');
    p.disabled = st.i === 0; n.disabled = st.i === hero.count() - 1;
  }
  function renderMoment(m) {
    var st = hero.state;
    m = m || hero.momentOf(st.key);
    document.getElementById('momName').textContent = m.label;
    var here = hero.rows().filter(function (r) { return hero.momentOf(r.def.key).key === m.key && r.events[st.i] !== null; });
    momRows.innerHTML = here.length ? here.map(function (r) {
      var d = r.def, v = r.events[st.i], lv = hero.levelOf(r);
      return '<button class="mrow' + (d.key === st.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
        '<span class="mr-top"><span class="mr-name">' + d.label + (d.testing ? ' <span class="badge warning no-dot">In testing</span>' : '') + '</span><span class="mr-val">' + val(v, d.unit, d.dp) + '</span></span>' +
        U.rangeBar(v, r.range, r.events.filter(function (x) { return x !== null; }), lv) +
        '<span class="mr-foot"><span>Camp range ' + rangeText(r.range, d.unit, d.dp) + '</span>' +
          (lv === 'outside' ? '<span class="badge review">Outside his range</span>' : '<span>' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual</span>') + '</span></button>';
    }).join('') : '<div class="empty sm"><span class="empty-ic"><i class="ph ph-hourglass-medium"></i></span>' +
      '<span class="empty-title">Nothing measured at ' + m.label.toLowerCase() + '</span>' +
      '<span class="empty-text">Pick a moment under the video, or a finding below.</span></div>';
  }

  /* ---- Findings: each report question as a clip + its answer --------------------------- */
  var findingsEl = document.getElementById('findings');
  var flagged = sections.filter(function (s) { return s.level !== 'normal'; }).length;
  document.getElementById('fNote').textContent = sections.length + ' questions from the bowler, batter and RR reports' + (flagged ? ' · ' + flagged + ' need a look' : ' · all within his camp range') + ' · each clip opens in the video';
  function renderFindings() {
    findingsEl.innerHTML = sections.map(function (s) {
      var lv = LEVEL[s.level] || LEVEL.normal, c = s.clip;
      return '<div class="span-3 finding' + (s.id === current.id ? ' on' : '') + '">' + C.thumb({ id: pl.id, area: c.area, vs: 'pace', i: c.i, key: c.key, button: true, active: s.id === current.id,
        title: (s.no ? s.no + ' · ' : '') + s.tab, badge: s.level !== 'normal' ? { cls: lv.badge, text: lv.short } : null,
        meta: '<b class="fq">' + s.q + '</b><span class="fa">' + s.a + '</span>', label: s.q }).replace('data-clip ', 'data-clip data-section="' + s.id + '" ') + '</div>';
    }).join('');
    C.mount(findingsEl);
  }

  /* ---- One finding in full -------------------------------------------------------------- */
  var tabs = document.getElementById('tabs'), sectionEl = document.getElementById('section');
  function renderSection() {
    tabs.innerHTML = sections.map(function (s) {
      return '<button class="tab' + (s.id === current.id ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (s.id === current.id) + '" data-section="' + s.id + '">' +
        s.tab + (s.level !== 'normal' ? ' <span class="tab-dot ' + s.level + '"></span>' : '') + '</button>';
    }).join('');
    sectionEl.innerHTML = Fd.render(current, { pl: pl, i: hero.state.area === current.area ? hero.state.i : -1 });
    C.mount(sectionEl);
  }

  function renderAll() {
    var st = hero.state;
    history.replaceState(null, '', U.playerUrl(pl.id) + '&s=' + current.id + '&area=' + st.area + '&i=' + st.i + '&m=' + st.key);
    renderDelivery(); renderMoment(); renderFindings(); renderSection();
  }

  /* ---- Events: everything drives the video ------------------------------------------------ */
  function toHero() { heroEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function openSection(id, play) {
    current = sec(id);
    if (play) hero.load(Object.assign({}, current.clip)); else renderAll();
  }
  document.getElementById('dPrev').addEventListener('click', function () { hero.go(hero.state.i - 1); });
  document.getElementById('dNext').addEventListener('click', function () { hero.go(hero.state.i + 1); });
  momRows.addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) hero.select(b.dataset.key); });
  findingsEl.addEventListener('click', function (e) {
    var c = e.target.closest('[data-section]'); if (!c) return;
    openSection(c.dataset.section, true); toHero();
  });
  tabs.addEventListener('click', function (e) { var t = e.target.closest('[data-section]'); if (t) openSection(t.dataset.section, true); });
  sectionEl.addEventListener('click', function (e) {
    var clip = e.target.closest('[data-clip]');
    if (clip) { hero.load({ area: clip.dataset.area, i: +clip.dataset.i, key: clip.dataset.m }); toHero(); return; }
    var k = e.target.closest('[data-key]');
    if (k && B.DEF[k.dataset.key]) {
      var area = B.DEF[k.dataset.key].area;
      if (area === hero.state.area) hero.select(k.dataset.key);
      else hero.load({ area: area, i: Fd.worstOf(B.profile(pl, area).filter(function (r) { return r.def.key === k.dataset.key; })[0]), key: k.dataset.key });
      toHero(); return;
    }
    var b = e.target.closest('[data-i]');
    if (b) {
      var i = +b.dataset.i;
      if (current.area === hero.state.area) hero.go(i);
      else hero.load({ area: current.area, i: i, key: current.clip.key });
      toHero();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest('input, .clip-player')) return;
    if (e.key === '[') hero.go(hero.state.i - 1); else if (e.key === ']') hero.go(hero.state.i + 1);
  });

  renderAll();
})();
