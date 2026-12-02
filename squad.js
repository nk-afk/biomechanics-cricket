/* Squad · Nets session N04: what the session found (as clips), the three nets, and every player */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, C = window.BioClip, Fd = window.BioFindings, LEVEL = U.LEVEL;
  var val = U.val;

  var players = B.players.map(function (p) {
    var area = B.isBowler(p) ? 'bowling' : 'batting', rows = B.profile(p, area), ev = rows.meta;
    var played = ev.filter(function (e) { return e.outcome !== 'left'; }), fs = ev.filter(function (e) { return e.outcome === 'false'; }).length;
    var secs = Fd.forPlayer(p), mainSec = secs.filter(function (s) { return s.id === (B.isBowler(p) ? 'action' : 'technique'); })[0];
    var techLevel = mainSec ? mainSec.level : 'normal';
    var run = secs.filter(function (s) { return s.id === 'running'; })[0];
    var load = B.bowlingLoad(p);
    var levels = secs.map(function (s) { return s.level; }).concat(load ? [load.level] : []);
    var status = levels.indexOf('outside') > -1 ? 'outside' : levels.indexOf('watch') > -1 ? 'watch' : 'normal';
    var pace = rows.filter(function (r) { return r.def.key === 'pace'; })[0];
    return Object.assign({}, p, { area: area, rows: rows, ev: ev, played: played.length, fs: fs, secs: secs, techLevel: techLevel, run: run, load: load, status: status,
      net: B.isBowler(p) ? ev[0].net : 'All three', today: B.isBowler(p) ? val(pace.current, 'km/h', 1) : Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / played.length) + '% control',
      flagCount: secs.filter(function (s) { return s.level !== 'normal' && s.id !== 'session'; }).length });
  });
  var RANKS = { outside: 2, watch: 1, normal: 0 };
  function bySeverity(a, b) { return RANKS[b.status] - RANKS[a.status] || b.flagCount - a.flagCount || a.code.localeCompare(b.code); }

  /* ---- Header + glance --------------------------------------------------------------- */
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  document.getElementById('title').textContent = S.title;
  document.getElementById('pageSub').textContent = F.join(S.phase, F.date(S.date), S.time, players.length + ' players', S.nets.length + ' nets', S.coverage);
  var bowlers = players.filter(function (p) { return B.isBowler(p); }), batters = players.filter(function (p) { return !B.isBowler(p); });
  var sum = function (list, k) { return list.reduce(function (s, p) { return s + p[k]; }, 0); };
  var count = function (st) { return players.filter(function (p) { return p.status === st; }).length; };
  document.getElementById('kpis').innerHTML = [
    { n: players.length, label: 'Players' }, { n: bowlers.reduce(function (s, p) { return s + p.ev.length; }, 0), label: 'Balls bowled' },
    { n: batters.reduce(function (s, p) { return s + p.ev.length; }, 0), label: 'Balls faced' },
    { n: count('outside'), label: 'Outside camp range', cls: 'bad' }, { n: count('watch'), label: 'To watch', cls: 'warn' }, { n: count('normal'), label: 'Within range', cls: 'ok' }
  ].map(function (k) { return '<div class="kpi ' + (k.cls || '') + '"><div class="kpi-num">' + F.num(k.n) + '</div><div class="kpi-label">' + k.label + '</div></div>'; }).join('');
  document.getElementById('cond').innerHTML =
    '<span><i class="ph ph-map-pin"></i>' + S.venue + '</span><span><i class="ph ph-sun"></i>' + S.weather + '</span>' +
    '<span><i class="ph ph-video-camera"></i>' + S.cameras.join(' · ') + '</span>';

  /* ---- What this session found: every finding outside or to watch, as a clip ------------- */
  var found = [];
  players.forEach(function (p) {
    p.secs.forEach(function (s) { if (s.level !== 'normal' && s.id !== 'session') found.push({ p: p, s: s }); });
  });
  found.sort(function (a, b) { return RANKS[b.s.level] - RANKS[a.s.level] || bySeverity(a.p, b.p); });
  document.getElementById('naNote').textContent = found.length + ' findings across ' + found.map(function (x) { return x.p.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length +
    ' players · worst first · each opens the finding on the player’s page';
  document.getElementById('naList').innerHTML = found.map(function (x) {
    var s = x.s, c = s.clip, lv = LEVEL[s.level];
    return '<div class="span-4 finding">' + C.thumb({ id: x.p.id, area: c.area, vs: 'pace', i: c.i, key: c.key,
      href: U.playerUrl(x.p.id) + '&s=' + s.id + '&area=' + c.area + '&i=' + c.i + '&m=' + c.key,
      title: x.p.name + ' · ' + x.p.code + ' · ' + s.tab, badge: { cls: lv.badge, text: lv.short },
      meta: '<b class="fq">' + s.q + '</b><span class="fa">' + s.a + '</span>', label: x.p.name + ': ' + s.q }) + '</div>';
  }).join('');
  C.mount(document.getElementById('naList'));

  /* ---- The nets ------------------------------------------------------------------------- */
  document.getElementById('nets').innerHTML = S.nets.map(function (n) {
    var bw = n.bowlers.map(function (id) { return players.filter(function (p) { return p.id === id; })[0]; });
    return '<div class="card span-4 stack net-card"><div class="toolbar"><div><span class="eyebrow">' + n.block + '</span><div class="row-title">' + n.id + '</div></div>' +
      '<span class="cam">' + n.pitch.split('.')[0] + '</span></div><p class="row-sub">' + n.pitch + '</p>' +
      '<div class="net-rows">' + bw.map(function (p) {
        return '<a class="list-row net-row" href="' + U.playerUrl(p.id) + '"><span class="avatar">' + p.code + '</span><div class="grow"><div class="row-title">' + p.name + '</div>' +
          '<div class="row-sub">' + F.join(p.style, p.ev.length + ' balls', p.today, p.fs + ' false shots drawn') + '</div></div>' +
          (p.status !== 'normal' ? '<span class="badge ' + LEVEL[p.status].badge + '">' + LEVEL[p.status].short + '</span>' : '') + '<i class="ph ph-caret-right chev"></i></a>';
      }).join('') + '</div></div>';
  }).join('');

  /* ---- Squad table ------------------------------------------------------------------------ */
  var state = { role: 'all', status: 'all', q: '' };
  var tb = document.querySelector('#squadTable tbody'), table = document.getElementById('squadTable');
  var roleChips = document.getElementById('roleChips'), statusChips = document.getElementById('statusChips');
  var ROLES = [{ v: 'all', label: 'All' }, { v: 'bat', label: 'Batters' }, { v: 'pace', label: 'Pace' }, { v: 'spin', label: 'Spin' }];
  function roleOf(p) { return B.isBowler(p) ? p.role : 'bat'; }
  roleChips.innerHTML = ROLES.map(function (r) {
    return '<button class="fchip" type="button" data-role="' + r.v + '">' + r.label + ' · ' + players.filter(function (p) { return r.v === 'all' || roleOf(p) === r.v; }).length + '</button>';
  }).join('');
  statusChips.innerHTML = [{ v: 'all', label: 'Any status' }, { v: 'outside', label: 'Outside range' }, { v: 'watch', label: 'To watch' }, { v: 'normal', label: 'Within range' }].map(function (c) {
    return '<button class="fchip" type="button" data-status="' + c.v + '">' + c.label + (c.v !== 'all' ? ' · ' + count(c.v) : '') + '</button>';
  }).join('');
  function badge(level, text) { return level === 'normal' ? '<span class="soft">' + (text || 'Within range') + '</span>' : '<span class="badge ' + LEVEL[level].badge + '">' + LEVEL[level].short + '</span>'; }
  function render() {
    var rows = players.filter(function (p) {
      return (state.role === 'all' || roleOf(p) === state.role) && (state.status === 'all' || p.status === state.status) &&
             (!state.q || (p.name + ' ' + p.code).toLowerCase().indexOf(state.q) > -1);
    }).sort(bySeverity);
    tb.innerHTML = rows.length ? rows.map(function (p) {
      return '<tr class="clickable" data-player="' + p.id + '">' +
        '<td data-sort="' + p.code + '"><div class="cell-player"><span class="pc-ava">' + p.code + '</span><div><span class="pc-name">' + p.name + '</span><span class="pc-sub">' + F.join(B.roles[p.role], p.style) + '</span></div></div></td>' +
        '<td>' + p.net + '</td>' +
        '<td class="num" data-sort="' + p.ev.length + '">' + p.ev.length + (B.isBowler(p) ? ' bowled' : ' faced') + '</td>' +
        '<td class="num">' + p.today + '</td>' +
        '<td class="num" data-sort="' + p.fs + '">' + p.fs + (B.isBowler(p) ? ' drawn' : '') + '</td>' +
        '<td>' + badge(p.techLevel) + '</td>' +
        '<td class="num" data-sort="' + (p.load ? p.load.ratio : -1) + '">' + (p.load ? (p.load.level === 'watch' ? '<span class="badge partial">' + p.load.ratio.toFixed(2) + '</span>' : p.load.ratio.toFixed(2)) : '<span class="soft">—</span>') + '</td>' +
        '<td>' + badge(p.run.level) + '</td>' +
        '<td data-sort="' + RANKS[p.status] + '">' + '<span class="badge ' + (p.status === 'normal' ? 'plan' : LEVEL[p.status].badge) + '">' + (p.status === 'normal' ? 'Within range' : LEVEL[p.status].long) + '</span></td>' +
        '<td class="col-act"><i class="ph ph-caret-right soft"></i></td></tr>';
    }).join('') : '<tr><td colspan="10"><div class="empty sm"><span class="empty-ic"><i class="ph ph-magnifying-glass"></i></span><span class="empty-title">No players match</span>' +
      '<div class="empty-act"><button class="btn sm" type="button" data-clear>Clear filters</button></div></div></td></tr>';
    MeridianTable.resort(table);
    var filtered = state.role !== 'all' || state.status !== 'all' || state.q;
    document.getElementById('resultCount').textContent = rows.length + (rows.length === 1 ? ' player' : ' players');
    document.getElementById('clearBtn').hidden = !filtered;
    [].forEach.call(roleChips.children, function (b) { b.classList.toggle('active', b.dataset.role === state.role); });
    [].forEach.call(statusChips.children, function (b) { b.classList.toggle('active', b.dataset.status === state.status); });
  }
  function clearFilters() { state = { role: 'all', status: 'all', q: '' }; document.getElementById('q').value = ''; render(); }
  roleChips.addEventListener('click', function (e) { var b = e.target.closest('[data-role]'); if (b) { state.role = b.dataset.role; render(); } });
  statusChips.addEventListener('click', function (e) { var b = e.target.closest('[data-status]'); if (b) { state.status = b.dataset.status; render(); } });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  document.getElementById('clearBtn').addEventListener('click', clearFilters);
  tb.addEventListener('click', function (e) {
    if (e.target.closest('[data-clear]')) { clearFilters(); return; }
    var row = e.target.closest('[data-player]'); if (row) location.href = U.playerUrl(row.dataset.player);
  });
  render();
})();
