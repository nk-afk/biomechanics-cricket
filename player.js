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
  /* a trialist only has the day(s) he played: open the right one */
  var myDays = B.daysOf(pl);
  if (myDays.indexOf(B.day) < 0) { params.set('day', myDays[0]); if (myDays[0] === 1) params.delete('day'); location.replace('player.html?' + params.toString()); return; }
  var allSections = Fd.forPlayer(pl);
  function sec(id) { return allSections.filter(function (s) { return s.id === id; })[0]; }

  /* ---- Three tabs (Pragya, 9 Dec): running & movement load · bowling/batting & throwing · biomechanics.
     Each tab shows its own findings; the page is otherwise unchanged. */
  var GROUPS = {
    running: ['running'],
    bowling: ['deliveries', 'session', 'pitch', 'speed', 'variations', 'scoring', 'bytype', 'quick', 'fielding'],
    biomech: ['action', 'separation', 'release', 'technique', 'issue']
  };
  function groupOf(id) { for (var g in GROUPS) if (GROUPS[g].indexOf(id) > -1) return g; return 'bowling'; }
  function inGroup(g) { return allSections.filter(function (s) { return groupOf(s.id) === g; }); }
  function worstIn(list) { return list.slice().sort(function (a, b) { return B.RANK[b.level] - B.RANK[a.level]; })[0]; }
  var group = GROUPS[params.get('g')] ? params.get('g') : (params.get('s') ? null : 'running'), sections = allSections;
  if (!B.isBowler(pl)) document.getElementById('bowlTabLabel').textContent = 'Batting & throwing';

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
  var daySeg = document.getElementById('daySeg');                     // days 2–3 trialists: switch day
  if (myDays.length > 1) {
    daySeg.hidden = false;
    daySeg.innerHTML = myDays.map(function (d) {
      var q = new URLSearchParams(location.search); q.set('day', d); ['s', 'area', 'i', 'm'].forEach(function (k) { q.delete(k); });
      return '<a class="tab' + (d === B.day ? ' active' : '') + '" href="player.html?' + q.toString() + '"' + (d === B.day ? ' aria-current="page"' : '') + '>Day ' + d + '</a>';
    }).join('');
  }
  document.getElementById('q').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var q = e.target.value.trim().toLowerCase(); if (!q) return;
    var hit = B.players.filter(function (p) { return (p.name + ' ' + p.code).toLowerCase().indexOf(q) > -1; })[0];
    if (hit) location.href = U.playerUrl(hit.id);
    else MeridianToast.show('No player called "' + e.target.value.trim() + '"', { type: 'error' });
  });

  /* ---- Views: the profile (whole camp) and the three N04 tabs (video first) ------- */
  var view = params.get('view') || 'session';                                   // opens on Running & movement load (Pragya); Profile is the last tab
  var viewSeg = document.getElementById('viewSeg'), vProfile = document.getElementById('viewProfile'), vSession = document.getElementById('viewSession');
  function setView(v, keepScroll) {
    view = v; renderFocus(v === 'profile' ? 'profile' : group);
    vProfile.hidden = v !== 'profile'; vSession.hidden = v !== 'session';
    [].forEach.call(viewSeg.children, function (b) { var on = b.dataset.view === v && (v === 'profile' || b.dataset.group === group); b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    if (v === 'profile') { hero && hero.pause(); history.replaceState(null, '', U.playerUrl(pl.id) + '&view=profile'); }
    else if (hero) renderAll();
    if (!keepScroll) window.scrollTo(0, 0);
  }

  /* ---- Start: the section in the URL, else the worst finding ----------------------- */
  /* a tab opens on its first finding (per delivery first); Biomechanics opens on the one that needs a look */
  function openerOf(g) { var l = inGroup(g); return g === 'biomech' ? worstIn(l) : l[0]; }
  var current = sec(params.get('s')) || (group ? openerOf(group) : worstIn(allSections));
  /* The video sits on the Biomechanics tab only (running and bowling need no angles) */
  var heroSec = document.getElementById('heroSec');
  function heroOn() { return group === 'biomech'; }
  function setGroup(g) {
    group = g; sections = inGroup(g); if (groupOf(current.id) !== g) current = openerOf(g);
    heroSec.hidden = !heroOn(); if (!heroOn() && typeof hero !== 'undefined' && hero) hero.pause();
    renderFocus(view === 'profile' ? 'profile' : g);
  }
  setGroup(group || groupOf(current.id));
  var start = Object.assign({}, current.clip);
  if (params.get('area') && params.get('i') !== null) { start = { area: params.get('area'), i: +params.get('i'), key: params.get('m') || start.key }; }

  var heroEl = document.getElementById('hero'), kinoEl = document.getElementById('kino');
  var hero = BioReplay.create(heroEl, {
    pl: pl, area: start.area, i: start.i, key: start.key,
    onChange: function () { if (hero) renderAll(); },
    onMoment: function (m) { if (hero) { markRow(); BioKino.mark(kinoEl, m.key); } }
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
  /* Summary of this ball, beside the video (Pragya, 9 Dec): fixed for the ball, it does not move with the video.
     Speeds and the run-up's peak acceleration and deceleration on top, then every angle measured on this ball. */
  var FACT_KEYS = { runup: 1, pace: 1 };
  function renderMoment() {
    var st = hero.state, e = meta(), bowl = st.area === 'bowling';
    document.getElementById('sumHead').textContent = bowl ? 'This delivery' : 'This ball';
    var facts = [];
    if (bowl) {
      var d = B.deliveries(pl)[st.i] || {};
      facts.push(['Highest speed', val(d.maxRunup, 'km/h', 1) + ' <span class="soft">top of the run-up</span>'],
                 ['Lowest speed', val(d.lowSpeed, 'km/h', 1) + ' <span class="soft">front-foot landing</span>'],
                 ['Peak acceleration', val(d.runAccel, 'm/s²', 1) + ' <span class="soft">run-up</span>'],
                 ['Peak deceleration', val(d.runDecel, 'm/s²', 1) + ' <span class="soft">front-foot landing</span>'],
                 ['Ball speed', val(d.ballSpeed, 'km/h', 1) + (d.type === 'SL' ? ' <span class="soft">slower ball</span>' : '')],
                 ['Run-up speed at release', val(d.atRelease, 'km/h', 1)]);
    } else if (st.area === 'batting') {
      facts.push(['Ball speed faced', val(e.speed, 'km/h', 1)], ['Shot', e.shot || F.MISSING]);
    }
    var fEl = document.getElementById('sumFacts');
    fEl.hidden = !facts.length;
    fEl.innerHTML = facts.map(function (x) { return '<div class="pf-fact"><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('');
    var here = hero.rows().filter(function (r) { return !FACT_KEYS[r.def.key] && r.events[st.i] !== null; });
    momRows.innerHTML = here.map(function (r) {
      var d = r.def, v = r.events[st.i], lv = hero.levelOf(r);
      return '<button class="mrow' + (d.key === st.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
        '<span class="mr-top"><span class="mr-name">' + d.label + '</span><span class="mr-val">' + val(v, d.unit, d.dp) + '</span></span>' +
        U.rangeBar(v, r.range, r.events.filter(function (x) { return x !== null; }), lv) +
        '<span class="mr-foot"><span>Camp range ' + rangeText(r.range, d.unit, d.dp) + '</span>' +
          (lv === 'outside' ? '<span class="mr-out">Outside his range</span>' : '<span>' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual</span>') + '</span></button>';
    }).join('');
  }
  function markRow() { [].forEach.call(momRows.children, function (b) { b.classList.toggle('active', b.dataset.key === hero.state.key); }); }

  /* ---- Focus: his ONE headline, above the tabs. Running and Bowling/Batting lead with their own number
     and a "watch" link (no name line: the page header already says who). Biomechanics has none: the
     video is the anchor and every flag sits beside it. Profile keeps attention.js's headline. ---- */
  function focusRow(o) {
    return '<div class="card fl-list"><a class="fl-row fl-self" href="' + o.href + '"' + (o.watch ? ' data-watch="' + o.watch.i + '" data-area="bowling" data-m="' + o.watch.m + '"' : '') + '><span class="fl-media"><span class="fl-num"><b>' + o.n + '</b><span>' + o.unit + '</span></span></span>' +
      '<span class="fl-body"><span class="fl-what">' + o.what + '</span><span class="fl-do"><i class="ph ph-' + (o.play ? 'play-circle' : 'arrow-right') + '"></i>' + o.next + '</span></span>' +
      '<i class="ph ph-caret-right chev"></i></a></div>';
  }
  function watchHref(i, key) { return U.playerUrl(pl.id) + '&g=biomech&area=bowling&i=' + i + '&m=' + key; }
  function renderFocus(g) {
    var el = document.getElementById('focus'), D = B.deliveries(pl), L = B.runningLoad(pl);
    el.hidden = g === 'biomech';
    if (g === 'biomech') { el.innerHTML = ''; return; }   // the video is the anchor; every flag is already beside it and on the section tabs
    if (g === 'running') {
      var fr = D.length ? D.reduce(function (m, d) { return d.maxRunup > m.maxRunup ? d : m; }) : null;
      el.innerHTML = focusRow({ n: val(L.topSpeed, '', 1).trim(), unit: 'top speed, km/h',
        what: 'Top speed <b>' + val(L.topSpeed, 'km/h', 1) + '</b> <span class="soft">· ' + F.num(L.distance) + ' m, ' + L.accels + ' accelerations, ' + L.decels + ' decelerations today</span>',
        href: fr ? watchHref(fr.i, 'runup') : U.playerUrl(pl.id) + '&g=running&s=running', play: !!fr, watch: fr ? { i: fr.i, m: 'runup' } : null,
        next: fr ? 'Watch his fastest run-up · ' + fr.label : 'See his running and movement below' });
    } else if (g === 'bowling' && D.length) {
      var fb = D.filter(function (d) { return d.type !== 'SL'; }).reduce(function (m, d) { return d.ballSpeed > m.ballSpeed ? d : m; });
      el.innerHTML = focusRow({ n: val(fb.ballSpeed, '', 1).trim(), unit: 'fastest ball, km/h',
        what: 'Fastest ball <b>' + val(fb.ballSpeed, 'km/h', 1) + '</b> <span class="soft">· ' + D.length + ' deliveries today</span>',
        href: watchHref(fb.i, 'pace'), play: true, watch: { i: fb.i, m: 'pace' }, next: 'Watch his fastest ball · ' + fb.label });
    } else if (g === 'bowling') {
      var ev = B.eventsOf(pl, 'batting'), played = ev.filter(function (e) { return e.outcome !== 'left'; });
      var ctrl = Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / (played.length || 1));
      el.innerHTML = focusRow({ n: ctrl + '%', unit: 'in control',
        what: 'In control of <b>' + ctrl + '%</b> <span class="soft">· ' + ev.length + ' balls faced, ' + played.filter(function (e) { return e.outcome === 'false'; }).length + ' false shots</span>',
        href: U.playerUrl(pl.id) + '&g=bowling&s=session', next: 'See every bowler he faced below' });
    } else {
      var x = window.BioAttention.of(pl);
      el.innerHTML = x.status !== 'normal' && x.lead
        ? '<div class="card fl-list">' + window.BioAttention.row(x).replace('<a class="fl-row"', '<a class="fl-row fl-self"').replace(' more on his page', ' more below') + '</div>'
        : '<div class="fl-calm"><i class="ph ph-check-circle"></i><span>Within his own range on everything measured in ' + S.id + '</span></div>';
    }
    C.mount(el);
  }

  /* ---- One finding in full -------------------------------------------------------------- */
  var tabs = document.getElementById('tabs'), sectionEl = document.getElementById('section');
  function renderSection() {
    tabs.parentNode.hidden = sections.length < 2;                       // one section (Running): no tab bar, just the page
    tabs.innerHTML = sections.map(function (s) {
      return '<button class="tab' + (s.id === current.id ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (s.id === current.id) + '" data-section="' + s.id + '">' +
        s.tab + (s.level !== 'normal' ? ' <span class="tab-dot ' + s.level + '"></span>' : '') + '</button>';
    }).join('');
    sectionEl.innerHTML = Fd.render(current, { pl: pl, i: hero.state.area === current.area ? hero.state.i : -1, inVideo: heroOn() });
    C.mount(sectionEl);
  }

  function renderAll() {
    var st = hero.state;
    if (view !== 'session') { renderDelivery(); renderMoment(); renderSection(); return; }
    history.replaceState(null, '', U.playerUrl(pl.id) + '&g=' + group + '&s=' + current.id + '&area=' + st.area + '&i=' + st.i + '&m=' + st.key);
    renderDelivery(); renderMoment(); renderKino(); renderSection();
  }
  function renderKino() { BioKino.render(kinoEl, hero); BioKino.mark(kinoEl, hero.momentOf(hero.state.key).key); }
  kinoEl.addEventListener('click', function (e) { var b = e.target.closest('[data-moment]'); if (b) { hero.seekMoment(b.dataset.moment); toHero(); } });

  /* ---- Events: everything drives the video ------------------------------------------------ */
  function toHero() { if (heroOn()) heroEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function openSection(id, play) {
    current = sec(id); setGroup(groupOf(id));
    if (play) hero.load(Object.assign({}, current.clip)); else renderAll();
  }
  document.getElementById('dPrev').addEventListener('click', function () { hero.go(hero.state.i - 1); });
  document.getElementById('dNext').addEventListener('click', function () { hero.go(hero.state.i + 1); });
  momRows.addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) hero.select(b.dataset.key); });
  tabs.addEventListener('click', function (e) { var t = e.target.closest('[data-section]'); if (t) openSection(t.dataset.section, heroOn()); });

  /* ---- A clip, larger: on Biomechanics it plays in the video above; elsewhere it opens in a dialog ---- */
  var dlg = document.getElementById('clipDlg'), dlgHost = document.getElementById('clipHost'), popup = null;
  function ballLabel(area, i) { var e = (B.eventsOf(pl, area) || [])[i]; return e ? e.label : 'Ball ' + (i + 1); }
  function openClip(spec) {
    dlgHost.innerHTML = '';
    document.getElementById('clipDlgTitle').textContent = F.join(pl.name, B.areas[spec.area].label, ballLabel(spec.area, spec.i));
    popup = BioReplay.create(dlgHost, { pl: pl, area: spec.area, i: spec.i, key: spec.key,
      onChange: function () { if (popup) document.getElementById('clipDlgTitle').textContent = F.join(pl.name, B.areas[popup.state.area].label, ballLabel(popup.state.area, popup.state.i)); } });
    MeridianDialog.open(dlg);
    var v = dlgHost.querySelector('video'); if (v) v.play().catch(function () {});
  }
  dlg.addEventListener('close', function () { dlgHost.innerHTML = ''; popup = null; });
  function show(spec) {
    if (heroOn()) { if (spec.area === hero.state.area && spec.i === hero.state.i && spec.key) hero.select(spec.key); else hero.load(spec); toHero(); }
    else openClip(spec);
  }
  function watchFrom(e) {
    var w = e.target.closest('[data-watch]'); if (!w) return false;
    e.preventDefault(); show({ area: w.dataset.area || 'bowling', i: +w.dataset.watch, key: w.dataset.m || 'pace' }); return true;
  }
  document.getElementById('focus').addEventListener('click', function (e) { if (!heroOn()) watchFrom(e); });
  sectionEl.addEventListener('click', function (e) {
    if (watchFrom(e)) return;
    var clip = e.target.closest('[data-clip]');
    if (clip) { show({ area: clip.dataset.area, i: +clip.dataset.i, key: clip.dataset.m }); return; }
    var k = e.target.closest('[data-key]');
    if (k && B.DEF[k.dataset.key]) {
      var area = B.DEF[k.dataset.key].area;
      if (heroOn() && area === hero.state.area) { hero.select(k.dataset.key); toHero(); }
      else show({ area: area, i: Fd.worstOf(B.profile(pl, area).filter(function (r) { return r.def.key === k.dataset.key; })[0]), key: k.dataset.key });
      return;
    }
    var b = e.target.closest('[data-i]');
    if (b) {
      var i = +b.dataset.i;
      if (heroOn() && current.area === hero.state.area) { hero.go(i); toHero(); }
      else show({ area: current.area, i: i, key: current.clip.key });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest('input, .clip-player')) return;
    if (e.key === '[') hero.go(hero.state.i - 1); else if (e.key === ']') hero.go(hero.state.i + 1);
  });

  /* ---- Profile: rendered once; its links open the N04 view on the right finding ------------ */
  BioProfile.render(vProfile, pl);
  viewSeg.addEventListener('click', function (e) {
    var b = e.target.closest('[data-view]'); if (!b) return;
    if (b.dataset.group && (b.dataset.group !== group || view !== 'session')) {
      var changed = b.dataset.group !== group;
      setGroup(b.dataset.group);
      if (changed && heroOn()) hero.load(Object.assign({}, current.clip));
    }
    setView(b.dataset.view);
  });
  vProfile.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) { setView('session'); openSection(o.dataset.open, true); return; }
    var k = e.target.closest('[data-key]');
    if (k && B.DEF[k.dataset.key]) {
      var area = B.DEF[k.dataset.key].area, r = B.profile(pl, area).filter(function (x) { return x.def.key === k.dataset.key; })[0];
      setView('session');
      hero.load({ area: area, i: Fd.worstOf(r), key: k.dataset.key });
    }
  });

  renderAll();
  setView(view, true);
})();
