/* ============================================================================
   Hero replay · the big video on the player page
   ----------------------------------------------------------------------------
   The design-system .clip-player, driven by the skeleton (Skeleton.fakeVideo)
   until footage exists. One delivery at a time; the selected measure is drawn
   on the figure at its moment; "Show usual pose" adds the dashed normal.

   var hero = BioReplay.create(hostEl, { pl, area, vs, i, key, onChange, onMoment })
     hero.load({ area, vs, i, key })   switch delivery / area (rebuilds the player if the area changes)
     hero.select(key)                  show another measure (jumps to its moment)
     hero.go(i)                        another delivery, same measure
     hero.state · hero.rows() · hero.row(key) · hero.levelOf(row) · hero.momentOf(key)
   ============================================================================ */
window.BioReplay = (function () {
  var B = window.BIO, K = window.Skeleton, U = window.BioUI;

  function create(host, ctx) {
    var st = { pl: ctx.pl, area: null, vs: ctx.vs || 'pace', i: 0, key: null, view: 'side', ghost: true, t: 0 };
    var rows = [], byKey = {}, usual = {}, act = null, dur = 0, el = null, video = null, svg = null, hint = null, tag = null, lastMoment = null;

    host.innerHTML =
      '<div class="replay-bar"><div class="segment rp-views"></div>' +
      '<label class="switch"><input type="checkbox" class="rp-ghost-sw" checked><span class="track"></span>Show usual pose</label></div>' +
      '<div class="rp-slot"></div>';
    var seg = host.querySelector('.rp-views'), slot = host.querySelector('.rp-slot');
    var VIEW_LABEL = function (v) { return v === 'side' ? 'Side-on' : (st.area === 'bowling' ? 'Behind the bowler' : 'Front-on'); };

    function n() { return rows.length ? rows[0].events.length : 0; }
    function levelOf(r, i) { return U.outside(r.events[i === undefined ? st.i : i], r.range) ? 'outside' : 'normal'; }
    function vals() { var o = {}; rows.forEach(function (r) { o[r.def.key] = r.events[st.i]; }); return o; }
    function momentAt(t) { var cur = act.moments[0]; act.moments.forEach(function (m) { if (t >= m.t - 0.02) cur = m; }); return cur; }
    function momentOf(key) { return momentAt(K.overlayTime(st.area, key)); }

    function data() {
      rows = B.profile(st.pl, st.area, st.vs); byKey = {}; usual = {};
      rows.forEach(function (r) { byKey[r.def.key] = r; usual[r.def.key] = r.usual; });
      if (!byKey[st.key]) st.key = (rows.filter(function (r) { return r.flag; })[0] || rows.filter(function (r) { return r.def.head; })[0] || rows[0]).def.key;
      st.i = Math.max(0, Math.min(n() - 1, st.i | 0));
    }

    function buildPlayer() {
      if (video) video.pause();
      act = K.actions[st.area]; dur = act.duration;
      slot.innerHTML = '<div class="clip-player"><div class="cp-stage">' +
        '<video muted playsinline aria-hidden="true"></video>' +
        '<svg class="rp-svg" viewBox="0 0 640 360" role="img" aria-label="Replay"></svg>' +
        '<span class="rp-tag"></span><button class="rp-hint" type="button" hidden></button></div></div>';
      el = slot.firstChild; video = el.querySelector('video'); svg = el.querySelector('svg');
      hint = el.querySelector('.rp-hint'); tag = el.querySelector('.rp-tag');
      el.setAttribute('data-moments', act.moments.map(function (m) { return (m.t * dur).toFixed(2) + ':' + m.label; }).join(','));
      hint.addEventListener('click', seekToKey);
      K.fakeVideo(video, dur, frame);
      MeridianClipPlayer.init(el);
      el.addEventListener('moment', function () { video.pause(); });
    }

    function frame(sec) {
      st.t = sec / dur;
      var r = byKey[st.key], d = r.def, v = r.events[st.i], at = K.overlayTime(st.area, st.key);
      var near = Math.abs(st.t - at) < 0.035;
      K.draw(svg, st.area, st.view, st.t, vals(), {
        selected: st.key, showOverlay: near, value: v, level: levelOf(r),
        text: d.label + ' ' + U.val(v, d.unit, d.dp),
        sub: 'camp range ' + U.rangeText(r.range, d.unit, d.dp) + ' · ' + U.signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual',
        usual: st.ghost ? usual : null
      });
      var m = momentOf(st.key);
      hint.hidden = near;
      hint.innerHTML = '<i class="ph ph-crosshair"></i>Go to ' + m.label.toLowerCase() + ' to see ' + d.label.toLowerCase();
      var cur = momentAt(st.t);
      if (cur.key !== lastMoment) { lastMoment = cur.key; if (ctx.onMoment) ctx.onMoment(cur); }
    }
    function redraw() { if (video) frame(video.currentTime); }
    function seekToKey() { video.pause(); video.currentTime = K.overlayTime(st.area, st.key) * dur; }

    function renderViews() {
      seg.hidden = act.views.length < 2;
      seg.innerHTML = act.views.map(function (v) {
        return '<button class="tab' + (v === st.view ? ' active' : '') + '" type="button" data-view="' + v + '">' + VIEW_LABEL(v) + '</button>';
      }).join('');
      tag.textContent = VIEW_LABEL(st.view) + ' · slow motion';
    }
    function useViewFor(key) { st.view = K.viewFor(st.area, key); }
    function changed() { lastMoment = null; if (ctx.onChange) ctx.onChange(st); }

    seg.addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (!b) return; st.view = b.dataset.view; renderViews(); redraw(); });
    host.querySelector('.rp-ghost-sw').addEventListener('change', function (e) { st.ghost = e.target.checked; redraw(); });

    var api = {
      state: st,
      rows: function () { return rows; },
      row: function (key) { return byKey[key || st.key]; },
      count: n, levelOf: levelOf, momentOf: momentOf,
      load: function (o) {
        var newArea = o.area && o.area !== st.area;
        if (o.area) st.area = o.area;
        if (o.vs) st.vs = o.vs;
        if (o.key) st.key = o.key;
        if (o.i !== undefined && o.i !== null) st.i = +o.i;
        data();
        useViewFor(st.key);                      // pick the view first: the new area may not have the old one
        if (newArea || !el) buildPlayer();
        renderViews();
        changed(); seekToKey();
      },
      select: function (key) { st.key = key; useViewFor(key); renderViews(); changed(); seekToKey(); },
      go: function (i) { st.i = Math.max(0, Math.min(n() - 1, i)); changed(); seekToKey(); },
      pause: function () { if (video) video.pause(); }
    };
    api.load({ area: ctx.area, vs: ctx.vs, i: ctx.i, key: ctx.key });
    return api;
  }
  return { create: create };
})();
