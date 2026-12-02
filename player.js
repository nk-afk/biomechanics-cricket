/* Player view · one player's biomechanics for this session, area by area */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session;

  var U = window.BioUI, LEVEL = U.LEVEL;
  var NOT_RECORDED = { bowling: "Didn't bowl this session", batting: "Didn't bat this session",
                       fielding: 'No fielding this session', running: 'No running recorded' };
  var FIG = { bowling: 'ph-person-simple-throw', batting: 'ph-cricket', fielding: 'ph-hand-grabbing', running: 'ph-person-simple-run' };

  var val = U.val, signed = U.signed, rangeText = U.rangeText, spark = U.spark, scale = U.scale;

  /* ---- Which player ------------------------------------------------------- */
  var params = new URLSearchParams(location.search);
  var RANKP = function (p) { var s = B.statusOf(p); return s === 'absent' ? -2 : B.RANK[s]; };
  var order = B.players.slice().sort(function (a, b) {
    return RANKP(b) - RANKP(a) || B.flagsFor(b.id).length - B.flagsFor(a.id).length || a.name.localeCompare(b.name);
  });
  var pl = B.byId(params.get('id')) || order[0];
  var flags = B.flagsFor(pl.id);
  var areaKeys = Object.keys(B.areas).filter(function (a) { return pl.areas[a] !== 'na'; });

  var state = {
    area: areaKeys.indexOf(params.get('area')) > -1 ? params.get('area') : (flags[0] ? flags[0].area : areaKeys[0]),
    vs: params.get('vs') === 'spin' ? 'spin' : 'pace',
    key: params.get('m') || null,
    allOpen: false
  };
  if (!params.get('vs')) { var bf = flags.filter(function (f) { return f.area === 'batting' && f.vs; })[0]; if (bf) state.vs = bf.vs; }

  /* ---- Header ------------------------------------------------------------- */
  var when = F.date(S.date);
  document.title = pl.name + ' · Biomechanics · Meridian';
  document.getElementById('ctx').textContent = F.join(S.phase, S.name, when);
  document.getElementById('title').textContent = pl.name;
  document.getElementById('sub').textContent = F.join(B.roles[pl.role], pl.style, S.name, when);
  var idx = order.indexOf(pl);
  function link(p) { return U.playerUrl(p.id); }
  U.setNav();
  if (U.FROM === 'players') { var bk = document.getElementById('backLink'); bk.href = 'players.html'; bk.lastChild.textContent = 'Players'; }
  document.getElementById('prevBtn').href = link(order[(idx - 1 + order.length) % order.length]);
  document.getElementById('nextBtn').href = link(order[(idx + 1) % order.length]);
  document.getElementById('pos').textContent = (idx + 1) + ' of ' + order.length;
  document.getElementById('q').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var q = e.target.value.trim().toLowerCase(); if (!q) return;
    var hit = B.players.filter(function (p) { return p.name.toLowerCase().indexOf(q) > -1; })[0];
    if (hit) location.href = link(hit);
    else MeridianToast.show('No player called "' + e.target.value.trim() + '"', { type: 'error' });
  });

  /* ---- Small shared pieces ------------------------------------------------- */
  function trendTip(row) {
    var d = row.def;
    return 'Last ' + row.trend.length + ' sessions: ' + row.trend.map(function (v) { return val(v, d.unit, d.dp); }).join(', ') +
           ' · normal ' + rangeText(row.range, d.unit, d.dp);
  }
  function soon(what) { MeridianToast.show(what + ' is the next screen to build', { type: 'info' }); }

  /* ---- What changed --------------------------------------------------------- */
  var changes = document.getElementById('changes');
  document.getElementById('wcCount').textContent = flags.length ? flags.length + (flags.length > 1 ? ' flags' : ' flag') : '';
  document.getElementById('wcNote').textContent = 'Against the last ' + S.baselineSessions + ' sessions';
  if (!pl.present) {
    changes.innerHTML = '<div class="empty sm"><span class="empty-ic"><i class="ph ph-calendar-x"></i></span>' +
      '<span class="empty-title">Not in ' + S.name + '</span>' +
      '<span class="empty-text">Nothing was recorded for ' + pl.name + ' in this session. Their normal ranges carry over to the next session they attend.</span></div>';
  } else if (!flags.length) {
    changes.innerHTML = '<div class="empty sm"><span class="empty-ic"><i class="ph ph-check-circle"></i></span>' +
      '<span class="empty-title">Everything within normal</span>' +
      '<span class="empty-text">No measure moved outside ' + pl.name + "'s own normal range this session.</span></div>";
  } else {
    changes.innerHTML = flags.map(function (f) {
      var a = B.areas[f.area];
      return '<a class="list-row na-row" href="#detail" data-area="' + f.area + '" data-key="' + f.key + '"' + (f.vs ? ' data-vs="' + f.vs + '"' : '') + '>' +
        '<span class="avatar area-ic"><i class="ph ' + a.icon + '"></i></span>' +
        '<div class="grow">' +
          '<div class="row-title">' + f.marker + '</div>' +
          '<div class="row-sub">' + f.text + '</div>' +
          '<div class="na-meta"><span class="chip"><i class="ph ' + a.icon + '"></i>' + a.label + '</span>' +
            '<span class="chip"><i class="ph ph-clock-counter-clockwise"></i>' + f.since + '</span></div>' +
        '</div>' +
        '<div class="na-trend"><span data-tip="Last 6 sessions: ' + f.trend.map(function (v) { return val(v, f.unit); }).join(', ') +
          ' · normal ' + rangeText(f.range, f.unit) + '">' + spark(f.trend, f.range) + '</span><span class="soft">Last 6 sessions</span></div>' +
        '<span class="badge ' + LEVEL[f.level].badge + '">' + LEVEL[f.level].long + '</span>' +
        '<i class="ph ph-caret-right chev"></i></a>';
    }).join('');
  }

  /* ---- Areas card ----------------------------------------------------------- */
  function areaStatus(a) {
    var st = pl.present ? pl.areas[a] : 'none';
    if (LEVEL[st]) return '<span class="badge ' + LEVEL[st].badge + '">' + LEVEL[st].long + '</span>';
    return '<span class="soft">—</span>';
  }
  function areaSub(a) {
    if (!pl.present) return 'Not in session';
    if (pl.areas[a] === 'none') return NOT_RECORDED[a];
    var n = B.profile(pl, a, 'pace')[0].events.length + (a === 'batting' ? B.profile(pl, a, 'spin')[0].events.length : 0);
    return F.num(n) + ' ' + B.areas[a].events + ' measured';
  }
  document.getElementById('areas').innerHTML = areaKeys.map(function (a) {
    return '<a class="list-row area-row" href="#detail" data-area="' + a + '">' +
      '<span class="avatar"><i class="ph ' + B.areas[a].icon + '"></i></span>' +
      '<div class="grow"><div class="row-title">' + B.areas[a].label + '</div><div class="row-sub">' + areaSub(a) + '</div></div>' +
      areaStatus(a) + '<i class="ph ph-caret-right chev"></i></a>';
  }).join('');

  /* ---- Tabs ------------------------------------------------------------------ */
  var tabs = document.getElementById('tabs'), seg = document.getElementById('vsSeg'), panel = document.getElementById('panel');
  function renderTabs() {
    tabs.innerHTML = areaKeys.map(function (a) {
      var n = flags.filter(function (f) { return f.area === a; }).length;
      return '<button class="tab' + (a === state.area ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (a === state.area) + '" data-area="' + a + '">' +
        B.areas[a].label + (n ? ' <span class="count">' + n + '</span>' : '') + '</button>';
    }).join('');
    seg.hidden = state.area !== 'batting' || !pl.present || pl.areas.batting === 'none';
    [].forEach.call(seg.children, function (b) { b.classList.toggle('active', b.dataset.vs === state.vs); });
  }

  /* ---- Panel pieces ------------------------------------------------------------ */
  function tile(row) {
    var d = row.def, all = row.trend.concat(row.range), pos = scale(all, 0.15);
    var lv = row.level, diffTxt = signed(row.diff, d.unit, d.dp) + ' vs usual';
    return '<button class="mtile span-3' + (row.def.key === state.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
      '<div class="mt-top"><span class="eyebrow">' + d.moment + '</span>' +
        (lv !== 'normal' ? '<span class="badge ' + LEVEL[lv].badge + '">' + LEVEL[lv].short + '</span>' : '') + '</div>' +
      '<div class="mt-label">' + d.label + '</div>' +
      '<div class="mt-val"><span class="mt-num">' + val(row.current, d.unit, d.dp) + '</span><span class="mt-diff ' + lv + '">' + diffTxt + '</span></div>' +
      '<div class="rangebar" data-tip="Normal ' + rangeText(row.range, d.unit, d.dp) + ' · this session ' + val(row.current, d.unit, d.dp) + '">' +
        '<span class="rb-band" style="left:' + pos(row.range[0]) + '%;width:' + (pos(row.range[1]) - pos(row.range[0])) + '%"></span>' +
        '<span class="rb-dot ' + lv + '" style="left:' + pos(row.current) + '%"></span></div>' +
      '<div class="mt-foot"><span>Normal ' + rangeText(row.range, d.unit, d.dp) + '</span><span data-tip="' + trendTip(row) + '">' + spark(row.trend, row.range) + '</span></div>' +
    '</button>';
  }

  function ballPlot(row) { return U.ballPlot(row, { area: state.area, name: pl.name.split(' ')[0] }); }

  function toReview(row) {
    var d = row.def, mid = row.usual;
    var dist = function (v) { return v < row.range[0] ? row.range[0] - v : v > row.range[1] ? v - row.range[1] : 0; };
    var list = row.events.map(function (v, i) { return { v: v, i: i, out: dist(v) }; });
    var outside = list.filter(function (x) { return x.out > 0; }).sort(function (a, b) { return b.out - a.out; });
    var pick = outside.length ? outside.slice(0, 4) :
      list.sort(function (a, b) { return Math.abs(b.v - mid) - Math.abs(a.v - mid); }).slice(0, 3);
    var head = '<div class="chart-head"><span class="eyebrow">' + (outside.length ? 'To review' : 'Furthest from usual') +
      '<span class="chart-unit">' + B.areas[state.area].events + '</span></span></div>';
    var rows = pick.map(function (x) {
      return '<a class="review-row rr-link" href="' + U.replayUrl(pl.id, state.area, state.vs, x.i, row.def.key) + '">' +
        '<div class="rr-thumb"><span class="rr-fig"><i class="ph ' + FIG[state.area] + '"></i></span><span class="dur">00:0' + (3 + x.i % 4) + '</span></div>' +
        '<div class="rr-body"><div class="rr-title">' + row.eventLabels[x.i] + (x.out ? ' <span class="tag flag">Outside</span>' : '') + '</div>' +
        '<div class="rr-meta">' + val(x.v, d.unit, d.dp) + ' · ' + signed(Math.round((x.v - mid) * 10) / 10, d.unit, d.dp) + ' vs usual</div></div></a>';
    }).join('');
    return head + '<div class="review-list">' + rows + '</div>' +
      '<p class="chart-note">Each opens the replay with the skeleton overlay and the angle at every key moment.</p>';
  }

  function allMeasures(rows) {
    var groups = [], seen = {};
    rows.forEach(function (r) { if (!seen[r.def.moment]) { seen[r.def.moment] = []; groups.push(r.def.moment); } seen[r.def.moment].push(r); });
    var body = groups.map(function (g) {
      return '<tr class="grp"><td colspan="7"><span class="eyebrow">' + g + '</span></td></tr>' + seen[g].map(function (r) {
        var d = r.def, st = r.level;
        return '<tr class="clickable' + (d.key === state.key ? ' charted' : '') + '" data-key="' + d.key + '">' +
          '<td><span class="m-name">' + d.label + '</span>' + (d.hint ? ' <i class="ph ph-info soft" data-tip="' + d.hint + '" tabindex="0"></i>' : '') + '</td>' +
          '<td class="num">' + val(r.current, d.unit, d.dp) + '</td>' +
          '<td class="num soft">' + rangeText(r.range, d.unit, d.dp) + '</td>' +
          '<td class="num">' + signed(r.diff, d.unit, d.dp) + '</td>' +
          '<td class="num">±' + val(r.spread, d.unit, 1) + '</td>' +
          '<td><span data-tip="' + trendTip(r) + '">' + spark(r.trend, r.range) + '</span></td>' +
          '<td>' + (st === 'normal' ? '<span class="soft">Normal</span>' : '<span class="badge ' + LEVEL[st].badge + '">' + LEVEL[st].long + '</span>') + '</td></tr>';
      }).join('');
    }).join('');
    return '<div class="chart-head all-head">' +
        '<span class="eyebrow">All measures<span class="chart-unit">' + rows.length + ' · grouped by moment</span></span>' +
        '<button class="btn sm ghost" type="button" id="toggleAll" aria-expanded="' + state.allOpen + '">' +
          (state.allOpen ? 'Hide all measures <i class="ph ph-caret-up"></i>' : 'Show all ' + rows.length + ' measures <i class="ph ph-caret-down"></i>') + '</button></div>' +
      '<div class="all-wrap"' + (state.allOpen ? '' : ' hidden') + '>' +
        '<table class="dtable compact measures"><thead><tr>' +
          '<th>Measure</th><th class="num">This session</th><th class="num">Normal range</th><th class="num">vs usual</th>' +
          '<th class="num" data-tip="How much it varied from one ' + B.areas[state.area].event + ' to the next">' + U.eachTo(state.area, true) + '</th><th>Last 6 sessions</th><th>Status</th>' +
        '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  /* ---- Panel ---------------------------------------------------------------- */
  function render() {
    renderTabs();
    var a = state.area;
    history.replaceState(null, '', U.playerUrl(pl.id) + '&area=' + a + (a === 'batting' ? '&vs=' + state.vs : '') + (state.key ? '&m=' + state.key : ''));
    if (!pl.present || pl.areas[a] === 'none') {
      panel.innerHTML = '<div class="card"><div class="empty"><span class="empty-ic"><i class="ph ' + B.areas[a].icon + '"></i></span>' +
        '<span class="empty-title">' + (pl.present ? NOT_RECORDED[a] : 'Not in ' + S.name) + '</span>' +
        '<span class="empty-text">' + B.areas[a].label + ' measures for ' + pl.name + ' appear after the next session they ' +
        (a === 'bowling' ? 'bowl' : a === 'batting' ? 'bat' : 'train') + ' in.</span></div></div>';
      return;
    }
    var rows = B.profile(pl, a, state.vs);
    var heads = rows.filter(function (r) { return r.level !== 'normal'; })
      .concat(rows.filter(function (r) { return r.level === 'normal' && r.def.head; })).slice(0, 4);
    if (!state.key || !rows.some(function (r) { return r.def.key === state.key; })) state.key = heads[0].def.key;
    var sel = rows.filter(function (r) { return r.def.key === state.key; })[0];
    panel.innerHTML = '<div class="grid">' +
      heads.map(tile).join('') +
      '<div class="card span-8">' + ballPlot(sel) + '</div>' +
      '<div class="card outline span-4">' + toReview(sel) + '</div>' +
      '<div class="card span-12">' + allMeasures(rows) + '</div></div>';
  }

  /* ---- Events ----------------------------------------------------------------- */
  function go(area, key, vs, scroll) {
    state.area = area; state.key = key || null; if (vs) state.vs = vs;
    render();
    if (scroll) document.getElementById('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  tabs.addEventListener('click', function (e) { var t = e.target.closest('[data-area]'); if (t) go(t.dataset.area, null); });
  seg.addEventListener('click', function (e) { var t = e.target.closest('[data-vs]'); if (t) { state.vs = t.dataset.vs; state.key = null; render(); } });
  [changes, document.getElementById('areas')].forEach(function (box) {
    box.addEventListener('click', function (e) {
      var r = e.target.closest('[data-area]'); if (!r) return;
      e.preventDefault(); go(r.dataset.area, r.dataset.key, r.dataset.vs, true);
    });
  });
  panel.addEventListener('click', function (e) {
    var t = e.target.closest('.mtile, tr[data-key]');
    if (t) {
      state.key = t.dataset.key; render();
      if (t.tagName === 'TR') panel.querySelector('.ballplot').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (e.target.closest('#toggleAll')) { state.allOpen = !state.allOpen; render(); return; }
    var dot = e.target.closest('.bp-dot');
    if (dot) location.href = U.replayUrl(pl.id, state.area, state.vs, dot.dataset.i, state.key);
  });
  document.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-soon]'); if (nav) { e.preventDefault(); soon(nav.dataset.soon); }
  });

  render();
})();
