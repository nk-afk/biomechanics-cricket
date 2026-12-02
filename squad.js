/* Squad view · renders the sample squad from data.js */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session;

  var LEVEL = {
    outside: { badge: 'review',  long: 'Outside normal', short: 'Outside' },
    watch:   { badge: 'partial', long: 'Watch',          short: 'Watch' },
    normal:  { badge: 'plan',    long: 'Within normal',  short: 'Normal' },
    absent:  { badge: 'neutral', long: 'Not in session', short: '—' }
  };
  var NOT_RECORDED = { bowling: "Didn't bowl this session", batting: "Didn't bat this session",
                       fielding: 'No fielding this session', running: 'No running recorded' };
  var NOT_IN_ROLE  = { bowling: "Doesn't bowl", batting: "Doesn't bat", fielding: 'Not measured', running: 'Not measured' };

  var players = B.players.map(function (p) {
    return Object.assign({}, p, { status: B.statusOf(p), flags: B.flagsFor(p.id), initials: B.initials(p.name) });
  });
  var present = players.filter(function (p) { return p.present; });
  var absent  = players.filter(function (p) { return !p.present; });
  function count(st) { return players.filter(function (p) { return p.status === st; }).length; }
  function rankOf(p) { return p.status === 'absent' ? -2 : B.RANK[p.status]; }
  function bySeverity(a, b) { return rankOf(b) - rankOf(a) || b.flags.length - a.flags.length || a.name.localeCompare(b.name); }

  /* ---- Header + session summary ------------------------------------------ */
  var when = F.date(S.date);
  document.getElementById('ctx').textContent = F.join(S.phase, S.name, when);
  document.getElementById('pageSub').textContent = F.join(
    present.length + ' of ' + players.length + ' players in session',
    "compared with each player's normal from their last " + S.baselineSessions + ' sessions');
  document.getElementById('sessEyebrow').textContent = F.join(S.name, when);

  var kpis = [
    { cls: '',     n: present.length,   label: 'In session' },
    { cls: 'bad',  n: count('outside'), label: 'Outside normal' },
    { cls: 'warn', n: count('watch'),   label: 'Watch' },
    { cls: 'ok',   n: count('normal'),  label: 'Within normal' }
  ];
  document.getElementById('kpis').innerHTML = kpis.map(function (k) {
    return '<div class="kpi ' + k.cls + '"><div class="kpi-num">' + F.num(k.n) + '</div><div class="kpi-label">' + k.label + '</div></div>';
  }).join('');
  var m = S.measured;
  document.getElementById('sessNote').textContent =
    F.num(m.deliveries) + ' deliveries, ' + F.num(m.ballsFaced) + ' balls faced and ' + F.num(m.throws) + ' throws measured.' +
    (absent.length ? ' ' + absent.map(function (p) { return p.name; }).join(', ') + " wasn't in this session." : '');

  /* ---- Needs attention ---------------------------------------------------- */
  // angles take no space before the unit ("31°"); everything else follows MeridianFormat.unit
  function val(v, u) { return u === '°' ? F.num(v) + '°' : F.unit(v, u); }
  function spark(f) {
    var lo = Math.min.apply(null, f.trend.concat(f.range[0])), hi = Math.max.apply(null, f.trend.concat(f.range[1]));
    var bars = f.trend.map(function (v) { return '<i style="height:' + Math.round(4 + (v - lo) / ((hi - lo) || 1) * 18) + 'px"></i>'; }).join('');
    var tip = 'Last ' + f.trend.length + ' sessions: ' + f.trend.map(function (v) { return val(v, f.unit); }).join(', ') +
              ' · normal ' + f.range[0] + '–' + val(f.range[1], f.unit);
    return '<span class="sparkline" data-tip="' + tip + '">' + bars + '</span>';
  }
  var flagged = present.filter(function (p) { return p.flags.length; }).sort(bySeverity);
  document.getElementById('naNote').textContent = flagged.length + ' players · each clip is their worst moment this session · hover to play';
  var C = window.BioClip, U = window.BioUI;
  document.getElementById('naList').innerHTML = flagged.map(function (p) {
    var f = p.flags[0], c = C.forFlag(f), r = c.row, d = r.def, v = r.events[c.i], more = p.flags.length - 1;
    return '<div class="span-4">' + C.thumb({ id: p.id, area: c.area, vs: c.vs, i: c.i, key: c.key,
      href: U.playerUrl(p.id) + '&area=' + c.area + (c.area === 'batting' ? '&vs=' + c.vs : '') + '&i=' + c.i + '&m=' + c.key,
      title: p.name + ' · ' + f.marker,
      badge: { cls: LEVEL[f.level].badge, text: LEVEL[f.level].short },
      meta: U.val(v, d.unit, d.dp) + ' on ' + r.eventLabels[c.i].toLowerCase() + ' · normal ' + U.rangeText(r.range, d.unit, d.dp) +
        '<br>' + f.text + (more ? ' · +' + more + ' more ' + (more > 1 ? 'flags' : 'flag') : ''),
      label: 'Play ' + p.name + ', ' + f.marker }) + '</div>';
  }).join('');
  C.mount(document.getElementById('naList'));

  /* ---- By area ------------------------------------------------------------ */
  document.getElementById('areaList').innerHTML = Object.keys(B.areas).map(function (key) {
    var a = B.areas[key];
    var measured = present.filter(function (p) { return B.RANK[p.areas[key]] >= 0; }).length;
    var out = present.filter(function (p) { return p.areas[key] === 'outside'; }).length;
    var wat = present.filter(function (p) { return p.areas[key] === 'watch'; }).length;
    return '<a class="area-chip" href="#squadSection" data-area="' + key + '" data-tip="' + measured + ' players measured · show flags in ' + a.label.toLowerCase() + '">' +
      '<i class="ph ' + a.icon + '"></i><span>' + a.label + '</span>' +
      (out ? '<span class="badge review">' + out + '</span>' : '') + (wat ? '<span class="badge partial">' + wat + '</span>' : '') +
      (!out && !wat ? '<span class="soft">All normal</span>' : '') + '</a>';
  }).join('');

  /* ---- Squad table + filters --------------------------------------------- */
  var state = { status: 'all', role: 'all', area: 'all', q: '' };
  var tb = document.querySelector('#squadTable tbody'), table = document.getElementById('squadTable');
  var roleDd = document.getElementById('roleDd'), areaDd = document.getElementById('areaDd');

  var chips = [
    { v: 'all', label: 'All', n: players.length },
    { v: 'outside', label: 'Outside normal', n: count('outside') },
    { v: 'watch', label: 'Watch', n: count('watch') },
    { v: 'normal', label: 'Within normal', n: count('normal') }
  ];
  var chipBox = document.getElementById('statusChips');
  chipBox.innerHTML = chips.map(function (c) {
    return '<button class="fchip' + (c.v === state.status ? ' active' : '') + '" type="button" data-status="' + c.v + '" aria-pressed="' + (c.v === state.status) + '">' +
      c.label + ' · ' + c.n + '</button>';
  }).join('');

  function areaCell(p, key) {
    if (!p.present) return '<td><span class="soft">—</span></td>';
    var st = p.areas[key];
    if (st === 'outside' || st === 'watch') {
      var f = p.flags.filter(function (x) { return x.area === key; })[0];
      return '<td><span class="badge ' + LEVEL[st].badge + '"' + (f ? ' data-tip="' + f.marker + ' · ' + f.text + '"' : '') + '>' + LEVEL[st].short + '</span></td>';
    }
    if (st === 'normal') return '<td><span class="soft">Normal</span></td>';
    return '<td><span class="soft" data-tip="' + (st === 'na' ? NOT_IN_ROLE[key] : NOT_RECORDED[key]) + '">—</span></td>';
  }

  function matches(p) {
    // with an area picked, the status chips apply to that area, not the player's worst area
    var st = state.area !== 'all' && p.present ? p.areas[state.area] : p.status;
    if (state.status !== 'all' && st !== state.status) return false;
    if (state.role !== 'all' && p.role !== state.role) return false;
    if (state.area !== 'all' && !(p.areas[state.area] === 'outside' || p.areas[state.area] === 'watch')) return false;
    if (state.q && p.name.toLowerCase().indexOf(state.q) === -1) return false;
    return true;
  }

  function render() {
    var rows = players.filter(matches).sort(bySeverity);
    tb.innerHTML = rows.length ? rows.map(function (p) {
      return '<tr class="clickable' + (p.present ? '' : ' absent') + '" data-player="' + p.id + '">' +
        '<td data-sort="' + p.name + '"><div class="cell-player"><span class="pc-ava">' + p.initials + '</span>' +
          '<div><span class="pc-name">' + p.name + '</span><span class="pc-sub">' + F.join(B.roles[p.role], p.style) + '</span></div></div></td>' +
        areaCell(p, 'bowling') + areaCell(p, 'batting') + areaCell(p, 'fielding') + areaCell(p, 'running') +
        '<td class="num" data-sort="' + (p.present ? p.flags.length : -1) + '">' + (p.present ? F.num(p.flags.length) : F.MISSING) + '</td>' +
        '<td data-sort="' + rankOf(p) + '"><span class="badge ' + LEVEL[p.status].badge + '">' + LEVEL[p.status].long + '</span></td>' +
        '<td class="col-act"><i class="ph ph-caret-right soft"></i></td>' +
      '</tr>';
    }).join('') :
      '<tr><td colspan="8"><div class="empty sm"><span class="empty-ic"><i class="ph ph-magnifying-glass"></i></span>' +
      '<span class="empty-title">No players match</span><span class="empty-text">Try a different name or clear the filters.</span>' +
      '<div class="empty-act"><button class="btn sm" type="button" data-clear>Clear filters</button></div></div></td></tr>';
    MeridianTable.resort(table);

    var filtered = state.status !== 'all' || state.role !== 'all' || state.area !== 'all' || state.q;
    document.getElementById('resultCount').textContent = rows.length + (rows.length === 1 ? ' player' : ' players');
    document.getElementById('clearBtn').hidden = !filtered;
    [].forEach.call(chipBox.children, function (b) {
      var on = b.dataset.status === state.status; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
    });
  }

  function clearFilters() {
    state = { status: 'all', role: 'all', area: 'all', q: '' };
    roleDd.dropdown.value = 'all'; areaDd.dropdown.value = 'all';
    document.getElementById('q').value = '';
    render();
  }

  chipBox.addEventListener('click', function (e) {
    var b = e.target.closest('.fchip'); if (!b) return;
    state.status = b.dataset.status; render();
  });
  roleDd.addEventListener('change', function (e) { state.role = e.detail.value; render(); });
  areaDd.addEventListener('change', function (e) { state.area = e.detail.value; render(); });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  document.getElementById('clearBtn').addEventListener('click', clearFilters);
  tb.addEventListener('click', function (e) { if (e.target.closest('[data-clear]')) clearFilters(); });

  // By-area rows filter the table and scroll to it
  document.getElementById('areaList').addEventListener('click', function (e) {
    var r = e.target.closest('[data-area]'); if (!r) return;
    e.preventDefault();
    state.area = r.dataset.area; state.status = 'all';
    areaDd.dropdown.value = state.area;
    render();
    document.getElementById('squadSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---- Open a player; other pages aren't built yet ---------------------- */
  function soon(what) { MeridianToast.show(what + ' is the next screen to build', { type: 'info' }); }
  document.addEventListener('click', function (e) {
    var row = e.target.closest('[data-player]');
    if (row) {
      e.preventDefault();
      var f = B.flagsFor(row.dataset.player)[0];
      // from a flag row, land on the flagged area and measure
      location.href = 'player.html?id=' + row.dataset.player +
        (row.classList.contains('na-row') && f ? '&area=' + f.area + '&m=' + f.key + (f.vs ? '&vs=' + f.vs : '') : '');
      return;
    }
    var nav = e.target.closest('[data-soon]');
    if (nav) { e.preventDefault(); soon(nav.dataset.soon); }
  });

  render();
})();
