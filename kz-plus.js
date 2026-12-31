/* ============================================================
   «من الكاذب؟» — طبقة الطعم الجديد (kz-plus)
   - طاولة أوفلاين: تمرير الموبايل بين اللاعبين، من غير نت خالص
   - حزمة «مصرية» جديدة
   - أصوات متولّدة من المتصفح (Web Audio) — تشتغل أوفلاين
   - عدّاد وقت لكل تلميح + اهتزاز + نتيجة نهائية وترتيب
   ============================================================ */
(function () {
  'use strict';
  if (window.KZP) return;

  var VERSION = '1.2.5';
  var FACE_URI = '__FACE_URI__';
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('kzp_' + k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('kzp_' + k, String(v)); } catch (e) {} }
  };

  /* ---------------- أصوات (Web Audio، من غير أي ملفات) ---------------- */
  var AC = null;
  function actx() {
    if (AC) return AC;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
    } catch (e) { AC = null; }
    return AC;
  }
  function tone(freq, dur, type, vol, delay) {
    var ac = actx();
    if (!ac) return;
    try {
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function slide(f1, f2, dur, type, vol) {
    var ac = actx();
    if (!ac) return;
    try {
      var t0 = ac.currentTime;
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f1, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
      g.gain.setValueAtTime(vol || 0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  var SND = {
    tap: function () { tone(660, 0.07, 'triangle', 0.10); },
    soft: function () { tone(420, 0.06, 'sine', 0.07); },
    whoosh: function () { slide(880, 220, 0.22, 'sine', 0.10); },
    tick: function () { tone(1200, 0.035, 'square', 0.05); },
    alarm: function () { tone(300, 0.16, 'sawtooth', 0.12); tone(220, 0.2, 'sawtooth', 0.10, 0.16); },
    reveal: function () { tone(523, 0.12, 'triangle', 0.13); tone(659, 0.12, 'triangle', 0.13, 0.12); tone(784, 0.22, 'triangle', 0.13, 0.24); },
    bad: function () { slide(320, 120, 0.4, 'sawtooth', 0.13); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.13, i * 0.11); }); },
    pop: function () { tone(880, 0.05, 'square', 0.08); }
  };
  function buzz(ms) {
    try {
      if (window.KZApp && window.KZApp.vibrate) { window.KZApp.vibrate(ms); return; }
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) {}
  }

  /* ---------------- حزمة «مصرية» ---------------- */
  var EGY = [
    ['فول', 'طعمية'], ['كشري', 'مكرونة بالبشاميل'], ['محشي', 'ورق عنب'],
    ['ملوخية', 'سبانخ'], ['بامية', 'فاصوليا'], ['فتة', 'رقاق'],
    ['حواوشي', 'سجق'], ['كبدة', 'قوانص'], ['رز بلبن', 'مهلبية'],
    ['بسبوسة', 'بصمة'], ['كنافة', 'قطايف'], ['أم علي', 'رز بلبن'],
    ['شاي', 'كركديه'], ['عرقسوس', 'تمر هندي'], ['سحلب', 'حمص الشام'],
    ['عيش بلدي', 'عيش فينو'], ['جبنة رومي', 'جبنة قديمة'], ['بيض مقلي', 'بيض مسلوق'],
    ['توكتوك', 'ميكروباص'], ['أتوبيس', 'مترو'], ['قطر', 'مترو الأنفاق'],
    ['تاكسي', 'أوبر'], ['عجلة', 'موتوسيكل'], ['مركب', 'فلوكة'],
    ['الكورنيش', 'الممشى'], ['السوق', 'المول'], ['السينما', 'المسرح'],
    ['البحر', 'حمام السباحة'], ['الرمل', 'الطين'], ['الشمس', 'القمر'],
    ['شتا', 'خريف'], ['صيف', 'ربيع'], ['مطر', 'برد'],
    ['مدرسة', 'جامعة'], ['امتحان', 'واجب'], ['مدرس', 'دكتور'],
    ['موبايل', 'تابلت'], ['شاحن', 'باور بانك'], ['سماعة', 'سبيكر'],
    ['واتساب', 'تيليجرام'], ['فيسبوك', 'تيك توك'], ['يوتيوب', 'نتفليكس'],
    ['كورة', 'بلاي ستيشن'], ['الأهلي', 'الزمالك'], ['استاد', 'ملعب'],
    ['عيد', 'جمعة'], ['فرح', 'سبوع'], ['عزومة', 'خروجة'],
    ['بابا', 'جدو'], ['ماما', 'تيتة'], ['عم', 'خال'], ['خالة', 'عمة'],
    ['الجيران', 'الأصحاب'], ['الشغل', 'المذاكرة'], ['المرتب', 'المصروف'],
    ['دكان', 'سوبر ماركت'], ['صيدلية', 'مستشفى'], ['حلاق', 'كوافير'],
    ['مفتاح', 'قفل'], ['مراية', 'شباك'], ['تليفزيون', 'راديو'],
    ['مروحة', 'تكييف'], ['بلكونة', 'سطح'], ['أسانسير', 'سلم'],
    ['غسالة', 'تلاجة'], ['ميكروويف', 'بوتاجاز'], ['كوباية', 'فنجان']
  ];


  /* حزم المناسبات — كل زوج ليه مستوى صعوبة: ١ سهلة · ٢ متوسطة · ٣ صعبة */
  var OCC = {
    ramadan: { name: 'رمضان', pairs: [
      ['فانوس', 'فطار', 1], ['سحور', 'فطار', 1], ['كنافة', 'قطايف', 1],
      ['مسحراتي', 'مؤذن', 1], ['تمر', 'مشمش', 1], ['شربة', 'سلطة', 1],
      ['تراويح', 'قيام', 2], ['اعتكاف', 'صيام', 2], ['زكاة', 'صدقة', 2],
      ['عزومة', 'وليمة', 2], ['حلويات', 'مقبلات', 2], ['خيمة', 'سرادق', 2],
      ['ليلة القدر', 'أول يوم', 3], ['هلال', 'نجمة', 3], ['إمساك', 'أذان', 3],
      ['عشر الأواخر', 'العشر الأوائل', 3], ['فطور جماعي', 'عزومة عائلية', 3], ['تسحير', 'تراويح', 3]
    ] },
    eid: { name: 'العيد', pairs: [
      ['عيدية', 'هدية', 1], ['كحك', 'بسكوت', 1], ['فسيخ', 'رنجة', 1],
      ['ملابس جديدة', 'جزمة جديدة', 1], ['زحمة', 'مشاوير', 1], ['كوبري', 'حديقة', 1],
      ['تكبيرات', 'أغاني', 2], ['سلم', 'عناق', 2], ['زيارة', 'عزومة', 2],
      ['أضحية', 'عقيقة', 2], ['لحمة', 'شاورما', 2], ['سنة', 'فرحة', 2],
      ['مصلى العيد', 'ساحة', 3], ['تكبير العيد', 'أذان العصر', 3], ['لمة العيلة', 'لمة الأصحاب', 3],
      ['العيد الكبير', 'العيد الصغير', 3], ['كحك بالملبن', 'غريبة', 3], ['عرس', 'سبوع', 3]
    ] },
    travel: { name: 'سفر', pairs: [
      ['مطار', 'محطة', 1], ['شنطة', 'حقيبة ظهر', 1], ['تذكرة', 'بوردنج', 1],
      ['جواز', 'بطاقة', 1], ['فندق', 'شاليه', 1], ['بحر', 'مسبح', 1],
      ['باسبورت كنترول', 'تفتيش', 2], ['رحلة', 'جولة', 2], ['مرشد', 'سائق', 2],
      ['خريطة', 'تطبيق ملاحة', 2], ['تأشيرة', 'إقامة', 2], ['عملة', 'صرافة', 2],
      ['ترانزيت', 'تأخير', 3], ['درجة أولى', 'درجة اقتصادية', 3], ['حجز مؤكد', 'قائمة انتظار', 3],
      ['تأمين سفر', 'تأمين صحي', 3], ['عربة شنط', 'سير متحرك', 3], ['مغادرة', 'وصول', 3]
    ] },
    school: { name: 'مدرسة', pairs: [
      ['مدرس', 'طالب', 1], ['كشكول', 'كتاب', 1], ['قلم', 'أستيكة', 1],
      ['فصل', 'فسحة', 1], ['واجب', 'امتحان', 1], ['حافلة', 'مشوار', 1],
      ['سبورة', 'شاشة', 2], ['درجات', 'نسبة', 2], ['حضور', 'غياب', 2],
      ['مكتبة', 'معمل', 2], ['ناظر', 'وكيل', 2], ['زي مدرسي', 'بدلة رياضة', 2],
      ['تقييم', 'اختبار قصير', 3], ['منهج', 'مقرر', 3], ['أنشطة', 'حصص إضافية', 3],
      ['تسجيل', 'قيد', 3], ['شهادة', 'إفادة', 3], ['فصل دراسي', 'سنة دراسية', 3]
    ] }
  };

  /* حزمة فلبينية (Tagalog) بنفس مستوى الحزمة المصرية */
  var FIL = [
    ['Kanin', 'Pandesal'], ['Adobo', 'Sinigang'], ['Kape', 'Tsaa'], ['Tubig', 'Yelo'],
    ['Pancit', 'Lugaw'], ['Halo-halo', 'Leche flan'], ['Itlog', 'Tokwa'], ['Manok', 'Baboy'],
    ['Isda', 'Hipon'], ['Mangga', 'Saging'], ['Bayabas', 'Papaya'], ['Talong', 'Kalabasa'],
    ['Bawang', 'Sibuyas'], ['Toyo', 'Suka'], ['Asin', 'Asukal'], ['Sili', 'Paminta'],
    ['Jeepney', 'Tricycle'], ['Bus', 'MRT'], ['Bangka', 'Bapor'], ['Bisikleta', 'Motor'],
    ['Eroplano', 'Tren'], ['Kalsada', 'Tulay'], ['Palengke', 'Mall'], ['Simbahan', 'Kapilya'],
    ['Paaralan', 'Unibersidad'], ['Guro', 'Doktor'], ['Estudyante', 'Kaibigan'], ['Pamilya', 'Kapitbahay'],
    ['Nanay', 'Lola'], ['Tatay', 'Lolo'], ['Ate', 'Kuya'], ['Tita', 'Tito'],
    ['Bahay', 'Kubo'], ['Bintana', 'Pinto'], ['Kama', 'Upuan'], ['Mesa', 'Kabinet'],
    ['Bentilador', 'Aircon'], ['Telepono', 'Tablet'], ['Charger', 'Powerbank'], ['Radyo', 'TV'],
    ['Araw', 'Buwan'], ['Ulan', 'Bagyo'], ['Hangin', 'Ulap'], ['Dagat', 'Ilog'],
    ['Bundok', 'Burol'], ['Puno', 'Dahon'], ['Bulaklak', 'Damuhan'], ['Aso', 'Pusa'],
    ['Ibon', 'Isda'], ['Langaw', 'Langgam'], ['Pasko', 'Bagong Taon'], ['Kaarawan', 'Kasal'],
    ['Basketball', 'Volleyball'], ['Sipa', 'Patintera'], ['Cellphone', 'Laptop'], ['Sapatos', 'Tsinelas'],
    ['Pera', 'Barya'], ['Sahod', 'Baon'], ['Trabaho', 'Pahinga'], ['Umaga', 'Gabi']
  ];
  function loadCustom() {
    try { return JSON.parse(localStorage.getItem('kzp_custom') || '[]') || []; } catch (e) { return []; }
  }
  function saveCustom(list) {
    try { localStorage.setItem('kzp_custom', JSON.stringify(list)); } catch (e) {}
  }
  function registerPack() {
    try {
      if (!window.PACKS) return;
      window.PACKS.sahra = {
        name: 'مصرية',
        premium: false,
        pairs: EGY.map(function (p) { return [p[0], p[1]]; })
      };
      var mine = loadCustom();
      if (mine.length >= 3) {
        window.PACKS.mine = { name: 'كلماتي', premium: false, pairs: mine };
      }
      Object.keys(OCC).forEach(function (id) {
        window.PACKS['occ-' + id] = {
          name: OCC[id].name,
          premium: false,
          pairs: OCC[id].pairs.map(function (p) { return [p[0], p[1]]; }),
          diff: OCC[id].pairs.map(function (p) { return p[2] || 2; })
        };
      });
      window.PACKS['ph-sahra'] = {
        name: 'Filipino',
        premium: false,
        pairs: FIL.map(function (p) { return [p[0], p[1]]; })
      };
    } catch (e) {}
  }

  /* ---------------- تنسيق الشاشات ---------------- */
  var CSS = ''
    + '.kzp-ov{position:fixed;inset:0;z-index:2147483000;background:#12100E;color:#F5EFE6;'
    + 'font-family:inherit;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 16px calc(24px + env(safe-area-inset-bottom));'
    + 'box-sizing:border-box;direction:rtl;text-align:right}'
    + '.kzp-ov *{box-sizing:border-box}'
    + '.kzp-wrap{max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:14px;min-height:100%}'
    + '.kzp-h1{font-size:26px;font-weight:800;margin:4px 0 0;color:#F0A21B;letter-spacing:.2px}'
    + '.kzp-sub{font-size:14px;color:#A79C8E;line-height:1.6;margin:0}'
    + '.kzp-card{background:#1B1712;border:1px solid #2C251C;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px}'
    + '.kzp-lbl{font-size:13px;color:#A79C8E;font-weight:700}'
    + '.kzp-chips{display:flex;flex-wrap:wrap;gap:8px}'
    + '.kzp-chip{background:#241E17;border:1px solid #352C21;color:#E8DFD2;border-radius:12px;padding:9px 13px;'
    + 'font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}'
    + '.kzp-chip.on{background:#F0A21B;border-color:#F0A21B;color:#171310}'
    + '.kzp-btn{width:100%;border:0;border-radius:16px;padding:16px;font-size:17px;font-weight:800;font-family:inherit;'
    + 'background:#2A231B;color:#F5EFE6;cursor:pointer}'
    + '.kzp-btn:active{transform:scale(.99)}'
    + '.kzp-btn.pri{background:linear-gradient(180deg,#F7B53C,#E0901A);color:#1A1410}'
    + '.kzp-btn.daily{background:linear-gradient(180deg,#3A2A12,#2A2013);border:1px solid #4A3A20;color:#F7C25A;font-size:15px}'
    + '.kzp-btn.done{background:#241E17;border:1px solid #352C21;color:#8C8073}'
    + '.kzp-topbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}'
    + '.kzp-mini{background:#1B1712;border:1px solid #2C251C;color:#C9BFB2;border-radius:10px;'
    + 'padding:7px 14px;font-size:13px;cursor:pointer;font-family:inherit}'
    + '.kzp-stat{display:flex;gap:14px;flex-wrap:wrap;font-size:14px;color:#C9BFB2}'
    + '.kzp-stat b{color:#F0A21B}'
    + '.kzp-badge-row{display:flex;align-items:center;gap:10px;background:#1B1712;border:1px solid #2C251C;'
    + 'border-radius:14px;padding:12px 14px;margin-bottom:8px}'
    + '.kzp-badge-row.on{border-color:#4A3A20;background:#241C12}'
    + '.kzp-badge-row .t{flex:1;font-size:14px;color:#F5EFE6}'
    + '.kzp-badge-row .t small{display:block;color:#8C8073;font-size:12px;margin-top:2px}'
    + '.kzp-badge-row .s{font-size:12px;color:#C9BFB2}'
    + '.kzp-badge-row.on .s{color:#F0A21B}'
    + '.kzp-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483600;'
    + 'background:rgba(27,23,18,.96);border:1px solid #4A3A20;color:#F0A21B;font-size:15px;'
    + 'padding:12px 18px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45)}'
    + '.kzp-btn.ghost{background:transparent;border:1px solid #3A3126;color:#C9BFB2;font-size:15px;padding:13px}'
    + '.kzp-big{font-size:22px;font-weight:800;line-height:1.5}'
    + '.kzp-word{font-size:34px;font-weight:900;text-align:center;padding:26px 12px;border-radius:18px;'
    + 'background:radial-gradient(circle at 50% 0%,#2E2417,#191510);border:1px solid #3B2F1F;color:#F0A21B}'
    + '.kzp-hidden{font-size:26px;font-weight:800;text-align:center;padding:34px 12px;border-radius:18px;'
    + 'border:2px dashed #3B2F1F;color:#8C8073;cursor:pointer;background:#181410}'
    + '.kzp-in{width:100%;background:#100E0B;border:1px solid #352C21;border-radius:14px;color:#F5EFE6;'
    + 'padding:14px;font-size:16px;font-family:inherit;text-align:right}'
    + '.kzp-bar{height:10px;border-radius:99px;background:#241E17;overflow:hidden}'
    + '.kzp-bar i{display:block;height:100%;background:linear-gradient(90deg,#F0A21B,#E2601A);width:100%;'
    + 'transition:width .2s linear}'
    + '.kzp-timer{font-size:15px;font-weight:800;color:#F0A21B;text-align:left;direction:ltr}'
    + '.kzp-list{display:flex;flex-direction:column;gap:8px}'
    + '.kzp-row{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#1B1712;'
    + 'border:1px solid #2C251C;border-radius:14px;padding:12px 14px;font-size:15px}'
    + '.kzp-row .n{font-weight:800}'
    + '.kzp-row .c{color:#A79C8E;font-size:13px;flex:1;text-align:left;direction:rtl}'
    + '.kzp-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
    + '.kzp-pick{background:#241E17;border:1px solid #352C21;border-radius:14px;padding:14px 10px;font-size:15px;'
    + 'font-weight:700;color:#E8DFD2;font-family:inherit;cursor:pointer;text-align:center}'
    + '.kzp-pick.on{background:#3A2A12;border-color:#F0A21B;color:#F7C25A}'
    + '.kzp-flip{perspective:900px}'
    + '.kzp-flip .in{position:relative;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.2,.8,.2,1)}'
    + '.kzp-flip.go .in{transform:rotateY(180deg)}'
    + '.kzp-face{backface-visibility:hidden;-webkit-backface-visibility:hidden}'
    + '.kzp-face.back{position:absolute;inset:0;transform:rotateY(180deg);display:flex;align-items:center;justify-content:center}'
    + '.kzp-badge{display:inline-block;background:#2A2013;color:#F0A21B;border:1px solid #4A3A20;border-radius:99px;'
    + 'padding:5px 12px;font-size:12px;font-weight:800}'
    + '.kzp-ok{color:#5FD07A}.kzp-no{color:#FF7A6B}'
    + '.kzp-entry{display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#241C12,#1A1510);'
    + 'border:1px solid #4A3A20;border-radius:16px;padding:14px 16px;cursor:pointer;margin:10px 0 2px}'
    + '.kzp-entry b{font-size:16px;color:#F5EFE6}'
    + '.kzp-entry span{font-size:12px;color:#A79C8E;display:block;margin-top:3px}'
    + '.kzp-entry .ic{font-size:22px}'
    + '.kzp-conf{position:absolute;width:9px;height:14px;border-radius:2px;opacity:.95;animation:kzpfall 1.9s linear forwards}'
    + '@keyframes kzpfall{to{transform:translateY(105vh) rotate(540deg);opacity:.15}}'
    + '.kzp-medal{font-size:14px;font-weight:900;width:26px;height:26px;line-height:26px;text-align:center;'
    + 'border-radius:9px;background:#2A231B;color:#C9BFB2}'
    + '.kzp-medal.rank-1{background:#F0A21B;color:#171310}'
    + '.kzp-medal.rank-2{background:#8E8A83;color:#14110E}'
    + '.kzp-medal.rank-3{background:#A9683A;color:#14110E}'
    + '.kzp-foot{font-size:11px;color:#6E645A;text-align:center;padding-top:6px}'
    + '.kzp-emoji-face{display:inline-block;width:1.15em;height:1.15em;border-radius:50%;'
    + 'vertical-align:-0.22em;object-fit:cover;box-shadow:0 0 0 1.5px #F0A21B;margin:0 2px}'
    + '.kzp-facebtn{width:26px;height:26px;border-radius:50%;box-shadow:0 0 0 2px #F0A21B}'
    + '.lgsw{display:none !important}'
    + '.card.howto{flex-wrap:wrap;row-gap:8px;align-items:flex-start}'
    + '.card.howto .howtx{flex:1 1 auto;min-width:0;max-width:calc(100% - 46px)}'
    + '.card.howto .btn{flex:0 0 auto;margin-inline-start:auto}'
    + '.card.howto .howx{flex:0 0 auto}'
    + '.card.howto .howtx b,.card.howto .howsub{display:block;white-space:normal;overflow-wrap:anywhere}'
    + '.hero .socialtag{white-space:normal;overflow-wrap:anywhere;text-align:center;line-height:1.5}'
    + '.kzp-mbtn{position:fixed;left:12px;bottom:14px;width:42px;height:42px;border-radius:50%;'
    + 'background:rgba(27,23,18,.92);border:1px solid #4A3A20;color:#F0A21B;font-size:18px;'
    + 'display:flex;align-items:center;justify-content:center;z-index:2147483100;cursor:pointer;'
    + 'box-shadow:0 4px 14px rgba(0,0,0,.45);user-select:none}';

  function injectCSS() {
    if (document.getElementById('kzp-css')) return;
    var st = document.createElement('style');
    st.id = 'kzp-css';
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- الحالة ---------------- */
  var S = null;
  var ov = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function curLang() {
    try { var v = localStorage.getItem('kz.lang'); return (v === 'en' || v === 'ph') ? v : 'ar'; } catch (e) { return 'ar'; }
  }
  function T(ar, en, ph) {
    var l = curLang();
    return l === 'en' ? (en || ar) : (l === 'ph' ? (ph || en || ar) : ar);
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function arNum(n) {
    return String(n == null ? '' : n).replace(/[0-9]/g, function (d) { return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.charAt(+d); });
  }
  function pickPack(id) {
    var p = (window.PACKS || {})[id];
    if (p && p.pairs && p.pairs.length) {
      if (p.diff && p.diff.length === p.pairs.length && CFG.level) {
        var keep = [];
        p.pairs.forEach(function (pair, i) {
          if (Math.abs((p.diff[i] || 2) - CFG.level) <= 0) keep.push(pair);
        });
        if (keep.length >= 4) return { name: p.name, pairs: keep };
      }
      return p;
    }
    var keys = Object.keys(window.PACKS || {});
    for (var i = 0; i < keys.length; i++) {
      var q = window.PACKS[keys[i]];
      if (q && q.pairs && q.pairs.length > 5) return q;
    }
    return null;
  }
  function packList() {
    var out = [];
    var P = window.PACKS || {};
    var lang = curLang();
    var langOf = function (id, nm) {
      if (id === 'sahra') return 'ar';
      if (id === 'ph-sahra') return 'ph';
      if (id === 'mine') return lang;
      if (/^(en|ph)-/.test(id)) return id.slice(0, 2);
      if (/[\u0600-\u06FF]/.test(nm)) return 'ar';
      return 'en';
    };
    Object.keys(P).forEach(function (id) {
      var p = P[id];
      if (!p || !p.pairs || p.pairs.length < 8) return;
      var nm = String(p.name || id);
      if (langOf(id, nm) !== lang) return;
      out.push({ id: id, name: nm, n: p.pairs.length });
    });
    var firstId = lang === 'ar' ? 'sahra' : (lang === 'ph' ? 'ph-sahra' : null);
    if (window.PACKS && window.PACKS.mine) firstId = 'mine';
    out.sort(function (a, b) {
      if (a.id === firstId) return -1;
      if (b.id === firstId) return 1;
      return 0;
    });
    return out;
  }

  function defNames(n) {
    var base = ['اللاعب ١', 'اللاعب ٢', 'اللاعب ٣', 'اللاعب ٤', 'اللاعب ٥', 'اللاعب ٦', 'اللاعب ٧', 'اللاعب ٨', 'اللاعب ٩', 'اللاعب ١٠'];
    var a = [];
    for (var i = 0; i < n; i++) a.push({ name: base[i] || ('اللاعب ' + (i + 1)), score: 0 });
    return a;
  }
  function newGame(cfg) {
    return {
      cfg: cfg,
      players: defNames(cfg.count).map(function (p, i) {
        return { name: (cfg.names && cfg.names[i]) || p.name, score: 0 };
      }),
      round: 0,
      totalRounds: cfg.rounds,
      pair: null,
      kazab: 0,
      phase: 'setup',
      hand: 0,
      showWord: false,
      order: [],
      turn: 0,
      clues: {},
      clueText: '',
      accused: -1,
      guess: '',
      guessOk: null,
      caught: false,
      lastRound: null
    };
  }

  /* ---------------- التحدي اليومي والسلسلة والشارات ---------------- */
  function dayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
  }
  function dayNumber(d) {
    d = d || new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function hash32(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function prng(seed) {
    var s2 = seed >>> 0;
    return function () {
      s2 = (s2 + 0x6D2B79F5) >>> 0;
      var t = s2;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* نفس الكلمات لكل الناس في نفس اليوم، ومفيش تكرار قبل ما الحزمة تخلص:
     بنقسّم الأيام لدورات بحجم الحزمة، وكل دورة ليها ترتيب ثابت مشتق من رقمها. */
  function dailyPair(packId) {
    var p = (window.PACKS || {})[packId];
    if (!p || !p.pairs || !p.pairs.length) p = pickPack(packId);
    if (!p || !p.pairs || !p.pairs.length) p = { pairs: [['فول', 'طعمية']] };
    var pairs = p.pairs, n = pairs.length, day = dayNumber();
    var cycle = Math.floor(day / n), pos = ((day % n) + n) % n;
    var r = prng(hash32(packId + '#' + cycle));
    var order = [], i;
    for (i = 0; i < n; i++) order.push(i);
    for (i = n - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    var pr = pairs[order[pos]];
    var flip = (hash32(packId + '#' + day + '#f') % 2) === 1;
    return {
      pair: [String(flip ? pr[1] : pr[0]), String(flip ? pr[0] : pr[1])],
      kazab: hash32(packId + '#' + day + '#k') % 4,
      pos: pos + 1,
      total: n
    };
  }

  var ST_KEY = 'stats';
  function iso(t) { return '\u2066' + t + '\u2069'; }          // عزل ثنائي الاتجاه للأرقام
  function daysLabel(n) {
    n = Number(n) || 0;
    var w = (n === 1 || n === 2) ? 'يوم' : (n >= 3 && n <= 10 ? 'أيام' : 'يومًا');
    return arNum(n) + ' ' + w;
  }
  function STREAK() { return stLoad().streak; }
  function stLoad() {
    var raw = LS.get(ST_KEY, ''), o = null;
    try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    if (!o.badges || typeof o.badges !== 'object') o.badges = {};
    if (!Array.isArray(o.days)) o.days = [];
    var nums = ['sessions', 'rounds', 'catches', 'dailyCount', 'dailyPoints', 'streak', 'bestStreak'];
    nums.forEach(function (k) { if (typeof o[k] !== 'number' || o[k] < 0) o[k] = 0; });
    if (typeof o.dailyLast !== 'string') o.dailyLast = '';
    if (typeof o.lastDay !== 'string') o.lastDay = '';
    return o;
  }
  function stSave(o) { LS.set(ST_KEY, JSON.stringify(o)); }
  function stTouch(o) {
    var t = dayKey();
    if (o.lastDay === t) return o;
    var yesterday = dayNumber() - 1, cont = false;
    if (o.lastDay) {
      var p = o.lastDay.split('-');
      if (p.length === 3) cont = (Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000) === yesterday);
    }
    o.streak = cont ? (o.streak + 1) : 1;
    if (o.streak > o.bestStreak) o.bestStreak = o.streak;
    o.lastDay = t;
    if (o.days.indexOf(t) < 0) { o.days.push(t); if (o.days.length > 400) o.days = o.days.slice(-400); }
    return o;
  }

  var BADGES = [
    { id: 'session-1', name: 'الجلسة الأولى', desc: 'إكمال أول جلسة كاملة', goal: 1, val: function (o) { return o.sessions; } },
    { id: 'catch-1', name: 'الإصابة الأولى', desc: 'كشف الكاذب في جولة', goal: 1, val: function (o) { return o.catches; } },
    { id: 'rounds-10', name: 'عشر جولات', desc: 'إكمال ١٠ جولات', goal: 10, val: function (o) { return o.rounds; } },
    { id: 'rounds-50', name: 'خمسون جولة', desc: 'إكمال ٥٠ جولة', goal: 50, val: function (o) { return o.rounds; } },
    { id: 'streak-7', name: 'سبعة أيام متتابعة', desc: 'اللعب في ٧ أيام متتابعة', goal: 7, val: function (o) { return o.bestStreak; } },
    { id: 'daily-1', name: 'أول تحدي يومي', desc: 'إكمال أول تحدي يومي', goal: 1, val: function (o) { return o.dailyCount; } },
    { id: 'daily-10', name: 'عشرة تحديات', desc: 'إكمال ١٠ تحديات يومية', goal: 10, val: function (o) { return o.dailyCount; } },
    { id: 'daily-25', name: 'خمسة وعشرون تحديًا', desc: 'إكمال ٢٥ تحديًا يوميًا', goal: 25, val: function (o) { return o.dailyCount; } }
  ];
  function stUnlock(o) {
    var got = [];
    BADGES.forEach(function (b) {
      if (o.badges[b.id]) return;
      if (b.val(o) >= b.goal) { o.badges[b.id] = dayKey(); got.push(b); }
    });
    return got;
  }
  function stAfterSession(rounds, daily, caught, award) {
    var o = stLoad();
    stTouch(o);
    if (caught) o.catches += 1;
    if (daily) {
      o.dailyCount += 1;
      o.dailyPoints += Math.max(0, Number(award) || 0);
      o.dailyLast = dayKey();
    } else {
      o.sessions += 1;
      o.rounds += Math.max(1, rounds || 1);
    }
    var got = stUnlock(o);
    stSave(o);
    return got;
  }
  function dailyDoneToday() { var o = stLoad(); return o.dailyLast === dayKey(); }
  function toastLine(msg) {
    try {
      if (window.KZApp && window.KZApp.toast) { window.KZApp.toast(msg); return; }
    } catch (e) {}
    var d = document.createElement('div');
    d.className = 'kzp-toast';
    d.setAttribute('dir', 'rtl');
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function () { try { d.parentNode.removeChild(d); } catch (e2) {} }, 3600);
  }
  function announceBadges(list) {
    if (!list || !list.length) return;
    SND && SND.win && SND.win();
    toastLine('شارة جديدة: ' + list[0].name + (list.length > 1 ? ' (+' + arNum(list.length - 1) + ')' : ''));
  }

  /* ---------------- شاشة الإعداد ---------------- */
  var CFG = {
    level: Number(LS.get('level', 2)),
    count: Number(LS.get('count', 4)),
    rounds: Number(LS.get('rounds', 5)),
    turn: Number(LS.get('turn', 45)),
    pack: LS.get('pack', 'sahra')
  };

  function setupHTML() {
    var packs = packList();
    var packChips = packs.map(function (p) {
      return '<button class="kzp-chip' + (CFG.pack === p.id ? ' on' : '') + '" data-kzp="pack" data-arg="' + esc(p.id) + '">'
        + esc(p.name) + ' <span style="opacity:.6">' + arNum(p.n) + '</span></button>';
    }).join('');
    var countChips = [3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
      return '<button class="kzp-chip' + (CFG.count === n ? ' on' : '') + '" data-kzp="count" data-arg="' + n + '">' + arNum(n) + '</button>';
    }).join('');
    var roundChips = [3, 5, 7, 10].map(function (n) {
      return '<button class="kzp-chip' + (CFG.rounds === n ? ' on' : '') + '" data-kzp="rounds" data-arg="' + n + '">' + arNum(n) + T(' جولات', ' rounds', ' round') + '</button>';
    }).join('');
    var turnChips = [30, 45, 60, 0].map(function (n) {
      return '<button class="kzp-chip' + (CFG.turn === n ? ' on' : '') + '" data-kzp="turn" data-arg="' + n + '">' + (n ? arNum(n) + T(' ثانية', 's', 's') : T('بدون مؤقّت', 'No timer', 'Walang timer')) + '</button>';
    }).join('');
    return ''
      + '<div class="kzp-topbar"><span></span><button class="kzp-mini" data-kzp="settings">' + T('الإعدادات', 'Settings', 'Mga setting') + '</button></div>'
      + '<div class="kzp-h1"><img class="kzp-facebtn" src="' + FACE_URI + '" alt=""> '
      + T('لعب محلي — جهاز واحد', 'Local Play — One Device', 'Lokal na Laro — Isang Device') + '</div>'
      + '<p class="kzp-sub">' + T(
        'يجتمع اللاعبون على جهاز واحد دون إنترنت أو رمز غرفة. يُمرَّر الجهاز بين اللاعبين، ويرى كل لاعب كلمته على حدة: كلمة مشتركة للجميع وكلمة مختلفة للكاذب.',
        'All players share one device with no internet or room code. Pass the device around; each player views their word privately: a shared word for everyone and a different word for the liar.',
        'Sabay-sabay sa isang device, walang internet o room code. Ipinapasa ang device; titingnan ng bawat manlalaro ang salita niya nang pribado: isang salita para sa lahat at ibang salita para sa sinungaling.') + '</p>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('عدد اللاعبين', 'Players', 'Mga Manlalaro') + '</div><div class="kzp-chips">' + countChips + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('مجموعة الكلمات', 'Word Pack', 'Set ng Salita') + '</div><div class="kzp-chips">' + packChips + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('مستوى الصعوبة', 'Difficulty', 'Antas ng hirap') + '</div><div class="kzp-chips">'
      + [1, 2, 3].map(function (lv) {
          var nm = lv === 1 ? T('سهلة', 'Easy', 'Madali') : (lv === 2 ? T('متوسطة', 'Medium', 'Katamtaman') : T('صعبة', 'Hard', 'Mahirap'));
          return '<button class="kzp-chip' + (CFG.level === lv ? ' on' : '') + '" data-kzp="level" data-arg="' + lv + '">' + nm + '</button>';
        }).join('') + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('عدد الجولات', 'Rounds', 'Mga Round') + '</div><div class="kzp-chips">' + roundChips + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('مدة التلميح لكل لاعب', 'Clue time per player', 'Oras ng clue kada manlalaro') + '</div><div class="kzp-chips">' + turnChips + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('التقدم', 'Progress', 'Progreso') + '</div>'
      + '<div class="kzp-stat">'
      + '<span>' + T('السلسلة', 'Streak', 'Sunod-sunod') + ': <b>' + daysLabel(STREAK()) + '</b></span>'
      + '<span>' + T('نقاط التحدي', 'Challenge points', 'Puntos') + ': <b>' + arNum(stLoad().dailyPoints) + '</b></span>'
      + '<span>' + T('الشارات', 'Badges', 'Mga badge') + ': <b>' + iso(arNum(Object.keys(stLoad().badges).length) + '/' + arNum(BADGES.length)) + '</b></span>'
      + '</div></div>'
      + '<button class="kzp-btn pri" data-kzp="start">بدء اللعبة</button>'
      + (dailyDoneToday()
          ? '<button class="kzp-btn done" data-kzp="daily">' + T('تحدي اليوم — تم اليوم ✓', 'Daily challenge — done today ✓', 'Hamong araw — tapos na ✓') + '</button>'
          : '<button class="kzp-btn daily" data-kzp="daily">' + T('تحدي اليوم', 'Daily challenge', 'Hamong araw') + ' · ' + T('كلمات ثابتة للجميع', 'same words for everyone', 'pareho ang salita') + '</button>')
      + '<button class="kzp-btn ghost" data-kzp="badges">' + T('السلسلة والشارات', 'Streak and badges', 'Sunod-sunod at badge') + '</button>'
      + '<button class="kzp-btn" data-kzp="bt">لعب محلي — بلوتوث (بدون إنترنت)</button>'
      + '<button class="kzp-btn ghost" data-kzp="close">رجوع</button>'
      + '<button class="kzp-btn ghost" data-kzp="words">' + T('أضف كلماتك', 'Add your own words', 'Magdagdag ng salita') + '</button>'
      + '<div class="kzp-foot">' + T('الإصدار', 'Version', 'Bersyon') + ' ' + arNum(VERSION) + '</div>';
  }

  /* ---------------- شاشة تسليم الموبايل ---------------- */
  function handHTML() {
    var p = S.players[S.hand];
    return ''
      + '<div class="kzp-badge">الجولة ' + arNum(S.round + 1) + ' من ' + arNum(S.totalRounds) + '</div>'
      + '<div class="kzp-card" style="text-align:center;gap:16px;padding:26px 16px">'
      + '<div style="font-size:44px">📱</div>'
      + '<div class="kzp-sub">سلّم الجهاز إلى</div>'
      + '<div class="kzp-big">' + esc(p.name) + '</div>'
      + '<div class="kzp-sub">تأكد أن لا أحد يرى الشاشة</div>'
      + '</div>'
      + '<button class="kzp-btn pri" data-kzp="iam">أنا ' + esc(p.name) + '</button>'
      + '<div class="kzp-sub" style="text-align:center">' + arNum(S.hand + 1) + ' / ' + arNum(S.players.length) + '</div>';
  }

  /* ---------------- شاشة الكلمة ---------------- */
  function wordHTML() {
    var p = S.players[S.hand];
    var isKazab = S.hand === S.kazab;
    var word = isKazab ? S.pair[1] : S.pair[0];
    var inner = S.showWord
      ? '<div class="kzp-word">' + esc(word) + '</div>'
      : '<div class="kzp-hidden" data-kzp="show">اضغط لعرض كلمتك</div>';
    return ''
      + '<div class="kzp-badge">' + esc(p.name) + ' · الجولة ' + arNum(S.round + 1) + '</div>'
      + inner
      + '<p class="kzp-sub">' + (S.showWord
        ? 'احفظ كلمتك جيدًا، وقدّم تلميحًا قصيرًا يصفها دون ذكرها.'
        : 'الكلمة سرّية. لا تعرضها على أحد.') + '</p>'
      + '<button class="kzp-btn ' + (S.showWord ? 'pri' : 'ghost') + '" data-kzp="' + (S.showWord ? 'gotit' : 'show') + '">'
      + (S.showWord ? 'تم — إخفاء' : 'عرض الكلمة') + '</button>';
  }

  /* ---------------- شاشة التلميح ---------------- */
  function clueListHTML() {
    var out = '';
    S.order.forEach(function (pi, i) {
      var done = S.clues[pi];
      if (i > S.turn) return;
      out += '<div class="kzp-row"><span class="n">' + esc(S.players[pi].name) + '</span>'
        + '<span class="c">' + (done ? esc(done) : '<span style="opacity:.45">…</span>') + '</span></div>';
    });
    return out;
  }
  function clueHTML() {
    var pi = S.order[S.turn];
    var p = S.players[pi];
    return ''
      + '<div class="kzp-badge">دور ' + esc(p.name) + ' · ' + arNum(S.turn + 1) + '/' + arNum(S.players.length) + '</div>'
      + '<div class="kzp-big" style="text-align:center">قدّم تلميحًا واحدًا عن كلمتك</div>'
      + (S.cfg.turn ? '<div class="kzp-timer" id="kzp-clock">' + arNum(S.cfg.turn) + '</div><div class="kzp-bar"><i id="kzp-bar"></i></div>' : '')
      + '<input class="kzp-in" id="kzp-in" maxlength="60" placeholder="أدخل التلميح…" autocomplete="off">'
      + '<button class="kzp-btn pri" data-kzp="clue">تأكيد التلميح</button>'
      + '<button class="kzp-btn ghost" data-kzp="skip">تخطّي الدور</button>'
      + (S.turn > 0 ? '<div class="kzp-list">' + clueListHTML() + '</div>' : '');
  }

  /* ---------------- شاشة التصويت ---------------- */
  function voteHTML() {
    var grid = S.players.map(function (p, i) {
      return '<button class="kzp-pick' + (S.accused === i ? ' on' : '') + '" data-kzp="accuse" data-arg="' + i + '">'
        + esc(p.name) + '</button>';
    }).join('');
    return ''
      + '<div class="kzp-badge">التصويت · الجولة ' + arNum(S.round + 1) + '</div>'
      + '<div class="kzp-big" style="text-align:center">من هو الكاذب؟</div>'
      + '<div class="kzp-list">' + clueListHTML() + '</div>'
      + '<div class="kzp-lbl">اختر اللاعب المشتبه به</div>'
      + '<div class="kzp-grid">' + grid + '</div>'
      + '<button class="kzp-btn pri" data-kzp="vote" ' + (S.accused < 0 ? 'style="opacity:.4"' : '') + '>تأكيد التصويت</button>';
  }

  /* ---------------- شاشة تخمين الكذاب ---------------- */
  function guessHTML() {
    var p = S.players[S.kazab];
    return ''
      + '<div class="kzp-badge">محاولة أخيرة للكاذب</div>'
      + '<div class="kzp-big" style="text-align:center">' + esc(p.name) + '، خمّن الكلمة الأساسية</div>'
      + '<p class="kzp-sub" style="text-align:center">إن أصبت الكلمة الأساسية تحصل على نقاط إضافية.</p>'
      + '<input class="kzp-in" id="kzp-in" maxlength="40" placeholder="الكلمة المتوقّعة…" autocomplete="off">'
      + '<button class="kzp-btn pri" data-kzp="guess">تأكيد التخمين</button>'
      + '<button class="kzp-btn ghost" data-kzp="guess-skip">عدّي</button>';
  }

  /* ---------------- شاشة الكشف ---------------- */
  function revealHTML() {
    var kz = S.players[S.kazab];
    var acc = S.accused >= 0 ? S.players[S.accused] : null;
    var caught = S.caught;
    var lines = [];
    if (caught) lines.push('تم كشف الكاذب: ' + esc(kz.name) + ' كان يملك كلمة مختلفة.');
    else lines.push('نجا الكاذب: ' + esc(kz.name) + ' وتم اتهام' + (acc ? ' واتهمتوا ' + esc(acc.name) + ' غلط' : '') + '.');
    if (S.guessOk === true) lines.push('وأصاب الكلمة الأساسية أيضًا: ' + esc(S.pair[0]) + ' 🎯');
    if (S.guessOk === false) lines.push('وأخطأ في التخمين: «' + esc(S.guess) + '».');
    var scoreRows = S.players.slice().sort(function (a, b) { return b.score - a.score; }).map(function (p, i) {
      return '<div class="kzp-row"><span class="n">' + esc(p.name) + '</span><span class="c" style="text-align:left">'
        + arNum(p.score) + ' نقطة</span></div>';
    }).join('');
    return ''
      + '<div class="kzp-badge">النتيجة · الجولة ' + arNum(S.round + 1) + '</div>'
      + '<div class="kzp-card" style="gap:10px">'
      + '<div class="kzp-lbl">الكلمة الأساسية</div><div class="kzp-word" style="font-size:26px;padding:14px">' + esc(S.pair[0]) + '</div>'
      + '<div class="kzp-lbl">كلمة الكاذب</div><div class="kzp-word" style="font-size:26px;padding:14px;color:#FF9A6B">' + esc(S.pair[1]) + '</div>'
      + '</div>'
      + '<div class="kzp-card">' + lines.map(function (l) { return '<div class="kzp-sub" style="font-size:15px;color:#E8DFD2">' + l + '</div>'; }).join('') + '</div>'
      + '<div class="kzp-list">' + scoreRows + '</div>'
      + '<button class="kzp-btn pri" data-kzp="next">' + (S.round + 1 >= S.totalRounds ? 'عرض النتائج' : 'الجولة التالية') + '</button>';
  }

  /* ---------------- الشاشة النهائية ---------------- */
  function finalHTML() {
    var rank = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    var rows = rank.map(function (p, i) {
      return '<div class="kzp-row"><span class="kzp-medal rank-' + (i + 1) + '">' + arNum(i + 1) + '</span>'
        + '<span class="n" style="flex:1">' + esc(p.name) + '</span>'
        + '<span class="c" style="text-align:left">' + arNum(p.score) + ' نقطة</span></div>';
    }).join('');
    var best = rank[0];
    if (S.cfg && S.cfg.daily) {
      var st = stLoad();
      var won = !!S.caught;
      return ''
        + '<div style="position:fixed;inset:0;pointer-events:none;overflow:hidden" id="kzp-conf"></div>'
        + '<div class="kzp-h1">' + T('تحدي اليوم', 'Daily challenge', 'Hamong araw') + '</div>'
        + '<p class="kzp-sub">' + (won
            ? T('أصابت المجموعة الكاذب.', 'The group caught the liar.', 'Nahuli ng grupo ang sinungaling.')
            : T('نجح الكاذب في الإفلات.', 'The liar got away.', 'Nakalusot ang sinungaling.')) + '</p>'
        + '<div class="kzp-card"><div class="kzp-lbl">' + T('نتيجة التحدي', 'Challenge result', 'Resulta') + '</div>'
        + '<div class="kzp-stat">'
        + '<span>' + T('نقاط هذه الجولة', 'This round', 'Ngayong round') + ': <b>' + arNum(S.dailyAward || 0) + '</b></span>'
        + '<span>' + T('إجمالي نقاط التحدي', 'Total', 'Kabuuan') + ': <b>' + arNum(st.dailyPoints) + '</b></span>'
        + '<span>' + T('السلسلة', 'Streak', 'Sunod-sunod') + ': <b>' + daysLabel(st.streak) + '</b></span>'
        + '<span>' + T('تحديات مكتملة', 'Challenges done', 'Tapos na') + ': <b>' + arNum(st.dailyCount) + '</b></span>'
        + '</div></div>'
        + '<p class="kzp-sub" style="margin-top:-4px">' + T('نقاط الجولة = مجموع نقط اللاعبين في الجدول.', 'Round points = the sum of the players\' points below.', 'Ang puntos = kabuuan ng puntos sa ibaba.') + '</p>'
        + '<div class="kzp-list">' + rows + '</div>'
        + (S.newBadges && S.newBadges.length ? '<p class="kzp-sub">' + T('شارات جديدة', 'New badges', 'Bagong badge') + ': <b>' + esc(S.newBadges.map(function (b) { return b.name; }).join(' · ')) + '</b></p>' : '')
        + '<button class="kzp-btn pri" data-kzp="card">' + T('مشاركة البطاقة كصورة', 'Share result card', 'Ibahagi ang card') + '</button>'
        + '<button class="kzp-btn ghost" data-kzp="badges">' + T('السلسلة والشارات', 'Streak and badges', 'Sunod-sunod at badge') + '</button>'
        + '<button class="kzp-btn ghost" data-kzp="close">' + T('رجوع', 'Back', 'Bumalik') + '</button>';
    }
    return ''
      + '<div style="position:fixed;inset:0;pointer-events:none;overflow:hidden" id="kzp-conf"></div>'
      + '<div class="kzp-h1">🏆 انتهت الجلسة</div>'
      + '<p class="kzp-sub">' + (function () {
          var tops = rank.filter(function (p) { return p.score === best.score; });
          if (tops.length > 1) return T('تعادل: ', 'Tie: ', 'Tabla: ') + '<b>' + tops.map(function (p) { return esc(p.name); }).join(' و ') + '</b> — ' + arNum(best.score) + ' نقاط.';
          return 'أفضل كاذب: <b>' + esc(best.name) + '</b> — ' + arNum(best.score) + ' نقاط.';
        })() + '</p>'
      + '<div class="kzp-list">' + rows + '</div>'
      + '<button class="kzp-btn pri" data-kzp="again">جلسة جديدة</button>'
      + (S.newBadges && S.newBadges.length ? '<p class="kzp-sub">' + T('شارات جديدة', 'New badges', 'Bagong badge') + ': <b>' + esc(S.newBadges.map(function (b) { return b.name; }).join(' · ')) + '</b></p>' : '')
      + '<button class="kzp-btn" data-kzp="card">' + T('مشاركة البطاقة كصورة', 'Share result card', 'Ibahagi ang card') + '</button>'
      + '<button class="kzp-btn ghost" data-kzp="badges">' + T('السلسلة والشارات', 'Streak and badges', 'Sunod-sunod at badge') + '</button>'
      + '<button class="kzp-btn ghost" data-kzp="share">' + T('مشاركة اللعبة', 'Share the game', 'Ibahagi ang laro') + '</button>'
      + '<button class="kzp-btn ghost" data-kzp="close">رجوع</button>';
  }

  /* ---------------- المنطق ---------------- */
  var tH = null, tLeft = 0, lastTick = -1;

  function stopTimer() { if (tH) { clearInterval(tH); tH = null; } }
  function startTimer() {
    stopTimer();
    lastTick = -1;
    if (!S.cfg.turn) return;
    tLeft = S.cfg.turn;
    tH = setInterval(function () {
      tLeft -= 0.1;
      var bar = document.getElementById('kzp-bar');
      var clock = document.getElementById('kzp-clock');
      if (bar) bar.style.width = Math.max(0, (tLeft / S.cfg.turn) * 100) + '%';
      if (clock) clock.textContent = arNum(Math.ceil(Math.max(0, tLeft)));
      var whole = Math.ceil(tLeft);
      if (whole !== lastTick) {
        lastTick = whole;
        if (whole <= 5 && whole > 0) SND.tick();
      }
      if (tLeft <= 0) {
        stopTimer();
        SND.alarm();
        buzz(220);
        submitClue('مش عارف');
      }
    }, 100);
  }

  function startRound() {
    if (S.cfg.daily) {
      var d = dailyPair(S.cfg.pack);
      S.pair = [String(d.pair[0] || 'كلمة'), String(d.pair[1] || 'كلمة تانية')];
      S.kazab = d.kazab % S.players.length;
      S.dailyPos = d.pos;
      S.dailyTotal = d.total;
    } else {
      var pk = pickPack(S.cfg.pack);
      var pairs = (pk && pk.pairs) || [['فول', 'طعمية']];
      var pr = pairs[rnd(pairs.length)];
      S.pair = [String(pr[0] || 'كلمة'), String(pr[1] || 'كلمة تانية')];
      if (rnd(2)) S.pair = [S.pair[1], S.pair[0]];
      S.kazab = rnd(S.players.length);
    }
    S.order = S.players.map(function (_, i) { return i; });
    for (var i = S.order.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = S.order[i];
      S.order[i] = S.order[j]; S.order[j] = t;
    }
    S.clues = {};
    S.turn = 0;
    S.hand = 0;
    S.showWord = false;
    S.accused = -1;
    S.guess = '';
    S.guessOk = null;
    S.caught = false;
    S.phase = 'hand';
    stopTimer();
    SND.whoosh();
    draw();
  }

  function submitClue(txt) {
    if (S.phase !== 'clue') return;
    var pi = S.order[S.turn];
    var t = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    S.clues[pi] = t || 'مش عارف';
    S.turn++;
    stopTimer();
    SND.soft();
    if (S.turn >= S.order.length) { S.phase = 'vote'; draw(); }
    else { S.phase = 'clue'; draw(); startTimer(); }
  }

  function finishVote() {
    if (S.accused < 0) return;
    S.caught = (S.accused === S.kazab);
    stopTimer();
    if (S.caught) {
      S.players.forEach(function (p, i) { if (i !== S.kazab) p.score += 1; });
      S.guessOk = null;
      S.phase = 'reveal';
      SND.reveal();
      buzz(120);
      draw();
    } else {
      S.phase = 'guess';
      SND.bad();
      draw();
    }
  }

  function finishGuess(text) {
    var g = String(text || '').replace(/\s+/g, ' ').trim();
    S.guess = g;
    var real = S.pair[0];
    var norm = function (s) {
      return String(s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, '');
    };
    S.guessOk = !!g && norm(g) === norm(real);
    S.players[S.kazab].score += 2 + (S.guessOk ? 2 : 0);
    S.phase = 'reveal';
    if (S.guessOk) { SND.win(); buzz(180); } else { SND.bad(); }
    draw();
  }

  function nextRound() {
    if (S.round + 1 >= S.totalRounds) {
      S.phase = 'final';
      try {
        var award = (S.cfg.daily && S.caught) ? Math.max(0, S.players.length - 1) : 0;
        S.dailyAward = award;
        S.newBadges = stAfterSession(S.totalRounds, !!S.cfg.daily, !!S.caught, award);
        try { if (window.KZNOTIF && window.KZNOTIF.played) window.KZNOTIF.played(); } catch (e5) {}
      } catch (e) {}
      try { announceBadges(S.newBadges); } catch (e) {}
      stopTimer();
      SND.win();
      buzz(260);
      draw();
      return;
    }
    S.round++;
    startRound();
  }

  /* ---------------- الرسم والأحداث ---------------- */
  function bodyHTML() {
    switch (S.phase) {
      case 'hand': return handHTML();
      case 'word': return wordHTML();
      case 'clue': return clueHTML();
      case 'vote': return voteHTML();
      case 'guess': return guessHTML();
      case 'reveal': return revealHTML();
      case 'final': return finalHTML();
      default: return setupHTML();
    }
  }

  function confetti() {
    var host = document.getElementById('kzp-conf');
    if (!host) return;
    var colors = ['#F0A21B', '#FF7A6B', '#5FD07A', '#6BB9FF', '#F5EFE6'];
    for (var i = 0; i < 44; i++) {
      var d = document.createElement('i');
      d.className = 'kzp-conf';
      d.style.left = (Math.random() * 100) + '%';
      d.style.top = '-20px';
      d.style.background = colors[i % colors.length];
      d.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
      host.appendChild(d);
    }
  }

  function draw() {
    if (!ov) return;
    ov.innerHTML = '<div class="kzp-wrap">' + bodyHTML() + '</div>';
    if (S.phase === 'final') confetti();
    try { ov.scrollTop = 0; } catch (e) {}
    var inp = document.getElementById('kzp-in');
    if (inp && S.phase === 'clue') { try { inp.focus(); } catch (e) {} }
  }

  function act(name, arg) {
    switch (name) {
      case 'pack': CFG.pack = arg; LS.set('pack', arg); SND.tap(); draw(); break;
      case 'count': CFG.count = Number(arg); LS.set('count', arg); SND.tap(); draw(); break;
      case 'level': CFG.level = Number(arg); LS.set('level', arg); SND.tap(); draw(); break;
      case 'rounds': CFG.rounds = Number(arg); LS.set('rounds', arg); SND.tap(); draw(); break;
      case 'turn': CFG.turn = Number(arg); LS.set('turn', arg); SND.tap(); draw(); break;
      case 'start':
        S = newGame({ count: CFG.count, rounds: CFG.rounds, turn: CFG.turn, pack: CFG.pack, level: CFG.level });
        SND.whoosh();
        startRound();
        break;
      case 'iam': S.phase = 'word'; S.showWord = false; SND.soft(); draw(); break;
      case 'show': S.showWord = true; SND.pop(); buzz(30); draw(); break;
      case 'gotit':
        S.showWord = false;
        S.hand++;
        SND.soft();
        if (S.hand >= S.players.length) { S.phase = 'clue'; S.turn = 0; draw(); startTimer(); }
        else { S.phase = 'hand'; draw(); }
        break;
      case 'clue': {
        var el = document.getElementById('kzp-in');
        submitClue(el ? el.value : '');
        break;
      }
      case 'skip': submitClue('مش عارف'); break;
      case 'accuse': S.accused = Number(arg); SND.tap(); draw(); break;
      case 'vote': finishVote(); break;
      case 'guess': {
        var g = document.getElementById('kzp-in');
        finishGuess(g ? g.value : '');
        break;
      }
      case 'guess-skip': finishGuess(''); break;
      case 'next': SND.tap(); nextRound(); break;
      case 'again':
        S = newGame({ count: CFG.count, rounds: CFG.rounds, turn: CFG.turn, pack: CFG.pack });
        SND.whoosh();
        startRound();
        break;
      case 'daily': {
        if (dailyDoneToday()) {
          toastLine(T('أكملت تحدي اليوم بالفعل', 'You already finished today\'s challenge', 'Tapos mo na ang hamon ngayon'));
          SND && SND.tap && SND.tap();
          break;
        }
        var dp = dailyPair(CFG.pack);
        S = newGame({ count: 4, rounds: 1, turn: CFG.turn, pack: CFG.pack, level: CFG.level, daily: true });
        SND.whoosh();
        startRound();
        break;
      }
      case 'badges': statsOverlay(); break;
      case 'settings': settingsOverlay(); break;
      case 'bt':
        if (window.KZBTUI) { window.KZBTUI.open(); }
        else { try { window.KZApp && window.KZApp.toast('ميزة البلوتوث متاحة داخل تطبيق أندرويد فقط.'); } catch (e) {} }
        break;
      case 'words': wordsOverlay(); break;
      case 'card': shareCard(); break;
      case 'share': shareGame(); break;
      case 'close': close(); break;
    }
  }

  function onClick(e) {
    var el = e.target;
    var guard = 0;
    while (el && el !== ov && guard++ < 8) {
      if (el.getAttribute && el.getAttribute('data-kzp')) {
        act(el.getAttribute('data-kzp'), el.getAttribute('data-arg'));
        return;
      }
      el = el.parentNode;
    }
  }
  function onKey(e) {
    if (e.key !== 'Enter' && e.keyCode !== 13) return;
    if (S.phase === 'clue') act('clue');
    else if (S.phase === 'guess') act('guess');
  }

  function shareGame() {
    var txt = 'من الكاذب؟ — لعبة السهرة: كلمة للجميع وكلمة لواحد فقط 🎭\nhttps://kazzab.i1dev.workers.dev';
    SND.pop();
    try {
      if (window.KZApp && window.KZApp.share) { window.KZApp.share(txt); return; }
      if (navigator.share) { navigator.share({ title: 'من الكاذب؟', text: txt }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
    } catch (e) {}
  }


  /* ---------------- الإعدادات ---------------- */
  function notifState() {
    try {
      if (window.KZNOTIF && window.KZNOTIF.state) {
        var raw = window.KZNOTIF.state();
        if (raw) { var o = JSON.parse(raw); if (o && o.available) return o; }
      }
    } catch (e) {}
    return null;
  }
  function notifBlockHTML() {
    var ns = notifState();
    if (!ns) {
      return '<div class="kzp-card"><div class="kzp-lbl">' + T('الإشعارات', 'Notifications', 'Mga abiso') + '</div>'
        + '<p class="kzp-sub">' + T('الإشعارات متاحة داخل تطبيق أندرويد فقط.', 'Notifications are available in the Android app only.', 'Available lang ito sa Android app.') + '</p></div>';
    }
    var hours = [], h;
    for (h = 9; h <= 22; h++) hours.push(h);
    var hChips = hours.map(function (x) {
      return '<button class="kzp-chip' + (ns.hour === x ? ' on' : '') + '" style="min-width:0;flex:0 0 auto;padding:8px 9px;font-size:14px" data-kzpn="h" data-arg="' + x + '">' + arNum(x) + '</button>';
    }).join('');
    var mChips = [0, 30].map(function (x) {
      return '<button class="kzp-chip' + (ns.minute === x ? ' on' : '') + '" style="min-width:0;flex:0 0 auto;padding:9px 16px" data-kzpn="m" data-arg="' + x + '">' + (x === 0 ? '٠٠' : arNum(x)) + '</button>';
    }).join('');
    return '<div class="kzp-card">'
      + '<div class="kzp-lbl">' + T('الإشعارات', 'Notifications', 'Mga abiso') + '</div>'
      + '<button class="kzp-chip' + (ns.on ? ' on' : '') + '" data-kzpn="toggle" style="width:100%;justify-content:center">'
      + (ns.on ? T('مفعّلة — اضغط للإيقاف', 'On — tap to turn off', 'Bukas — pindutin para patayin')
               : T('موقوفة — اضغط للتشغيل', 'Off — tap to turn on', 'Sarado — pindutin para buksan')) + '</button>'
      + '<div class="kzp-lbl" style="margin-top:14px">' + T('وقت التذكير — الساعة', 'Reminder time — hour', 'Oras — oras') + '</div>'
      + '<div class="kzp-chips" style="gap:6px">' + hChips + '</div>'
      + '<div class="kzp-lbl" style="margin-top:12px">' + T('الدقيقة', 'Minute', 'Minuto') + '</div>'
      + '<div class="kzp-chips" style="gap:8px">' + mChips + '</div>'
      + '<p class="kzp-sub">' + T('إشعار واحد في اليوم بالكثير، ولا يوجد إشعار بين ١١ مساءً و٩ صباحًا.', 'At most one notification a day, and none between 11 PM and 9 AM.', 'Isang abiso kada araw, at wala mula 11 PM hanggang 9 AM.') + '</p>'
      + '</div>';
  }

  function settingsOverlay() {
    var cur = (window.KZLANG && window.KZLANG.cur) ? window.KZLANG.cur() : 'ar';
    var opts = [['ar', 'عربي'], ['en', 'English'], ['ph', 'Filipino']];
    var chips = opts.map(function (o) {
      return '<button class="kzp-chip' + (cur === o[0] ? ' on' : '') + '" data-kzpg="' + o[0] + '">' + esc(o[1]) + '</button>';
    }).join('');
    var ov4 = document.createElement('div');
    ov4.className = 'kzp-ov';
    ov4.id = 'kzp-settings';
    ov4.setAttribute('dir', 'rtl');
    ov4.innerHTML = '<div class="kzp-wrap">'
      + '<div class="kzp-h1">' + T('الإعدادات', 'Settings', 'Mga setting') + '</div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('اللغة', 'Language', 'Wika') + '</div>'
      + '<div class="kzp-chips">' + chips + '</div></div>'
      + notifBlockHTML()
      + '<button class="kzp-btn ghost" data-kzpg="close">' + T('رجوع', 'Back', 'Bumalik') + '</button>'
      + '</div>';
    ov4.addEventListener('click', function (e) {
      var el = e.target, guard = 0;
      while (el && el !== ov4 && guard++ < 8) {
        var n = el.getAttribute && el.getAttribute('data-kzpn');
        if (n) {
          var ns = notifState() || { on: false, hour: 20, minute: 0 };
          var on = ns.on, hh = ns.hour, mm = ns.minute;
          if (n === 'toggle') on = !on;
          if (n === 'h') hh = Number(el.getAttribute('data-arg'));
          if (n === 'm') mm = Number(el.getAttribute('data-arg'));
          try { if (window.KZNOTIF && window.KZNOTIF.set) window.KZNOTIF.set(on, hh, mm); } catch (e3) {}
          try { ov4.parentNode.removeChild(ov4); } catch (e4) {}
          settingsOverlay();
          return;
        }
        var a = el.getAttribute && el.getAttribute('data-kzpg');
        if (a === 'close') { try { ov4.parentNode.removeChild(ov4); } catch (e2) {} return; }
        if (a) {
          if (window.KZLANG && window.KZLANG.set) { window.KZLANG.set(a); return; }
        }
        el = el.parentNode;
      }
    });
    document.body.appendChild(ov4);
  }

  /* ---------------- شاشة السلسلة والشارات ---------------- */
  function statsOverlay() {
    var o = stLoad();
    var rows = BADGES.map(function (b) {
      var on = !!o.badges[b.id];
      var cur = Math.min(b.val(o), b.goal);
      return '<div class="kzp-badge-row' + (on ? ' on' : '') + '">'
        + '<div class="t">' + esc(b.name) + '<small>' + esc(b.desc) + '</small></div>'
        + '<div class="s">' + (on ? 'مفتوحة ✓' : iso(arNum(cur) + '/' + arNum(b.goal))) + '</div>'
        + '</div>';
    }).join('');
    var ov3 = document.createElement('div');
    ov3.className = 'kzp-ov';
    ov3.id = 'kzp-stats';
    ov3.setAttribute('dir', 'rtl');
    ov3.innerHTML = '<div class="kzp-wrap">'
      + '<div class="kzp-h1">' + T('السلسلة والشارات', 'Streak and badges', 'Sunod-sunod at badge') + '</div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('الحصيلة', 'Totals', 'Kabuuan') + '</div>'
      + '<div class="kzp-stat">'
      + '<span>' + T('السلسلة', 'Streak', 'Sunod-sunod') + ': <b>' + daysLabel(o.streak) + '</b></span>'
      + '<span>' + T('أطول سلسلة', 'Best streak', 'Pinakamahaba') + ': <b>' + daysLabel(o.bestStreak) + '</b></span>'
      + '<span>' + T('الجلسات', 'Sessions', 'Sessions') + ': <b>' + arNum(o.sessions) + '</b></span>'
      + '<span>' + T('الجولات', 'Rounds', 'Rounds') + ': <b>' + arNum(o.rounds) + '</b></span>'
      + '<span>' + T('التحديات اليومية', 'Daily challenges', 'Hamong araw') + ': <b>' + arNum(o.dailyCount) + '</b></span>'
      + '<span>' + T('نقاط التحدي', 'Challenge points', 'Puntos') + ': <b>' + arNum(o.dailyPoints) + '</b></span>'
      + '</div></div>'
      + '<div class="kzp-card"><div class="kzp-lbl">' + T('الشارات', 'Badges', 'Mga badge') + ' · ' + iso(arNum(Object.keys(o.badges).length) + '/' + arNum(BADGES.length)) + '</div>' + rows + '</div>'
      + '<button class="kzp-btn ghost" data-kzps="close">' + T('رجوع', 'Back', 'Bumalik') + '</button>'
      + '</div>';
    ov3.addEventListener('click', function (e) {
      var el = e.target, guard = 0;
      while (el && el !== ov3 && guard++ < 8) {
        if (el.getAttribute && el.getAttribute('data-kzps') === 'close') {
          try { ov3.parentNode.removeChild(ov3); } catch (e2) {}
          return;
        }
        el = el.parentNode;
      }
    });
    document.body.appendChild(ov3);
  }

  /* ---------------- إضافة كلمات المستخدم ---------------- */
  function wordsOverlay() {
    var cur = loadCustom();
    var txt = cur.map(function (p) { return p[0] + '، ' + p[1]; }).join('\n');
    var ov2 = document.createElement('div');
    ov2.className = 'kzp-ov';
    ov2.id = 'kzp-words';
    ov2.setAttribute('dir', 'rtl');
    ov2.innerHTML = '<div class="kzp-wrap">'
      + '<div class="kzp-h1">' + T('أضف كلماتك', 'Add your own words', 'Magdagdag ng salita') + '</div>'
      + '<p class="kzp-sub">' + T('كل سطر فيه كلمتين مفصولتين بفاصلة: الكلمة المشتركة، وكلمة الكاذب.', 'One pair per line, separated by a comma: the shared word, then the liar word.', 'Isang pares kada linya, paghiwalayin ng kuwit: ang salitang para sa lahat, at ang salita ng sinungaling.') + '</p>'
      + '<textarea class="kzp-in" id="kzp-words-ta" rows="10" style="min-height:200px">' + esc(txt) + '</textarea>'
      + '<button class="kzp-btn pri" data-kzpw="save">' + T('حفظ', 'Save', 'I-save') + '</button>'
      + '<button class="kzp-btn ghost" data-kzpw="close">' + T('إلغاء', 'Cancel', 'Kanselahin') + '</button>'
      + '</div>';
    ov2.addEventListener('click', function (e) {
      var el = e.target, guard = 0;
      while (el && el !== ov2 && guard++ < 8) {
        var a = el.getAttribute && el.getAttribute('data-kzpw');
        if (a === 'save') {
          var ta = document.getElementById('kzp-words-ta');
          var out = [];
          String(ta ? ta.value : '').split('\n').forEach(function (line) {
            var parts = line.split(/[،,]/);
            if (parts.length < 2) return;
            var a1 = parts[0].trim(), b1 = parts[1].trim();
            if (a1 && b1) out.push([a1, b1]);
          });
          saveCustom(out);
          if (window.PACKS) {
            if (out.length >= 3) window.PACKS.mine = { name: 'كلماتي', premium: false, pairs: out };
            else delete window.PACKS.mine;
          }
          try { ov2.parentNode.removeChild(ov2); } catch (e2) {}
          if (S && S.phase === 'setup') draw();
          return;
        }
        if (a === 'close') { try { ov2.parentNode.removeChild(ov2); } catch (e3) {} return; }
        el = el.parentNode;
      }
    });
    document.body.appendChild(ov2);
  }


  /* ---------------- بطاقة النتيجة كصورة ---------------- */
  function drawCard(cv) {
    var W = 1080, H = 1080;
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#241C12'); g.addColorStop(0.55, '#161310'); g.addColorStop(1, '#0D0B09');
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    var rg = c.createRadialGradient(W / 2, 250, 60, W / 2, 250, 620);
    rg.addColorStop(0, 'rgba(240,162,27,.22)'); rg.addColorStop(1, 'rgba(240,162,27,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);

    c.strokeStyle = '#F0A21B'; c.lineWidth = 6;
    c.strokeRect(24, 24, W - 48, H - 48);

    c.textAlign = 'center';
    c.fillStyle = '#F0A21B';
    c.font = '800 54px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    c.fillText(T('من الكاذب؟', 'Who is the Liar?', 'Sino ang Sinungaling?'), W / 2, 120);
    c.fillStyle = '#A79C8E';
    c.font = '600 30px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    c.fillText(T('انتهت الجلسة', 'Session finished', 'Tapos na ang laro'), W / 2, 168);

    var rank = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    var best = rank[0];
    var topScore = best ? best.score : 0;
    var tops = rank.filter(function (p) { return p.score === topScore; });
    var bestLine;
    if (tops.length > 1) {
      bestLine = T('تعادل: ', 'Tie: ', 'Tabla: ') + tops.map(function (p) { return p.name; }).join(T(' و ', ' & ', ' at '));
    } else {
      bestLine = T('أفضل كاذب: ', 'Best liar: ', 'Pinakamahusay: ') + (best ? best.name : '');
    }
    c.fillStyle = '#F5EFE6';
    c.font = '800 ' + (bestLine.length > 30 ? 36 : 44) + 'px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    c.fillText(bestLine, W / 2, 400);

    /* صورة الشخص المقنّع */
    try {
      if (window.__kzpFaceImg && window.__kzpFaceImg.complete) {
        var fi = window.__kzpFaceImg;
        var R = 70, cx = W / 2, cy = 262;
        c.save();
        c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.closePath(); c.clip();
        c.drawImage(fi, cx - R, cy - R, R * 2, R * 2);
        c.restore();
        c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.strokeStyle = '#F0A21B'; c.lineWidth = 7; c.stroke();
      }
    } catch (e) {}

    var top = 445;
    var rowH = Math.min(96, Math.floor((H - 560) / Math.max(1, rank.length)));
    rank.forEach(function (p, i) {
      var y = top + i * rowH;
      c.fillStyle = i === 0 ? 'rgba(240,162,27,.16)' : 'rgba(255,255,255,.05)';
      roundRect(c, 90, y, W - 180, rowH - 16, 22);
      c.fill();
      c.textAlign = 'right';
      c.fillStyle = i === 0 ? '#F0A21B' : '#F5EFE6';
      c.font = '800 38px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
      c.fillText((curLang() === 'ar' ? arNum(i + 1) : String(i + 1)) + '. ' + p.name, W - 150, y + rowH / 2 + 6);
      c.textAlign = 'left';
      c.fillStyle = '#C9BFB2';
      c.font = '700 34px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
      c.fillText(arNum(p.score) + ' ' + T('نقطة', 'pts', 'puntos'), 130, y + rowH / 2 + 6);
      c.textAlign = 'center';
    });

    /* سطرين في المساحة الفاضية: عدد الجولات + الكلمة الأساسية */
    var packName = '';
    try { packName = (window.PACKS && window.PACKS[S.cfg.pack] && window.PACKS[S.cfg.pack].name) || ''; } catch (e) {}
    var roundsTxt = T('الجولات: ', 'Rounds: ', 'Mga round: ') + arNum(S.round + 1) + T(' من ', ' of ', ' sa ') + arNum(S.totalRounds);
    var baseTxt = T('الكلمة الأساسية: ', 'Base word: ', 'Pangunahing salita: ') + ((S.pair && S.pair[0]) || '');
    var rowsEnd = top + rank.length * rowH - 16;
    var gap = (H - 120) - rowsEnd;
    c.textAlign = 'center';
    if (gap >= 120) {
      c.fillStyle = 'rgba(240,162,27,.28)';
      c.fillRect(W / 2 - 90, rowsEnd + 34, 180, 3);
      c.fillStyle = '#C9BFB2';
      c.font = '700 30px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
      c.fillText(roundsTxt, W / 2, rowsEnd + 92);
      c.fillStyle = '#F5EFE6';
      c.font = '800 34px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
      c.fillText(baseTxt, W / 2, rowsEnd + 146);
    } else {
      c.fillStyle = '#C9BFB2';
      c.font = '700 26px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
      c.fillText(roundsTxt + ' · ' + baseTxt, W / 2, rowsEnd + 52);
    }

    c.textAlign = 'center';
    c.fillStyle = '#6E645A';
    c.font = '600 26px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    var foot = T('من الكاذب؟', 'Who is the Liar?', 'Sino ang Sinungaling?') + (packName ? ' · ' + T('مجموعة ', 'Group ', 'Grupo ') + packName : '');
    c.fillText(foot, W / 2, H - 70);
    return cv;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function preloadFace() {
    try {
      if (window.__kzpFaceImg) return;
      var im = new Image();
      im.src = FACE_URI;
      window.__kzpFaceImg = im;
    } catch (e) {}
  }

  function shareCard() {
    try {
      var cv = drawCard(document.createElement('canvas'));
      var url = cv.toDataURL('image/png');
      if (window.KZApp && window.KZApp.shareImage) { window.KZApp.shareImage(url); return; }
      var a = document.createElement('a');
      a.href = url;
      a.download = 'kazzab-card.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.parentNode.removeChild(a); } catch (e) {} }, 500);
    } catch (e) {
      try { if (window.KZApp && window.KZApp.toast) window.KZApp.toast('مش قادر أعمل البطاقة'); } catch (e2) {}
    }
  }

  function open() {
    injectCSS();
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'kzp-ov';
      ov.setAttribute('dir', 'rtl');
      ov.addEventListener('click', onClick);
      ov.addEventListener('keydown', onKey);
    }
    ov.style.display = 'block';
    document.body.appendChild(ov);
    try { document.body.style.overflow = 'hidden'; } catch (e) {}
    if (!S) S = newGame({ count: CFG.count, rounds: CFG.rounds, turn: CFG.turn, pack: CFG.pack });
    if (S.phase === 'setup') S = newGame({ count: CFG.count, rounds: CFG.rounds, turn: CFG.turn, pack: CFG.pack });
    draw();
    actx();
  }

  function close() {
    stopTimer();
    if (ov) { try { ov.parentNode.removeChild(ov); } catch (e) {} }
    ov = null;
    try { document.body.style.overflow = ''; } catch (e) {}
  }

  function onBack() {
    if (window.KZBTUI && window.KZBTUI.onBack && document.querySelector('.kzp-ov') && !ov) {
      if (window.KZBTUI.onBack()) return true;
    }
    if (!ov) return false;
    if (S && S.phase !== 'setup' && S.phase !== 'final') {
      stopTimer();
      S.phase = 'setup';
      draw();
      return true;
    }
    close();
    return true;
  }

  /* ---------------- زر الدخول في الصفحة الرئيسية ---------------- */
  function injectEntry() {
    try {
      if (document.getElementById('kzp-entry')) return;
      var hero = document.querySelector('.hero');
      if (!hero || !hero.parentNode) return;
      var btn = document.createElement('div');
      btn.id = 'kzp-entry';
      btn.className = 'kzp-entry';
      btn.innerHTML = '<img class="ic kzp-facebtn" src="' + FACE_URI + '" alt="">'
        + '<span><b>' + T('لعب محلي — جهاز واحد', 'Local Play — One Device', 'Lokal na Laro — Isang Device') + '</b>'
        + '<span>' + T('من ٣ إلى ١٠ لاعبين على جهاز واحد، بدون إنترنت', '3 to 10 players on one device, no internet', '3 hanggang 10 manlalaro sa isang device, walang internet') + '</span></span>';
      btn.addEventListener('click', function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        open();
      });
      hero.parentNode.insertBefore(btn, hero.nextSibling);
    } catch (e) {}
  }

  function goOnline() {
    SND.tap();
    try {
      if (window.KZApp && window.KZApp.openOnline) { window.KZApp.openOnline(); return; }
    } catch (e) {}
    try { window.open('https://kazzab.i1dev.workers.dev/', '_blank'); } catch (e) {}
  }

  /* الغرف والأونلاين محتاجين سيرفر — في التطبيق بنحوّلهم للنسخة الأونلاين في المتصفح */
  function interceptOnlineButtons() {
    document.addEventListener('click', function (e) {
      var el = e.target, guard = 0;
      while (el && el !== document.body && guard++ < 8) {
        var a = el.getAttribute && el.getAttribute('data-act');
        if (a === 'create' || a === 'guest' || a === 'board' || a === 'join' || a === 'gift') {
          if (e.preventDefault) e.preventDefault();
          if (e.stopPropagation) e.stopPropagation();
          goOnline();
          return;
        }
        el = el.parentNode;
      }
    }, true);
  }


  /* ---------------- تبديل إيموجي الوش بصورة الشخص المقنّع ---------------- */
  var FACE_EMOJI = ['\uD83D\uDD75\uFE0F', '\uD83D\uDD75', '\uD83C\uDFAD', '\uD83E\uDD21', '\uD83D\uDE08'];
  var swapBusy = false;

  function swapFaces(root) {
    if (!root || !document.createTreeWalker) return;
    var walker = document.createTreeWalker(root, 4 /* SHOW_TEXT */, null, false);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      var v = n.nodeValue || '';
      for (var i = 0; i < FACE_EMOJI.length; i++) {
        if (v.indexOf(FACE_EMOJI[i]) >= 0) { nodes.push(n); break; }
      }
    }
    for (var k = 0; k < nodes.length; k++) {
      var node = nodes[k];
      var text = node.nodeValue || '';
      var parent = node.parentNode;
      if (!parent) continue;
      var frag = document.createDocumentFragment();
      var rest = text, guard = 0;
      while (rest && guard++ < 20) {
        var best = -1, bestLen = 0;
        for (var j = 0; j < FACE_EMOJI.length; j++) {
          var pos = rest.indexOf(FACE_EMOJI[j]);
          if (pos >= 0 && (best < 0 || pos < best)) { best = pos; bestLen = FACE_EMOJI[j].length; }
        }
        if (best < 0) { frag.appendChild(document.createTextNode(rest)); break; }
        if (best > 0) frag.appendChild(document.createTextNode(rest.slice(0, best)));
        var img = document.createElement('img');
        img.className = 'kzp-emoji-face';
        img.src = FACE_URI;
        img.alt = '';
        frag.appendChild(img);
        rest = rest.slice(best + bestLen);
      }
      parent.replaceChild(frag, node);
    }
  }

  function scheduleSwap() {
    if (swapBusy) return;
    swapBusy = true;
    setTimeout(function () {
      swapBusy = false;
      try { swapFaces(document.body); } catch (e) {}
    }, 60);
  }


  /* ---------------- مزيكا خلفية هادية ---------------- */
  var musicEl = null;
  var musicMuted = LS.get('muted', '0') === '1';

  function tryPlayMusic() {
    if (!musicEl || musicMuted) return;
    try {
      var p = musicEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function setMuted(m) {
    musicMuted = !!m;
    LS.set('muted', musicMuted ? '1' : '0');
    if (musicEl) {
      if (musicMuted) { try { musicEl.pause(); } catch (e) {} }
      else tryPlayMusic();
    }
    updateMusicBtn();
  }

  function updateMusicBtn() {
    var b = document.getElementById('kzp-mbtn');
    if (!b) return;
    b.innerHTML = musicMuted
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F0A21B" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h3l5 4V5L7 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F0A21B" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h3l5 4V5L7 9H4z"/><path d="M16 8.5a5 5 0 010 7"/><path d="M19 6a9 9 0 010 12"/></svg>';
    b.setAttribute('aria-label', musicMuted ? 'تشغيل الموسيقى' : 'إيقاف الموسيقى');
  }

  function initMusic() {
    if (musicEl) return;
    try {
      musicEl = document.createElement('audio');
      musicEl.id = 'kzp-music';
      musicEl.src = 'music/ambient.ogg';
      musicEl.loop = true;
      musicEl.preload = 'auto';
      musicEl.volume = 0.18;
      document.body.appendChild(musicEl);
    } catch (e) { musicEl = null; }

    var b = document.getElementById('kzp-mbtn');
    if (!b) {
      b = document.createElement('div');
      b.id = 'kzp-mbtn';
      b.className = 'kzp-mbtn';
      b.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        setMuted(!musicMuted);
      });
      document.body.appendChild(b);
    }
    updateMusicBtn();
    tryPlayMusic();
    document.addEventListener('click', function once() {
      tryPlayMusic();
      document.removeEventListener('click', once);
    }, true);
  }

  function quickPlayIfAsked() {
    var want = '';
    try { want = localStorage.getItem('kzp_quick') || ''; } catch (e) {}
    if (want !== '1') return;
    try { localStorage.removeItem('kzp_quick'); } catch (e) {}
    CFG.count = 4; CFG.rounds = 1; CFG.turn = 60;
    setTimeout(function () {
      open();
      S = newGame({ count: CFG.count, rounds: CFG.rounds, turn: CFG.turn, pack: CFG.pack });
      SND.whoosh();
      startRound();
    }, 400);
  }

  function init() {
    registerPack();
    injectCSS();
    injectEntry();
    interceptOnlineButtons();
    scheduleSwap();
    initMusic();
    quickPlayIfAsked();
    preloadFace();
    try {
      var mo = new MutationObserver(function () { injectEntry(); scheduleSwap(); });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {
      setInterval(function () { injectEntry(); scheduleSwap(); }, 1200);
    }
  }

  window.KZP = {
    open: open, arNum: arNum, close: close, onBack: onBack, version: VERSION, pack: EGY,
    drawCard: drawCard, snd: SND, face: FACE_URI, esc: esc, packs: packList, pickPack: pickPack, T: T, lang: curLang,
    dailyPair: dailyPair, stats: stLoad, badges: BADGES,
    onAppPause: function () { if (musicEl) { try { musicEl.pause(); } catch (e) {} } },
    onAppResume: function () { if (!musicMuted) tryPlayMusic(); },
    muted: function () { return musicMuted; },
    setMuted: function (m) { setMuted(m); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
