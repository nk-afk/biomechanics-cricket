/* ============================================================================
   Cricket biomechanics · SAMPLE DATA
   ----------------------------------------------------------------------------
   No sessions have been recorded yet. Every name and number here is MADE UP to
   show how the dashboard will work. Shared by every page (squad, player,
   delivery), so keep the shape stable.

   Area status per player:
     outside  · outside the player's own normal range  (flag)
     watch    · moving towards the edge of the range    (early warning)
     normal   · inside the range
     none     · measured area, but not recorded this session (e.g. didn't bat)
     na       · not part of this player's role (e.g. a batter doesn't bowl)
   A player's overall status = the worst area status.

   Every measure is generated from a seed, so the numbers are the same on every
   load. Flagged measures use the hand-written trend/range in FLAGS instead.
   ============================================================================ */
window.BIO = (function () {
  var session = {
    id: 6,
    name: 'Session 6',
    phase: 'Preseason',
    date: '2027-03-10',
    baselineSessions: 6,            // personal normal = the last 6 comparable sessions
    sessions: ['2027-02-24', '2027-02-26', '2027-03-02', '2027-03-04', '2027-03-08', '2027-03-10'],
    measured: { deliveries: 412, ballsFaced: 1140, throws: 268 },
    coverage: 'Full training area · 6 cameras · data live in session'
  };

  /* What happened in each preseason session (same order as session.sessions) */
  var sessionLog = [
    { name: 'Session 1', date: '2027-02-24', start: '08:30', mins: 150, venue: 'Main ground + nets',
      focus: 'Baselines: running and bowling', blocks: ['Warm-up', 'Sprint testing', 'Bowling spells', 'Nets', 'Fielding'],
      measured: { deliveries: 356, ballsFaced: 820, throws: 214, sprints: 352 } },
    { name: 'Session 2', date: '2027-02-26', start: '08:30', mins: 165, venue: 'Main ground + nets',
      focus: 'Bowling load build', blocks: ['Warm-up', 'Bowling spells', 'Nets', 'Fielding'],
      measured: { deliveries: 388, ballsFaced: 960, throws: 240, sprints: 190 } },
    { name: 'Session 3', date: '2027-03-02', start: '09:00', mins: 140, venue: 'Nets + outfield',
      focus: 'Batting volume', blocks: ['Warm-up', 'Throwdowns', 'Bowling machine', 'Nets', 'Fielding'],
      measured: { deliveries: 296, ballsFaced: 1320, throws: 256, sprints: 176 } },
    { name: 'Session 4', date: '2027-03-04', start: '09:00', mins: 160, venue: 'Main ground + nets',
      focus: 'Match scenarios', blocks: ['Warm-up', 'Bowling spells', 'Centre-wicket', 'Fielding'],
      measured: { deliveries: 402, ballsFaced: 1050, throws: 262, sprints: 298 } },
    { name: 'Session 5', date: '2027-03-08', start: '08:30', mins: 150, venue: 'Main ground + nets',
      focus: 'Fielding and running', blocks: ['Warm-up', 'Sprints', 'Fielding circuits', 'Nets'],
      measured: { deliveries: 318, ballsFaced: 980, throws: 344, sprints: 386 } },
    { name: 'Session 6', date: '2027-03-10', start: '09:00', mins: 155, venue: 'Main ground + nets',
      focus: 'Bowling spells under fatigue', blocks: ['Warm-up', 'Bowling spells', 'Nets', 'Fielding', 'Sprints'],
      measured: { deliveries: 412, ballsFaced: 1140, throws: 268, sprints: 336 } }
  ];
  var nextSession = { name: 'Session 7', date: '2027-03-12', start: '09:00', mins: 150, venue: 'Main ground + nets',
    focus: 'Spells and match running', blocks: ['Warm-up', 'Bowling spells', 'Centre-wicket', 'Sprints'] };

  var areas = {
    bowling:  { label: 'Bowling',  icon: 'ph-baseball',          event: 'delivery', events: 'deliveries' },
    batting:  { label: 'Batting',  icon: 'ph-cricket',           event: 'ball',     events: 'balls' },
    fielding: { label: 'Fielding', icon: 'ph-hand-grabbing',     event: 'throw',    events: 'throws' },
    running:  { label: 'Running',  icon: 'ph-person-simple-run', event: 'sprint',   events: 'sprints' }
  };

  var roles = {
    pace:       'Pace bowler',
    spin:       'Spin bowler',
    batter:     'Batter',
    allrounder: 'All-rounder',
    keeper:     'Wicketkeeper'
  };

  /* ---- Every measure, grouped by the moment in the action ----------------
     base: usual value for a typical player (pace / spin where bowling differs)
     sd:   how much it varies; head: shown as a headline tile (3–4 per area)    */
  var measures = {
    bowling: [
      { key: 'runup_speed',  moment: 'Run-up',             label: 'Run-up speed',                     unit: 'm/s',  dp: 1, base: { pace: 6.6, spin: 4.2 }, sd: 0.2 },
      { key: 'ball_speed',   moment: 'Run-up',             label: 'Ball speed',                       unit: 'km/h', dp: 0, base: { pace: 136, spin: 84 }, sd: 2 },
      { key: 'rear_hip',     moment: 'Back-foot contact',  label: 'Rear hip angle',                   unit: '°', dp: 0, base: { pace: 148, spin: 155 }, sd: 3 },
      { key: 'hss_bfc',      moment: 'Back-foot contact',  label: 'Hip–shoulder separation',          unit: '°', dp: 0, base: { pace: 40, spin: 28 }, sd: 2 },
      { key: 'counter_rot',  moment: 'Back-foot contact',  label: 'Shoulder counter-rotation',        unit: '°', dp: 0, base: { pace: 30, spin: 14 }, sd: 3 },
      { key: 'pelvis_rot',   moment: 'Front-foot contact', label: 'Pelvis rotation',                  unit: '°', dp: 0, base: { pace: 22, spin: 24 }, sd: 2, head: true },
      { key: 'pelvis_tilt',  moment: 'Front-foot contact', label: 'Pelvis tilt',                      unit: '°', dp: 0, base: { pace: 11, spin: 9 }, sd: 1.5 },
      { key: 'knee_ffc',     moment: 'Front-foot contact', label: 'Front knee bend',                  unit: '°', dp: 0, base: { pace: 12, spin: 15 }, sd: 2 },
      { key: 'knee_release', moment: 'Release',            label: 'Front knee bend',                  unit: '°', dp: 0, base: { pace: 18, spin: 22 }, sd: 2, head: true },
      { key: 'knee_collapse',moment: 'Release',            label: 'Front knee collapse',              unit: '°', dp: 0, base: { pace: 6, spin: 7 }, sd: 1.5, hint: 'Extra bend between front-foot contact and release' },
      { key: 'side_bend',    moment: 'Release',            label: 'Trunk side-bend',                  unit: '°', dp: 0, base: { pace: 32, spin: 22 }, sd: 2, head: true },
      { key: 'hss_peak',     moment: 'Whole delivery',     label: 'Hip–shoulder separation, peak',    unit: '°', dp: 0, base: { pace: 44, spin: 32 }, sd: 2, head: true }
    ],
    batting: [
      { key: 'trigger_time', moment: 'Set-up and trigger', label: 'Trigger timing',            unit: 'ms', dp: 0, base: { def: 140 }, sd: 15, hint: 'Start of the trigger, before the ball is released' },
      { key: 'trigger_size', moment: 'Set-up and trigger', label: 'Trigger size',              unit: 'cm', dp: 0, base: { def: 14 }, sd: 2 },
      { key: 'backlift_h',   moment: 'Backlift',           label: 'Backlift height',           unit: 'cm', dp: 0, base: { def: 150 }, sd: 5 },
      { key: 'backlift_a',   moment: 'Backlift',           label: 'Backlift angle',            unit: '°',  dp: 0, base: { def: 42 }, sd: 3 },
      { key: 'stride_len',   moment: 'Stride',             label: 'Front-foot stride length',  unit: 'cm', dp: 0, base: { def: 78 }, sd: 3, head: true },
      { key: 'stride_dir',   moment: 'Stride',             label: 'Stride direction',          unit: '°',  dp: 0, base: { def: 12 }, sd: 2, hint: 'Angle from straight down the pitch' },
      { key: 'head_pos',     moment: 'Contact',            label: 'Head position',             unit: 'cm', dp: 0, base: { def: 2 }, sd: 1, head: true, hint: 'Distance to the off side of the front foot' },
      { key: 'head_still',   moment: 'Contact',            label: 'Head movement',             unit: 'cm', dp: 0, base: { def: 4 }, sd: 0.8, head: true, hint: 'How far the head moves from release to contact' },
      { key: 'bat_speed',    moment: 'Contact',            label: 'Bat speed',                 unit: 'km/h', dp: 0, base: { def: 96 }, sd: 3, head: true },
      { key: 'swing_path',   moment: 'Contact',            label: 'Swing path',                unit: '°',  dp: 0, base: { def: 6 }, sd: 1.5, hint: 'Angle off a straight line through the ball' },
      { key: 'weight_front', moment: 'Contact',            label: 'Weight on front foot',      unit: '%',  dp: 0, base: { def: 68 }, sd: 4 },
      { key: 'balance',      moment: 'Contact',            label: 'Balance (sway)',            unit: 'cm', dp: 0, base: { def: 3 }, sd: 0.7 },
      { key: 'hip_shoulder', moment: 'Contact',            label: 'Hip–shoulder alignment',    unit: '°',  dp: 0, base: { def: 10 }, sd: 2 }
    ],
    fielding: [
      { key: 'plant',        moment: 'Front-foot plant',   label: 'Plant stride length',       unit: 'cm',   dp: 0, base: { def: 95 }, sd: 4 },
      { key: 'arm_angle',    moment: 'Release',            label: 'Throwing arm angle',        unit: '°',    dp: 0, base: { def: 53 }, sd: 2, head: true },
      { key: 'elbow',        moment: 'Release',            label: 'Elbow angle',               unit: '°',    dp: 0, base: { def: 160 }, sd: 4, head: true },
      { key: 'trunk_rot',    moment: 'Release',            label: 'Trunk rotation',            unit: '°',    dp: 0, base: { def: 48 }, sd: 3, head: true },
      { key: 'throw_speed',  moment: 'Release',            label: 'Throw speed',               unit: 'km/h', dp: 0, base: { def: 104 }, sd: 4, head: true }
    ],
    running: [
      { key: 'stride_lr',    moment: 'Left vs right',      label: 'Stride length difference',  unit: '%',    dp: 0, base: { def: 2 }, sd: 1, head: true },
      { key: 'contact_lr',   moment: 'Left vs right',      label: 'Ground contact difference', unit: '%',    dp: 0, base: { def: 3 }, sd: 1, head: true },
      { key: 'landing_lr',   moment: 'Left vs right',      label: 'Landing difference',        unit: '%',    dp: 0, base: { def: 3 }, sd: 1, head: true },
      { key: 'pushoff_lr',   moment: 'Left vs right',      label: 'Push-off difference',       unit: '%',    dp: 0, base: { def: 2 }, sd: 1, head: true },
      { key: 'top_speed',    moment: 'Speed',              label: 'Top speed',                 unit: 'km/h', dp: 1, base: { def: 30 }, sd: 0.8 }
    ]
  };

  // Batting against spin differs from against pace
  var VS_SPIN = { trigger_time: 30, stride_len: 5, bat_speed: -7, head_pos: -0.5, stride_dir: 4 };

  // b = bowling · t = batting · f = fielding · r = running
  function p(id, name, role, style, b, t, f, r, present) {
    return { id: id, name: name, role: role, style: style, present: present !== false,
             areas: { bowling: b, batting: t, fielding: f, running: r } };
  }

  var players = [
    p('kabir-sethi',     'Kabir Sethi',     'pace',       'Right-arm fast',          'outside', 'normal', 'normal',  'normal'),
    p('arjun-mehra',     'Arjun Mehra',     'pace',       'Right-arm fast-medium',   'outside', 'none',   'normal',  'watch'),
    p('liam-carver',     'Liam Carver',     'pace',       'Left-arm fast',           'watch',   'none',   'normal',  'normal'),
    p('dev-malhotra',    'Dev Malhotra',    'pace',       'Right-arm fast',          'normal',  'normal', 'normal',  'outside'),
    p('harsh-rawat',     'Harsh Rawat',     'pace',       'Right-arm medium-fast',   'normal',  'normal', 'normal',  'normal'),
    p('aakash-bisht',    'Aakash Bisht',    'pace',       'Left-arm medium-fast',    'normal',  'normal', 'normal',  'normal'),
    p('callum-reid',     'Callum Reid',     'pace',       'Right-arm fast',          'none',    'none',   'none',    'none', false),
    p('ishaan-rathore',  'Ishaan Rathore',  'spin',       'Left-arm orthodox',       'watch',   'none',   'normal',  'normal'),
    p('pranav-iyer',     'Pranav Iyer',     'spin',       'Right-arm off-spin',      'normal',  'normal', 'normal',  'normal'),
    p('manav-chauhan',   'Manav Chauhan',   'spin',       'Right-arm leg-spin',      'normal',  'none',   'normal',  'normal'),
    p('dilan-perera',    'Dilan Perera',    'spin',       'Right-arm off-spin',      'normal',  'none',   'normal',  'normal'),
    p('rohan-bhatia',    'Rohan Bhatia',    'batter',     'Right-hand bat',          'na',      'outside','normal',  'normal'),
    p('jaden-pieterse',  'Jaden Pieterse',  'batter',     'Left-hand bat',           'na',      'watch',  'normal',  'normal'),
    p('siddharth-joshi', 'Siddharth Joshi', 'batter',     'Right-hand bat',          'na',      'normal', 'normal',  'normal'),
    p('yash-pandit',     'Yash Pandit',     'batter',     'Left-hand bat',           'na',      'normal', 'normal',  'normal'),
    p('tanmay-kulkarni', 'Tanmay Kulkarni', 'batter',     'Right-hand bat',          'na',      'normal', 'normal',  'normal'),
    p('nikhil-sood',     'Nikhil Sood',     'batter',     'Right-hand bat',          'na',      'normal', 'normal',  'normal'),
    p('varun-kalra',     'Varun Kalra',     'allrounder', 'Right-hand bat · right-arm medium', 'watch', 'normal', 'outside', 'normal'),
    p('karan-dhillon',   'Karan Dhillon',   'allrounder', 'Left-hand bat · left-arm orthodox', 'normal', 'normal', 'normal', 'normal'),
    p('marcus-hale',     'Marcus Hale',     'allrounder', 'Right-hand bat · right-arm fast',   'normal', 'normal', 'normal', 'normal'),
    p('aditya-nair',     'Aditya Nair',     'keeper',     'Right-hand bat',          'na',      'normal', 'normal',  'watch'),
    p('rahul-verma',     'Rahul Verma',     'keeper',     'Left-hand bat',           'na',      'normal', 'normal',  'normal')
  ];

  /* Flags: what moved, in coaching words. trend = the measure over the last 6
     sessions (oldest → this session); range = the player's normal [low, high].
     pattern 'rising' = gets worse through the spell; vs = batting against pace/spin. */
  var flags = [
    { player: 'kabir-sethi', area: 'bowling', key: 'knee_release', level: 'outside',
      marker: 'Front knee at release', text: 'Bending 8° more than usual, and more as the spell goes on',
      since: 'First time this preseason', unit: '°', trend: [18, 17, 19, 18, 20, 26], range: [14, 22], pattern: 'rising' },
    { player: 'kabir-sethi', area: 'bowling', key: 'knee_collapse', level: 'outside',
      marker: 'Front knee collapse', text: 'Knee giving 6° more between front-foot contact and release',
      since: 'First time this preseason', unit: '°', trend: [6, 5, 6, 6, 7, 12], range: [3, 9], pattern: 'rising' },
    { player: 'arjun-mehra', area: 'bowling', key: 'side_bend', level: 'outside',
      marker: 'Trunk side-bend at release', text: 'Averaging 6° past the top of the usual range',
      since: 'Rising for 3 sessions', unit: '°', trend: [31, 32, 33, 36, 38, 41], range: [28, 35] },
    { player: 'arjun-mehra', area: 'running', key: 'landing_lr', level: 'watch',
      marker: 'Landing, left vs right', text: 'Left side taking 9% more on landing in the run-up',
      since: 'Rising for 2 sessions', unit: '%', trend: [3, 2, 4, 3, 6, 9], range: [0, 10] },
    { player: 'dev-malhotra', area: 'running', key: 'contact_lr', level: 'outside',
      marker: 'Ground contact, left vs right', text: 'Right foot on the ground 12% longer than the left',
      since: 'New since Session 4', unit: '%', trend: [3, 4, 3, 9, 11, 12], range: [0, 6] },
    { player: 'varun-kalra', area: 'fielding', key: 'arm_angle', level: 'outside',
      marker: 'Throwing arm angle at release', text: '8° lower than usual on long throws (30 m+)',
      since: 'First time this preseason', unit: '°', trend: [52, 54, 53, 52, 51, 45], range: [49, 57] },
    { player: 'varun-kalra', area: 'bowling', key: 'hss_peak', level: 'watch',
      marker: 'Hip–shoulder separation, peak', text: 'Down 5° in the second half of the spell',
      since: 'This session', unit: '°', trend: [38, 39, 37, 38, 38, 34], range: [33, 42], pattern: 'falling' },
    { player: 'rohan-bhatia', area: 'batting', key: 'head_pos', level: 'outside', vs: 'pace',
      marker: 'Head position at contact', text: 'Falling 6 cm further to the off side against pace',
      since: 'Rising for 3 sessions', unit: 'cm', trend: [2, 3, 2, 4, 6, 8], range: [0, 4] },
    { player: 'liam-carver', area: 'bowling', key: 'hss_bfc', level: 'watch',
      marker: 'Hip–shoulder separation at back-foot contact', text: '5° less than usual, with the run-up 0.4 m/s slower',
      since: 'This session', unit: '°', trend: [41, 40, 42, 41, 40, 36], range: [35, 45] },
    { player: 'ishaan-rathore', area: 'bowling', key: 'pelvis_rot', level: 'watch',
      marker: 'Pelvis rotation at front-foot contact', text: 'Opening 7° earlier than usual',
      since: 'Rising for 2 sessions', unit: '°', trend: [22, 23, 22, 24, 26, 29], range: [18, 30] },
    { player: 'jaden-pieterse', area: 'batting', key: 'stride_len', level: 'watch', vs: 'spin',
      marker: 'Front-foot stride length', text: '9 cm shorter than usual against spin',
      since: 'This session', unit: 'cm', trend: [87, 89, 88, 86, 85, 77], range: [77, 95] },
    { player: 'aditya-nair', area: 'running', key: 'pushoff_lr', level: 'watch',
      marker: 'Push-off, left vs right', text: 'Difference rising through the session, now 7%',
      since: 'This session', unit: '%', trend: [2, 3, 2, 3, 4, 7], range: [0, 8], pattern: 'rising' }
  ];

  /* Attendance over the 6 preseason sessions (1 = there, oldest → this session),
     and notes such as a return from injury. Anyone not listed attended all 6.
     A personal normal needs at least NORMAL_MIN sessions; until then it's "forming". */
  var NORMAL_MIN = 4;
  var attendance = {
    'callum-reid':  [1, 1, 0, 1, 0, 0],
    'dilan-perera': [0, 0, 0, 1, 1, 1],     // overseas, joined the preseason late
    'marcus-hale':  [0, 0, 1, 1, 1, 1],     // overseas, joined the preseason late
    'yash-pandit':  [1, 0, 1, 1, 1, 1],
    'harsh-rawat':  [1, 1, 0, 0, 1, 1]
  };
  var notes = {
    'harsh-rawat': { icon: 'ph-first-aid', text: 'Back from a side strain on 8 Mar · compared with the pre-injury normal' }
  };

  var RANK = { outside: 2, watch: 1, normal: 0, none: -1, na: -1 };

  function statusOf(pl) {
    if (!pl.present) return 'absent';
    var worst = 'normal';
    Object.keys(pl.areas).forEach(function (a) {
      if (RANK[pl.areas[a]] > RANK[worst]) worst = pl.areas[a];
    });
    return worst;
  }
  function flagsFor(id) {
    return flags.filter(function (f) { return f.player === id; })
                .sort(function (a, b) { return RANK[b.level] - RANK[a.level]; });
  }
  function initials(name) {
    return name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  }
  function byId(id) { return players.filter(function (x) { return x.id === id; })[0]; }
  function attendanceOf(id) { return attendance[id] || [1, 1, 1, 1, 1, 1]; }
  function baselineOf(id) {
    var n = attendanceOf(id).filter(Boolean).length;
    return { sessions: n, ready: n >= NORMAL_MIN, need: NORMAL_MIN };
  }
  /* flags per session (oldest → this session): a flagged measure counts in a session
     when its trend is outside the normal range then; 'watch' flags count this session.
     null = the player missed that session. */
  function flagHistory(id) {
    var att = attendanceOf(id), fl = flagsFor(id);
    return att.map(function (here, k) {
      if (!here) return null;
      return fl.filter(function (f) {
        var v = f.trend[k];
        return v < f.range[0] || v > f.range[1] || (k === att.length - 1 && f.level === 'watch');
      }).length;
    });
  }

  /* ---- Seeded numbers: same values on every load ------------------------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    var a = hash(seed);
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function gauss(r) { return (r() + r() + r() + r() - 2) * 1.7; }          // ≈ normal, mean 0, sd 1
  function round(v, dp) { var k = Math.pow(10, dp); return Math.round(v * k) / k; }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  function sd(a) { var m = mean(a); return Math.sqrt(mean(a.map(function (v) { return (v - m) * (v - m); }))); }

  function bowlType(pl) { return /spin|orthodox/.test(pl.style) || pl.role === 'spin' ? 'spin' : 'pace'; }
  function eventCount(pl, area, vs) {
    if (area === 'bowling') return bowlType(pl) === 'spin' ? 36 : (pl.role === 'allrounder' ? 24 : 30);
    if (area === 'batting') return vs === 'spin' ? 24 : 30;
    if (area === 'fielding') return 12;
    return 16;
  }
  function eventLabel(area, i) {
    if (area === 'bowling') return 'Over ' + (Math.floor(i / 6) + 1) + ' · ball ' + (i % 6 + 1);
    return areas[area].event.charAt(0).toUpperCase() + areas[area].event.slice(1) + ' ' + (i + 1);
  }

  /* One player's measures in one area for this session.
     Returns rows: { def, usual, range, trend, current, diff, level, flag, events, spread, outsideCount } */
  function profile(pl, area, vs) {
    vs = vs || 'pace';
    var type = bowlType(pl);
    var n = eventCount(pl, area, vs);
    return measures[area].map(function (d) {
      var r = rng(pl.id + '|' + area + '|' + d.key + (area === 'batting' ? '|' + vs : ''));
      var base = d.base.def !== undefined ? d.base.def : d.base[type];
      if (area === 'batting' && vs === 'spin' && VS_SPIN[d.key]) base += VS_SPIN[d.key];
      var flag = flags.filter(function (f) {
        return f.player === pl.id && f.key === d.key && (!f.vs || f.vs === vs);
      })[0];
      var usual, range, trend;
      if (flag) {
        range = flag.range.slice(); trend = flag.trend.slice(); usual = (range[0] + range[1]) / 2;
      } else {
        usual = base + gauss(r) * d.sd * 1.4;
        var half = Math.max(d.sd * 2.5, Math.pow(10, -d.dp));
        range = [round(Math.max(0, usual - half), d.dp), round(usual + half, d.dp)];
        usual = Math.max(usual, 0);
        trend = []; for (var i = 0; i < 6; i++) trend.push(Math.min(range[1], Math.max(range[0], round(usual + gauss(r) * d.sd * 0.45, d.dp))));
      }
      var current = trend[trend.length - 1];
      // ball by ball (or throw / sprint) this session
      var spread = flag ? (range[1] - range[0]) / 7 : d.sd * 0.6, events = [];
      // a drifting flag starts near usual and moves past this session's average by the end
      var drifts = flag && (flag.pattern === 'rising' || flag.pattern === 'falling');
      var start = usual + (current - usual) * 0.2, end = 2 * current - start;
      for (var k = 0; k < n; k++) {
        var centre = drifts ? start + (end - start) * k / (n - 1) : current;
        events.push(round(Math.max(0, centre + gauss(r) * spread * (drifts ? 0.5 : 1)), d.dp));
      }
      var outsideCount = events.filter(function (v) { return v < range[0] || v > range[1]; }).length;
      return {
        def: d, usual: round(usual, d.dp), range: range, trend: trend, current: current,
        diff: round(current - usual, d.dp), level: flag ? flag.level : 'normal', flag: flag || null,
        events: events, eventLabels: events.map(function (_, i) { return eventLabel(area, i); }),
        spread: round(sd(events), 1), outsideCount: outsideCount
      };
    });
  }

  return { sample: true, session: session, areas: areas, roles: roles, players: players,
           measures: measures, flags: flags, RANK: RANK, statusOf: statusOf, flagsFor: flagsFor,
           sessionLog: sessionLog, nextSession: nextSession,
           attendanceOf: attendanceOf, baselineOf: baselineOf, flagHistory: flagHistory, notes: notes, NORMAL_MIN: NORMAL_MIN,
           initials: initials, byId: byId, profile: profile, bowlType: bowlType };
})();
