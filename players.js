/* Players · the roster by role, with attendance, personal-normal status and flags over the preseason */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, LEVEL = U.LEVEL;

  var ROLE_ORDER = ['batter', 'keeper', 'pace', 'spin'];
  var ROLE_PLURAL = { pace: 'Pace bowlers', spin: 'Spin bowlers', batter: 'Batters', allrounder: 'All-rounders', keeper: 'Wicketkeepers' };
  var ROLE_SHORT = { pace: 'Pace', spin: 'Spin', batter: 'Batters', allrounder: 'All-rounders', keeper: 'Keepers' };

  var players = B.players.map(function (p) {
    return Object.assign({}, p, {
      status: B.statusOf(p), flags: B.flagsFor(p.id), initials: B.initials(p.name),
      att: B.attendanceOf(p.id), base: B.baselineOf(p.id), hist: B.flagHistory(p.id), note: B.notes[p.id] || null
    });
  });
  function rankOf(p) { return p.status === 'absent' ? -2 : B.RANK[p.status]; }
  var SORTS = {
    attention: function (a, b) { return rankOf(b) - rankOf(a) || b.flags.length - a.flags.length || a.name.localeCompare(b.name); },
    name: function (a, b) { return a.name.localeCompare(b.name); },
    attendance: function (a, b) { return a.base.sessions - b.base.sessions || a.name.localeCompare(b.name); }
  };

  /* ---- Header + summary ------------------------------------------------------- */
  var when = F.date(S.date);
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, when);
  document.getElementById('pageSub').textContent = players.length + ' players by role · the reports\u2019 codes P01–P12 · each compared with his own camp range';
  document.getElementById('sumUnit').textContent = S.sessions.length + ' sessions · ' + F.dateRange(S.sessions[0], S.sessions[S.sessions.length - 1]);
  document.getElementById('sumNote').textContent = 'A camp range needs ' + B.NORMAL_MIN + ' sessions';
  var ready = players.filter(function (p) { return p.base.ready; }).length;
  var loadWatch = players.filter(function (p) { var l = B.bowlingLoad(p); return l && l.level === 'watch'; }).length;
  var everyone = players.filter(function (p) { return p.base.sessions === S.sessions.length; }).length;
  document.getElementById('kpis').innerHTML = [
    { cls: '', n: players.length, label: 'Players' },
    { cls: 'ok', n: ready, label: 'Camp range set' },
    { cls: 'warn', n: players.length - ready, label: 'Range still forming' },
    { cls: 'info', n: loadWatch, label: 'Bowling load to watch' },
    { cls: '', n: everyone, label: 'At every session' }
  ].map(function (k) {
    return '<div class="kpi ' + k.cls + '"><div class="kpi-num">' + F.num(k.n) + '</div><div class="kpi-label">' + k.label + '</div></div>';
  }).join('');

  /* ---- One player card ---------------------------------------------------------- */
  function attDots(p) {
    return '<span class="att" data-tip="' + p.att.map(function (a, k) { return F.date(S.sessions[k], 'day') + (a ? '' : ' (missed)'); }).join(' · ') + '">' +
      p.att.map(function (a) { return '<i class="' + (a ? 'on' : '') + '"></i>'; }).join('') + '</span>';
  }
  function flagSpark(p) {
    var max = Math.max.apply(null, p.hist.map(function (v) { return v || 0; }).concat(1));
    var tip = 'Flags per session: ' + p.hist.map(function (v) { return v === null ? 'missed' : v; }).join(', ');
    return '<span class="sparkline" data-tip="' + tip + '">' + p.hist.map(function (v) {
      return v === null ? '<i class="miss"></i>' : '<i style="height:' + (v ? Math.round(6 + v / max * 16) : 2) + 'px"></i>';
    }).join('') + '</span>';
  }
  function what(p) {
    if (!p.present) return 'Not in ' + S.title + ' · last seen ' + F.date(S.sessions[p.att.lastIndexOf(1)], 'day');
    if (!p.flags.length) return 'Within his camp range in every area';
    var f = p.flags[0], more = p.flags.length - 1;
    return '<span class="pk-marker">' + f.marker + '</span>' + (more ? ' · +' + more + ' more' : '');
  }
  /* the clip on each card: the worst flagged moment, else a moment from the player's main area */
  var C = window.BioClip;
  var MAIN = { pace: 'bowling', spin: 'bowling', allrounder: 'bowling', batter: 'batting', keeper: 'batting' };
  function clipFor(p) {
    if (!p.present) return null;
    if (p.flags.length) return C.forFlag(p.flags[0]);
    var area = p.areas[MAIN[p.role]] === 'none' ? 'running' : MAIN[p.role];
    var row = C.prof(p.id, area, 'pace').filter(function (r) { return r.def.head; })[0];
    return { area: area, vs: 'pace', key: row.def.key, i: row.events.length - 1 };
  }
  function clip(p) {
    var c = clipFor(p);
    if (!c) return '<span class="clip"><span class="clip-stage clip-none"><i class="ph ph-video-camera-slash"></i><span>No clips this session</span></span></span>';
    return C.thumb({ id: p.id, area: c.area, vs: c.vs, i: c.i, key: c.key, plain: true });
  }
  function card(p) {
    var lv = p.status === 'absent' ? { badge: 'neutral', long: 'Not in session' } : LEVEL[p.status];
    return '<a class="card pcard span-3" href="player.html?id=' + p.id + '&from=players">' + clip(p) +
      '<div class="pk-head">' +
        '<div class="cell-player"><span class="pc-ava">' + p.initials + '</span><div><span class="pc-name">' + p.name + ' <span class="soft">' + p.code + '</span></span><span class="pc-sub">' + p.style + '</span></div></div>' +
        // only problems get a badge; "within normal" is said in the line below, so names don't get squeezed
        (p.status === 'normal' ? '' : '<span class="badge ' + lv.badge + '">' + (p.status === 'outside' ? 'Outside' : p.status === 'absent' ? 'Absent' : lv.long) + '</span>') +
      '</div>' +
      '<p class="pk-what">' + what(p) + '</p>' +
      (p.note ? '<span class="chip pk-note"><i class="ph ' + p.note.icon + '"></i>' + p.note.text + '</span>' : '') +
      '<div class="pk-foot">' +
        '<div class="pk-stat"><span class="eyebrow">Sessions</span><span class="pk-row">' + attDots(p) + '<span class="soft num">' + p.base.sessions + ' of ' + p.att.length + '</span></span></div>' +
        '<div class="pk-stat"><span class="eyebrow">Flags</span>' + flagSpark(p) + '</div>' +
      '</div>' +
      '<div class="pk-normal' + (p.base.ready ? '' : ' forming') + '">' +
        (p.base.ready ? '<i class="ph ph-check-circle"></i>Camp range set from ' + p.base.sessions + ' sessions'
                      : '<i class="ph ph-hourglass-medium"></i>Range still forming · ' + p.base.sessions + ' of ' + p.base.need + ' sessions') +
      '</div>' +
    '</a>';
  }

  /* ---- Filters + roster ----------------------------------------------------------- */
  var state = { role: 'all', norm: 'all', sort: 'attention', q: '' };
  var roster = document.getElementById('roster'), chipBox = document.getElementById('roleChips');
  var normDd = document.getElementById('normDd'), sortDd = document.getElementById('sortDd');

  chipBox.innerHTML = [{ v: 'all', label: 'All', n: players.length }].concat(ROLE_ORDER.map(function (r) {
    return { v: r, label: ROLE_SHORT[r], n: players.filter(function (p) { return p.role === r; }).length };
  })).map(function (c) {
    return '<button class="fchip" type="button" data-role="' + c.v + '">' + c.label + ' · ' + c.n + '</button>';
  }).join('');

  function matches(p) {
    if (state.role !== 'all' && p.role !== state.role) return false;
    if (state.norm === 'ready' && !p.base.ready) return false;
    if (state.norm === 'forming' && p.base.ready) return false;
    if (state.norm === 'load') { var l = B.bowlingLoad(p); if (!l || l.level !== 'watch') return false; }
    if (state.q && p.name.toLowerCase().indexOf(state.q) === -1) return false;
    return true;
  }
  function render() {
    var shown = 0;
    roster.innerHTML = ROLE_ORDER.map(function (r) {
      var list = players.filter(function (p) { return p.role === r && matches(p); }).sort(SORTS[state.sort]);
      shown += list.length;
      if (!list.length) return '';
      return '<div class="role-sec"><div class="sec-head"><h2 class="sec-title">' + ROLE_PLURAL[r] + '</h2><span class="soft">' + list.length + '</span></div>' +
        '<div class="grid">' + list.map(card).join('') + '</div></div>';
    }).join('');
    C.mount(roster);
    if (!shown) {
      roster.innerHTML = '<div class="card"><div class="empty"><span class="empty-ic"><i class="ph ph-magnifying-glass"></i></span>' +
        '<span class="empty-title">No players match</span><span class="empty-text">Try a different name or clear the filters.</span>' +
        '<div class="empty-act"><button class="btn sm" type="button" data-clear>Clear filters</button></div></div></div>';
    }
    var filtered = state.role !== 'all' || state.norm !== 'all' || state.q;
    document.getElementById('resultCount').textContent = shown + (shown === 1 ? ' player' : ' players');
    document.getElementById('clearBtn').hidden = !filtered;
    [].forEach.call(chipBox.children, function (b) { var on = b.dataset.role === state.role; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  }
  function clearFilters() {
    state.role = 'all'; state.norm = 'all'; state.q = '';
    normDd.dropdown.value = 'all'; document.getElementById('q').value = '';
    render();
  }

  chipBox.addEventListener('click', function (e) { var b = e.target.closest('[data-role]'); if (b) { state.role = b.dataset.role; render(); } });
  normDd.addEventListener('change', function (e) { state.norm = e.detail.value; render(); });
  sortDd.addEventListener('change', function (e) { state.sort = e.detail.value; render(); });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  document.getElementById('clearBtn').addEventListener('click', clearFilters);
  roster.addEventListener('click', function (e) { if (e.target.closest('[data-clear]')) clearFilters(); });
  document.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-soon]');
    if (nav) { e.preventDefault(); MeridianToast.show(nav.dataset.soon + ' is the next screen to build', { type: 'info' }); }
  });

  render();
})();
