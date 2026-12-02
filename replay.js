/* Replay · one delivery / ball / throw / sprint, with every measure on the figure */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, K = window.Skeleton;
  var val = U.val, signed = U.signed, rangeText = U.rangeText;

  /* ---- Which event ----------------------------------------------------------- */
  var params = new URLSearchParams(location.search);
  var pl = B.byId(params.get('id')) || B.byId('kabir-sethi');
  var areaKeys = Object.keys(B.areas).filter(function (a) { return pl.areas[a] !== 'na' && pl.areas[a] !== 'none'; });
  var area = areaKeys.indexOf(params.get('area')) > -1 ? params.get('area') : areaKeys[0];
  var vs = params.get('vs') === 'spin' ? 'spin' : 'pace';
  var act = K.actions[area];
  var rows = B.profile(pl, area, vs);
  var n = rows[0].events.length;
  var byKey = {}; rows.forEach(function (r) { byKey[r.def.key] = r; });

  var state = { i: Math.max(0, Math.min(n - 1, parseInt(params.get('i'), 10) || 0)), key: params.get('m'), view: null, ghost: true, t: 0 };

  function valsAt(i) { var o = {}; rows.forEach(function (r) { o[r.def.key] = r.events[i]; }); return o; }
  function usualVals() { var o = {}; rows.forEach(function (r) { o[r.def.key] = r.usual; }); return o; }
  var USUAL = usualVals();
  function levelOf(r, i) { return U.outside(r.events[i], r.range) ? 'outside' : 'normal'; }
  // how far outside the normal range, in range-widths (0 = inside)
  function badness(r, i) {
    var v = r.events[i], w = (r.range[1] - r.range[0]) || 1;
    return v < r.range[0] ? (r.range[0] - v) / w : v > r.range[1] ? (v - r.range[1]) / w : 0;
  }
  function pickDefault() {
    var worst = rows.slice().sort(function (a, b) { return badness(b, state.i) - badness(a, state.i); })[0];
    if (badness(worst, state.i) > 0) return worst.def.key;
    var flagged = rows.filter(function (r) { return r.flag; })[0];
    return (flagged || rows.filter(function (r) { return r.def.head; })[0] || rows[0]).def.key;
  }
  if (!byKey[state.key]) state.key = pickDefault();

  /* ---- Moments: the clip's chips; each measure belongs to the moment it's taken at */
  var dur = act.duration;
  var moments = act.moments;
  function momentAt(t) { var cur = moments[0]; moments.forEach(function (m) { if (t >= m.t - 0.02) cur = m; }); return cur; }
  function momentOfKey(key) { return momentAt(K.overlayTime(area, key)); }

  /* ---- Header ------------------------------------------------------------------ */
  var when = F.date(S.date);
  document.getElementById('ctx').textContent = F.join(S.phase, S.name, when);
  var playerUrl = U.playerUrl(pl.id) + '&area=' + area + (area === 'batting' ? '&vs=' + vs : '');
  U.setNav();
  document.getElementById('crumbs').innerHTML =
    (U.FROM === 'players' ? '<a href="players.html">Players</a>' : '<a href="index.html">Squad</a>') + '<i class="ph ph-caret-right"></i>' +
    '<a href="' + playerUrl + '">' + pl.name + '</a><i class="ph ph-caret-right"></i>' +
    '<a href="' + playerUrl + '&m=' + state.key + '">' + B.areas[area].label + (area === 'batting' ? ' vs ' + vs : '') + '</a>' +
    '<i class="ph ph-caret-right"></i><span aria-current="page" id="crumbNow"></span>';
  var prevBtn = document.getElementById('prevBtn'), nextBtn = document.getElementById('nextBtn');
  var ev = B.areas[area].event;
  prevBtn.setAttribute('aria-label', 'Previous ' + ev); prevBtn.dataset.tip = 'Previous ' + ev;
  nextBtn.setAttribute('aria-label', 'Next ' + ev); nextBtn.dataset.tip = 'Next ' + ev;

  function renderHeader() {
    var label = rows[0].eventLabels[state.i];
    var outs = rows.filter(function (r) { return levelOf(r, state.i) === 'outside'; }).length;
    document.title = label + ' · ' + pl.name + ' · Meridian';
    document.getElementById('title').textContent = label;
    document.getElementById('crumbNow').textContent = label;
    var speed = area === 'bowling' ? val(byKey.ball_speed.events[state.i], 'km/h') : area === 'fielding' ? val(byKey.throw_speed.events[state.i], 'km/h') + ' throw' :
                area === 'batting' ? val(byKey.bat_speed.events[state.i], 'km/h') + ' bat speed' : val(byKey.top_speed.events[state.i], 'km/h', 1) + ' top speed';
    document.getElementById('sub').textContent = F.join(pl.name, B.roles[pl.role], S.name, speed,
      outs ? outs + (outs > 1 ? ' measures' : ' measure') + ' outside normal' : 'every measure within normal');
    document.getElementById('pos').textContent = (state.i + 1) + ' of ' + n;
    prevBtn.disabled = state.i === 0; nextBtn.disabled = state.i === n - 1;
  }

  /* ---- Player: the design-system clip player, driving the skeleton --------------- */
  var el = document.getElementById('player'), video = el.querySelector('video'), svg = el.querySelector('.rp-svg');
  var hint = document.getElementById('hint'), viewTag = document.getElementById('viewTag');

  function overlayText(key) {
    var r = byKey[key], d = r.def, v = r.events[state.i];
    return { text: d.label + ' ' + val(v, d.unit, d.dp), sub: 'normal ' + rangeText(r.range, d.unit, d.dp) + ' · ' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual',
             level: levelOf(r, state.i), value: v };
  }
  function frame(sec) {
    state.t = sec / dur;
    var o = K.overlays[state.key], at = K.overlayTime(area, state.key);
    var near = Math.abs(state.t - at) < 0.035;
    var txt = overlayText(state.key);
    K.draw(svg, area, state.view, state.t, valsAt(state.i), {
      selected: state.key, showOverlay: near, text: txt.text, sub: txt.sub, level: txt.level, value: txt.value,
      usual: state.ghost ? USUAL : null
    });
    // hint: where to look for the selected measure
    var m = momentOfKey(state.key);
    hint.hidden = near;
    hint.innerHTML = '<i class="ph ph-crosshair"></i>Go to ' + m.label.toLowerCase() + ' to see ' + byKey[state.key].def.label.toLowerCase();
    renderMoment();
  }
  function seekToKey(key) {
    video.pause();
    video.currentTime = K.overlayTime(area, key) * dur;
  }

  state.view = (K.overlays[state.key] && act.views.indexOf(K.overlays[state.key].view) > -1) ? K.overlays[state.key].view : act.views[0];
  el.setAttribute('data-moments', moments.map(function (m) { return (m.t * dur).toFixed(2) + ':' + m.label; }).join(','));

  /* view switch (side-on / front-on) */
  var viewSeg = document.getElementById('viewSeg');
  var VIEW_LABEL = { side: 'Side-on', front: area === 'bowling' ? 'Behind the bowler' : 'Front-on' };
  function renderViews() {
    viewSeg.hidden = act.views.length < 2;
    viewSeg.innerHTML = act.views.map(function (v) { return '<button class="tab' + (v === state.view ? ' active' : '') + '" type="button" data-view="' + v + '">' + VIEW_LABEL[v] + '</button>'; }).join('');
    viewTag.textContent = VIEW_LABEL[state.view] + ' · slow motion';
  }
  viewSeg.addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (!b) return; state.view = b.dataset.view; renderViews(); frame(video.currentTime); });
  document.getElementById('ghostSw').addEventListener('change', function (e) { state.ghost = e.target.checked; frame(video.currentTime); });
  hint.addEventListener('click', function () { seekToKey(state.key); });

  /* ---- At this moment: the measures taken at the moment the playhead is on ------- */
  var momRows = document.getElementById('momRows'), lastMomentKey = null, lastSel = null, lastI = null;
  function renderMoment() {
    var m = momentAt(state.t);
    if (m.key === lastMomentKey && state.key === lastSel && state.i === lastI) return;
    lastMomentKey = m.key; lastSel = state.key; lastI = state.i;
    document.getElementById('momName').textContent = m.label;
    var here = rows.filter(function (r) { return momentOfKey(r.def.key).key === m.key; });
    if (!here.length) {
      momRows.innerHTML = '<div class="empty sm"><span class="empty-ic"><i class="ph ph-hourglass-medium"></i></span>' +
        '<span class="empty-title">Nothing measured at ' + m.label.toLowerCase() + '</span>' +
        '<span class="empty-text">Pick a moment under the player, or a measure in the table below.</span></div>';
      return;
    }
    momRows.innerHTML = here.map(function (r) {
      var d = r.def, v = r.events[state.i], lv = levelOf(r, state.i);
      return '<button class="mrow' + (d.key === state.key ? ' active' : '') + '" type="button" data-key="' + d.key + '">' +
        '<span class="mr-top"><span class="mr-name">' + d.label + '</span><span class="mr-val">' + val(v, d.unit, d.dp) + '</span></span>' +
        U.rangeBar(v, r.range, r.events, lv) +
        '<span class="mr-foot"><span>Normal ' + rangeText(r.range, d.unit, d.dp) + '</span>' +
          (lv === 'outside' ? '<span class="badge review">Outside normal</span>' : '<span>' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual</span>') + '</span>' +
      '</button>';
    }).join('');
  }
  momRows.addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) select(b.dataset.key); });

  /* ---- In the spell: where this event sits among the rest ------------------------- */
  var spell = document.getElementById('spell');
  function renderSpell() {
    var r = byKey[state.key];
    spell.innerHTML = U.ballPlot(r, { area: area, current: state.i,
      note: 'Ringed = this ' + ev + '. Shaded band = ' + pl.name.split(' ')[0] + "'s normal range. Select another " + ev + ' to open it.' });
  }
  spell.addEventListener('click', function (e) { var d = e.target.closest('.bp-dot'); if (d) go(+d.dataset.i); });

  /* ---- Every measure on this event -------------------------------------------------- */
  var every = document.getElementById('every');
  function renderEvery() {
    var groups = [], seen = {};
    rows.forEach(function (r) { var g = r.def.moment; if (!seen[g]) { seen[g] = []; groups.push(g); } seen[g].push(r); });
    every.innerHTML = '<div class="chart-head"><span class="eyebrow">Every measure on this ' + ev + '<span class="chart-unit">' + rows.length + ' · grouped by moment</span></span>' +
      '<span class="soft">Select one to see it on the figure</span></div>' +
      '<table class="dtable compact measures"><thead><tr><th>Measure</th><th class="num">This ' + ev + '</th><th class="num">Normal range</th><th class="num">vs usual</th><th class="num">Session average</th><th>Status</th></tr></thead><tbody>' +
      groups.map(function (g) {
        return '<tr class="grp"><td colspan="6"><span class="eyebrow">' + g + '</span></td></tr>' + seen[g].map(function (r) {
          var d = r.def, v = r.events[state.i], lv = levelOf(r, state.i);
          return '<tr class="clickable' + (d.key === state.key ? ' charted' : '') + '" data-key="' + d.key + '">' +
            '<td><span class="m-name">' + d.label + '</span>' + (d.hint ? ' <i class="ph ph-info soft" data-tip="' + d.hint + '" tabindex="0"></i>' : '') + '</td>' +
            '<td class="num">' + val(v, d.unit, d.dp) + '</td>' +
            '<td class="num soft">' + rangeText(r.range, d.unit, d.dp) + '</td>' +
            '<td class="num">' + signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + '</td>' +
            '<td class="num soft">' + val(r.current, d.unit, d.dp) + '</td>' +
            '<td>' + (lv === 'outside' ? '<span class="badge review">Outside normal</span>' : '<span class="soft">Normal</span>') + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table>';
  }
  every.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-key]'); if (!tr) return;
    select(tr.dataset.key);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  /* ---- Navigation -------------------------------------------------------------------- */
  function url() { return U.replayUrl(pl.id, area, vs, state.i, state.key); }
  function select(key) {
    state.key = key;
    var o = K.overlays[key];
    if (o && act.views.indexOf(o.view) > -1 && o.view !== state.view) { state.view = o.view; renderViews(); }
    history.replaceState(null, '', url());
    lastSel = null; renderSpell(); renderEvery();
    seekToKey(key);
  }
  function go(i) {
    state.i = Math.max(0, Math.min(n - 1, i));
    history.replaceState(null, '', url());
    lastI = null; renderHeader(); renderSpell(); renderEvery();
    seekToKey(state.key);
  }
  prevBtn.addEventListener('click', function () { go(state.i - 1); });
  nextBtn.addEventListener('click', function () { go(state.i + 1); });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest('input, .clip-player')) return;
    if (e.key === '[') go(state.i - 1); else if (e.key === ']') go(state.i + 1);
  });
  document.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-soon]');
    if (nav) { e.preventDefault(); MeridianToast.show(nav.dataset.soon + ' is the next screen to build', { type: 'info' }); }
  });

  // start the player last: it draws the first frame straight away
  K.fakeVideo(video, dur, frame);
  MeridianClipPlayer.init(el);
  el.addEventListener('moment', function () { video.pause(); });

  renderHeader(); renderViews(); renderSpell(); renderEvery();
  seekToKey(state.key);                 // open on the moment of the selected measure
})();
