/* Sessions · the preseason session by session, with a drawer for each one */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, LEVEL = U.LEVEL;
  var LOG = B.sessionLog, last = LOG.length - 1;

  function at(date, hhmm, plusMin) {
    var d = new Date(date + 'T' + hhmm + ':00');
    if (plusMin) d = new Date(d.getTime() + plusMin * 60000);
    return d;
  }
  function timeRange(s) { return F.timeRange(at(s.date, s.start), at(s.date, s.start, s.mins)); }

  /* flags that were showing in session k: the flagged measure was outside its normal then,
     or (this session) the flag is a watch */
  function flaggedIn(k) {
    var out = [];
    B.players.forEach(function (p) {
      if (!B.attendanceOf(p.id)[k]) return;
      B.flagsFor(p.id).forEach(function (f) {
        var v = f.trend[k], outside = v < f.range[0] || v > f.range[1];
        if (outside || (k === last && f.level === 'watch')) out.push({ p: p, f: f, level: outside ? 'outside' : 'watch' });
      });
    });
    return out;
  }
  function key(x) { return x.p.id + '|' + x.f.key; }
  var sessions = LOG.map(function (s, k) {
    var fl = flaggedIn(k), prev = k ? flaggedIn(k - 1).map(key) : [];
    var there = B.players.filter(function (p) { return B.attendanceOf(p.id)[k]; });
    return Object.assign({}, s, {
      k: k, flagged: fl, fresh: fl.filter(function (x) { return prev.indexOf(key(x)) < 0; }),
      there: there, missed: B.players.filter(function (p) { return !B.attendanceOf(p.id)[k]; })
    });
  });

  /* ---- Header ------------------------------------------------------------------ */
  document.getElementById('ctx').textContent = F.join(S.phase, S.name, F.date(S.date));
  document.getElementById('pageSub').textContent = F.join(S.phase, LOG.length + ' sessions',
    F.dateRange(LOG[0].date, LOG[last].date), 'next: ' + B.nextSession.name + ', ' + F.date(B.nextSession.date));

  /* ---- Flags per session (design-system bar chart) ------------------------------ */
  var max = Math.max.apply(null, sessions.map(function (s) { return s.flagged.length; }).concat(1));
  document.getElementById('chart').innerHTML = sessions.map(function (s) {
    var n = s.flagged.length;
    return '<button class="bar' + (s.k === last ? ' active' : '') + '" type="button" data-k="' + s.k + '" data-tip="' +
      F.join(s.name, F.date(s.date), n + (n === 1 ? ' flag' : ' flags'), s.fresh.length + ' new') + '">' +
      '<span class="bar-val">' + F.num(n) + '</span><span class="bar-col" style="height:' + Math.round(4 + n / max * 170) + 'px"></span>' +
      '<span class="bar-lbl"><b>S' + (s.k + 1) + '</b>' + F.date(s.date, 'day').replace(/ \d{4}$/, '') + '</span></button>';
  }).join('');
  var lastS = sessions[last];
  document.getElementById('chartNote').textContent = lastS.fresh.length + ' new in ' + lastS.name;

  /* ---- Session reel: the latest session's flagged moments, as clips ------------------ */
  var C = window.BioClip;
  function clipCard(x, fresh, span) {
    var c = C.forFlag(x.f), r = c.row, d = r.def, v = r.events[c.i];
    return '<div class="' + span + '">' + C.thumb({ id: x.p.id, area: c.area, vs: c.vs, i: c.i, key: c.key,
      href: U.playerUrl(x.p.id) + '&area=' + c.area + (c.area === 'batting' ? '&vs=' + c.vs : '') + '&i=' + c.i + '&m=' + c.key,
      title: x.p.name, badge: { cls: LEVEL[x.level].badge, text: LEVEL[x.level].short },
      meta: x.f.marker + (fresh ? ' · new' : '') + '<br>' + U.val(v, d.unit, d.dp) + ' on ' + r.eventLabels[c.i].toLowerCase() + ' · normal ' + U.rangeText(r.range, d.unit, d.dp),
      label: 'Play ' + x.p.name + ', ' + x.f.marker }) + '</div>';
  }
  var lastFresh = lastS.fresh.map(key);
  var reelItems = lastS.flagged.slice().sort(function (a, b) { return B.RANK[b.level] - B.RANK[a.level]; });
  document.getElementById('reelTitle').textContent = lastS.name + ' reel';
  document.getElementById('reelNote').textContent = reelItems.length + ' flagged moments · worst first · hover to play';
  document.getElementById('reel').innerHTML = reelItems.map(function (x) { return clipCard(x, lastFresh.indexOf(key(x)) > -1, 'span-3'); }).join('');
  C.mount(document.getElementById('reel'));

  /* ---- Next session ------------------------------------------------------------- */
  var N = B.nextSession;
  var forming = B.players.filter(function (p) { return !B.baselineOf(p.id).ready; });
  var watchList = lastS.flagged.filter(function (x) { return x.level === 'outside'; })
    .filter(function (x, i, a) { return a.map(function (y) { return y.p.id; }).indexOf(x.p.id) === i; }).slice(0, 4);
  document.getElementById('next').innerHTML =
    '<span class="eyebrow">Next session</span>' +
    '<div><h3 class="card-title">' + N.name + '</h3><div class="row-sub">' + F.join(F.date(N.date), timeRange(N), N.venue) + '</div></div>' +
    '<div class="row-sub">' + N.focus + '</div>' +
    '<div class="blocks">' + N.blocks.map(function (b) { return '<span class="pill outline">' + b + '</span>'; }).join('') + '</div>' +
    '<div class="divider"></div>' +
    '<span class="eyebrow">Keep an eye on</span>' +
    '<div class="watch-list">' + watchList.map(function (x) {
      return '<a class="watch-row" href="' + U.playerUrl(x.p.id) + '&area=' + x.f.area + '&m=' + x.f.key + (x.f.vs ? '&vs=' + x.f.vs : '') + '">' +
        '<span class="row-title">' + x.p.name + '</span><span class="row-sub">' + x.f.marker + '</span></a>';
    }).join('') + '</div>' +
    (forming.length ? '<p class="chart-note">' + forming.map(function (p) { return p.name; }).join(' and ') +
      ' still need' + (forming.length > 1 ? '' : 's') + ' sessions before their personal normal is set.</p>' : '');

  /* ---- All sessions table --------------------------------------------------------- */
  var tb = document.querySelector('#sessTable tbody'), table = document.getElementById('sessTable');
  tb.innerHTML = sessions.slice().reverse().map(function (s) {
    var m = s.measured;
    return '<tr class="clickable" data-k="' + s.k + '" tabindex="0">' +
      '<td data-sort="' + s.k + '"><div class="row-title">' + s.name + (s.k === last ? ' <span class="pill outline">Latest</span>' : '') + '</div><div class="row-sub">' + s.focus + '</div></td>' +
      '<td data-sort="' + s.date + '">' + F.join(F.date(s.date), s.start) + '</td>' +
      '<td class="num">' + s.there.length + ' of ' + B.players.length + '</td>' +
      '<td class="num" data-sort="' + m.deliveries + '">' + F.num(m.deliveries) + '</td>' +
      '<td class="num" data-sort="' + m.ballsFaced + '">' + F.num(m.ballsFaced) + '</td>' +
      '<td class="num" data-sort="' + m.throws + '">' + F.num(m.throws) + '</td>' +
      '<td class="num" data-sort="' + m.sprints + '">' + F.num(m.sprints) + '</td>' +
      '<td class="num" data-sort="' + s.flagged.length + '">' + F.num(s.flagged.length) +
        (s.fresh.length ? ' <span class="soft">· ' + s.fresh.length + ' new</span>' : '') + '</td>' +
      '<td class="col-act"><i class="ph ph-caret-right soft"></i></td></tr>';
  }).join('');

  /* ---- Drawer: one session --------------------------------------------------------- */
  function flagRow(x, fresh) {
    var a = B.areas[x.f.area];
    return '<a class="list-row" href="' + U.playerUrl(x.p.id) + '&area=' + x.f.area + '&m=' + x.f.key + (x.f.vs ? '&vs=' + x.f.vs : '') + '">' +
      '<span class="avatar">' + B.initials(x.p.name) + '</span>' +
      '<div class="grow"><div class="row-title">' + x.p.name + (fresh ? ' <span class="pill outline">New</span>' : '') + '</div>' +
      '<div class="row-sub"><i class="ph ' + a.icon + '"></i> ' + x.f.marker + '</div></div>' +
      '<span class="badge ' + LEVEL[x.level].badge + '">' + LEVEL[x.level].short + '</span><i class="ph ph-caret-right chev"></i></a>';
  }
  function open(k) {
    var s = sessions[k], m = s.measured, freshKeys = s.fresh.map(key);
    document.getElementById('drwTitle').innerHTML = s.name + '<span class="drw-sub">' + F.join(F.date(s.date, 'long'), timeRange(s)) + '</span>';
    document.getElementById('drwBody').innerHTML =
      '<div class="stack">' +
        '<div class="kpis">' +
          '<div class="kpi"><div class="kpi-num">' + s.there.length + '</div><div class="kpi-label">Players</div></div>' +
          '<div class="kpi' + (s.flagged.length ? ' bad' : '') + '"><div class="kpi-num">' + s.flagged.length + '</div><div class="kpi-label">Flags</div></div>' +
          '<div class="kpi' + (s.fresh.length ? ' warn' : '') + '"><div class="kpi-num">' + s.fresh.length + '</div><div class="kpi-label">New flags</div></div>' +
        '</div>' +
        '<p class="row-sub">' + s.focus + '</p>' +
      '</div>' +
      '<div class="stack"><span class="eyebrow">Measured</span>' +
        '<div class="measured">' + [['Deliveries', m.deliveries, 'ph-baseball'], ['Balls faced', m.ballsFaced, 'ph-cricket'], ['Throws', m.throws, 'ph-hand-grabbing'], ['Sprints', m.sprints, 'ph-person-simple-run']].map(function (x) {
          return '<div class="metric"><div class="metric-value">' + F.num(x[1]) + '</div><div class="metric-label"><i class="ph ' + x[2] + '"></i> ' + x[0] + '</div></div>';
        }).join('') + '</div></div>' +
      '<div class="stack"><span class="eyebrow">Plan</span>' +
        '<div class="row-sub">' + F.join(s.venue, F.minutes(s.mins)) + '</div>' +
        '<div class="blocks">' + s.blocks.map(function (b) { return '<span class="pill outline">' + b + '</span>'; }).join('') + '</div>' +
        '<div class="chip"><i class="ph ph-video-camera"></i>' + S.coverage + '</div></div>' +
      '<div class="stack"><span class="eyebrow">Flagged in this session</span>' +
        (s.flagged.length && s.k === last ? '<div class="grid drw-clips">' + s.flagged.map(function (x) { return clipCard(x, freshKeys.indexOf(key(x)) > -1, 'span-6'); }).join('') + '</div>'
          : s.flagged.length ? '<div class="drw-list">' + s.flagged.map(function (x) { return flagRow(x, freshKeys.indexOf(key(x)) > -1); }).join('') + '</div>' +
            '<p class="chart-note">Clips are kept for the latest session in this sample.</p>'
          : '<div class="empty sm"><span class="empty-ic"><i class="ph ph-check-circle"></i></span><span class="empty-title">Nothing flagged</span>' +
            '<span class="empty-text">Every measure was inside each player\'s normal range.</span></div>') + '</div>' +
      '<div class="stack"><span class="eyebrow">Missed</span>' +
        '<p class="row-sub">' + (s.missed.length ? s.missed.map(function (p) { return p.name; }).join(', ') : 'Everyone was there') + '</p></div>';
    document.getElementById('drwFoot').innerHTML = s.k === last
      ? '<button class="btn ghost" type="button" data-close>Close</button><a class="btn primary" href="index.html"><i class="ph ph-users-three"></i>Open squad view</a>'
      : '<span class="soft drw-note">The squad view shows the latest session</span><button class="btn ghost" type="button" data-close>Close</button>';
    MeridianDialog.open('sessDrawer');
    C.mount(document.getElementById('drwBody'));
  }

  function fromEvent(e) { var t = e.target.closest('[data-k]'); return t ? +t.dataset.k : null; }
  document.getElementById('chart').addEventListener('click', function (e) { var k = fromEvent(e); if (k !== null) open(k); });
  tb.addEventListener('click', function (e) { var k = fromEvent(e); if (k !== null) open(k); });
  tb.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var k = fromEvent(e); if (k !== null) open(k); } });

  // ?s=6 opens that session straight away (1-based, like the names)
  var q = parseInt(new URLSearchParams(location.search).get('s'), 10);
  if (q >= 1 && q <= LOG.length) open(q - 1);
})();
