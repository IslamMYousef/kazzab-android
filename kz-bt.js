/* ============================================================
   لعب محلي — بلوتوث — نفس المكان، من غير نت خالص (RFCOMM)
   الطبقة الأصلية (BtLink.java) ناقل بس؛ الحكم كله هنا في الـHost.
   ============================================================ */
(function () {
  'use strict';
  if (window.KZBTUI) return;

  var K = window.KZP || {};
  var SND = K.snd || { tap: function () {}, soft: function () {}, reveal: function () {}, bad: function () {}, whoosh: function () {}, win: function () {}, pop: function () {} };
  var FACE = K.face || '';
  var esc = K.esc || function (s) { return String(s == null ? '' : s); };
  var rnd = function (n) { return Math.floor(Math.random() * n); };
  var arNum = K.arNum || function (x) { return String(x); };
  var hasBt = function () { return !!(window.KZBT && window.KZBT.available && window.KZBT.available()); };

  var G = {
    role: '',            // host | client
    screen: 'home',      // home | host | join | lobby | word | clue | vote | reveal | final | error
    status: '',
    devices: [],
    me: '',              // اسمي
    myId: '',            // host: 'host' ; client: معرّف من الـhost
    peers: [],           // host: [{id,name}]
    word: '', role2: '', // كلمتي الخاصة
    st: null             // آخر حالة من الـhost (client) أو حالة الـhost
  };
  var ov = null;

  /* ---------------- حالة اللعبة على الـHost ---------------- */
  var H = null;

  function newHostGame(packId, rounds, turnSec) {
    return {
      pack: packId, rounds: rounds, turnSec: turnSec,
      round: 0, phase: 'lobby',
      players: [],        // [{id,name,score,clue,hasClued,vote}]
      order: [], turn: 0,
      pair: null, kazab: 0,
      accused: -1, guess: '', guessOk: null, caught: false,
      words: {}           // id -> كلمة اللاعب
    };
  }

  function hostAddPlayer(id, name) {
    if (!H) return;
    for (var i = 0; i < H.players.length; i++) if (H.players[i].id === id) return;
    H.players.push({ id: id, name: name || ('لاعيب ' + (H.players.length + 1)), score: 0, clue: '', hasClued: false, vote: -1 });
  }

  function hostPickPair() {
    var packs = (K.packs ? K.packs() : []);
    var chosen = null;
    for (var i = 0; i < packs.length; i++) if (packs[i].id === H.pack) chosen = packs[i];
    var pk = K.pickPack ? K.pickPack(H.pack) : null;
    if (!pk && packs.length) pk = K.pickPack(packs[0].id);
    var pairs = (pk && pk.pairs) || [['فول', 'طعمية']];
    var pr = pairs[rnd(pairs.length)];
    var a = String(pr[0]), b = String(pr[1]);
    if (rnd(2)) { var t = a; a = b; b = t; }
    return [a, b];
  }

  function hostStartRound() {
    H.round++;
    H.pair = hostPickPair();
    H.kazab = rnd(H.players.length);
    H.order = H.players.map(function (_, i) { return i; });
    for (var i = H.order.length - 1; i > 0; i--) { var j = rnd(i + 1), t = H.order[i]; H.order[i] = H.order[j]; H.order[j] = t; }
    H.players.forEach(function (p) { p.clue = ''; p.hasClued = false; p.vote = -1; });
    H.turn = 0; H.accused = -1; H.guess = ''; H.guessOk = null; H.caught = false;
    H.phase = 'clue';
    G.hostSawWord = false;
    /* كل لاعب بياخد كلمته لوحده */
    H.players.forEach(function (p, i) {
      var w = i === H.kazab ? H.pair[1] : H.pair[0];
      H.words[p.id] = w;
      sendTo(p.id, { t: 'word', w: w });
    });
    hostBroadcast();
  }

  function hostStateFor(id) {
    var st = {
      t: 'state', phase: H.phase, round: H.round, rounds: H.rounds,
      turn: H.turn, accused: H.accused, myId: id,
      players: H.players.map(function (p) { return { id: p.id, name: p.name, score: p.score, clue: p.hasClued ? p.clue : '', hasClued: p.hasClued, vote: H.phase === 'vote' ? -1 : p.vote }; }),
      order: H.order,
      curId: H.phase === 'clue' && H.order.length ? H.players[H.order[H.turn]].id : ''
    };
    if (H.phase === 'reveal' || H.phase === 'final') {
      st.pair = H.pair;
      st.kazabId = H.players[H.kazab] ? H.players[H.kazab].id : '';
      st.guessOk = H.guessOk;
      st.guess = H.guess;
      st.caught = H.caught;
      st.accusedId = H.accused >= 0 && H.players[H.accused] ? H.players[H.accused].id : '';
    }
    return st;
  }

  function hostBroadcast() {
    if (!H) return;
    /* الـhost نفسه بيشوف حالته محليًا */
    G.st = hostStateFor('host');
    if (H.phase === 'clue' && !G.hostSawWord) {
      G.screen = 'word';
      G.word = H.words['host'] || '';
    } else {
      G.screen = H.phase === 'lobby' ? 'lobby' : H.phase;
    }
    if (ov) draw();
    for (var i = 0; i < H.players.length; i++) {
      var p = H.players[i];
      if (p.id === 'host') continue;
      sendTo(p.id, hostStateFor(p.id));
    }
  }

  function sendTo(id, obj) {
    if (!window.KZBT) return;
    if (id === 'host') return;
    try { window.KZBT.send(id, JSON.stringify(obj)); } catch (e) {}
  }

  /* ---------------- استقبال رسائل الـHost ---------------- */
  function onHostMessage(fromId, text) {
    var m;
    try { m = JSON.parse(text); } catch (e) { return; }
    if (!H) return;
    if (m.t === 'join') {
      hostAddPlayer(fromId, String(m.name || '').slice(0, 20));
      SND.soft();
      hostBroadcast();
      return;
    }
    var idx = -1;
    for (var i = 0; i < H.players.length; i++) if (H.players[i].id === fromId) idx = i;
    if (idx < 0) return;
    if (m.t === 'clue' && H.phase === 'clue' && H.order[H.turn] === idx) {
      H.players[idx].clue = String(m.text || '').slice(0, 60) || 'مش عارف';
      H.players[idx].hasClued = true;
      H.turn++;
      SND.soft();
      if (H.turn >= H.order.length) { H.phase = 'vote'; }
      hostBroadcast();
      return;
    }
    if (m.t === 'vote' && H.phase === 'vote') {
      H.players[idx].vote = Number(m.i);
      var all = H.players.every(function (p) { return p.vote >= 0; });
      if (all) hostTally();
      else hostBroadcast();
      return;
    }
  }

  function hostTally() {
    var counts = {};
    H.players.forEach(function (p) { if (p.vote >= 0) counts[p.vote] = (counts[p.vote] || 0) + 1; });
    var best = -1, bestN = -1;
    Object.keys(counts).forEach(function (k) {
      var n = Number(k);
      if (counts[k] > bestN) { bestN = counts[k]; best = n; }
    });
    H.accused = best;
    H.caught = (best === H.kazab);
    if (H.caught) {
      H.players.forEach(function (p, i) { if (i !== H.kazab) p.score += 1; });
      SND.reveal();
    } else {
      H.players[H.kazab].score += 2;
      SND.bad();
    }
    H.phase = 'reveal';
    hostBroadcast();
  }

  /* ---------------- الـHost بيلعب بنفسه كمان ---------------- */
  function hostSubmitClue(text) {
    if (!H || H.phase !== 'clue') return;
    var idx = H.order[H.turn];
    if (!H.players[idx] || H.players[idx].id !== 'host') return;
    H.players[idx].clue = String(text || '').slice(0, 60) || 'مش عارف';
    H.players[idx].hasClued = true;
    H.turn++;
    SND.soft();
    if (H.turn >= H.order.length) H.phase = 'vote';
    hostBroadcast();
  }

  function hostSubmitVote(i) {
    if (!H || H.phase !== 'vote') return;
    for (var k = 0; k < H.players.length; k++) if (H.players[k].id === 'host') H.players[k].vote = Number(i);
    var all = H.players.every(function (p) { return p.vote >= 0; });
    if (all) hostTally(); else hostBroadcast();
  }

  function hostNextRound() {
    if (!H) return;
    if (H.round >= H.rounds) { H.phase = 'final'; SND.win(); hostBroadcast(); return; }
    hostStartRound();
  }

  function hostStart() {
    if (!H) return;
    H.players.forEach(function (p) { p.score = 0; });
    H.round = 0;
    hostStartRound();
  }

  /* ---------------- واجهة ---------------- */
  function wrap(inner) {
    return '<div class="kzp-wrap">' + inner + '</div>';
  }

  function playersList(players, extra) {
    return '<div class="kzp-list">' + players.map(function (p) {
      return '<div class="kzp-row"><span class="n">' + esc(p.name) + '</span><span class="c" style="text-align:left">'
        + (extra ? extra(p) : (arNum(p.score) + ' نقطة')) + '</span></div>';
    }).join('') + '</div>';
  }

  function screenHTML() {
    var st = G.st;
    if (G.screen === 'home') {
      return '<div class="kzp-h1"><img class="kzp-facebtn" src="' + FACE + '" alt=""> لعب محلي — بلوتوث</div>'
        + '<p class="kzp-sub">لعب في المكان نفسه دون إنترنت. ينشئ أحد اللاعبين غرفة، وينضم الآخرون إليها.</p>'
        + (hasBt() ? '' : '<div class="kzp-card"><div class="kzp-sub" style="color:#FF9A6B">ميزة البلوتوث متاحة داخل تطبيق أندرويد فقط. افتح اللعبة من التطبيق.</div></div>')
        + '<div class="kzp-card"><div class="kzp-lbl">اسم اللاعب</div>'
        + '<input class="kzp-in" id="kzp-name" maxlength="20" value="' + esc(G.me) + '" placeholder="اكتب اسم اللاعب"></div>'
        + '<button class="kzp-btn pri" data-bt="host">إنشاء غرفة (مضيف)</button>'
        + '<button class="kzp-btn" data-bt="join">الانضمام إلى غرفة</button>'
        + '<button class="kzp-btn ghost" data-bt="close">رجوع</button>'
        + (G.status ? '<div class="kzp-foot">' + esc(G.status) + '</div>' : '');
    }
    if (G.screen === 'join') {
      var list = G.devices.length
        ? G.devices.map(function (d) {
            return '<button class="kzp-pick" style="width:100%;text-align:right" data-bt="dev" data-arg="' + esc(d.mac) + '">'
              + esc(d.name) + '<span style="opacity:.55;font-size:11px;display:block;direction:ltr">' + esc(d.mac) + '</span></button>';
          }).join('')
        : '<div class="kzp-sub">لا توجد أجهزة مقترنة. أكمل الاقتران من إعدادات البلوتوث ثم اضغط «تحديث القائمة».</div>';
      return '<div class="kzp-h1">الانضمام إلى غرفة</div>'
        + '<p class="kzp-sub">اختر جهاز المضيف من الأجهزة المقترنة.</p>'
        + '<div class="kzp-list">' + list + '</div>'
        + '<button class="kzp-btn" data-bt="refresh">تحديث القائمة</button>'
        + '<button class="kzp-btn ghost" data-bt="back">رجوع</button>'
        + (G.status ? '<div class="kzp-foot">' + esc(G.status) + '</div>' : '');
    }
    if (G.screen === 'lobby' && st) {
      return '<div class="kzp-badge">لعب محلي — بلوتوث</div>'
        + '<div class="kzp-h1">اللاعبون (' + arNum(st.players.length) + ')</div>'
        + playersList(st.players, function () { return 'متصل'; })
        + (st.players.length < 2
          ? '<p class="kzp-sub">يلزم لاعب إضافي واحد على الأقل للبدء.</p>'
          : '<button class="kzp-btn pri" data-bt="start">بدء اللعبة</button>')
        + '<button class="kzp-btn ghost" data-bt="stop">إغلاق الغرفة</button>'
        + (G.status ? '<div class="kzp-foot">' + esc(G.status) + '</div>' : '');
    }
    if (G.screen === 'word') {
      return '<div class="kzp-badge">كلمتك (سرّية)</div>'
        + '<div class="kzp-word">' + esc(G.word) + '</div>'
        + '<p class="kzp-sub">لا تعرضها على أحد. تبدأ التلميحات بعد أن يرى كل لاعب كلمته.</p>'
        + '<button class="kzp-btn pri" data-bt="gotit">تم</button>';
    }
    if (!st) {
      return '<div class="kzp-h1">جارٍ الاتصال بالغرفة…</div>' + '<p class="kzp-sub">' + esc(G.status) + '</p>'
        + '<button class="kzp-btn ghost" data-bt="stop">إلغاء</button>';
    }
    if (G.screen === 'clue' || G.screen === 'vote' || G.screen === 'reveal' || G.screen === 'final') {
      var meCur = st.curId === (G.role === 'host' ? 'host' : st.myId);
      var head = '<div class="kzp-badge">الجولة ' + arNum(st.round) + ' من ' + arNum(st.rounds) + '</div>';
      if (G.screen === 'clue') {
        return head
          + '<div class="kzp-big" style="text-align:center">' + (meCur ? 'دورك — أدخل تلميحًا' : 'دور ' + esc(nameOf(st, st.curId))) + '</div>'
          + (meCur
            ? '<input class="kzp-in" id="kzp-in" maxlength="60" placeholder="أدخل التلميح…"><button class="kzp-btn pri" data-bt="clue">قول التلميح</button>'
            : '<p class="kzp-sub" style="text-align:center">بانتظار دورك…</p>')
          + playersList(st.players, function (p) { return p.hasClued ? esc(p.clue) : '…'; });
      }
      if (G.screen === 'vote') {
        var mine = (G.role === 'host' ? 'host' : st.myId);
        var myVote = null;
        for (var i = 0; i < st.players.length; i++) if (st.players[i].id === mine) myVote = st.players[i].vote;
        return head
          + '<div class="kzp-big" style="text-align:center">من هو الكاذب في رأيك؟</div>'
          + playersList(st.players, function (p) { return esc(p.clue || '—'); })
          + '<div class="kzp-grid">' + st.players.map(function (p, i) {
              if (p.id === mine) return '';
              return '<button class="kzp-pick' + (G.pick === i ? ' on' : '') + '" data-bt="vote" data-arg="' + i + '">' + esc(p.name) + '</button>';
            }).join('') + '</div>'
          + '<button class="kzp-btn pri" data-bt="sendvote" ' + (G.pick == null ? 'style="opacity:.4"' : '') + '>تأكيد التصويت</button>'
          + '<p class="kzp-sub" style="text-align:center">' + (G.voted ? 'تم تسجيل تصويتك. بانتظار بقية اللاعبين.' : '') + '</p>';
      }
      if (G.screen === 'reveal') {
        var kz = nameOf(st, st.kazabId);
        return head
          + '<div class="kzp-card"><div class="kzp-lbl">كلمة الكل</div><div class="kzp-word" style="font-size:24px;padding:12px">' + esc(st.pair ? st.pair[0] : '') + '</div>'
          + '<div class="kzp-lbl">كلمة الكاذب</div><div class="kzp-word" style="font-size:24px;padding:12px;color:#FF9A6B">' + esc(st.pair ? st.pair[1] : '') + '</div></div>'
          + '<div class="kzp-card"><div class="kzp-sub" style="color:#E8DFD2;font-size:15px">'
          + (st.caught ? 'تم كشف الكاذب: ' + esc(kz) : 'نجا الكاذب: ' + esc(kz)) + '</div></div>'
          + playersList(st.players)
          + (G.role === 'host' ? '<button class="kzp-btn pri" data-bt="next">' + (st.round >= st.rounds ? 'شوف الفايز' : 'الجولة الجاية') + '</button>' : '<p class="kzp-sub" style="text-align:center">بانتظار المضيف…</p>');
      }
      var rank = st.players.slice().sort(function (a, b) { return b.score - a.score; });
      return '<div class="kzp-h1">🏆 انتهت الجلسة</div>'
        + playersList(rank)
        + (G.role === 'host' ? '<button class="kzp-btn pri" data-bt="again">العبوا تاني</button>' : '')
        + '<button class="kzp-btn ghost" data-bt="stop">إغلاق الغرفة</button>';
    }
    return '<div class="kzp-h1">…</div>';
  }

  function nameOf(st, id) {
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === id) return st.players[i].name;
    return '؟';
  }

  function draw() {
    if (!ov) return;
    ov.innerHTML = wrap(screenHTML());
    var n = document.getElementById('kzp-name');
    if (n && !G.me) { try { n.focus(); } catch (e) {} }
  }

  /* ---------------- أحداث ---------------- */
  var pending = '';

  function askPermsThen(what) {
    if (!window.KZBT) { G.status = 'البلوتوث غير متاح على هذا الجهاز.'; draw(); return; }
    if (window.KZBT.granted && window.KZBT.granted()) { doAction(what); return; }
    pending = what;
    G.status = 'مطلوب إذن البلوتوث…';
    draw();
    try { window.KZBT.askPerms(); } catch (e) {}
  }

  function doAction(what) {
    if (what === 'host') {
      G.role = 'host';
      H = newHostGame('sahra', 5, 30);
      hostAddPlayer('host', G.me || 'أنا');
      G.screen = 'lobby';
      G.status = 'بانتظار انضمام اللاعبين…';
      try { window.KZBT.host(); } catch (e) { G.status = 'تعذّر إنشاء الغرفة.'; }
      draw();
    } else if (what === 'join') {
      G.role = 'client';
      G.screen = 'join';
      G.status = '';
      try { window.KZBT.devices(); } catch (e) {}
      draw();
    }
  }

  function act(name, arg) {
    var inp = document.getElementById('kzp-in');
    var nameInp = document.getElementById('kzp-name');
    if (nameInp) G.me = String(nameInp.value || '').slice(0, 20);
    switch (name) {
      case 'host': SND.tap(); askPermsThen('host'); break;
      case 'join': SND.tap(); askPermsThen('join'); break;
      case 'refresh': SND.tap(); try { window.KZBT.devices(); } catch (e) {} break;
      case 'dev': SND.tap(); G.status = 'جارٍ الاتصال…'; draw(); try { window.KZBT.join(arg); } catch (e) {} break;
      case 'start': SND.whoosh(); hostStart(); break;
      case 'gotit':
        SND.soft();
        if (G.role === 'host') { G.hostSawWord = true; G.screen = H ? H.phase : 'clue'; }
        else { G.sawWord = true; G.screen = (G.st && G.st.phase) ? G.st.phase : 'clue'; }
        draw();
        break;
      case 'clue':
        if (G.role === 'host') hostSubmitClue(inp ? inp.value : '');
        else { try { window.KZBT.send('host', JSON.stringify({ t: 'clue', text: String(inp ? inp.value : '').slice(0, 60) })); } catch (e) {} G.screen = 'clue'; draw(); }
        break;
      case 'vote': G.pick = Number(arg); SND.tap(); draw(); break;
      case 'sendvote':
        if (G.pick == null) return;
        if (G.role === 'host') hostSubmitVote(G.pick);
        else { try { window.KZBT.send('host', JSON.stringify({ t: 'vote', i: G.pick })); } catch (e) {} }
        G.voted = true; SND.soft(); draw();
        break;
      case 'next': SND.tap(); hostNextRound(); break;
      case 'again': SND.whoosh(); hostStart(); break;
      case 'stop': try { window.KZBT.stop(); } catch (e) {} G.screen = 'home'; G.st = null; H = null; G.voted = false; draw(); break;
      case 'back': G.screen = 'home'; draw(); break;
      case 'close': close(); break;
    }
  }

  function onClick(e) {
    var el = e.target, guard = 0;
    while (el && el !== ov && guard++ < 8) {
      if (el.getAttribute && el.getAttribute('data-bt')) {
        act(el.getAttribute('data-bt'), el.getAttribute('data-arg'));
        return;
      }
      el = el.parentNode;
    }
  }

  /* ---------------- من الطبقة الأصلية ---------------- */
  window.KZBTJS = {
    onPerms: function (ok) {
      if (!ok) { G.status = 'تم رفض الإذن. لا يمكن اللعب عبر البلوتوث دون منح الإذن.'; draw(); return; }
      if (pending) { var w = pending; pending = ''; doAction(w); }
    },
    onDevices: function (list) {
      G.devices = list || [];
      G.screen = 'join';
      if (!G.devices.length) G.status = 'لا توجد أجهزة مقترنة — أكمل الاقتران من إعدادات البلوتوث.';
      draw();
    },
    onStatus: function (msg) { G.status = String(msg || ''); draw(); },
    onPeer: function (id) { G.status = 'انضم لاعب جديد.'; if (H) hostBroadcast(); else draw(); },
    onPeerLeft: function (id) {
      if (!H) return;
      for (var i = 0; i < H.players.length; i++) {
        if (H.players[i].id === id) {
          H.players.splice(i, 1);
          if (H.kazab >= H.players.length) H.kazab = 0;
          break;
        }
      }
      G.status = 'انسحب لاعب — تستمر اللعبة بدونه.';
      hostBroadcast();
    },
    onMessage: function (from, text) {
      if (G.role === 'host' && H) { onHostMessage(from, text); return; }
      var m;
      try { m = JSON.parse(text); } catch (e) { return; }
      if (m.t === 'word') { G.word = String(m.w || ''); G.screen = 'word'; SND.pop(); draw(); return; }
      if (m.t === 'state') {
        G.st = m;
        G.myId = m.myId || G.myId;
        G.pick = null; G.voted = false;
        if (m.round !== G.lastRound) { G.lastRound = m.round; G.sawWord = false; }
        if (m.phase === 'clue' && !G.sawWord) { /* بيسيب شاشة كلمته */ }
        else G.screen = m.phase === 'lobby' ? 'lobby' : m.phase;
        if (m.phase === 'reveal') SND.reveal();
        if (m.phase === 'final') SND.win();
        draw();
      }
    },
    onClientConnected: function () {
      G.screen = 'lobby';
      G.status = 'تم الاتصال. بانتظار بدء المضيف.';
      try { window.KZBT.send('host', JSON.stringify({ t: 'join', name: G.me || 'لاعيب' })); } catch (e) {}
      draw();
    },
    onStopped: function (reason) {
      G.screen = 'home';
      G.status = reason ? String(reason) : 'تم إغلاق الغرفة.';
      G.st = null;
      H = null;
      draw();
    }
  };

  /* ---------------- الفتح والقفل ---------------- */
  function open() {
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'kzp-ov';
      ov.setAttribute('dir', 'rtl');
      ov.addEventListener('click', onClick);
    }
    document.body.appendChild(ov);
    try { document.body.style.overflow = 'hidden'; } catch (e) {}
    G.screen = G.screen === 'error' ? 'home' : (G.role && G.st ? G.screen : 'home');
    draw();
  }

  function close() {
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null;
    try { document.body.style.overflow = ''; } catch (e) {}
  }

  function onBack() {
    if (!ov) return false;
    if (G.screen !== 'home') { G.screen = 'home'; draw(); return true; }
    close();
    return true;
  }

  window.KZBTUI = { open: open, close: close, onBack: onBack, hasBt: hasBt, state: G };
})();
