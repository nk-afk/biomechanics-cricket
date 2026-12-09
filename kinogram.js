/* ============================================================================
   Kinogram · NEW COMPONENT (.kino) — propose for the design system
   ----------------------------------------------------------------------------
   The key phases of the ball in the hero, side by side: the real frame at each
   phase (when footage exists) with ONE measured angle drawn on the player
   (Pragya, 9 Dec: annotate still screenshots, never the moving video), and the
   measures taken at that phase underneath. Picking a measure draws it on its
   frame; selecting a frame moves the hero video there.
   Joints come from clips/poses2d.js (MediaPipe on each still).

   BioKino.render(el, hero)     draw for the hero's current ball
   BioKino.mark(el, momentKey)  highlight the phase the video is on
   ============================================================================ */
window.BioKino = (function () {
  var K = window.Skeleton, U = window.BioUI;
  var AREAS = { bowling: 1, batting: 1 };
  var SKIP = { runup: 1, back: 1 };              // the run-up is a stretch, not a phase you can freeze; no still for the backlift
  /* how each measure is drawn on its frame */
  var DRAW = { rear_hip: 'hip', shoulder_twist: 'separation', front_knee: 'knee', pelvis: 'pelvis', separation: 'separation',
               rel_height: 'release', side_bend: 'sidebend', stride: 'stride', head_ahead: 'headknee', balance: 'balance' };
  var sel = {};                                  // the measure each phase draws (one at a time)
  var lastHero = null, lastKey = null;
  var BOX = { w: 340, h: 255 };                  // figure crop, in skeleton units (4:3)

  function render(el, hero) {
    var st = hero.state;
    lastHero = hero; bind(el);
    el.style.display = AREAS[st.area] ? '' : 'none';
    if (!AREAS[st.area]) { el.innerHTML = ''; return; }
    var clip = hero.clipFor(), rows = hero.rows(), meta = rows.meta[st.i] || {};
    var phases = hero.phases().filter(function (m) { return !SKIP[m.key]; });
    var vals = {}; rows.forEach(function (r) { vals[r.def.key] = r.events[st.i]; });

    var P = window.BIO_POSES2D, poses = P && clip ? P.frames[clip.id] || {} : {};
    var tiles = phases.map(function (m) {
      var here = rows.filter(function (r) { return hero.momentOf(r.def.key).key === m.key && r.events[st.i] !== null; });
      var lm = poses[m.key], ok = !!(lm && plausible(lm));
      var drawable = ok ? here.filter(function (r) { return DRAW[r.def.key]; }) : [];
      if (st.key !== lastKey && DRAW[st.key] && here.some(function (r) { return r.def.key === st.key; })) sel[m.key] = st.key;   // a measure picked beside the video
      var on = drawable.filter(function (r) { return r.def.key === sel[m.key]; })[0] || drawable[0];
      var meas = here.map(function (r) {
        var d = r.def, lv = hero.levelOf(r), can = drawable.indexOf(r) > -1;
        return '<li class="kino-m' + (lv === 'outside' ? ' outside' : '') + (on === r ? ' on' : '') + (can ? ' pick' : '') + '"' +
          (can ? ' role="button" tabindex="0" data-pick="' + m.key + '" data-key="' + d.key + '" aria-pressed="' + (on === r) + '"' : '') + '>' +
          '<span class="kino-mn">' + (can ? '<i class="kino-radio"></i>' : '') + d.label + '</span><span class="kino-mv">' + U.val(r.events[st.i], d.unit, d.dp) + '</span></li>';
      }).join('');
      var src = clip ? (clip.frames && clip.frames[m.key]) || 'clips/kino/' + clip.id + '_' + m.key + '.jpg' : '';
      var ov = ok ? '<svg class="kino-ov" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
          BONES.map(function (bn) { return line(pt(lm, bn[0]), pt(lm, bn[1]), 'ov-bone'); }).join('') +
          (on ? draw(DRAW[on.def.key], lm, U.val(on.events[st.i], on.def.unit, on.def.dp)) : '') + '</svg>' : '';
      return '<div class="kino-ph" data-ph="' + m.key + '">' +
        '<button class="kino-hit" type="button" data-moment="' + m.key + '" aria-label="Go to ' + m.label.toLowerCase() + ' in the video">' +
        (clip ? '<span class="kino-img"><img src="' + src + '" alt="" loading="lazy">' + ov +
          (ok ? '' : '<span class="kino-nopose">No clear pose on this frame</span>') + '</span>' : '') +
        (clip ? '' : '<span class="kino-fig"><svg class="rp-svg" aria-hidden="true"></svg></span>') +   // real frames replace the figure
        '</button>' +
        '<span class="kino-cap"><span class="kino-top"><span class="kino-name">' + m.label + '</span>' +
          '<span class="kino-t num">' + hero.momentSec(m.key).toFixed(2) + ' s</span></span>' +
          (meas ? '<ul class="kino-ms">' + meas + '</ul>' : '<span class="kino-none">Nothing measured here</span>') + '</span></div>';
    }).join('');
    lastKey = st.key;

    el.innerHTML = '<div class="chart-head"><span class="eyebrow">Angles on the frames<span class="chart-unit">' +
        (meta.label || ('Ball ' + (st.i + 1))) + ' · ' + phases.length + ' phases</span></span></div>' +
      '<div class="kino" style="--kino-n:' + phases.length + '">' + tiles + '</div>' +
      (clip ? '<p class="rp-note"><i class="ph ph-images"></i><span>The real clip at each phase (' + clip.who + ', ' + clip.at + ' into the video), standing in for this ball. ' +
        'Joints are detected on each frame; pick a measure to draw it. The numbers are still sample data for this ball.</span></p>' : '');

    // draw each figure, then crop the viewBox to the body so it fills its tile
    [].forEach.call(el.querySelectorAll('.kino-ph'), function (b, k) {
      var m = phases[k], svg = b.querySelector('.rp-svg');
      if (!svg) return;                              // real frame only
      var key = (rows.filter(function (r) { return r.def.key === st.key && hero.momentOf(r.def.key).key === m.key; })[0] ||
                 rows.filter(function (r) { return hero.momentOf(r.def.key).key === m.key && r.flag; })[0] || {}).def;
      K.draw(svg, st.area, K.actions[st.area].views[0], m.t, vals, { selected: key && key.key, showOverlay: !!key, noLabel: true });
      fit(svg);
    });
  }

  /* ---- drawing on a still (360×450, joints normalised; POSES.keep order:
     0 nose · 1/2 shoulders L/R · 3/4 elbows · 5/6 wrists · 7/8 hips · 9/10 knees · 11/12 ankles · 13/14 heels · 15/16 toes) */
  var BONES = [[1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [1, 7], [2, 8], [7, 8], [7, 9], [9, 11], [8, 10], [10, 12], [11, 15], [12, 16]];
  var W = 360, H = 450, FRONT = 0, BACK = 1;    // right-arm bowlers and right-hand batters in the footage: the front side is the left
  function pt(lm, k) { return [lm[k][0] * W, lm[k][1] * H]; }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function J(side, kind) { return { sh: [1, 2], hip: [7, 8], knee: [9, 10], ank: [11, 12], wr: [5, 6] }[kind][side]; }
  function line(a, b, cls) { return '<line class="' + (cls || 'ov-line') + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>'; }
  function dot(a) { return '<circle class="ov-joint" cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="7"/>'; }
  function ext(a, b, k) { var dx = b[0] - a[0], dy = b[1] - a[1]; return [[a[0] - dx * k, a[1] - dy * k], [b[0] + dx * k, b[1] + dy * k]]; }
  function arc(c, a, b, r) {
    var a1 = Math.atan2(a[1] - c[1], a[0] - c[0]), a2 = Math.atan2(b[1] - c[1], b[0] - c[0]), d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    var p1 = [c[0] + r * Math.cos(a1), c[1] + r * Math.sin(a1)], p2 = [c[0] + r * Math.cos(a1 + d), c[1] + r * Math.sin(a1 + d)];
    return '<path class="ov-arc" d="M' + p1.join(',') + ' A' + r + ',' + r + ' 0 0,' + (d > 0 ? 1 : 0) + ' ' + p2.join(',') + '"/>';
  }
  function tag(a, text) {
    var w = text.length * 12.5 + 18, x = Math.max(4, Math.min(W - w - 4, a[0] + 10)), y = Math.max(28, Math.min(H - 12, a[1] - 10));
    return '<g class="ov-tag"><rect x="' + x + '" y="' + (y - 25) + '" width="' + w + '" height="34" rx="8"/><text x="' + (x + 9) + '" y="' + (y + 3) + '">' + text + '</text></g>';
  }
  function draw(kind, lm, label) {
    var sh = mid(pt(lm, 1), pt(lm, 2)), hp = mid(pt(lm, 7), pt(lm, 8));
    switch (kind) {
      case 'hip': { var a = pt(lm, J(BACK, 'hip')), k = pt(lm, J(BACK, 'knee')); return line(sh, a) + line(a, k) + arc(a, sh, k, 26) + dot(a) + tag(a, label); }
      case 'knee': { var h = pt(lm, J(FRONT, 'hip')), kn = pt(lm, J(FRONT, 'knee')), an = pt(lm, J(FRONT, 'ank')); return line(h, kn) + line(kn, an) + arc(kn, h, an, 24) + dot(kn) + tag(kn, label); }
      case 'pelvis': { var e = ext(pt(lm, 7), pt(lm, 8), 0.5); return line(e[0], e[1], 'ov-line hip') + line([e[0][0], hp[1]], [e[1][0], hp[1]], 'ov-ref') + tag([e[1][0], e[1][1] + 30], label); }
      case 'separation': {
        var eh = ext(pt(lm, 7), pt(lm, 8), 0.45), es = ext(pt(lm, 1), pt(lm, 2), 0.45);
        return line(eh[0], eh[1], 'ov-line hip') + line(es[0], es[1]) + tag(es[1], label) +
          '<text class="ov-key" x="' + (eh[1][0] + 6) + '" y="' + (eh[1][1] + 4) + '">hips</text><text class="ov-key" x="' + (es[1][0] + 6) + '" y="' + (es[1][1] + 30) + '">shoulders</text>'; }
      case 'stride': { var f1 = pt(lm, 11), f2 = pt(lm, 12); return line(f1, f2) + dot(f1) + dot(f2) + tag([Math.max(f1[0], f2[0]), Math.min(f1[1], f2[1]) - 14], label); }
      case 'sidebend': return line(hp, sh) + line(hp, [hp[0], hp[1] - Math.hypot(sh[0] - hp[0], sh[1] - hp[1])], 'ov-ref') + arc(hp, [hp[0], hp[1] - 50], sh, 34) + dot(hp) + tag(sh, label);
      case 'release': { var w = pt(lm, J(BACK, 'wr')), g = Math.max(pt(lm, 11)[1], pt(lm, 12)[1]); return line(w, [w[0], g], 'ov-ref') + dot(w) + tag(w, label); }
      case 'headknee': { var nz = pt(lm, 0), fk = pt(lm, J(FRONT, 'knee')), my = (nz[1] + fk[1]) / 2; return line(nz, [nz[0], fk[1]], 'ov-ref') + line(fk, [fk[0], nz[1]], 'ov-ref') + line([nz[0], my], [fk[0], my]) + dot(nz) + dot(fk) + tag([nz[0], my], label); }
      case 'balance': { var n0 = pt(lm, 0), gy = Math.max(pt(lm, 11)[1], pt(lm, 12)[1]); return line(n0, [n0[0], gy], 'ov-ref') + line(pt(lm, 11), pt(lm, 12)) + dot(n0) + tag(n0, label); }
    }
    return '';
  }
  function plausible(lm) {          // a body that fills the still (guards the odd frame where the tracker took another player)
    var ys = lm.map(function (q) { return q[1]; });
    return Math.max.apply(null, ys) - Math.min.apply(null, ys) > 0.45 && Math.abs((lm[7][0] + lm[8][0]) / 2 - 0.5) < 0.25;
  }
  /* picking a measure redraws its frame (bound once per element) */
  function bind(el) {
    if (el.dataset.kinoBound) return; el.dataset.kinoBound = '1';
    function pick(li) { sel[li.dataset.pick] = li.dataset.key; render(el, lastHero); var n = el.querySelector('[data-key="' + li.dataset.key + '"]'); if (n) n.focus(); }
    el.addEventListener('click', function (e) { var li = e.target.closest('[data-pick]'); if (li) { e.stopPropagation(); pick(li); } });
    el.addEventListener('keydown', function (e) { var li = e.target.closest('[data-pick]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(li); } });
  }

  function fit(svg) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    [].forEach.call(svg.querySelectorAll('.rp-bone,.rp-joint,.rp-headc'), function (n) {
      try { var b = n.getBBox(); } catch (e) { return; }
      if (!b.width && !b.height) return;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
    if (!isFinite(x0)) { svg.setAttribute('viewBox', '40 36 560 315'); return; }   // hidden: fall back to the whole stage
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    svg.setAttribute('viewBox', (cx - BOX.w / 2) + ' ' + (cy - BOX.h / 2 + 8) + ' ' + BOX.w + ' ' + BOX.h);
  }

  function mark(el, key) {
    [].forEach.call(el.querySelectorAll('.kino-ph'), function (b) { b.classList.toggle('active', b.dataset.ph === key); });
  }
  return { render: render, mark: mark };
})();
