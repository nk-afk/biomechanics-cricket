/* Sessions · one overview per trial-camp day (Pragya, 9 Dec): Catapult's session report.
   The day's totals, the highest and lowest of each key number with the delivery behind it, and
   every bowler and batter that day. ?day=1|2|3 picks the day (Day 1 one group; Days 2–3 another). */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI;
  var val = U.val;
  U.setNav();

  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  var first = B.days[0].date, last = B.days[B.days.length - 1].date;
  document.getElementById('pageSub').textContent = F.join('Trial camp · Camp 1', '3 days', F.date(first) + ' – ' + F.date(last), 'Day 1 one group of trialists, Days 2 and 3 another');

  /* ---- day switch -------------------------------------------------------------------------------- */
  document.getElementById('daySeg').innerHTML = B.days.map(function (d) {
    return '<a class="tab' + (d.n === B.day ? ' active' : '') + '" href="sessions.html' + (d.n === 1 ? '' : '?day=' + d.n) + '"' + (d.n === B.day ? ' aria-current="page"' : '') + '>Day ' + d.n + '</a>';
  }).join('');

  /* ---- the day's numbers ------------------------------------------------------------------------- */
  var bowlers = B.players.filter(B.isBowler), batters = B.players.filter(function (p) { return !B.isBowler(p); });
  var rows = B.players.map(function (p) {
    var D = B.deliveries(p), L = B.runningLoad(p), pace = D.filter(function (d) { return d.type !== 'SL'; });
    var o = { p: p, D: D, L: L };
    if (D.length) {
      o.fast = pace.reduce(function (m, d) { return d.ballSpeed > m.ballSpeed ? d : m; });
      o.avg = B.mean(pace.map(function (d) { return d.ballSpeed; }));
      o.run = D.reduce(function (m, d) { return d.maxRunup > m.maxRunup ? d : m; });
      o.load = D.reduce(function (a, d) { return a + d.load; }, 0);
      o.impact = D.reduce(function (m, d) { return d.peakAccel > m.peakAccel ? d : m; });
    } else {
      var ev = B.eventsOf(p, 'batting'), played = ev.filter(function (e) { return e.outcome !== 'left'; });
      o.faced = ev.length; o.fs = played.filter(function (e) { return e.outcome === 'false'; }).length;
      o.ctrl = Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / (played.length || 1));
    }
    return o;
  });
  var bRows = rows.filter(function (r) { return r.D.length; }), tRows = rows.filter(function (r) { return !r.D.length; });
  var sum = function (list, f) { return list.reduce(function (a, r) { return a + f(r); }, 0); };

  document.getElementById('dayTitle').textContent = 'Day ' + B.day + ' · ' + F.date(S.date);
  document.getElementById('dayNote').textContent = F.join(S.time, S.venue, B.day === 3 ? 'same players as Day 2' : B.day === 2 ? 'new group of trialists' : null);
  var topRun = rows.reduce(function (m, r) { return r.L.topSpeed > m.L.topSpeed ? r : m; });
  document.getElementById('dayKpis').innerHTML = [
    { n: B.players.length, label: 'Players', sub: bowlers.length + ' bowlers · ' + batters.length + ' batters' },
    { n: sum(bRows, function (r) { return r.D.length; }), label: 'Deliveries bowled' },
    { n: sum(tRows, function (r) { return r.faced; }), label: 'Balls faced' },
    { n: F.num(sum(rows, function (r) { return r.L.distance; })), label: 'Distance, m', sub: 'all players' },
    { n: val(topRun.L.topSpeed, '', 1).trim(), label: 'Top speed, km/h', sub: topRun.p.name + ' · ' + topRun.p.code }
  ].map(function (k) { return '<div class="kpi"><div class="kpi-num">' + k.n + '</div><div class="kpi-label">' + k.label + '</div>' + (k.sub ? '<div class="kpi-sub">' + k.sub + '</div>' : '') + '</div>'; }).join('');

  /* ---- highs and lows: each card is one number, highest and lowest, and the delivery behind it ---- */
  function watchHref(p, d, key) { return U.playerUrl(p.id) + '&g=biomech&area=bowling&i=' + d.i + '&m=' + key; }
  function extreme(list, f, hi) { return list.reduce(function (m, x) { return (hi ? f(x) > f(m) : f(x) < f(m)) ? x : m; }); }
  function perBall(key, label, unit, dp, m, noSlow) {         // over every delivery of every pace bowler (spin is a different scale)
    var all = []; bRows.forEach(function (r) { if (r.p.role === 'pace') r.D.forEach(function (d) { if (!noSlow || d.type !== 'SL') all.push({ p: r.p, d: d }); }); });
    if (!all.length) return '';
    var f = function (x) { return x.d[key]; }, h = extreme(all, f, true), l = extreme(all, f, false);
    var line = function (word, x) {
      return '<a class="watch-row stacked" href="' + watchHref(x.p, x.d, m) + '"><span class="row-title">' + word + ' · ' + val(x.d[key], unit, dp) + '</span>' +
        '<span class="row-sub">' + x.p.name + ' · ' + x.p.code + ' · ' + x.d.label + '</span></a>';
    };
    return card(label, line('Highest', h) + line('Lowest', l));
  }
  function perPlayer(f, label, unit, dp, tab) {                // one number per player
    var h = extreme(rows, f, true), l = extreme(rows, f, false);
    var line = function (word, r) {
      return '<a class="watch-row stacked" href="' + U.playerUrl(r.p.id) + '&g=' + tab + '"><span class="row-title">' + word + ' · ' + val(f(r), unit, dp) + '</span>' +
        '<span class="row-sub">' + r.p.name + ' · ' + r.p.code + ' · ' + B.roles[r.p.role] + '</span></a>';
    };
    return card(label, line('Highest', h) + line('Lowest', l));
  }
  function card(label, inner) { return '<div class="card span-4 stack"><span class="eyebrow">' + label + '</span><div class="watch-list">' + inner + '</div></div>'; }
  document.getElementById('highs').innerHTML =
    perBall('ballSpeed', 'Ball speed · pace bowlers', 'km/h', 1, 'pace', true) +
    perBall('maxRunup', 'Run-up speed · pace bowlers', 'km/h', 1, 'runup') +
    perBall('peakAccel', 'Impact at front-foot landing · pace bowlers', 'g', 1, 'pace') +
    perBall('load', 'Load per ball · pace bowlers', '', 1, 'pace') +
    perPlayer(function (r) { return r.L.topSpeed; }, 'Top running speed', 'km/h', 1, 'running') +
    perPlayer(function (r) { return r.L.distance; }, 'Distance covered', 'm', 0, 'running');

  /* ---- every player ------------------------------------------------------------------------------- */
  function who(p) {
    return '<td data-sort="' + p.code + '"><div class="cell-player"><span class="pc-ava">' + p.short + '</span><div><span class="pc-name">' + p.name + ' · ' + p.code + '</span><span class="pc-sub">' + p.style + '</span></div></div></td>';
  }
  function num(v, dp, sort) { return '<td class="num" data-sort="' + (sort !== undefined ? sort : v) + '">' + (dp === undefined ? v : val(v, '', dp).trim()) + '</td>'; }
  document.querySelector('#bowlTable tbody').innerHTML = bRows.map(function (r) {
    return '<tr class="clickable" data-href="' + U.playerUrl(r.p.id) + '&g=bowling" tabindex="0">' + who(r.p) + num(r.D.length) + num(r.fast.ballSpeed, 1) + num(r.avg, 1) +
      num(r.run.maxRunup, 1) + num(Math.round(r.load)) + num(r.impact.peakAccel, 1) + num(F.num(r.L.distance), undefined, r.L.distance) + '</tr>';
  }).join('');
  document.querySelector('#batTable tbody').innerHTML = tRows.map(function (r) {
    return '<tr class="clickable" data-href="' + U.playerUrl(r.p.id) + '&g=bowling" tabindex="0">' + who(r.p) + num(r.faced) + num(r.ctrl + '%', undefined, r.ctrl) + num(r.fs) +
      num(F.num(r.L.distance), undefined, r.L.distance) + num(r.L.topSpeed, 1) + '</tr>';
  }).join('');
  [].forEach.call(document.querySelectorAll('tr[data-href]'), function (tr) {
    tr.addEventListener('click', function () { location.href = tr.dataset.href; });
    tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') location.href = tr.dataset.href; });
  });
})();
