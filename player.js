/* Player view · video first: the hero replay of one delivery, what changed as clips,
   then one area in depth. Every control below the video changes what the video shows. */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, C = window.BioClip, LEVEL = U.LEVEL;
  var val = U.val, signed = U.signed, rangeText = U.rangeText, spark = U.spark, scale = U.scale;
  var NOT_RECORDED = { bowling: "Didn't bowl this session", batting: "Didn't bat this session",
                       fielding: 'No fielding this session', running: 'No running recorded' };

  /* ---- Which player --------------------------------------------------------- */
  var params = new URLSearchParams(location.search);
  var RANKP = function (p) { var s = B.statusOf(p); return s === 'absent' ? -2 : B.RANK[s]; };
  var order = B.players.slice().sort(function (a, b) {
    return RANKP(b) - RANKP(a) || B.flagsFor(b.id).length - B.flagsFor(a.id).length || a.name.localeCompare(b.name);
  });
  var pl = B.byId(params.get('id')) || order[0];
  var flags = B.flagsFor(pl.id);
  var areaKeys = Object.keys(B.areas).filter(function (a) { return pl.areas[a] !== 'na'; });
  var dataAreas = pl.present ? areaKeys.filter(function (a) { return pl.areas[a] !== 'none'; }) : [];

  /* ---- Header ------------------------------------------------------------------- */
  var when = F.date(S.date);
  document.title = pl.name + ' · Biomechanics · Meridian';
  document.getElementById('ctx').textContent = F.join(S.phase, S.name, when);
  document.getElementById('title').textContent = pl.name;
  document.getElementById('sub').textContent = F.join(B.roles[pl.role], pl.style, S.name, when);
  var idx = order.indexOf(pl);
  U.setNav();
  if (U.FROM === 'players') { var bk = document.getElementById('backLink'); bk.href = 'players.html'; bk.lastChild.textContent = 'Players'; }
  document.getElementById('prevBtn').href = U.playerUrl(order[(idx - 1 + order.length) % order.length].id);
  document.getElementById('nextBtn').href = U.playerUrl(order[(idx + 1) % order.length].id);
  document.getElementById('pos').textContent = (idx + 1) + ' of ' + order.length;
  document.getElementById('q').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var q = e.target.value.trim().toLowerCase(); if (!q) return;
    var hit = B.players.filter(function (p) { return p.name.toLowerCase().indexOf(q) > -1; })[0];
    if (hit) location.href = U.playerUrl(hit.id);
    else MeridianToast.show('No player called "' + e.target.value.trim() + '"', { type: 'error' });
  });

  function trendTip(row) {
    var d = row.def;
    return 'Last ' + row.trend.length + ' sessions: ' + row.trend.map(function (v) { return val(v, d.unit, d.dp); }).join(', ') +
           ' · normal ' + rangeText(row.range, d.unit, d.dp);
  }
  function capEvent(area) { var e = B.areas[area].event; return e.charAt(0).toUpperCase() + e.slice(1); }
  function startFor(area, vs) {                    // the clip to open an area on: its flag's worst event, else the first headline measure's
    var f = flags.filter(function (x) { return x.area === area && (!x.vs || x.vs === (vs || x.vs)); })[0];
    if (f) return C.forFlag(f);
    var v = vs || 'pace', row = C.prof(pl.id, area, v).filter(function (r) { return r.def.head; })[0];
    return { area: area, vs: v, key: row.def.key, i: C.worst(row) };
  }

  /* ---- Empty page for a player with no data this session ------------------------- */
  var heroEl = document.getElementById('hero'), flagClips = document.getElementById('flagClips');
  var tabs = document.getElementById('tabs'), seg = document.getElementById('vsSeg'), panel = document.getElementById('panel');
  if (!dataAreas.length) {
    heroEl.innerHTML = '<div class="card hero-empty"><div class="empty"><span class="empty-ic"><i class="ph ph-video-camera-slash"></i></span>' +
      '<span class="empty-title">Not in ' + S.name + '</span><span class="empty-text">There are no clips of ' + pl.name +
      ' from this session. Their normal ranges carry over to the next session they attend.</span></div></div>';
    document.getElementById('deliv').innerHTML = '<span class="eyebrow">This session</span><p class="row-sub">Missed ' + S.name + '. Last seen ' +
      F.date(S.sessions[B.attendanceOf(pl.id).lastIndexOf(1)]) + '.</p>';
    document.getElementById('wcNote').textContent = '';
    flagClips.innerHTML = '<div class="card span-12"><div class="empty sm"><span class="empty-ic"><i class="ph ph-calendar-x"></i></span><span class="empty-title">Nothing to compare</span></div></div>';
    tabs.innerHTML = ''; panel.innerHTML = '';
    return;
  }

  /* ---- The hero video ---------------------------------------------------------- */
  var tab = null, allOpen = false;
  var start = (function () {
    var a = dataAreas.indexOf(params.get('area')) > -1 ? params.get('area') : null;
    if (a) {
      var s = startFor(a, params.get('vs'));
      if (params.get('m')) s.key = params.get('m');
      if (params.get('i') !== null) s.i = +params.get('i');
      return s;
    }
    return flags[0] && dataAreas.indexOf(flags[0].area) > -1 ? C.forFlag(flags[0]) : startFor(dataAreas[0]);
  })();

  var hero = BioReplay.create(heroEl, {
    pl: pl, area: start.area, vs: start.vs, i: start.i, key: start.key,
    onChange: function () { if (!hero) return; tab = hero.state.area; renderAll(); },
    onMoment: function (m) { if (hero) renderMoment(m); }
  });
  tab = hero.state.area;

  /* ---- This delivery + at this moment ----------------------------------------- */
  var momRows = document.getElementById('momRows');
  function renderDelivery() {
    var st = hero.state, rows = hero.rows(), r0 = rows[0], ev = B.areas[st.area].event;
    var outs = rows.filter(function (r) { return hero.levelOf(r) === 'outside'; }).length;
    var spd = { bowling: 'ball_speed', batting: 'bat_speed', fielding: 'throw_speed', running: 'top_speed' }[st.area], sr = hero.row(spd);
    document.getElementById('dEyebrow').textContent = F.join('This ' + ev, B.areas[st.area].label + (st.area === 'batting' ? ' vs ' + st.vs : ''));
    document.getElementById('dTitle').textContent = r0.eventLabels[st.i];
    document.getElementById('dSub').textContent = F.join((st.i + 1) + ' of ' + hero.count(), val(sr.events[st.i], sr.def.unit, sr.def.dp) + ' ' + sr.def.label.toLowerCase(),
      outs ? outs + (outs > 1 ? ' measures' : ' measure') + ' outside normal' : 'all within normal');
    var p = document.getElementById('dPrev'), n = document.getElementById('dNext');
    p.disabled = st.i === 0; n.disabled = st.i === hero.count() - 1;
    p.setAttribute('aria-label', 'Previous ' + ev); p.dataset.tip = 'Previous ' + ev;
    n.setAttribute('aria-label', 'Next ' + ev); n.dataset.tip = 'Next ' + ev;
  }
  function renderMoment(m) {
    var st = hero.state;
    m = m || hero.momentOf(st.key);
    document.getElementById('momName').textContent = m.label;
    var here = hero.rows().filter(function (r) { return hero.momentOf(r.def.key).key === m.key; });
    momRows.innerHTML = here.length ? here.map(function (r) {
      var d = r.def, v = r.events[st.i], lv = hero.levelOf(r);
      return '<button class="mrow' + (d.key === st.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
        '<span class="mr-top"><span class="mr-name">' + d.label + '</span><span class="mr-val">' + val(v, d.unit, d.dp) + '</span></span>' +
        U.rangeBar(v, r.range, r.events, lv) +
        '<span class="mr-foot"><span>Normal ' + rangeText(r.range, d.unit, d.dp) + '</span>' +
          (lv === 'outside' ? '<span class="badge review">Outside normal</span>' : '<span>' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual</span>') + '</span></button>';
    }).join('') : '<div class="empty sm"><span class="empty-ic"><i class="ph ph-hourglass-medium"></i></span>' +
      '<span class="empty-title">Nothing measured at ' + m.label.toLowerCase() + '</span>' +
      '<span class="empty-text">Pick a moment under the video, or a measure below.</span></div>';
  }

  /* ---- What changed: one clip per flag -------------------------------------------- */
  document.getElementById('wcNote').textContent = flags.length
    ? flags.length + (flags.length > 1 ? ' flags' : ' flag') + ' against the last ' + S.baselineSessions + ' sessions · each opens its worst ' + 'moment in the video'
    : 'Against the last ' + S.baselineSessions + ' sessions';
  function renderFlags() {
    var st = hero.state;
    if (!flags.length) {
      flagClips.innerHTML = '<div class="card span-12"><div class="empty sm"><span class="empty-ic"><i class="ph ph-check-circle"></i></span>' +
        '<span class="empty-title">Everything within normal</span><span class="empty-text">No measure moved outside ' + pl.name + "'s own normal range this session.</span></div></div>";
      return;
    }
    flagClips.innerHTML = flags.map(function (f) {
      var c = C.forFlag(f), r = c.row, v = r.events[c.i];
      var on = st.area === c.area && st.key === c.key && st.i === c.i && st.vs === c.vs;
      return '<div class="span-3">' + C.thumb({ id: pl.id, area: c.area, vs: c.vs, i: c.i, key: c.key, button: true, active: on,
        title: f.marker, badge: { cls: LEVEL[f.level].badge, text: LEVEL[f.level].short },
        meta: f.text + ' · ' + r.eventLabels[c.i].toLowerCase() + ': ' + val(v, r.def.unit, r.def.dp),
        label: 'Play ' + f.marker }) + '</div>';
    }).join('');
    C.mount(flagClips);
  }

  /* ---- Area in depth ---------------------------------------------------------------- */
  function renderTabs() {
    tabs.innerHTML = areaKeys.map(function (a) {
      var nf = flags.filter(function (f) { return f.area === a; }).length;
      return '<button class="tab' + (a === tab ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (a === tab) + '" data-area="' + a + '">' +
        B.areas[a].label + (nf ? ' <span class="count">' + nf + '</span>' : '') + '</button>';
    }).join('');
    seg.hidden = tab !== 'batting' || pl.areas.batting === 'none';
    [].forEach.call(seg.children, function (b) { b.classList.toggle('active', b.dataset.vs === hero.state.vs); });
  }
  function tile(row) {
    var d = row.def, pos = scale(row.trend.concat(row.range), 0.15), lv = row.level;
    return '<button class="mtile span-3' + (d.key === hero.state.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
      '<div class="mt-top"><span class="eyebrow">' + d.moment + '</span>' + (lv !== 'normal' ? '<span class="badge ' + LEVEL[lv].badge + '">' + LEVEL[lv].short + '</span>' : '') + '</div>' +
      '<div class="mt-label">' + d.label + '</div>' +
      '<div class="mt-val"><span class="mt-num">' + val(row.current, d.unit, d.dp) + '</span><span class="mt-diff ' + lv + '">' + signed(row.diff, d.unit, d.dp) + ' vs usual</span></div>' +
      '<div class="rangebar" data-tip="Normal ' + rangeText(row.range, d.unit, d.dp) + ' · this session ' + val(row.current, d.unit, d.dp) + '">' +
        '<span class="rb-band" style="left:' + pos(row.range[0]) + '%;width:' + (pos(row.range[1]) - pos(row.range[0])) + '%"></span>' +
        '<span class="rb-dot ' + lv + '" style="left:' + pos(row.current) + '%"></span></div>' +
      '<div class="mt-foot"><span>Normal ' + rangeText(row.range, d.unit, d.dp) + '</span><span data-tip="' + trendTip(row) + '">' + spark(row.trend, row.range) + '</span></div>' +
    '</button>';
  }
  function toReview(row) {
    var st = hero.state, d = row.def;
    var dist = function (v) { return v < row.range[0] ? row.range[0] - v : v > row.range[1] ? v - row.range[1] : 0; };
    var list = row.events.map(function (v, i) { return { v: v, i: i, out: dist(v) }; });
    var outside = list.filter(function (x) { return x.out > 0; }).sort(function (a, b) { return b.out - a.out; });
    var pick = outside.length ? outside.slice(0, 3) :
      list.slice().sort(function (a, b) { return Math.abs(b.v - row.usual) - Math.abs(a.v - row.usual); }).slice(0, 3);
    return '<div class="chart-head"><span class="eyebrow">' + (outside.length ? 'Worst ' + B.areas[st.area].events : 'Furthest from usual') +
        '<span class="chart-unit">' + d.label.toLowerCase() + '</span></span></div>' +
      '<div class="clip-list">' + pick.map(function (x) {
        return C.thumb({ id: pl.id, area: st.area, vs: st.vs, i: x.i, key: d.key, button: true, size: 'row', active: x.i === st.i,
          title: row.eventLabels[x.i], badge: x.out ? { cls: 'review', text: 'Outside' } : null,
          meta: val(x.v, d.unit, d.dp) + ' · ' + signed(Math.round((x.v - row.usual) * 10) / 10, d.unit, d.dp) + ' vs usual',
          label: 'Play ' + row.eventLabels[x.i] });
      }).join('') + '</div>';
  }
  function allMeasures(rows) {
    var st = hero.state, groups = [], seen = {}, ev = B.areas[st.area].event;
    rows.forEach(function (r) { if (!seen[r.def.moment]) { seen[r.def.moment] = []; groups.push(r.def.moment); } seen[r.def.moment].push(r); });
    var body = groups.map(function (g) {
      return '<tr class="grp"><td colspan="8"><span class="eyebrow">' + g + '</span></td></tr>' + seen[g].map(function (r) {
        var d = r.def, lv = r.level, dv = r.events[st.i];
        return '<tr class="clickable' + (d.key === st.key ? ' charted' : '') + '" data-key="' + d.key + '">' +
          '<td><span class="m-name">' + d.label + '</span>' + (d.hint ? ' <i class="ph ph-info soft" data-tip="' + d.hint + '" tabindex="0"></i>' : '') + '</td>' +
          '<td class="num' + (U.outside(dv, r.range) ? ' out-val' : '') + '">' + val(dv, d.unit, d.dp) + '</td>' +
          '<td class="num">' + val(r.current, d.unit, d.dp) + '</td>' +
          '<td class="num soft">' + rangeText(r.range, d.unit, d.dp) + '</td>' +
          '<td class="num">' + signed(r.diff, d.unit, d.dp) + '</td>' +
          '<td class="num">±' + val(r.spread, d.unit, 1) + '</td>' +
          '<td><span data-tip="' + trendTip(r) + '">' + spark(r.trend, r.range) + '</span></td>' +
          '<td>' + (lv === 'normal' ? '<span class="soft">Normal</span>' : '<span class="badge ' + LEVEL[lv].badge + '">' + LEVEL[lv].long + '</span>') + '</td></tr>';
      }).join('');
    }).join('');
    return '<div class="chart-head all-head">' +
        '<span class="eyebrow">All measures<span class="chart-unit">' + rows.length + ' · grouped by moment · select one to see it in the video</span></span>' +
        '<button class="btn sm ghost" type="button" id="toggleAll" aria-expanded="' + allOpen + '">' +
          (allOpen ? 'Hide all measures <i class="ph ph-caret-up"></i>' : 'Show all ' + rows.length + ' measures <i class="ph ph-caret-down"></i>') + '</button></div>' +
      '<div class="all-wrap"' + (allOpen ? '' : ' hidden') + '>' +
        '<table class="dtable compact measures"><thead><tr>' +
          '<th>Measure</th><th class="num">This ' + ev + '</th><th class="num">Session average</th><th class="num">Normal range</th><th class="num">vs usual</th>' +
          '<th class="num" data-tip="How much it varied from one ' + ev + ' to the next">' + U.eachTo(st.area, true) + '</th><th>Last 6 sessions</th><th>Status</th>' +
        '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function renderPanel() {
    renderTabs();
    if (pl.areas[tab] === 'none') {
      panel.innerHTML = '<div class="card"><div class="empty"><span class="empty-ic"><i class="ph ' + B.areas[tab].icon + '"></i></span>' +
        '<span class="empty-title">' + NOT_RECORDED[tab] + '</span><span class="empty-text">' + B.areas[tab].label + ' clips and measures for ' + pl.name +
        ' appear after the next session they ' + (tab === 'bowling' ? 'bowl' : tab === 'batting' ? 'bat' : 'train') + ' in.</span></div></div>';
      return;
    }
    var st = hero.state, rows = hero.rows();
    var heads = rows.filter(function (r) { return r.level !== 'normal'; })
      .concat(rows.filter(function (r) { return r.level === 'normal' && r.def.head; })).slice(0, 4);
    var sel = hero.row();
    panel.innerHTML = '<div class="grid">' +
      heads.map(tile).join('') +
      '<div class="card span-8">' + U.ballPlot(sel, { area: st.area, current: st.i,
        note: 'Ringed = the ' + B.areas[st.area].event + ' in the video. Shaded band = ' + pl.name.split(' ')[0] + "'s normal range. Select a " + B.areas[st.area].event + ' to play it.' }) + '</div>' +
      '<div class="card outline span-4">' + toReview(sel) + '</div>' +
      '<div class="card span-12">' + allMeasures(rows) + '</div></div>';
    C.mount(panel);
  }

  function renderAll() {
    var st = hero.state;
    history.replaceState(null, '', U.playerUrl(pl.id) + '&area=' + st.area + (st.area === 'batting' ? '&vs=' + st.vs : '') + '&i=' + st.i + '&m=' + st.key);
    renderDelivery(); renderMoment(); renderFlags(); renderPanel();
  }

  /* ---- Events: everything drives the video ------------------------------------------- */
  function toHero() { heroEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  document.getElementById('dPrev').addEventListener('click', function () { hero.go(hero.state.i - 1); });
  document.getElementById('dNext').addEventListener('click', function () { hero.go(hero.state.i + 1); });
  momRows.addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) hero.select(b.dataset.key); });
  flagClips.addEventListener('click', function (e) {
    var c = e.target.closest('[data-clip]'); if (!c) return;
    hero.load({ area: c.dataset.area, vs: c.dataset.vs, i: +c.dataset.i, key: c.dataset.m }); toHero();
  });
  tabs.addEventListener('click', function (e) {
    var t = e.target.closest('[data-area]'); if (!t) return;
    var a = t.dataset.area;
    if (pl.areas[a] === 'none') { tab = a; renderPanel(); return; }
    var s = startFor(a); hero.load({ area: a, vs: s.vs, i: s.i, key: s.key });
  });
  seg.addEventListener('click', function (e) {
    var t = e.target.closest('[data-vs]'); if (!t) return;
    var s = startFor('batting', t.dataset.vs); hero.load({ vs: t.dataset.vs, i: s.i, key: s.key });
  });
  panel.addEventListener('click', function (e) {
    if (e.target.closest('#toggleAll')) { allOpen = !allOpen; renderPanel(); return; }
    var t = e.target.closest('.mtile, tr[data-key]');
    if (t) { hero.select(t.dataset.key); toHero(); return; }
    var dot = e.target.closest('.bp-dot');
    if (dot) { hero.go(+dot.dataset.i); toHero(); return; }
    var c = e.target.closest('[data-clip]');
    if (c) { hero.go(+c.dataset.i); toHero(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest('input, .clip-player')) return;
    if (e.key === '[') hero.go(hero.state.i - 1); else if (e.key === ']') hero.go(hero.state.i + 1);
  });

  renderAll();
})();
