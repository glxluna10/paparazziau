(() => {
  const PASSWORD = '2010';
  // Jam cerita. Semua jam (lock screen, status bar, jam WhatsApp, jam pesan terkirim) memakai ini.
  // Jam MULAI di 12:15 lalu BERJALAN sendiri sejak ponsel dibuka (lewat passcode).
  // Isi null kalau mau memakai jam asli perangkat.
  const CLOCK_START = '12:15';
  // Kalau true, apa pun yang diketik pembaca akan dirapikan menjadi kalimat naskah saat dikirim,
  // jadi alur cerita tidak berantakan. Ganti false kalau mau pesan terkirim persis seperti ketikan.
  const SNAP_TO_HINT = true;
  const $ = (id) => document.getElementById(id);
  const lock = $('lock'),
    passcode = $('passcode'),
    home = $('home');
  const dots = [...document.querySelectorAll('#dots i')];
  const dotsBox = $('dots'),
    actionBtn = $('actionBtn');
  let entered = '',
    busy = false;

  /* ---------- Jam & tanggal ---------- */
  let clockT0 = null; // diisi saat ponsel berhasil dibuka -> jam cerita mulai berjalan
  let clockSkip = 0; // lompatan jam manual (menit), lihat skipTime()
  const pad2 = (n) => String(n).padStart(2, '0');
  // Jam cerita saat ini, format 'HH:MM'
  function clockHM() {
    if (!CLOCK_START) return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
    const [h, m] = CLOCK_START.split(':').map(Number);
    const run = clockT0 ? Math.floor((Date.now() - clockT0) / 60000) : 0;
    const t = (h * 60 + m + clockSkip + run) % 1440;
    return pad2(Math.floor(t / 60)) + ':' + pad2(t % 60);
  }
  // Majukan jam cerita, mis. skipTime(1) = +1 menit. Dipakai di alur cerita.
  function skipTime(min = 1) {
    clockSkip += min;
    tick();
  }
  function tick() {
    const d = new Date();
    const hm = clockHM();
    $('lockTime').textContent = hm;
    $('statusTime').textContent = hm;
    $('waTime').textContent = hm;

    const optionsDate = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    let fakeDate = new Date();
    fakeDate.setFullYear(2010);
    $('lockDate').textContent = fakeDate.toLocaleDateString('id-ID', optionsDate);

    $('ciDay').textContent = d.toLocaleDateString('id-ID', { weekday: 'long' });
    $('ciNum').textContent = d.getDate();
    if (d.getDate() !== lastDay) {
      lastDay = d.getDate();
      renderCalendar(d);
    }
  }

  let lastDay = null;
  function renderCalendar(d) {
    $('calMonth').textContent = d.toLocaleDateString('id-ID', { month: 'long' }).toUpperCase();
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
    const total = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    let html = ['M', 'S', 'S', 'R', 'K', 'J', 'S'].map((x) => `<span class="hd">${x}</span>`).join('');
    html += '<span></span>'.repeat(first);
    for (let n = 1; n <= total; n++) html += n === d.getDate() ? `<span class="today">${n}</span>` : `<span>${n}</span>`;
    $('calGrid').innerHTML = html;
  }
  tick();
  setInterval(tick, 1000);

  /* ---------- Intro (judul) → Lock → Passcode ----------
     Halaman judul tampil PERTAMA. Pemain memilih:
       "Mulai (pakai earphone)"  -> AU.sound = true  (semua suara aktif, ikon earphone muncul di lockscreen)
       "Lanjut tanpa earphone"   -> AU.sound = false (semua suara dimatikan)
     Browser tidak bisa mendeteksi earphone secara otomatis (baik kabel maupun wireless), jadi pilihannya lewat tombol. */
  const intro = $('intro');
  const show = (el) => {
    el.classList.add('show');
    el.setAttribute('aria-hidden', 'false');
  };
  const hide = (el) => {
    el.classList.remove('show');
    el.setAttribute('aria-hidden', 'true');
  };

  function startGame(withPhones) {
    AU.sound = withPhones;
    lock.classList.toggle('phones', withPhones); // ikon earphone di atas lockscreen
    hide(intro);
    lock.classList.remove('away'); // lockscreen (jam, "geser ke atas") tampil
  }
  function openPasscode() {
    if (intro.classList.contains('show') || passcode.classList.contains('show') || lock.classList.contains('away')) return;
    lock.classList.add('away');
    show(passcode);
  }
  let introBusy = false;
  $('introBtn').addEventListener('click', () => {
    if (introBusy) return;
    introBusy = true;
    const toast = $('phoneToast');
    toast.classList.add('show'); // banner "Earphone terhubung" ala iPhone
    toast.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      startGame(true);
      setTimeout(() => {
        toast.classList.remove('show');
        toast.setAttribute('aria-hidden', 'true');
      }, 1200);
    }, 1500);
  });
  $('introMute').addEventListener('click', () => !introBusy && startGame(false));
  /* Lockscreen hanya terbuka dengan GESER KE ATAS (ketukan biasa tidak membuka).
     Isi lockscreen ikut bergerak mengikuti jari/mouse, lalu kembali kalau geserannya kurang jauh. */
  let swipe = null;
  const moving = [lock.querySelector('.lock-top'), $('unlockBtn')];
  function dragLock(up) {
    moving.forEach((el) => {
      el.style.transition = 'none';
      el.style.animation = 'none';
      el.style.transform = `translateY(${-up}px)`;
      el.style.opacity = Math.max(0, 1 - up / 260);
    });
  }
  function resetLock() {
    moving.forEach((el) => (el.style.transition = el.style.animation = el.style.transform = el.style.opacity = ''));
  }
  lock.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || lock.classList.contains('away')) return;
    swipe = { id: e.pointerId, y: e.clientY, t: e.timeStamp };
    lock.setPointerCapture(e.pointerId);
  });
  lock.addEventListener('pointermove', (e) => {
    if (swipe && e.pointerId === swipe.id) dragLock(Math.max(0, swipe.y - e.clientY));
  });
  function endSwipe(e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    const up = swipe.y - e.clientY;
    const fast = up / Math.max(1, e.timeStamp - swipe.t) > 0.5;
    swipe = null;
    resetLock();
    if (e.type === 'pointerup' && (up > 120 || (up > 40 && fast))) openPasscode();
  }
  lock.addEventListener('pointerup', endSwipe);
  lock.addEventListener('pointercancel', endSwipe);
  window.addEventListener('keydown', (e) => {
    if (passcode.classList.contains('show')) {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') del();
      else if (e.key === 'Escape') cancel();
    } else if (intro.classList.contains('show')) {
      // di halaman judul pemain harus memilih lewat tombol (Enter diabaikan)
    } else if (e.key === 'ArrowUp' && lock.style.display !== 'none') openPasscode();
  });

  function render() {
    dots.forEach((d, i) => d.classList.toggle('on', i < entered.length));
    actionBtn.textContent = entered.length ? 'Delete' : 'Cancel';
  }

  function press(n) {
    if (busy || entered.length >= 4) return;
    entered += n;
    render();
    if (entered.length === 4) {
      busy = true;
      setTimeout(check, 180);
    }
  }

  function del() {
    if (busy) return;
    entered = entered.slice(0, -1);
    render();
  }

  function check() {
    if (entered === PASSWORD) return unlock();
    if (navigator.vibrate) navigator.vibrate(200);
    dotsBox.classList.add('shake');
    setTimeout(() => {
      dotsBox.classList.remove('shake');
      entered = '';
      busy = false;
      render();
    }, 500);
  }

  function unlock() {
    if (!clockT0) clockT0 = Date.now(); // jam cerita mulai berjalan dari sini
    home.classList.add('pre');
    passcode.classList.add('leave');
    lock.classList.add('gone');
    requestAnimationFrame(() => requestAnimationFrame(() => home.classList.remove('pre')));
    setTimeout(() => {
      passcode.classList.remove('show', 'leave');
      passcode.setAttribute('aria-hidden', 'true');
      lock.style.display = 'none';
    }, 650);
    setTimeout(() => showNotif(), 1100);
  }

  function cancel() {
    hide(passcode);
    lock.classList.remove('away');
    entered = '';
    render();
  }

  $('keypad').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-key]');
    if (b) press(b.dataset.key);
  });
  actionBtn.addEventListener('click', () => (entered.length ? del() : cancel()));

  /* ---------- Beranda: geser kiri/kanan & tarik dari bawah ---------- */
  const phone = $('phone'),
    track = $('track'),
    library = $('library');
  const pageDots = document.querySelectorAll('.page-dots i');
  const LAST = pageDots.length - 1;
  let page = 0,
    g = null,
    moved = false;

  function goPage(p, smooth = true) {
    page = Math.max(0, Math.min(LAST, p));
    track.style.transition = smooth ? 'transform .5s var(--ease)' : 'none';
    track.style.transform = `translateX(${-page * 100}%)`;
    pageDots.forEach((d, i) => d.classList.toggle('on', i === page));
  }
  const libOpen = () => library.classList.contains('show');
  function openLibrary() {
    library.classList.add('show');
    library.setAttribute('aria-hidden', 'false');
  }
  function closeLibrary() {
    library.classList.remove('show');
    closeFolder();
    library.setAttribute('aria-hidden', 'true');
  }

  home.addEventListener('pointerdown', (e) => {
    moved = false;
    if (libOpen() || ccOpen()) return;
    const r = phone.getBoundingClientRect();
    g = { x: e.clientX, y: e.clientY, t: performance.now(), axis: null, w: r.width, bottom: e.clientY - r.top > r.height * 0.8, top: e.clientY - r.top < 56 };
  });
  window.addEventListener('pointermove', (e) => {
    if (!g) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.axis && Math.hypot(dx, dy) > 8) {
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      moved = true;
    }
    if (g.axis === 'x') {
      const edge = (page === 0 && dx > 0) || (page === LAST && dx < 0);
      track.style.transition = 'none';
      track.style.transform = `translateX(calc(${-page * 100}% + ${edge ? dx * 0.3 : dx}px))`;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!g) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y,
      dt = performance.now() - g.t;
    if (g.axis === 'x') {
      const swipe = Math.abs(dx) > g.w * 0.2 || Math.abs(dx) / dt > 0.5;
      goPage(swipe ? page + (dx < 0 ? 1 : -1) : page);
    } else if (g.axis === 'y' && g.bottom && dy < -60) openLibrary();
    else if (g.axis === 'y' && g.top && dy > 60) openCC();
    g = null;
  });
  window.addEventListener('pointercancel', () => {
    if (g && g.axis === 'x') goPage(page);
    g = null;
  });

  home.addEventListener(
    'click',
    (e) => {
      if (moved) {
        e.stopPropagation();
        return;
      }
      const app = e.target.closest('.app, .dock img');
      if (!app) return;
      app.classList.remove('bump');
      void app.offsetWidth;
      app.classList.add('bump');
      if (app.classList.contains('fake')) return;
      const em = app.querySelector && app.querySelector('em');
      window.dispatchEvent(new CustomEvent('app:open', { detail: em ? em.textContent : app.alt }));
    },
    true,
  );

  let ly = null;
  library.addEventListener('pointerdown', (e) => (ly = e.clientY));
  library.addEventListener('pointerup', (e) => {
    if (ly !== null && e.clientY - ly > 80) folderOpen() ? closeFolder() : closeLibrary();
    ly = null;
  });
  $('libClose').addEventListener('click', () => (folderOpen() ? closeFolder() : closeLibrary()));
  window.addEventListener('keydown', (e) => {
    if (lock.style.display !== 'none') return;
    if (e.key === 'Escape') folderOpen() ? closeFolder() : (closeLibrary(), closeCC());
    else if (e.key === 'ArrowUp') ccOpen() ? closeCC() : openLibrary();
    else if (e.key === 'ArrowDown') libOpen() ? closeLibrary() : openCC();
    else if (e.key === 'ArrowRight' && !libOpen()) goPage(page + 1);
    else if (e.key === 'ArrowLeft' && !libOpen()) goPage(page - 1);
  });

  /* ---------- Pusat Kontrol ---------- */
  const cc = $('cc'),
    dim = $('dim');
  const ccOpen = () => cc.classList.contains('show');
  function openCC() {
    cc.classList.add('show');
    cc.setAttribute('aria-hidden', 'false');
  }
  function closeCC() {
    cc.classList.remove('show');
    cc.setAttribute('aria-hidden', 'true');
  }

  const AU = (window.AU = {
    brightness: 1,
    volume: 0.6,
    sound: false, // true hanya kalau pemain memilih "pakai earphone" di halaman judul. false = SEMUA suara (notif, dering, rekaman, backsound) dimatikan
    locked: false, // true = pembaca tidak bisa mengetik/menekan apa pun di chat (naskah mengetik sendiri)
    play(src) {
      const a = new Audio(src);
      if (!AU.sound) return a; // tanpa earphone: tidak diputar
      a.volume = AU.volume;
      const p = a.play();
      if (p && p.catch) p.catch(() => {}); // abaikan jika browser blokir autoplay
      return a;
    },
  });
  const setBrightness = (v) => {
    AU.brightness = v;
    dim.style.opacity = (1 - v) * 0.8;
  };
  const setVolume = (v) => {
    AU.volume = v;
    document.querySelectorAll('audio, video').forEach((m) => (m.volume = v));
  };

  let actx;
  function beep() {
    if (AU.volume <= 0 || !AU.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(),
        gn = actx.createGain();
      o.frequency.value = 660;
      gn.gain.value = AU.volume * 0.25;
      o.connect(gn);
      gn.connect(actx.destination);
      o.start();
      gn.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.18);
      o.stop(actx.currentTime + 0.2);
    } catch (err) {}
  }

  function bindSlider(el, init, onChange, onEnd) {
    const fill = el.querySelector('.cc-fill');
    const set = (v) => {
      fill.style.height = v * 100 + '%';
      onChange(v);
    };
    const val = (e) => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
    };
    set(init);
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      el.classList.add('drag');
      set(val(e));
    });
    el.addEventListener('pointermove', (e) => {
      if (el.hasPointerCapture(e.pointerId)) set(val(e));
    });
    const up = () => {
      if (!el.classList.contains('drag')) return;
      el.classList.remove('drag');
      if (onEnd) onEnd();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  bindSlider($('sBright'), AU.brightness, setBrightness);
  bindSlider(
    $('sVolume'),
    AU.volume,
    (v) => {
      setVolume(v);
      $('sVolume').dataset.lv = v === 0 ? 0 : v < 0.5 ? 1 : 2;
    },
    beep,
  );

  cc.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tog]');
    if (t) t.classList.toggle('on');
    else if (e.target === cc || e.target.classList.contains('cc-grid')) closeCC();
  });
  let cy = null;
  cc.addEventListener('pointerdown', (e) => (cy = e.target.closest('.cc-slider') ? null : e.clientY));
  cc.addEventListener('pointerup', (e) => {
    if (cy !== null && cy - e.clientY > 70) closeCC();
    cy = null;
  });

  const folder = $('folder');
  function folderOpen() {
    return folder.classList.contains('show');
  }
  function openFolder(card) {
    const lr = library.getBoundingClientRect(),
      r = card.getBoundingClientRect();
    folder.style.transformOrigin = `${r.left + r.width / 2 - lr.left}px ${r.top + r.height / 2 - lr.top}px`;
    $('folderTitle').textContent = card.querySelector(':scope > span').textContent;
    $('folderGrid').innerHTML = [...card.querySelectorAll('img')].map((i) => `<a class="app"><img src="${i.getAttribute('src')}" alt="${i.alt}" /><em>${i.alt}</em></a>`).join('');
    folder.classList.add('show');
    folder.setAttribute('aria-hidden', 'false');
  }
  function closeFolder() {
    folder.classList.remove('show');
    folder.setAttribute('aria-hidden', 'true');
  }
  library.addEventListener('click', (e) => {
    if (e.target === folder) return closeFolder();
    const card = e.target.closest('.lib-card');
    if (card && !folderOpen()) openFolder(card);
  });

  /* =========================================================================
     MODUL WHATSAPP DINAMIK (PENGGANTI BAGIAN WHATSAPP LAMA)
     ========================================================================= */
  const notif = $('notif'),
    badge = $('waBadge'),
    chatSec = $('chat'),
    waSec = $('wa');

  let bannerOn = false;
  let unreadGlobal = true;

  /* Angka merah di ikon WhatsApp = jumlah SEMUA pesan belum dibaca (termasuk chat di Arsip).
     Dihitung otomatis dari `unread` tiap chat di waChatsData. Muncul pertama kali bersama banner. */
  let badgeLive = false;
  function updateBadge() {
    const n = waChatsData.reduce((a, c) => a + (c.unread || 0), 0);
    const on = badgeLive && n > 0;
    badge.textContent = n > 99 ? '99+' : n;
    badge.classList.toggle('on', on);
    badge.setAttribute('aria-hidden', on ? 'false' : 'true');
  }

  const waChatsData = [
    {
      id: 'author',
      name: 'Author',
      verified: true, // centang biru di samping nama
      readonly: true, // user tidak bisa membalas
      readonlyText: 'Hanya Author yang dapat mengirim pesan',
      avatar: 'icons/notes.jpg', // ganti dengan fotomu, mis. 'pfpcon/author.jpg'
      status: 'Akun resmi Author',
      time: '12:15',
      unread: 1,
      isGroup: false,
      isArchived: false,
      messages: [
        // tambahkan  button: 'Mulai'  untuk memunculkan tombol di bawah pesan (lihat event chat:button)
        { sender: 'Author', text: 'CHAPTER 01', time: '12:15', type: 'in' },
      ],
    },
    {
      id: 'myboo',
      name: 'my boo🤍',
      avatar: 'pfpcon/myboo.jpeg',
      readNow: true, // pesan kamu langsung centang biru (my boo seolah sedang membuka chat)
      status: 'offline',
      time: '12:00',
      unread: 1,
      isGroup: false,
      isArchived: false,
      messages: [{ sender: 'my boo🤍', text: 'Honey, kapan pulang? Segera kabari dede ya biar dijemput', time: '12:00', type: 'in' }],
    },
    {
      id: 'grupnodos',
      name: 'Yang cepu ke dosen semoga skripsinya gak pernah kelar',
      avatar: 'pfpgroup/grupnodos.jpg',
      status: 'Anda, Noah SI-26A, Jeremi SI-26A, Nadia SI-26A...',
      time: '15:46',
      unread: 6,
      isGroup: true,
      isArchived: false,
      messages: [
        { sender: 'Noah SI-26A', text: 'tugas bikin aplikasi bisa diganti sama buat nasgor aja ga sih?', time: '11:05', type: 'in' },
        { sender: 'Jeremi SI-26A', text: 'aduh iya lagi. mana tugas b.ing gue belum kelar juga', time: '11:06', type: 'in' },
        { sender: 'Nadia SI-26A', text: 'brisik ah lo pada. kerjain aja', time: '11:30', type: 'in' },
        { sender: 'Noah SI-26A', text: 'kerjain tugas gue dong, nad', time: '11:35', type: 'in' },
        { sender: 'Nadia SI-26A', text: 'ogah dah asli', time: '11:30', type: 'in' },
        { sender: 'Raja Komting SI-26A', text: 'kerjain aja ge tugas kalian. brisik banget di grup', time: '11:31', type: 'in' },
      ],
    },
    {
      id: 'besti',
      name: 'besticuu🤍',
      avatar: 'pfpcon/besti.jpeg',
      status: 'online',
      time: 'Sekarang',
      unread: 1,
      isGroup: false,
      isArchived: false,
      messages: [{ sender: 'besticuu🤍', text: 'Selesai kelas, nongki di cafe yuk. Ntar kita pergi barengan aja, gue nunggu di bawah yah depan fakultas lo. Soalnya gedung lo juga deket sama parkiran, hehe.', time: '12:15', type: 'in' }],
    },
    {
      id: 'arsip_1',
      name: '+62 811-8675-2341',
      avatar: 'pfpcon/arsip_1.jpg',
      status: 'Online',
      time: '12:00',
      unread: 1,
      isGroup: false,
      isArchived: true,
      messages: [{ sender: '+62 811-8675-2341', text: 'Aku tahu kamu lagi buka HP sekarang.', time: '01:00', type: 'in' }],
    },
    {
      id: 'davian',
      name: '+62 851-3452-7689',
      avatar: 'pfpcon/arsip_1.jpg', // foto "no profile" selama belum disimpan
      status: 'Online',
      time: '',
      unread: 0,
      isGroup: false,
      isArchived: false,
      readNow: true, // pesan kamu langsung centang biru
      hidden: true, // TIDAK tampil di beranda sampai pesan pertamanya masuk (say/notify membuatnya muncul)
      unknown: true, // tampilkan bar "Blokir / Tambah ke Kontak" di bawah chat
      contactName: 'Kk Davian SI-24A', // nama yang harus diketik saat menyimpan kontak
      contactAvatar: 'pfpcon/davian.jpeg', // foto yang dipakai SETELAH kontak disimpan
      messages: [], // diisi dari STORY (langkah 8) lewat notify()
    },
  ];

  /* ---- Data profil: edit bebas untuk ceritamu ---- */
  /* ---- PROFIL KAMU SENDIRI ---- */
  const myProfile = {
    name: 'Sera',
    about: 'Sibuk',
    phone: '+62 812-3456-7890',
    avatar: 'pfpcon/me.jpg',
  };

  const waExtra = {
    author: { phone: '', about: 'Akun resmi Author' },
    myboo: { phone: '+62 812-8765-2341', about: 'Hanya milik Sera seorang!!.' },
    grupnodos: {
      description: 'In this economy, di grup ini no dosen so, yang cepu traktir gacoan pokoknya',
      members: [
        { name: 'Kamu', about: myProfile.about, avatar: myProfile.avatar }, //1
        { name: 'Noah SI-25A', about: 'Sibuk' }, //2
        { name: 'Jeremi SI-25A', about: 'Pusing istg.' }, //3
        { name: 'Nadia SI-25A', about: 'jgn chat klo g pntg' }, //4
        { name: 'Raja Komting SI-25A', admin: true, about: 'Peony🤍' }, //5
        { name: 'Atmaja SI-25A', about: 'Fuck' }, //6
        { name: 'Selly Wakomting SI-25A', admin: true, about: 'Hubungi kalo penting' }, //7
        { name: 'Natalia SI-25A', about: 'Bismillah' }, //8
        { name: 'Chris', about: 'Tetap berpegang teguh kepada Yesus' }, //9
        { name: 'Juni SI-25A', about: 'You can do it!' }, //10
        { name: 'Alengka SI-25A', about: 'about u' }, //11
        { name: 'Sora', about: 'love james' }, //12
        { name: 'Sammy SI-25A', about: 'my gl is stella' }, //13
        { name: 'Ocha SI-25A', about: 'ada' }, //14
        { name: 'Raisa SI-25A', about: 'princess' }, //15
        { name: 'Ojan SI-25A', about: 'Gunakan wa dengan baik' }, //16
        { name: 'Ridho SI-25A', about: 'hate this time' }, //17
        { name: 'Deon SI-25A', about: 'Ah' }, //18
        { name: 'Javri SI-25A', about: 'javri no japri' }, //19
        { name: 'Kael SI-25A', about: 'sayang loli' }, //20
        { name: 'Loli SI-25A', about: 'sayang kael' }, //21
        { name: 'Leam SI-25A', about: 'bersyukur' }, //22
        { name: 'Ragit SI-25A', about: 'kmpnk' }, //23
        { name: 'Dzaky SI-25A', about: 'lah, gw mah ganteng' }, //24
        { name: 'Sakala SI-25A', about: 'bdmd' }, //25
      ],
    },
    besti: { phone: '+62 857-1234-5678', about: 'Joan🤍' },
    arsip_1: { phone: '+62 811-8675-2341', about: 'I know everything about you.' },
    davian: { phone: '+62 851-3452-7689', about: 'Hey there! I am using WhatsApp.' },
  };
  let msgSeq = 0;
  waChatsData.forEach((c) => {
    Object.assign(c, waExtra[c.id] || {});
    c.messages.forEach((m) => {
      m.id = 'm' + ++msgSeq;
      if (m.type === 'out' && !m.status) m.status = 'read';
    });
  });

  /* ---- Centang pesan: 1 abu (terkirim), 2 abu (diterima), 2 biru (dibaca) ---- */
  const TICK_DELAY = { delivered: 700, read: 2200 }; // ms setelah pesan dikirim (chat bebas, bukan naskah)
  // Pesan di LANGKAH NASKAH: centang cepat, dan centang biru PASTI muncul sebelum lawan bicara mulai "typing…"
  const TICK_FAST = { delivered: 300, read: 800 };
  // Chat dengan readNow: true (my boo, Davian): centang biru nyaris seketika, baik di langkah naskah maupun chat bebas
  const TICK_NOW = { delivered: 120, read: 350 };
  const tickTimes = (c, step) => (c && c.readNow ? TICK_NOW : step ? TICK_FAST : TICK_DELAY);
  const tickSvg = (st) =>
    st === 'sent'
      ? '<svg class="tick" viewBox="0 0 18 11"><path d="M5.200 5.800 8.400 9 14.700 2.200"/></svg>'
      : `<svg class="tick ${st === 'read' ? 'read' : ''}" viewBox="0 0 18 11"><path d="M1.500 5.800 4.700 9 11 2.200M6.200 5.800 9.400 9 15.700 2.200"/></svg>`;
  /* ---- **batin**: teks di antara dua tanda bintang = suara hati karakter ---- */
  const BATIN = /\*\*([\s\S]+?)\*\*/g;
  const fmt = (t) => esc(t).replace(BATIN, '<span class="batin">$1</span>'); // tampil di pesan
  const fmtLive = (t) => esc(t).replace(/(\*\*[\s\S]+?\*\*)/g, '<i class="bl">$1</i>'); // saat mengetik
  const isThought = (t) => /^\s*\*\*[\s\S]+?\*\*\s*$/.test(t) && (t.match(/\*\*/g) || []).length === 2;
  const VBADGE =
    '<svg class="vbadge" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.500" fill="#0a84ff"/><path d="m7.600 12.300 3 3 5.800-6.200" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const nameHTML = (c) => esc(c.name) + (c.verified ? VBADGE : '');
  const msgHTML = (chatObj, m) => `
    <div class="msg ${m.type}${isThought(m.text) ? ' thought' : ''}${m.button ? ' card' : ''}${m.contact ? ' ccard' : ''}${m.viewOnce ? ' vomsg' + (m.viewOnce.opened ? ' opened' : '') : ''}" data-mid="${m.id}">
      ${chatObj.isGroup && m.type === 'in' ? `<b style="font-size:11px; color:#53bdeb; display:block; margin-bottom:2px;">${esc(m.sender)}</b>` : ''}
      ${chatObj.readonly && m.type === 'in' ? `<b class="msg-who">${nameHTML(chatObj)}</b>` : ''}
      ${m.contact ? ccHTML(m.contact) : m.viewOnce ? voHTML(m) : `<span>${fmt(m.text)}</span>`}
      <span class="meta"><time>${esc(m.time)}</time>${m.type === 'out' && !isThought(m.text) ? `<span class="tickbox">${tickSvg(m.status || 'read')}</span>` : ''}</span>
      ${m.button ? `<button class="msg-btn" data-btn="${esc(m.button)}">${esc(m.button)}</button>` : ''}
      ${m.contact ? '<span class="kc-btn">Pesan</span>' : ''}
    </div>`;
  // foto kontak: ikon orang sebagai cadangan, foto menimpa kalau filenya ada
  function avaInner(src) {
    return SVG_PERSON + (src ? `<img src="${esc(src)}" alt="" onerror="this.remove()" />` : '');
  }
  // bubble "Foto" sekali lihat: ikon lingkaran putus-putus bertanda 1
  function voHTML(m) {
    const ic =
      '<svg class="vo-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.500" stroke-dasharray="3.400 2.600"/><path d="M10.200 9.600 12.300 8v8" stroke-linejoin="round"/></svg>';
    return `<span class="vo-in">${ic}<span class="vo-lb">${m.viewOnce.opened ? 'Dibuka' : 'Foto'}</span></span>`;
  }
  function ccHTML(k) {
    return `<div class="kc-top"><span class="kc-ava">${avaInner(k.avatar)}</span><b class="kc-name">${esc(k.name)}</b></div>`;
  }
  function setStatus(m, st) {
    m.status = st;
    const box = document.querySelector(`[data-mid="${m.id}"] .tickbox`);
    if (box) box.innerHTML = tickSvg(st);
    renderChatList();
  }

  let currentChatId = null;
  let activeWaTab = 'chats';
  let viewingArchived = false;
  let naming = false; // true selama form "Kontak Baru" terbuka
  let picking = false; // layar "pilih kontak" (lampiran > Kontak) terbuka
  let sending = false; // layar "Kirim kontak" terbuka
  let attOpen = false; // lembar lampiran (klip) terbuka
  let actStep = null; // langkah naskah berjenis aksi (mis. kirim kontak) yang sedang menunggu

  // Banner notifikasi. chatId = pengirim, text = isi (kosong = pesan terakhir chat itu).
  // force = true: tampilkan walau chat lain sudah dibaca (dipakai alur cerita).
  let notifTarget = 'author'; // chat yang dibuka saat banner diketuk
  function showNotif(chatId = 'author', force = false, text) {
    if (!force && (bannerOn || !unreadGlobal)) return;
    const nc = waChatsData.find((c) => c.id === chatId);
    if (!nc) return;
    notifTarget = chatId;
    $('notifAva').innerHTML = nc.avatar ? `<img src="${nc.avatar}" alt="" />` : SVG_PERSON;
    notif.querySelector('.notif-row b').textContent = nc.name;
    notif.querySelector('p').innerHTML = fmt(text || nc.messages[nc.messages.length - 1].text);
    unreadGlobal = true;
    badgeLive = true;
    updateBadge();
    if (AU.volume > 0) AU.play('sounds/notif.mp3'); // suara notif tiap pop-up muncul
    if (bannerOn) return; // banner masih tampil: isinya cukup diganti
    bannerOn = true;
    notif.hidden = false;
    notif.setAttribute('aria-hidden', 'false');
    void notif.offsetWidth;
    notif.classList.add('show');
  }

  function hideBanner(dir = 'up') {
    if (!bannerOn) return;
    bannerOn = false;
    notif.classList.remove('drag');
    notif.style.transition = 'transform .35s var(--ease), opacity .3s ease';
    notif.style.opacity = '0';
    notif.style.transform = dir === 'up' ? 'translateY(-160%)' : `translateX(${dir * 3}px)`;
    setTimeout(() => {
      notif.classList.remove('show');
      notif.hidden = true;
      notif.setAttribute('aria-hidden', 'true');
      notif.style.cssText = '';
    }, 360);
  }

  function markRead() {
    unreadGlobal = false;
    updateBadge(); // angka ikut berkurang sesuai chat yang sudah dibuka
  }

  let nd = null;
  notif.addEventListener('pointerdown', (e) => {
    nd = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    notif.setPointerCapture(e.pointerId);
    notif.classList.add('drag');
  });
  notif.addEventListener('pointermove', (e) => {
    if (!nd) return;
    nd.dx = e.clientX - nd.x;
    nd.dy = e.clientY - nd.y;
    const ty = nd.dy > 0 ? nd.dy * 0.15 : nd.dy;
    notif.style.transform = `translate(${nd.dx}px, ${ty}px)`;
    notif.style.opacity = Math.max(0.2, 1 - Math.max(Math.abs(nd.dx) / 300, -nd.dy / 160));
  });
  const endDrag = (e) => {
    if (!nd) return;
    const { dx, dy } = nd;
    nd = null;
    notif.classList.remove('drag');
    if (dy < -30 && Math.abs(dy) >= Math.abs(dx)) (hideBanner('up'), markRead(), openSpecificChat(notifTarget));
    else if (Math.abs(dx) > 80) (hideBanner(dx), markRead());
    else if (Math.hypot(dx, dy) < 6 && e.type === 'pointerup') (markRead(), openSpecificChat(notifTarget));
    else {
      notif.style.transform = '';
      notif.style.opacity = '';
    }
  };
  notif.addEventListener('pointerup', endDrag);
  notif.addEventListener('pointercancel', endDrag);

  // Inisialisasi Tab WhatsApp
  const waTabs = waSec.querySelectorAll('.wa-tabs div');
  waTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      waTabs.forEach((t) => t.classList.remove('on'));
      tab.classList.add('on');
      const tabNames = ['updates', 'calls', 'communities', 'chats', 'settings'];
      activeWaTab = tabNames[index];
      renderWaTabContent();
    });
  });

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SVG_PERSON = '<svg viewBox="0 0 52 52"><circle cx="26" cy="20" r="9" fill="#fff" opacity=".92"/><path d="M8 52c0-11 8-18 18-18s18 7 18 18z" fill="#fff" opacity=".92"/></svg>';
  const SVG_GROUP =
    '<svg viewBox="0 0 52 52"><circle cx="19" cy="21" r="7" fill="#fff" opacity=".92"/><circle cx="35" cy="21" r="7" fill="#fff" opacity=".92"/><path d="M3 48c0-9 6-14 16-14s16 5 16 14zM27 36c2-1.500 5-2 8-2 9 0 14 5 14 14H35c0-5-3-9-8-12z" fill="#fff" opacity=".92"/></svg>';
  const SVG_ARCHIVE =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.500" rx="1.200"/><path d="M5 8.500V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.500M12 11.500v5m-2.500-2.500 2.500 2.500 2.500-2.500"/></svg>';
  const SVG_LOCK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 0 1 4 0v2h-4Z"/></svg>';

  function renderChatList() {
    const listWrapper = $('waDynamicList');
    if (!listWrapper) return;

    const archivedCount = waChatsData.filter((c) => c.isArchived).length;
    let html = '';

    if (viewingArchived) {
      html += `<button class="wa-back" onclick="toggleArchivedChats(false)">‹ Chats</button>`;
    } else if (archivedCount > 0) {
      html += `
        <button class="wa-row arch" onclick="toggleArchivedChats(true)">
          <span class="wa-ava">${SVG_ARCHIVE}</span>
          <span class="wa-body"><span class="wa-line"><b>Archived</b><span class="wa-count">${archivedCount}</span></span></span>
        </button>`;
    }

    const targetList = waChatsData.filter((c) => !c.hidden && c.isArchived === viewingArchived);
    targetList.forEach((chat) => {
      const lastMsg = chat.messages[chat.messages.length - 1] || { text: '', sender: '' };
      const who = chat.isGroup ? (lastMsg.type === 'out' ? 'Kamu' : lastMsg.sender) + ': ' : '';
      html += `
        <button class="wa-row ${chat.unread > 0 ? 'unread' : ''}" onclick="openSpecificChat('${chat.id}')">
          <span class="wa-ava">${chat.avatar ? `<img src="${chat.avatar}" alt="" />` : chat.isGroup ? SVG_GROUP : SVG_PERSON}</span>
          <span class="wa-body">
            <span class="wa-line"><b>${nameHTML(chat)}</b><time>${esc(chat.time)}</time></span>
            <span class="wa-line"><span class="wa-prev">${lastMsg.type === 'out' && !isThought(lastMsg.text) ? `<span class="tickbox">${tickSvg(lastMsg.status || 'read')}</span>` : ''}${esc(who)}${fmt(lastMsg.text.replace(/\n/g, ' '))}</span>${chat.unread > 0 ? `<i class="wa-unread">${chat.unread}</i>` : ''}</span>
          </span>
        </button>`;
    });

    if (!viewingArchived) html += `<p class="wa-e2e">${SVG_LOCK}<span>Your personal messages are <b>end-to-end encrypted</b></span></p>`;
    listWrapper.innerHTML = html;
  }

  window.toggleArchivedChats = function (status) {
    viewingArchived = status;
    renderChatList();
  };

  window.openSpecificChat = function (chatId) {
    const chatObj = waChatsData.find((c) => c.id === chatId);
    if (!chatObj) return;

    if (naming) closeNaming();
    closeAtt();
    leavePicker();
    chatObj.unread = 0;
    currentChatId = chatId;
    resetComposer();
    closeKb();
    chatSec.classList.toggle('readonly', !!chatObj.readonly);
    chatSec.classList.toggle('unknown', !!chatObj.unknown); // bar Blokir / Tambah ke Kontak
    $('chatReadonly').textContent = chatObj.readonlyText || `Hanya ${chatObj.name} yang dapat mengirim pesan`;
    markRead();
    hideBanner('up');
    renderChatList();

    const chatHead = waSec.querySelector('.chat-head') || document.querySelector('.chat-head');
    if (chatHead) {
      chatHead.innerHTML = `
        <button class="chat-back" id="chatBack" aria-label="Kembali" onclick="if(!AU.locked)closeChatRoomCustom()">&#8249;</button>
        <span class="chat-ava" style="overflow:hidden; display:grid; place-items:center;">${chatObj.avatar ? `<img src="${chatObj.avatar}" style="width:100%; height:100%; object-fit:cover;" />` : chatObj.isGroup ? '👥' : '?'}</span>
        <div class="chat-who"><b>${nameHTML(chatObj)}</b><small>${esc(chatObj.status)}</small></div>
      `;
    }

    const chatBody = document.getElementById('chatBody');
    if (chatBody) {
      chatBody.innerHTML = `<div class="chat-day">Hari ini</div>` + chatObj.messages.map((m) => msgHTML(chatObj, m)).join('');
      chatBody.scrollTop = chatBody.scrollHeight;
    }

    if (!waSec.classList.contains('show')) openWa();
    chatSec.classList.add('show');
    chatSec.setAttribute('aria-hidden', 'false');
    refreshHint();
  };

  window.closeChatRoomCustom = function () {
    closeNaming();
    closeAtt();
    closePicker();
    closeKb();
    closeInfo();
    chatSec.classList.remove('show');
    chatSec.setAttribute('aria-hidden', 'true');
  };

  function renderWaTabContent() {
    const listWrapper = document.getElementById('waDynamicList');
    const h1Title = waSec.querySelector('h1');
    const searchBox = waSec.querySelector('.wa-search');
    const filters = waSec.querySelector('.wa-filters');
    const e2e = waSec.querySelector('.wa-e2e');
    const aiBtn = waSec.querySelector('.wa-ai');

    if (!listWrapper) return;
    const isChats = activeWaTab === 'chats';
    if (searchBox) searchBox.style.display = isChats ? 'flex' : 'none';
    if (filters) filters.style.display = isChats ? 'flex' : 'none';
    if (e2e) e2e.style.display = isChats ? 'block' : 'none';
    if (aiBtn) aiBtn.style.display = isChats ? 'grid' : 'none';

    if (isChats) {
      h1Title.textContent = 'Chats';
      renderChatList();
      return;
    }

    if (activeWaTab === 'updates') {
      h1Title.textContent = 'Updates';
      listWrapper.innerHTML = `
        <h3 class="wa-h">Status</h3>
        <div class="wa-card wa-flex"><div class="wa-circ ring">👤</div><div><b>My Status</b><p class="wa-sub">Tap to add status update</p></div></div>
        <h3 class="wa-h">Recent updates</h3>
        <div class="wa-card wa-flex" onclick="alert('Status besticuu🤍: Jangan begadang terus, Jiejie...')"><div class="wa-circ ring dark">🤍</div><div><b>besticuu🤍</b><p class="wa-sub">15 minutes ago</p></div></div>`;
    } else if (activeWaTab === 'calls') {
      h1Title.textContent = 'Calls';
      listWrapper.innerHTML = `
        <h3 class="wa-h">Recent</h3>
        <div class="wa-card wa-flex wa-between"><div class="wa-flex"><div class="wa-circ">👤</div><div><b style="color:#ff453a">my boo🤍</b><p class="wa-sub">↙ Missed Voice Call</p></div></div><span class="wa-sub">09:40</span></div>`;
    } else if (activeWaTab === 'communities') {
      h1Title.textContent = 'Communities';
      listWrapper.innerHTML = `
        <div class="wa-card"><div class="wa-flex"><div class="wa-circ sq">💻</div><div><b>Komunitas Fakultas IT</b><p class="wa-sub">Info Akademik & Lab Komputer</p></div></div><p style="font-size:14px;color:#0a84ff;margin-top:10px">📢 Pengumuman Fakultas IT</p></div>`;
    } else if (activeWaTab === 'settings') {
      h1Title.textContent = 'Settings';
      listWrapper.innerHTML = `
  <div class="wa-card wa-flex">
    <div class="wa-circ big">${myProfile.avatar ? `<img src="${myProfile.avatar}" alt="" />` : '👤'}</div>
    <div style="min-width:0">
      <b style="font-size:18px">${esc(myProfile.name)}</b>
      <p class="wa-sub">${esc(myProfile.about)}</p>
      <p class="wa-sub">${esc(myProfile.phone)}</p>
    </div>
  </div>
  <div class="wa-card wa-list-card"><div>⭐ Starred Messages</div><div>💻 Linked Devices</div><div>🔑 Account & Privacy</div></div>`;
    }
  }

  function openWa() {
    closeLibrary();
    closeCC();
    hideBanner('up');
    $('waTime').textContent = $('statusTime').textContent;
    waSec.classList.add('show');
    waSec.setAttribute('aria-hidden', 'false');
  }

  function closeWa() {
    waSec.classList.remove('show');
    waSec.setAttribute('aria-hidden', 'true');
  }

  const chatBackBtn = document.getElementById('chatBack');
  if (chatBackBtn) {
    chatBackBtn.addEventListener('click', () => {
      chatSec.classList.remove('show');
      chatSec.setAttribute('aria-hidden', 'true');
    });
  }

  const waCloseBtn = document.getElementById('waClose');
  if (waCloseBtn) {
    waCloseBtn.addEventListener('click', closeWa);
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (chatSec.classList.contains('show')) {
      closeKb();
      chatSec.classList.remove('show');
      chatSec.setAttribute('aria-hidden', 'true');
    } else if (waSec.classList.contains('show')) {
      closeWa();
    }
  });

  window.addEventListener('app:open', (e) => {
    if (e.detail === 'WhatsApp') openWa();
  });

  /* =========================================================================
     INFO KONTAK / INFO GRUP (ketuk nama atau foto di header chat)
     ========================================================================= */
  const infoSec = $('info'),
    infoScroll = $('infoScroll');
  const I = (p, extra = '') => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
  const ICONS = {
    media: I('<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="9" cy="10" r="1.800" fill="#fff"/><path d="m21 16-5-5-9 9"/>'),
    star: '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300 6.100 20.500l1.200-6.500L2.500 9.400l6.600-.9z"/></svg>',
    speaker: '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    flower: I('<circle cx="12" cy="12" r="2.500"/><path d="M12 9.500C9 5 12 2.500 12 2.500s3 2.500 0 7zM12 14.500c3 4.500 0 7 0 7s-3-2.500 0-7zM9.500 12C5 15 2.500 12 2.500 12S5 9 9.500 12zM14.500 12c4.500-3 7 0 7 0s-2.500 3-7 0z"/>'),
    save: I('<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>'),
    clock: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2.500h6"/>'),
    lock: I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    userplus: I('<circle cx="10" cy="8" r="4"/><path d="M2.500 20c0-4 3.500-6 7.500-6M18 14v6M15 17h6"/>'),
    link: I('<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3a4.500 4.500 0 0 0-6.400-6.400l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/>'),
    phone:
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="#0a84ff"><path d="M6.600 10.800c1.400 2.800 3.800 5.100 6.600 6.600l2.200-2.200c.3-.3.700-.4 1-.2 1.100.4 2.300.6 3.600.6.600 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.600 21 3 13.400 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.300.2 2.500.6 3.600.1.300 0 .7-.2 1z"/></svg>',
    video: '<svg width="26" height="26" viewBox="0 0 24 24" fill="#0a84ff"><rect x="2" y="6" width="13" height="12" rx="3"/><path d="m16.500 10.500 5-3v9l-5-3z"/></svg>',
    search: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2.400" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/></svg>',
  };
  const CHEV = '<svg class="rchev" width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="#636366" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m1 1 6 6-6 6"/></svg>';
  const infoRow = (ic, bg, label, val, attr = '') => `<button class="info-row" ${attr}><span class="ic" style="background:${bg}">${ic}</span><span class="lb">${label}</span><span class="vl">${val}</span>${CHEV}</button>`;
  // Foto anggota grup: pakai `avatar` kalau diisi, kalau tidak otomatis pfpgroup/<nama-depan>.jpg (huruf kecil).
  // Contoh: 'Noah SI-25A' -> pfpgroup/noah.jpg. Kalau filenya tidak ada, otomatis jadi ikon orang.
  const memberAvatar = (m) =>
    m.avatar ||
    'pfpgroup/' +
      m.name
        .split(' ')[0]
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '') +
      '.jpg';
  const personEl = () => {
    const d = document.createElement('div');
    d.innerHTML = SVG_PERSON;
    return d.firstChild;
  };
  const avatarBig = (c, cls = '') => `<div class="info-ava ${cls}">${c.avatar ? `<img src="${c.avatar}" alt="" />` : c.isGroup ? SVG_GROUP : SVG_PERSON}</div>`;

  function openInfo(chatId = currentChatId) {
    const c = waChatsData.find((x) => x.id === chatId);
    if (!c) return;
    const n = c.messages.length;
    $('infoTitle').textContent = c.isGroup ? 'Info Grup' : 'Info Kontak';
    const sub = c.isGroup ? `Grup · ${(c.members || []).length} peserta` : c.phone || c.status || '';

    let h = `
      <div class="info-hero">${avatarBig(c)}<h2>${nameHTML(c)}</h2><p>${esc(sub)}</p></div>
      <div class="info-actions">
        <button>${ICONS.phone}<span>panggilan</span></button>
        <button>${ICONS.video}<span>video</span></button>
        <button>${ICONS.search}<span>cari</span></button>
      </div>`;

    if (c.isGroup) h += `<div class="info-card"><button class="info-row info-link">${c.description ? esc(c.description) : 'Tambah Deskripsi Grup'}</button></div>`;
    else h += `<div class="info-card pad"><small>Info</small><p>${esc(c.about || '')}</p></div>`;

    h += `
      <div class="info-card">
        ${infoRow(ICONS.media, '#0a84ff', 'Media, Tautan, dan Dok', 'Tidak Ada')}
        ${infoRow(ICONS.star, '#ffcc00', 'Pesan Berbintang', 'Tidak Ada')}
      </div>
      <div class="info-card">
        ${infoRow(ICONS.speaker, '#30d158', 'Bisukan', 'Tidak', 'data-mute')}
        ${infoRow(ICONS.flower, '#ff6ac1', 'Wallpaper &amp; Bunyi', '')}
        ${infoRow(ICONS.save, '#ffcc00', 'Simpan ke Rol Kamera', 'Default')}
      </div>
      <div class="info-card">
        ${infoRow(ICONS.clock, '#0a84ff', 'Pesan Sementara', 'Mati')}
        ${c.isGroup ? '' : infoRow(ICONS.lock, '#0a84ff', 'Kunci Chat', 'Mati')}
      </div>`;
    if (!c.isGroup) h += `<div class="info-card pad"><small>Enkripsi</small><p class="dim">Pesan dan panggilan dienkripsi secara end-to-end. Ketuk untuk mempelajari lebih lanjut.</p></div>`;

    if (c.isGroup) {
      const ms = c.members || [];
      h += `<div class="info-h">${ms.length} PESERTA</div><div class="info-card">
        <button class="info-row"><span class="ic round" style="background:#30d158">${ICONS.userplus}</span><span class="lb">Tambah Peserta</span></button>
        <button class="info-row"><span class="ic round" style="background:#30d158">${ICONS.link}</span><span class="lb">Undang ke Grup via Tautan</span></button>
        ${ms.map((m) => `<div class="info-row member"><span class="mava"><img src="${esc(memberAvatar(m))}" alt="" /></span><span class="mt"><b>${esc(m.name)}</b><small>${esc(m.about || '')}</small></span>${m.admin ? '<span class="adm">Admin Grup</span>' : ''}</div>`).join('')}
      </div>`;
    }
    h += c.isGroup
      ? `<div class="info-card"><button class="info-row danger">Keluar dari Grup</button><button class="info-row danger">Laporkan Grup</button></div>`
      : `<div class="info-card"><button class="info-row danger">Blokir ${esc(c.name)}</button><button class="info-row danger">Laporkan ${esc(c.name)}</button></div>`;

    infoScroll.innerHTML = h + '<div style="height:30px"></div>';
    // foto anggota yang filenya belum ada -> ganti ikon orang
    infoScroll.querySelectorAll('.mava img').forEach((img) => {
      const fallback = () => img.replaceWith(personEl());
      if (img.complete && img.naturalWidth === 0) fallback();
      else img.addEventListener('error', fallback, { once: true });
    });
    infoScroll.scrollTop = 0;
    infoSec.classList.add('show');
    infoSec.setAttribute('aria-hidden', 'false');
  }
  function closeInfo() {
    infoSec.classList.remove('show');
    infoSec.setAttribute('aria-hidden', 'true');
  }
  $('infoBack').addEventListener('click', closeInfo);
  infoScroll.addEventListener('click', (e) => {
    const mute = e.target.closest('[data-mute]');
    if (mute) {
      const v = mute.querySelector('.vl');
      v.textContent = v.textContent === 'Tidak' ? 'Selamanya' : 'Tidak';
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && infoSec.classList.contains('show')) {
        closeInfo();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  window.openInfo = openInfo;

  /* =========================================================================
     KEYBOARD iOS (tema gelap) + KOLOM KETIK
     - Ketuk kolom "Pesan" -> keyboard naik. Ketuk area chat -> turun.
     - Keyboard fisik (laptop) juga jalan: Enter = kirim, Esc = tutup keyboard.
     - Setiap pesan terkirim memicu event 'chat:send' (lihat paling bawah)
       supaya kamu bisa membuat balasan otomatis untuk ceritamu.
     ========================================================================= */
  const kb = $('kb'),
    kbKeys = $('kbKeys'),
    kbPop = $('kbPop'),
    kbSuggest = $('kbSuggest'),
    field = $('chatField'),
    cfText = $('cfText'),
    sendBtn = $('chatSend'),
    micBtn = $('chatMic'),
    chatBodyEl = $('chatBody'),
    plusBtn = $('chatPlus');

  // Pengaman: buang spasi/baris kosong tersembunyi di dalam kolom pesan (mis. akibat auto-format
  // editor). Kolom ini memakai white-space: pre-wrap sehingga spasi itu akan tampil sebagai baris kosong.
  [...field.childNodes].forEach((n) => n.nodeType === 3 && !n.textContent.trim() && n.remove());

  const KB_SPACE = 'spasi'; // iOS bahasa Indonesia; ganti 'space' kalau mau Inggris
  const KB_RETURN = 'kembali'; // ganti 'return' kalau mau Inggris

  const LAYOUT = {
    abc: [[...'qwertyuiop'], [...'asdfghjkl'], ['shift', ...'zxcvbnm', 'del']],
    num: [[...'1234567890'], ['@', '#', '£', '_', '&', '-', '+', '(', ')', '/'], ['sym', '*', '"', "'", ':', ';', '!', '?', 'del']],
    sym: [['~', '`', '|', '•', '√', 'π', '÷', '×', '¶', '∆'], ['€', '¢', '£', '¥', '^', '°', '=', '{', '}', '\\'], ['num', '%', '©', '®', '™', '✓', '[', ']', 'del']],
  };
  const ICON_SHIFT = (on, lock) =>
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="${on ? '#000' : 'none'}" stroke="${on ? '#000' : '#fff'}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2.500 3 12.500h5v5h8v-5h5z"/>${lock ? '<path d="M8 21h8"/>' : ''}</svg>`;
  const ICON_DEL =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M8.500 5H20a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 20 19H8.500L2.500 12z"/><path d="m11.500 9 5 6m0-6-5 6"/></svg>';

  /* --- hint samar di atas keyboard (diatur oleh bagian ALUR CERITA di bawah) --- */
  const hintEl = $('hint');
  let guide = null; // langkah naskah yang sedang menunggu diketik: { chat, text, snap }
  let hintShown = false;
  let scriptBusy = false; // true selama balasan otomatis berjalan

  let caret = 0; // posisi kursor di dalam draft (0 = paling depan)
  let draft = '',
    layer = 'abc',
    shift = 0, // 0 mati, 1 sekali, 2 caps lock (awal: mati, tanpa kapital otomatis)
    kbOn = false,
    lastShiftTap = 0,
    lastSpace = 0;

  function buildKeys() {
    kb.dataset.layer = layer;
    const rows = LAYOUT[layer].map((r, i) => {
      const keys = r
        .map((k, j) => {
          if (k === 'shift') return `<button class="kb-key fn wide ${shift ? 'lit' : ''}" data-k="shift">${ICON_SHIFT(shift, shift === 2)}</button>`;
          if (k === 'del') return `<button class="kb-key fn wide" data-k="del">${ICON_DEL}</button>`;
          if (k === 'num') return `<button class="kb-key fn wide" data-k="num">?123</button>`;
          if (k === 'sym') return `<button class="kb-key fn wide" data-k="sym">=\&lt;</button>`;
          const ch = layer === 'abc' && shift ? k.toUpperCase() : k;
          const alt = layer === 'abc' && i === 0 ? '1234567890'[j] : ''; // angka kecil di atas huruf (tahan untuk mengetik angka)
          return `<button class="kb-key" data-k="${esc(ch)}" data-pop="1"${alt ? ` data-alt="${alt}"` : ''}>${alt ? `<span class="alt">${alt}</span>` : ''}${esc(ch)}</button>`;
        })
        .join('');
      return `<div class="kb-row r${i}">${keys}</div>`;
    });
    rows.push(
      `<div class="kb-row r3">
        <button class="kb-key fn mode" data-k="${layer === 'abc' ? 'num' : 'abc'}">${layer === 'abc' ? '?123' : 'ABC'}</button>
        <button class="kb-key fn pun" data-k="," data-pop="1">,</button>
        <button class="kb-key space" data-k=" ">${KB_SPACE}</button>
        <button class="kb-key fn pun" data-k="." data-pop="1">.</button>
        <button class="kb-key fn ret" data-k="return">${KB_RETURN}</button>
      </div>`,
    );
    kbKeys.innerHTML = rows.join('');
  }

  /* --- kolom teks --- */
  function refreshField() {
    renderDraft();
    field.classList.toggle('has-text', draft.length > 0);
    const has = draft.trim().length > 0;
    sendBtn.hidden = !has;
    micBtn.hidden = has;
    keepCaretVisible();
    if (nativeIn.value !== draft) {
      nativeIn.value = draft;
      if (document.activeElement === nativeIn) nativeIn.setSelectionRange(caret, caret);
    } else if (document.activeElement === nativeIn && nativeIn.selectionStart !== caret) {
      nativeIn.setSelectionRange(caret, caret);
    }
    refreshSuggest();
    refreshHint();
    if (naming) $('ncSave').disabled = !has;
    if (picking) renderPicker();
  }

  /* --- kursor: tampilkan teks per huruf supaya posisi kursor bisa dipilih --- */
  function renderDraft() {
    if (caret > draft.length) caret = draft.length;
    const ranges = []; // bagian **batin** ditulis miring
    draft.replace(/\*\*[\s\S]+?\*\*/g, (m, i) => (ranges.push([i, i + m.length]), m));
    let html = '';
    for (let i = 0; i <= draft.length; i++) {
      if (i === caret) html += '<span class="caret"></span>';
      if (i === draft.length) break;
      const it = ranges.some(([a, b]) => i >= a && i < b);
      html += `<span class="c${it ? ' bl' : ''}" data-i="${i}">${esc(draft[i])}</span>`;
    }
    cfText.innerHTML = html;
  }
  function keepCaretVisible() {
    const c = cfText.querySelector('.caret');
    const cr = c && c.getBoundingClientRect();
    if (!cr || !cr.height) {
      field.scrollTop = field.scrollHeight;
      return;
    }
    const fr = field.getBoundingClientRect();
    if (cr.top < fr.top) field.scrollTop -= fr.top - cr.top;
    else if (cr.bottom > fr.bottom) field.scrollTop += cr.bottom - fr.bottom;
  }
  // Cari posisi kursor terdekat dari titik sentuh (x, y)
  function caretFromPoint(x, y) {
    let best = null,
      bd = Infinity;
    for (const sp of cfText.querySelectorAll('.c')) {
      const r = sp.getBoundingClientRect();
      const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      const d = dy * 1000 + dx; // utamakan baris yang sama
      if (d < bd) ((bd = d), (best = sp));
    }
    if (!best) return 0;
    const r = best.getBoundingClientRect();
    return +best.dataset.i + (x > r.left + r.width / 2 ? 1 : 0);
  }
  function moveCaret(pos) {
    pos = Math.max(0, Math.min(draft.length, pos));
    if (pos === caret) return;
    caret = pos;
    autoCap();
    refreshField();
    buildKeysIfLabelsStale();
  }
  // Ketuk / geser jari di kolom teks untuk memindah kursor
  let caretDrag = false;
  field.addEventListener('pointerdown', (e) => {
    if (!draft || AU.locked) return;
    caretDrag = true;
    moveCaret(caretFromPoint(e.clientX, e.clientY));
  });
  window.addEventListener('pointermove', (e) => {
    if (caretDrag) moveCaret(caretFromPoint(e.clientX, e.clientY));
  });
  ['pointerup', 'pointercancel'].forEach((t) => window.addEventListener(t, () => (caretDrag = false)));

  /* Hint samar: tampil bila ada langkah naskah untuk chat yang sedang dibuka.
     Huruf yang sudah benar diketik jadi lebih terang. Tanda ** tidak ditampilkan. */
  function refreshHint() {
    const typedOn = !!guide && !guide.quiet && currentChatId === guide.chat;
    // langkah aksi (kirim kontak): hint info + klip berdenyut
    const infoOn = !guide && !!actStep && currentChatId === actStep.chat && !picking && !sending && !attOpen && !naming;
    const on = typedOn || infoOn;
    if (typedOn) {
      const full = guide.text.replace(/\*\*/g, '');
      const low = full.toLowerCase();
      const typed = draft.replace(/\*\*/g, '').toLowerCase();
      let n = 0;
      while (n < typed.length && n < low.length && typed[n] === low[n]) n++;
      hintEl.classList.toggle('th', isThought(guide.text));
      hintEl.innerHTML = `<span class="hint-lb">Ketik:</span> <b>${esc(full.slice(0, n))}</b>${esc(full.slice(n))}`;
    } else if (infoOn) {
      hintEl.classList.remove('th');
      hintEl.innerHTML = `<span class="hint-lb">Langkah:</span> ${esc(actStep.hint || '')}`;
    }
    plusBtn.classList.toggle('pulse', infoOn);
    if (on !== hintShown) {
      hintShown = on;
      hintEl.classList.toggle('on', on);
      hintEl.setAttribute('aria-hidden', on ? 'false' : 'true');
      stickBottom(450); // tinggi area chat berubah -> tetap tempel ke pesan terbawah
    }
  }

  function autoCap() {
    return; // kapital otomatis DIMATIKAN: huruf tetap kecil kecuali shift ditekan manual
    if (shift === 2) return;
    const before = draft.slice(0, caret);
    const want = before === '' || /(^|[.!?]\s+|\n)$/.test(before) ? 1 : 0;
    if (layer === 'abc' && want !== shift) {
      shift = want;
      buildKeys();
    } else shift = want;
  }

  function insertText(c) {
    draft = draft.slice(0, caret) + c + draft.slice(caret);
    caret += c.length;
    // setelah mengetik satu huruf kapital, shift kembali mati
    if (shift === 1 && /\S/.test(c)) shift = 0;
    autoCap();
    // dari layer angka, setelah spasi iOS kembali ke huruf
    if (c === ' ' && layer !== 'abc') {
      layer = 'abc';
      buildKeys();
    }
    if (layer === 'abc' && !kbKeys.querySelector('.kb-key')) buildKeys();
    refreshField();
    buildKeysIfLabelsStale();
  }
  function buildKeysIfLabelsStale() {
    const first = kbKeys.querySelector('.kb-key[data-pop]');
    if (layer === 'abc' && first && (first.dataset.k === first.dataset.k.toUpperCase()) !== !!shift) buildKeys();
  }

  function delChar() {
    if (!draft || caret === 0) return;
    const before = [...draft.slice(0, caret)].slice(0, -1).join('');
    draft = before + draft.slice(caret);
    caret = before.length;
    autoCap();
    refreshField();
    buildKeysIfLabelsStale();
  }

  function typeSpace() {
    const now = performance.now();
    // spasi dua kali = titik + spasi (seperti iOS)
    const pre = draft.slice(0, caret);
    if (now - lastSpace < 500 && /[^\s.!?,]\s$/.test(pre)) {
      draft = pre.slice(0, -1) + '. ' + draft.slice(caret);
      caret += 1;
      lastSpace = 0;
      autoCap();
      refreshField();
      buildKeysIfLabelsStale();
      return;
    }
    lastSpace = now;
    insertText(' ');
  }

  function pressKey(k) {
    keyClick(); // satu bunyi per tombol: berlaku untuk ketikan manual, otomatis, dan keyboard fisik
    if (k === 'del') return delChar();
    if (k === 'shift') {
      const now = performance.now();
      shift = now - lastShiftTap < 350 ? 2 : shift ? 0 : 1;
      lastShiftTap = now;
      return buildKeys();
    }
    if (k === 'num' || k === 'sym' || k === 'abc') {
      layer = k;
      return buildKeys();
    }
    if (k === 'return') return naming ? saveContact() : insertText('\n');
    if (k === ' ') return typeSpace();
    insertText(k);
  }

  /* --- saran kata (QuickType) --- */
  const WORDS =
    'aku kamu iya tidak nggak oke udah belum kok ya sih dong banget pulang sekarang nanti jangan telat kangen sayang makasih maaf tunggu sebentar dimana kenapa gimana siapa kapan mau bisa lagi sama dengan yang ini itu apa aja deh hati-hati sampai rumah malam pagi siang sore tolong bantu cepat lama kemarin besok hari ini sudah masih lagi siap-siap'.split(
      ' ',
    );
  function refreshSuggest() {
    const m = draft.slice(0, caret).match(/([\p{L}'-]+)$/u);
    const cur = m ? m[1] : '';
    let list;
    if (cur) {
      const lc = cur.toLowerCase();
      const hits = WORDS.filter((w) => w.startsWith(lc) && w !== lc).slice(0, 2);
      list = [`"${cur}"`, hits[0] || '', hits[1] || ''];
    } else list = draft.slice(0, caret) ? ['aku', 'kamu', 'ya'] : ['aku', 'iya', 'oke'];
    [...kbSuggest.children].forEach((b, i) => {
      b.textContent = list[i] || '';
      b.dataset.w = i === 0 && cur ? '' : list[i] || '';
    });
  }
  kbSuggest.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (AU.locked) return;
    const b = e.target.closest('button');
    if (!b || !b.dataset.w) return;
    const m = draft.slice(0, caret).match(/([\p{L}'-]+)$/u);
    let w = b.dataset.w;
    if (m) {
      if (m[1][0] === m[1][0].toUpperCase() && m[1][0] !== m[1][0].toLowerCase()) w = w[0].toUpperCase() + w.slice(1);
      draft = draft.slice(0, caret - m[1].length) + draft.slice(caret);
      caret -= m[1].length;
    }
    draft = draft.slice(0, caret) + w + ' ' + draft.slice(caret);
    caret += w.length + 1;
    lastSpace = performance.now();
    autoCap();
    refreshField();
    buildKeysIfLabelsStale();
  });

  /* --- sentuhan pada tombol (mengetik saat jari menyentuh, seperti iOS) --- */
  let holdT = null,
    holdI = null,
    downEl = null;
  function showPop(el) {
    if (!el.dataset.pop) return;
    const kr = kb.getBoundingClientRect(),
      r = el.getBoundingClientRect();
    kbPop.textContent = el.dataset.k;
    const w = 56;
    const left = Math.min(Math.max(r.left - kr.left + r.width / 2 - w / 2, 2), kr.width - w - 2);
    kbPop.style.left = left + 'px';
    kbPop.style.top = r.top - kr.top - 64 + 8 + 'px';
    kbPop.classList.add('on');
  }
  function endTouch() {
    clearTimeout(holdT);
    clearInterval(holdI);
    holdT = holdI = null;
    kbPop.classList.remove('on');
    if (downEl) downEl.classList.remove('down');
    downEl = null;
  }
  kbKeys.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.kb-key');
    if (!el) return;
    e.preventDefault();
    if (AU.locked) return; // keyboard mengetik sendiri, sentuhan pembaca diabaikan
    endTouch();
    downEl = el;
    el.classList.add('down');
    showPop(el);
    const k = el.dataset.k;
    if (el.dataset.alt) {
      // huruf dengan angka kecil: ketuk = huruf, tahan = angka
      altFired = false;
      holdT = setTimeout(() => {
        altFired = true;
        kbPop.textContent = el.dataset.alt;
        pressKey(el.dataset.alt);
      }, 380);
    } else pressKey(k);
    if (k === 'del') {
      holdT = setTimeout(
        () =>
          (holdI = setInterval(() => {
            keyClick();
            delChar();
          }, 65)),
        450,
      );
    }
  });
  let altFired = false;
  ['pointerup', 'pointercancel'].forEach((t) =>
    window.addEventListener(t, (ev) => {
      if (!downEl) return;
      if (downEl.dataset.alt && !altFired && ev.type === 'pointerup') {
        clearTimeout(holdT);
        pressKey(downEl.dataset.k);
      }
      setTimeout(endTouch, 60);
    }),
  );
  kbKeys.addEventListener('pointerleave', () => setTimeout(endTouch, 60));

  /* --- buka / tutup keyboard --- */
  let stickRAF = null;
  function stickBottom(ms = 520) {
    const t0 = performance.now();
    cancelAnimationFrame(stickRAF);
    (function loop() {
      chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
      if (performance.now() - t0 < ms) stickRAF = requestAnimationFrame(loop);
    })();
  }
  /* Keyboard bawaan HP (layar sentuh). Keyboard iOS buatan tetap dipakai di laptop
     dan saat pengetikan otomatis (supaya tombolnya tampak ditekan sendiri). */
  const NATIVE = false; // keyboard HP dimatikan: selalu pakai keyboard iOS buatan (navbar tetap di bawah keyboard)
  const nativeIn = $('nativeIn');
  let kbNative = false;
  function focusNative() {
    try {
      nativeIn.focus({ preventScroll: true });
      nativeIn.setSelectionRange(caret, caret);
    } catch (_) {}
  }
  nativeIn.addEventListener('input', () => {
    if (AU.locked) {
      nativeIn.value = draft;
      return;
    }
    keyClick();
    draft = nativeIn.value;
    caret = nativeIn.selectionStart ?? draft.length;
    refreshField();
  });
  nativeIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && naming) {
      e.preventDefault();
      saveContact();
    }
  });
  nativeIn.addEventListener('blur', () => {
    setTimeout(() => {
      if (kbOn && kbNative && document.activeElement !== nativeIn) closeKb();
    }, 250);
  });
  // cegah fokus lepas saat kolom ketik disentuh, lalu fokuskan lagi setelah klik
  ['chatInput', 'cpSlot', 'ncSlot'].forEach((id) => {
    $(id).addEventListener('mousedown', (e) => {
      if (kbNative && kbOn && !e.target.closest('.chat-plus')) e.preventDefault();
    });
    $(id).addEventListener('click', (e) => {
      if (kbOn && kbNative && !AU.locked && !e.target.closest('.chat-plus, .chat-send')) focusNative();
    });
  });

  function openKb() {
    const nat = NATIVE && !autoRunning && !AU.locked;
    if (kbOn && kbNative !== nat) closeKb();
    if (!kbOn) {
      kbOn = true;
      kbNative = nat;
      phone.classList.toggle('native-kb', nat);
      buildKeys();
      refreshField();
      if (!nat) {
        kb.style.marginBottom = '0px';
        kb.setAttribute('aria-hidden', 'false');
      }
      chatSec.classList.add('typing');
    }
    field.classList.add('focus');
    if (kbNative) focusNative();
    stickBottom();
  }
  function closeKb() {
    if (!kbOn) return;
    kbOn = false;
    if (kbNative) nativeIn.blur();
    kbNative = false;
    endTouch();
    kb.style.marginBottom = -kb.offsetHeight + 'px';
    kb.setAttribute('aria-hidden', 'true');
    chatSec.classList.remove('typing');
    field.classList.remove('focus');
    stickBottom(300);
  }
  function resetComposer() {
    draft = '';
    caret = 0;
    shift = 0;
    layer = 'abc';
    if (kbOn) buildKeys();
    refreshField();
  }

  $('chatInput').addEventListener('pointerdown', (e) => {
    if (AU.locked) return;
    if (e.target.closest('.chat-send')) return;
    if (e.target.closest('.chat-field') || e.target.closest('.chat-input')) {
      if (!e.target.closest('.chat-plus')) openKb();
    }
  });
  chatBodyEl.addEventListener('click', (e) => {
    const bt = e.target.closest('.msg-btn');
    if (bt) window.dispatchEvent(new CustomEvent('chat:button', { detail: { chatId: currentChatId, label: bt.dataset.btn } }));
    const voB = e.target.closest('.msg.vomsg');
    if (voB && !voB.classList.contains('opened')) return openViewOnce(voB.dataset.mid);
    if (!AU.locked) closeKb();
  });
  $('chat')
    .querySelector('.chat-head')
    .addEventListener('click', (e) => {
      if (e.target.closest('.chat-back')) return;
      if (AU.locked) return;
      closeKb();
      if (e.target.closest('.chat-ava, .chat-who')) openInfo();
    });

  /* --- kirim pesan --- */
  function sendMessage() {
    if (naming) return saveContact(); // form Kontak Baru terbuka: Enter = Simpan
    if (picking || sending) return; // layar pilih kontak: kolom ketik dipakai untuk mencari
    if (scriptBusy) return; // tunggu balasan otomatis selesai dulu
    let text = draft.trim();
    if (!text || !currentChatId) return;
    const chatObj = waChatsData.find((c) => c.id === currentChatId);
    if (!chatObj || chatObj.readonly) return;
    if (actStep && actStep.chat === currentChatId) return; // sedang menunggu pembaca mengirim kontak lewat klip

    // Ada langkah naskah untuk chat ini? Kalau ya, pesan dirapikan sesuai naskah (SNAP_TO_HINT).
    const step = guide && guide.chat === currentChatId ? guide : null;
    if (step && step.snap) text = step.text;

    const t = clockHM();
    const thought = isThought(text); // pesan **batin** tidak pakai centang
    const m = { id: 'm' + ++msgSeq, sender: 'Me', text, time: t, type: 'out', status: thought ? undefined : 'sent' };
    chatObj.messages.push(m);
    chatObj.time = t;
    chatBodyEl.insertAdjacentHTML('beforeend', msgHTML(chatObj, m));
    AU.play('sounds/send.mp3'); // suara kirim pesan
    if (!thought) {
      // step.tick: 'sent' = tetap centang 1 (mis. diblokir), 'delivered' = berhenti di centang 2 abu-abu,
      // kosong = berlanjut sampai centang biru.
      const stop = step && step.tick;
      const tk = tickTimes(chatObj, step);
      if (stop !== 'sent') setTimeout(() => setStatus(m, 'delivered'), tk.delivered);
      if (!stop && chatObj.autoRead !== false) setTimeout(() => setStatus(m, 'read'), tk.read);
    }

    draft = '';
    caret = 0;
    shift = 0;
    layer = 'abc';
    if (kbOn) buildKeys();
    refreshField();
    chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
    renderChatList();
    window.dispatchEvent(new CustomEvent('chat:send', { detail: { chatId: currentChatId, text } }));
    if (step) finishStep(); // lanjut ke balasan otomatis + langkah berikutnya
  }
  sendBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (AU.locked) return;
    sendMessage();
  });

  /* --- keyboard fisik (laptop) --- */
  window.addEventListener(
    'keydown',
    (e) => {
      if (AU.locked && kbOn && e.key !== 'F5' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); // ketikan keyboard fisik juga diabaikan
        e.stopImmediatePropagation();
        return;
      }
      if (!kbOn || kbNative || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        closeKb();
        e.stopImmediatePropagation();
        return;
      }
      let ok = true;
      if (e.key === 'Backspace') {
        keyClick();
        delChar();
      } else if (e.key === 'Enter') {
        keyClick();
        e.shiftKey ? insertText('\n') : sendMessage();
      } else if (e.key === ' ') {
        keyClick();
        typeSpace();
      } else if (e.key.length === 1) {
        keyClick();
        insertText(e.key);
      } else if (e.key === 'ArrowLeft') moveCaret(caret - 1);
      else if (e.key === 'ArrowRight') moveCaret(caret + 1);
      else if (e.key === 'Home') moveCaret(0);
      else if (e.key === 'End') moveCaret(draft.length);
      else ok = e.key.startsWith('Arrow');
      if (ok) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  // Tinggi keyboard disembunyikan di bawah layar saat awal
  buildKeys();
  refreshField();
  kb.style.marginBottom = -kb.offsetHeight + 'px';

  /* =========================================================================
     KONTAK ASING: bar "Blokir / Tambah ke Kontak" + form "Kontak Baru"
     Aktif untuk chat yang punya  unknown: true  (lihat data 'davian').
     Alur: ketuk Tambah ke Kontak -> form + keyboard muncul, hint "Ketik: <contactName>"
           -> Simpan -> nama & foto berubah jadi contactName / contactAvatar.
     Event untuk cerita:  'contact:saved' {chatId, name}  dan  'contact:block' {chatId}
     ========================================================================= */
  const ncSlot = $('ncSlot'),
    cfPh = $('cfPh');
  function openNaming() {
    const c = chatById(currentChatId);
    if (!c || !c.unknown || naming) return;
    naming = true;
    resetComposer();
    $('ncAva').innerHTML = c.avatar ? `<img src=\"${c.avatar}\" alt=\"\" />` : SVG_PERSON;
    $('ncPhone').textContent = c.phone || c.name;
    cfPh.textContent = 'Nama';
    ncSlot.appendChild(field); // kolom ketik yang sama dipindah ke form, jadi keyboard & hint ikut jalan
    chatSec.classList.add('naming');
    guide = { chat: c.id, text: c.contactName || '', snap: true };
    refreshField();
    setTimeout(openKb, 280); // keyboard naik setelah form selesai muncul
  }
  function closeNaming() {
    if (!naming) return;
    naming = false;
    closeKb();
    $('chatInput').insertBefore(field, sendBtn); // kembalikan kolom ketik ke posisi semula
    cfPh.textContent = 'Pesan';
    resetComposer();
    chatSec.classList.remove('naming');
    armStep(); // hint naskah normal kembali
  }
  function saveContact() {
    if (!naming || !draft.trim()) return;
    const c = chatById(currentChatId);
    const name = SNAP_TO_HINT && c.contactName ? c.contactName : draft.trim();
    closeNaming();
    c.name = name;
    if (c.contactAvatar) c.avatar = c.contactAvatar;
    c.unknown = false;
    openSpecificChat(c.id); // segarkan header, foto, dan daftar chat
    window.dispatchEvent(new CustomEvent('contact:saved', { detail: { chatId: c.id, name } }));
  }
  $('cuAdd').addEventListener('click', openNaming);
  $('cuBlock').addEventListener('click', () => window.dispatchEvent(new CustomEvent('contact:block', { detail: { chatId: currentChatId } })));
  $('ncCancel').addEventListener('click', closeNaming);
  $('ncSave').addEventListener('click', saveContact);
  ncSlot.addEventListener('pointerdown', () => openKb());

  /* =========================================================================
     LAMPIRAN (klip) -> KONTAK -> pilih kontak -> panah -> kirim
     Aktif hanya saat ada langkah STORY berjenis  action: 'sendContact'  (lihat STORY).
     Kontak yang bisa dipilih: besti, my boo, kontak yang sudah disimpan, dan anggota grup.
     Hanya kontak target langkah (contact: 'davian') yang bisa dipilih; yang lain bergetar.
     ========================================================================= */
  const att = $('att'),
    cp = $('cp'),
    cs = $('cs'),
    cpSlot = $('cpSlot'),
    cpList = $('cpList'),
    cpChips = $('cpChips'),
    cpNext = $('cpNext'),
    cpClear = $('cpClear'),
    attContact = $('attContact');
  let pickSel = null; // kontak yang sedang dicentang { chatId, name, avatar, phone }

  function openAtt() {
    const c = chatById(currentChatId);
    if (!c || c.readonly || c.unknown || naming || picking || attOpen) return;
    closeKb();
    attOpen = true;
    chatSec.classList.add('att-open');
    att.setAttribute('aria-hidden', 'false');
    attContact.classList.toggle('pulse', !!actStep && actStep.chat === currentChatId);
    refreshHint();
  }
  function closeAtt() {
    if (!attOpen) return;
    attOpen = false;
    chatSec.classList.remove('att-open');
    att.setAttribute('aria-hidden', 'true');
    refreshHint();
  }
  plusBtn.addEventListener('click', () => !AU.locked && (attOpen ? closeAtt() : openAtt()));
  $('attDim').addEventListener('click', closeAtt);
  attContact.addEventListener('click', () => {
    if (actStep && actStep.action === 'sendContact' && actStep.chat === currentChatId) openPicker();
  });

  function contactList() {
    const list = [];
    ['besti', 'myboo', 'davian'].forEach((id) => {
      const c = chatById(id);
      if (c && !c.unknown) list.push({ chatId: id, name: c.name, avatar: c.avatar, phone: c.phone || '' });
    });
    ((waExtra.grupnodos && waExtra.grupnodos.members) || []).forEach((mb) => {
      if (mb.name !== 'Kamu') list.push({ chatId: '', name: mb.name, avatar: memberAvatar(mb), phone: '' });
    });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }
  function renderPicker() {
    const q = draft.trim().toLowerCase();
    const items = contactList().filter((x) => !q || x.name.toLowerCase().includes(q));
    cpList.innerHTML =
      `<div class="cp-h">${items.length ? 'Kontak di WhatsApp' : 'Tidak ada hasil'}</div>` +
      items
        .map(
          (x) =>
            `<button class="cp-row${pickSel && x.chatId && pickSel.chatId === x.chatId ? ' sel' : ''}" data-cid="${esc(x.chatId)}"><span class="cp-ava">${avaInner(x.avatar)}</span><span>${esc(x.name)}</span><i class="cp-ck">✓</i></button>`,
        )
        .join('');
    cpClear.hidden = !draft;
  }
  function renderChips() {
    cpChips.classList.toggle('on', !!pickSel);
    cpChips.innerHTML = pickSel ? `<div class="cp-chip"><span class="cp-ava">${avaInner(pickSel.avatar)}</span><button id="cpUnsel" aria-label="Batal pilih">×</button><span>${esc(pickSel.name)}</span></div>` : '';
    cpNext.hidden = !pickSel;
    cpNext.classList.toggle('pulse', !!pickSel);
  }
  function searchGuide() {
    guide = { chat: currentChatId, text: (actStep && actStep.search) || '', snap: false };
  }
  function openPicker() {
    closeAtt();
    picking = true;
    pickSel = null;
    resetComposer();
    cfPh.textContent = 'Cari…';
    cpSlot.appendChild(field); // kolom ketik yang sama dipindah ke kolom cari, jadi keyboard & hint ikut jalan
    chatSec.classList.add('picking');
    searchGuide();
    renderChips();
    refreshField(); // sekaligus menggambar daftar kontak
    setTimeout(openKb, 300);
  }
  function leavePicker() {
    if (!picking && !sending) return;
    picking = false;
    sending = false;
    pickSel = null;
    guide = null;
    closeKb();
    $('chatInput').insertBefore(field, sendBtn); // kembalikan kolom ketik ke posisi semula
    cfPh.textContent = 'Pesan';
    resetComposer();
    chatSec.classList.remove('picking', 'sending');
    cs.setAttribute('aria-hidden', 'true');
  }
  function closePicker() {
    if (!picking && !sending) return;
    leavePicker();
    armStep(); // hint naskah normal kembali
  }
  cpList.addEventListener('click', (e) => {
    const row = e.target.closest('.cp-row');
    if (!row) return;
    const cid = row.dataset.cid;
    if (!cid || !actStep || cid !== actStep.contact) {
      row.classList.remove('no');
      void row.offsetWidth;
      row.classList.add('no'); // bukan kontak yang dicari: bergetar saja
      return;
    }
    const c = chatById(cid);
    pickSel = { chatId: cid, name: c.name, avatar: c.avatar, phone: c.phone || '' };
    closeKb();
    guide = null; // hint "Ketik:" selesai
    resetComposer(); // kolom cari dikosongkan (seperti WhatsApp), daftar kembali penuh
    renderChips();
  });
  cpChips.addEventListener('click', (e) => {
    if (!e.target.closest('#cpUnsel')) return;
    pickSel = null;
    searchGuide();
    renderChips();
    renderPicker();
    refreshHint();
  });
  cpSlot.addEventListener('pointerdown', () => openKb());
  cpClear.addEventListener('click', () => resetComposer());
  $('cpBack').addEventListener('click', closePicker);
  cpNext.addEventListener('click', () => {
    if (!pickSel) return;
    sending = true;
    closeKb();
    $('csAva').innerHTML = avaInner(pickSel.avatar);
    $('csName').textContent = pickSel.name;
    $('csPhone').textContent = pickSel.phone;
    chatSec.classList.add('sending');
    cs.setAttribute('aria-hidden', 'false');
  });
  $('csBack').addEventListener('click', () => {
    sending = false;
    chatSec.classList.remove('sending');
    cs.setAttribute('aria-hidden', 'true');
  });
  $('csSend').addEventListener('click', () => {
    if (!sending || !pickSel || scriptBusy) return;
    const k = pickSel;
    const step = actStep && actStep.chat === currentChatId ? actStep : null;
    actStep = null; // jangan munculkan hint info lagi
    leavePicker();
    const chatObj = chatById(currentChatId);
    const t = clockHM();
    const m = { id: 'm' + ++msgSeq, sender: 'Me', text: '👤 ' + k.name, time: t, type: 'out', status: 'sent', contact: { name: k.name, avatar: k.avatar, phone: k.phone } };
    chatObj.messages.push(m);
    chatObj.time = t;
    chatBodyEl.insertAdjacentHTML('beforeend', msgHTML(chatObj, m));
    chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
    // centang cepat: kontak langsung dibaca lawan bicara
    const tkc = tickTimes(chatObj, true);
    setTimeout(() => setStatus(m, 'delivered'), tkc.delivered);
    if (chatObj.autoRead !== false) setTimeout(() => setStatus(m, 'read'), tkc.read);
    renderChatList();
    window.dispatchEvent(new CustomEvent('chat:send', { detail: { chatId: chatObj.id, text: m.text, contact: k.chatId } }));
    if (step) finishStep();
  });

  /* =========================================================================
     FOTO SEKALI LIHAT
     Pesan dengan  viewOnce: { src: 'path/foto.jpg' }  tampil sebagai bubble "Foto".
     Diketuk -> foto layar penuh. Ditutup -> bubble jadi "Dibuka" (tidak bisa dibuka lagi)
     dan event 'viewonce:closed' {chatId} dikirim (dipakai STORY dengan  on: 'viewonce:closed').
     ========================================================================= */
  const voSec = $('vo'),
    voImg = $('voImg');
  let voCur = null; // { chatId, m }
  voImg.addEventListener('error', () => voSec.classList.add('miss'));
  voImg.addEventListener('load', () => voSec.classList.remove('miss'));
  function openViewOnce(mid) {
    const c = chatById(currentChatId);
    const m = c && c.messages.find((x) => x.id === mid);
    if (!m || !m.viewOnce || m.viewOnce.opened) return;
    closeKb();
    voCur = { chatId: c.id, m };
    $('voWho').textContent = c.name;
    $('voPath').textContent = m.viewOnce.src;
    voSec.classList.remove('miss');
    voImg.src = m.viewOnce.src;
    voSec.classList.add('show');
    voSec.setAttribute('aria-hidden', 'false');
  }
  function closeViewOnce() {
    if (!voCur) return;
    const { chatId, m } = voCur;
    voCur = null;
    m.viewOnce.opened = true; // sekali lihat: tidak bisa dibuka lagi
    voSec.classList.remove('show');
    voSec.setAttribute('aria-hidden', 'true');
    const el = document.querySelector(`[data-mid="${m.id}"]`);
    if (el) {
      el.classList.add('opened');
      const lb = el.querySelector('.vo-lb');
      if (lb) lb.textContent = 'Dibuka';
    }
    window.dispatchEvent(new CustomEvent('viewonce:closed', { detail: { chatId } }));
  }
  $('voClose').addEventListener('click', closeViewOnce);
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && voCur) {
        closeViewOnce();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  /* =========================================================================
     LAYAR MATI + MONOLOG
     screenOffScene(teks): keluar dari WhatsApp -> layar hitam -> teks diketik pelan
     -> "ketuk layar dimana saja untuk melanjutkan" -> ketuk -> layar menyala lagi.
     Ketuk saat teks masih diketik = langsung tampil penuh.
     ========================================================================= */
  const blackout = $('blackout'),
    boText = $('boText'),
    boHint = $('boHint');
  let boPhase = '',
    boSkip = null,
    boGo = null;
  blackout.addEventListener('pointerup', () => {
    if (boPhase === 'typing' && boSkip) boSkip();
    else if (boPhase === 'wait' && boGo) boGo();
  });
  function typeMonologue(text) {
    return new Promise((resolve) => {
      let i = 0,
        done = false,
        timer;
      boText.classList.add('typing');
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        boText.textContent = text;
        boText.classList.remove('typing');
        boSkip = null;
        resolve();
      };
      boSkip = finish;
      const step = () => {
        if (done) return;
        i++;
        boText.textContent = text.slice(0, i);
        if (text[i - 1] !== ' ') keyClick(); // satu bunyi per huruf
        if (i >= text.length) return finish();
        const ch = text[i - 1];
        timer = setTimeout(step, /[.?!]/.test(ch) ? 280 : ch === ',' ? 150 : 36);
      };
      step();
    });
  }
  async function screenOffScene(text, opts = {}) {
    // 1) keluar dari chat & aplikasi WhatsApp, kembali ke beranda
    closeKb();
    closeViewOnce();
    closeChatRoomCustom();
    closeWa();
    hideBanner('up');
    currentChatId = null;
    await wait(1000);
    // 2) layar mati (memudar jadi hitam)
    boText.textContent = '';
    boText.classList.toggle('center', !!opts.center); // true = teks di tengah (kartu waktu)
    boHint.textContent = opts.hint || 'ketuk layar dimana saja untuk melanjutkan';
    boHint.classList.remove('on');
    blackout.classList.add('show');
    blackout.setAttribute('aria-hidden', 'false');
    await wait(1700);
    // 3) monolog diketik
    boPhase = 'typing';
    await typeMonologue(text);
    await wait(600);
    boHint.classList.add('on');
    boPhase = 'wait';
    await new Promise((r) => (boGo = r));
    boPhase = '';
    boGo = null;
    boHint.classList.remove('on');
    if (opts.final) return; // layar tetap hitam (kartu penutup akan menimpanya)
    // 4) layar menyala lagi
    if (opts.beforeWake) opts.beforeWake(); // mis. langsung membuka chat sebelum layar menyala
    blackout.classList.remove('show');
    blackout.setAttribute('aria-hidden', 'true');
    await wait(1200);
  }
  // Setel jam cerita ke 'HH:MM' (lompat maju)
  function setClockTo(hm) {
    const [h, m] = hm.split(':').map(Number);
    const [ch, cm] = clockHM().split(':').map(Number);
    skipTime((((h * 60 + m - (ch * 60 + cm)) % 1440) + 1440) % 1440);
  }

  /* =========================================================================
     PANGGILAN MASUK + REKAMAN SUARA
     startRinging(): ponsel berdering (banner + nada dering berulang).
     Telepon diangkat otomatis oleh naskah (autoAnswer), pembaca tidak perlu menekan apa pun.
     callScene(): layar panggilan, memutar rekaman user lalu rekaman unknown, unknown menutup telepon.
     ---- FILE REKAMAN: taruh di folder  rekaman/  tanpa perlu mengubah kode ----
       rekaman/rekamanusr1.<ekstensi>   suara user
       rekaman/rekamanunkwn1.<ekstensi> suara unknown
     Ekstensi yang dicoba otomatis: mp3, m4a, wav, ogg, mpeg, aac, opus.
     Kalau filenya belum ada, isi ucapan ditampilkan sebagai teks supaya alur tetap jalan.
     ========================================================================= */
  const CALL_NUMBER = '+62 852-7536-9879';
  const CALL_RING = 'sounds/ringtone.mpeg';
  const CALL_CLIPS = { user: 'rekaman/rekamanusr1', unknown: 'rekaman/rekamanunkwn1' }; // tanpa ekstensi
  const CLIP_EXT = ['mp3', 'm4a', 'wav', 'ogg', 'mpeg', 'aac', 'opus'];
  const CALL_TEXT = { user: 'halo? i-ini siapa ya?', unknown: 'kamu cantik banget hari ini, Sera' }; // teks cadangan
  const callBn = $('callBn'),
    callSec = $('call'),
    callCap = $('callCap'),
    callSt = $('callSt'),
    callAcc = $('callAcc'),
    callDec = $('callDec'),
    callEnd = $('callEnd');
  const ringAudio = new Audio(CALL_RING);
  ringAudio.loop = true;
  ringAudio.preload = 'auto';
  const callAudio = new Audio(); // satu elemen dipakai untuk kedua rekaman
  // Suara ending (file: sounds/ending.mp3). Diputar sekali bersamaan dengan video ending, hanya kalau pemain memakai earphone.
  const endingAudio = new Audio('sounds/ending.mp3');
  endingAudio.loop = false;
  endingAudio.preload = 'auto';
  const FADE_OUT_SEC = 10; // fade-out di 10 detik terakhir
  endingAudio.addEventListener('timeupdate', () => {
    const left = endingAudio.duration - endingAudio.currentTime;
    if (isFinite(left) && left < FADE_OUT_SEC) endingAudio.volume = Math.max(0, Math.min(1, AU.volume) * (left / FADE_OUT_SEC));
  });
  endingAudio.addEventListener('ended', () => $('ecReplay').classList.add('on')); // tombol "Ulangi" muncul setelah suara selesai
  $('ecReplay').addEventListener('click', () => location.reload());
  function playEndingSound() {
    if (!AU.sound || AU.volume <= 0) {
      setTimeout(() => $('ecReplay').classList.add('on'), 6000); // tanpa suara: tombol muncul setelah video
      return;
    }
    endingAudio.currentTime = 0;
    endingAudio.volume = Math.min(1, AU.volume);
    const p = endingAudio.play();
    if (p && p.catch) p.catch(() => {});
  }

  // Suara ketikan (loop selama keyboard otomatis / monolog mengetik) dan detak jantung (sebelum telepon masuk)
  function makeLoop(src) {
    const a = new Audio(src);
    a.loop = true;
    a.preload = 'auto';
    let fade;
    return {
      el: a,
      start(gain = 1) {
        if (!AU.sound || AU.volume <= 0) return;
        clearInterval(fade);
        a.volume = Math.min(1, AU.volume * gain);
        if (a.paused) a.currentTime = 0;
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      },
      stop(fadeMs = 0) {
        clearInterval(fade);
        if (!fadeMs || a.paused) return a.pause();
        const v0 = a.volume;
        let n = 0;
        fade = setInterval(() => {
          n++;
          a.volume = Math.max(0, v0 * (1 - (n * 50) / fadeMs));
          if (n * 50 >= fadeMs) {
            clearInterval(fade);
            a.pause();
          }
        }, 50);
      },
    };
  }
  // Satu bunyi ketukan per huruf (4 variasi, diputar bergantian; kolam audio supaya tidak delay)
  const keyPool = [1, 2, 3, 4].map((n) =>
    Array.from({ length: 3 }, () => {
      const a = new Audio('sounds/key' + n + '.mp3');
      a.preload = 'auto';
      return a;
    }),
  );
  let keyIdx = 0,
    keyRot = 0;
  function keyClick() {
    if (!AU.sound || AU.volume <= 0) return;
    const grp = keyPool[keyIdx++ % keyPool.length];
    const a = grp[keyRot++ % grp.length];
    a.volume = Math.min(1, AU.volume * 0.9);
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  }
  const heartSnd = makeLoop('sounds/detak-jantung.mp3');
  let ringing = false;

  // Browser (terutama iPhone) hanya mengizinkan suara setelah ada sentuhan pertama: "buka kunci" sekali di awal
  window.addEventListener(
    'pointerdown',
    () => {
      const prime = (a, src) => {
        try {
          a.muted = true;
          if (src) a.src = src;
          const rest = () => {
            a.pause();
            a.currentTime = 0;
            a.muted = false;
          };
          const p = a.play();
          if (p && p.then) p.then(rest).catch(() => (a.muted = false));
          else rest();
        } catch (err) {}
      };
      prime(ringAudio);
      prime(endingAudio);
      keyPool.flat().forEach((a) => prime(a));
      prime(heartSnd.el);
      prime(callAudio, 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=');
    },
    { once: true },
  );

  const wiggle = (el) => {
    el.classList.remove('no');
    void el.offsetWidth;
    el.classList.add('no');
  };
  function startRinging() {
    $('callBnAva').innerHTML = SVG_PERSON;
    $('callBnName').textContent = CALL_NUMBER;
    ringing = true;
    callBn.classList.add('show');
    callBn.setAttribute('aria-hidden', 'false');
    ringAudio.currentTime = 0;
    ringAudio.volume = AU.volume;
    if (AU.volume > 0 && AU.sound) {
      const p = ringAudio.play();
      if (p && p.catch) p.catch(() => {});
    }
    if (navigator.vibrate) navigator.vibrate([500, 300, 500, 300, 500]);
  }
  function stopRinging() {
    ringing = false;
    ringAudio.pause();
    callBn.classList.remove('show');
    callBn.setAttribute('aria-hidden', 'true');
  }
  // Telepon diangkat OTOMATIS oleh naskah (tombol hijau tampak ditekan), pembaca tidak perlu menekan apa pun
  async function autoAnswer() {
    callAcc.classList.add('tap');
    await wait(260);
    callAcc.classList.remove('tap');
    stopRinging();
    heartSnd.stop(1200);
    await wait(250);
    window.dispatchEvent(new CustomEvent('call:answered'));
  }
  callAcc.addEventListener('click', () => ringing && wiggle(callAcc)); // diangkat otomatis, sentuhan pembaca diabaikan
  callDec.addEventListener('click', () => ringing && wiggle(callDec)); // tidak bisa ditolak
  callEnd.addEventListener('click', () => wiggle(callEnd)); // yang menutup adalah unknown

  // Putar satu rekaman (coba tiap ekstensi). Kalau tidak ada file: tampilkan teks `caption` selama `fallbackMs`.
  function playClip(base, caption, fallbackMs) {
    return new Promise((resolve) => {
      let i = 0,
        finished = false;
      const a = callAudio;
      const done = () => {
        if (finished) return;
        finished = true;
        a.onended = a.onerror = null;
        callCap.textContent = '';
        resolve();
      };
      const fail = () => {
        if (finished) return;
        a.onended = a.onerror = null;
        callCap.textContent = caption;
        setTimeout(done, fallbackMs);
      };
      const tryNext = () => {
        if (finished) return;
        if (i >= CLIP_EXT.length) return fail();
        let handled = false;
        const bad = () => {
          if (handled) return;
          handled = true;
          tryNext();
        };
        a.onended = done;
        a.onerror = bad;
        a.volume = AU.volume;
        a.src = `${base}.${CLIP_EXT[i++]}`;
        const p = a.play();
        if (p && p.catch) p.catch((err) => (err && err.name === 'NotAllowedError' ? fail() : bad()));
      };
      if (!AU.sound) return fail(); // tanpa earphone: suara tidak diputar, ucapan tampil sebagai teks
      tryNext();
    });
  }
  async function callScene() {
    $('callName').textContent = CALL_NUMBER;
    $('callAva').innerHTML = SVG_PERSON;
    callSt.className = 'call-st';
    callSt.textContent = '00:00';
    callCap.textContent = '';
    callSec.classList.add('show');
    callSec.setAttribute('aria-hidden', 'false');
    const t0 = Date.now();
    const timer = setInterval(() => {
      const sec = Math.floor((Date.now() - t0) / 1000);
      callSt.textContent = pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
    }, 500);
    await wait(1400); // hening sebentar: user tidak menjawab
    await playClip(CALL_CLIPS.unknown, '“' + CALL_TEXT.unknown + '”', 3600); // rekamanunkwn1
    await wait(700);
    clearInterval(timer); // unknown menutup telepon
    callSt.textContent = 'Panggilan berakhir';
    callSt.classList.add('end');
    beep();
    await wait(1700);
    callSec.classList.remove('show');
    callSec.setAttribute('aria-hidden', 'true');
    skipTime(1);
    await wait(800);
  }

  /* Kartu penutup chapter: judul muncul huruf demi huruf (lihat .endcard di style.css) */
  function showEndCard() {
    const ec = $('endcard');
    $('ecTitle').innerHTML = [...'PAPARAZZI'].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('');
    ec.classList.add('show');
    ec.setAttribute('aria-hidden', 'false');
    // Ending video: diputar sekali dari awal, berhenti di frame terakhir (tidak diulang).
    // Kalau ending.mp4 tidak ada / gagal diputar, kartu teks PAPARAZZI di atas yang tampil.
    const v = $('ecVideo');
    if (v) {
      v.loop = false;
      v.muted = true;
      v.currentTime = 0;
      const p = v.play();
      if (p && p.then) p.then(() => ec.classList.add('has-video')).catch(() => {});
      else ec.classList.add('has-video');
    }
    playEndingSound(); // suara ending, bareng video (kalau pakai earphone)
  }

  /* =========================================================================
     ALUR CERITA (NASKAH)
     Cara kerja:
       1. Setiap langkah di STORY = satu kalimat yang harus diketik pembaca (hint samar
          di atas keyboard) di chat tertentu.
       2. Begitu pembaca menekan kirim, fungsi `after` jalan: balasan otomatis, status,
          notifikasi, lompat jam, dst.
       3. Setelah `after` selesai, langkah berikutnya otomatis muncul sebagai hint.
     Tinggal tambah objek baru di STORY untuk melanjutkan cerita.

     Perintah yang bisa dipakai di dalam `after` (pakai await untuk yang bertanda *):
       *wait(ms)                      jeda, mis. wait(1500)
       *typing(chatId, ms)            status header jadi "typing…" selama ms
        say(chatId, 'teks')           pesan MASUK dari kontak (di grup: say(id,'teks','Dzaky'))
        setChatStatus(chatId, 'x')    ubah status header: 'online' / 'offline' / dll
        notify(chatId, 'teks')        pesan masuk + banner notifikasi di atas layar
        skipTime(n)                   majukan jam cerita n menit
     chatId = id di waChatsData: 'besti', 'myboo', 'grup_rpl', 'author', ...
     ========================================================================= */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const chatById = (id) => waChatsData.find((c) => c.id === id);

  // Ubah teks status di header chat yang sedang terbuka (tanpa mengubah data)
  function setHeaderStatus(chatId, text) {
    if (currentChatId !== chatId) return;
    const sm = document.querySelector('#chat .chat-who small');
    if (sm) sm.textContent = text;
  }
  function setChatStatus(chatId, status) {
    const c = chatById(chatId);
    if (!c) return;
    c.status = status;
    setHeaderStatus(chatId, status);
  }
  async function typing(chatId, ms = 1500) {
    setHeaderStatus(chatId, 'typing…');
    await wait(ms);
    const c = chatById(chatId);
    setHeaderStatus(chatId, c ? c.status : '');
  }
  // Pesan masuk ke chat mana pun (jam pesan = jam cerita saat ini)
  function say(chatId, text, sender, extra) {
    const c = chatById(chatId);
    if (!c) return;
    const m = { id: 'm' + ++msgSeq, sender: sender || c.name, text, time: clockHM(), type: 'in' };
    if (extra) Object.assign(m, extra); // mis. { viewOnce: { src } } untuk foto sekali lihat
    if (c.hidden) c.hidden = false; // chat baru muncul di beranda
    c.messages.push(m);
    c.time = m.time;
    const open = currentChatId === chatId && chatSec.classList.contains('show');
    if (open) {
      chatBodyEl.insertAdjacentHTML('beforeend', msgHTML(c, m));
      chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
    } else c.unread++;
    renderChatList();
    updateBadge();
    return m;
  }
  // Pesan masuk + banner pop-up di atas layar (ketuk banner = buka chat-nya)
  function notify(chatId, text, extra) {
    if (!say(chatId, text, undefined, extra)) return;
    if (currentChatId === chatId && chatSec.classList.contains('show')) return; // sedang dibuka: tanpa banner
    showNotif(chatId, true, text);
  }

  // Foto sekali lihat dari besti: simpan fotonya di folder pfpcon/ dengan nama ini (atau ubah path-nya)
  const VIEW_ONCE_PHOTO = 'pfpcon/sekali_lihat.jpg';

  const STORY = [
    // --- Langkah 1: balas ajakan besti ---
    {
      chat: 'besti',
      hint: 'okeey seng. gue ntar selesai kelas jam 15.00.',
      // tanpa `after` = langsung lanjut ke langkah 2 setelah jeda singkat
    },
    // --- Langkah 2: suara hati (**...**) lalu balasan otomatis ---
    {
      chat: 'besti',
      hint: '**sekali2 gue juga pengen hang out bareng temen gue. gak usah izin gapapa kali ya? tapi harus buat alasan dulu ke dia**',
      after: async () => {
        await wait(1100);
        await typing('besti', 1600); // besti "typing…"
        skipTime(1); // jam cerita maju 1 menit (12:15 -> 12:16)
        say('besti', 'okeeyy bebb');
        await wait(2200);
        setChatStatus('besti', 'offline'); // online -> offline
        await wait(1800);
        skipTime(1); // 12:17
        setChatStatus('myboo', 'online');
        notify('myboo', 'kok gak di bales pesannya dede? sibuk banget yya kaka?');
      },
    },
    // --- Langkah 3: balas my boo ---
    {
      chat: 'myboo',
      hint: 'iya sayang, maaf yaa',
      after: async () => {
        await wait(1000);
        await typing('myboo', 1500);
        say('myboo', 'heum.. yaudaa gapapaa');
        await wait(1200); // jeda sebentar, seolah my boo mikir
        await typing('myboo', 1800); // "typing…" lagi
        say('myboo', 'yaudaa, kakaaa kapaannn pulaaanggg??'); // bubble baru
        skipTime(1);
      },
    },
    // --- Langkah 4: balas pesan "kapan pulang" ---
    {
      chat: 'myboo',
      hint: 'nanti sore sayang, lama banget deh pokoknyaa',
      after: async () => {
        await wait(1000);
        await typing('myboo', 1800);
        say('myboo', 'gapapaa, mauu dedeee jemputt tidaaa??');
        skipTime(1);
      },
    },
    // --- Langkah 5: balas pesan "mau di jempu?" ---
    {
      chat: 'myboo',
      hint: 'gaa sayangg gapapa, gak usah. nanti kaka sama temen cewek kaka aja.',
      after: async () => {
        await wait(1000);
        await typing('myboo', 1600);
        say('myboo', 'yaangg beneerr?? nantii bohongann.');
        skipTime(1);
      },
    },
    // --- Langkah 6: balas pesan "yang bener?" ---
    {
      chat: 'myboo',
      hint: 'iyaa benerr dedee',
      after: async () => {
        await wait(1000);
        await typing('myboo', 2000);
        say('myboo', 'hmph, walau kesel tapi oke. ntarr kaloo udaaa sampaii kost-an bilang dedee yyaaa. awas jangan sampai jam 1-an pulangnaa. ntar dedee marah loh yaah😤');
        skipTime(1);
      },
    },
    // --- Langkah 7: balas pesan "janji" ---
    {
      chat: 'myboo',
      hint: 'iyaa sayang iyaa',
      after: async () => {
        await wait(1100);
        await typing('myboo', 1600); // myboo "typing…"
        skipTime(1); //
        say('myboo', 'yaudaaa deehh. last chat di dedeee yaaa. lovee youu kakaa🤍');
        await wait(2200);
        setChatStatus('myboo', 'offline'); // online -> offline
        await wait(1800);
        skipTime(1);
        notify('author', 'Sepertinya seseorang di arsip mengirimkan pesan padamu.');
      },
    },
    // --- Langkah 7: balas orang tak dikenal di arsip ---
    {
      chat: 'arsip_1',
      hint: 'ya terus? loe sape mpruy?',
      after: async () => {
        await wait(1100);
        await typing('arsip_1', 1600);
        skipTime(1); //
        say('arsip_1', 'lo gk perlu know siapa gue. tpi lo hrus know something sera. hidup lo udah gak aman sekarang.');
        await wait(2200);
        setChatStatus('arsip_1', 'offline'); // 1) online -> offline
        skipTime(1);
        await wait(1600);
        setChatStatus('arsip_1', ''); // 2) langsung memblokir pembaca: status hilang total (sebelum pembaca sempat membalas)
      },
    },
    // --- Langkah 8: pesan pembaca TIDAK terkirim (diblokir) -> tetap centang 1 ---
    {
      chat: 'arsip_1',
      hint: 'maksud lo apaan jir?',
      tick: 'sent', // 'sent' = centang 1 selamanya. Isi 'delivered' untuk centang 2 abu-abu.
      after: async () => {
        await wait(900);
      },
    },
    // --- Langkah 8b-8f: pembaca spam chat ke orang asing yang sudah memblokir (semua tetap centang 1) ---
    // Mau diketik otomatis (pembaca tidak perlu mengetik)? Tambahkan  auto: true  di langkah yang diinginkan.
    {
      chat: 'arsip_1',
      hint: 'p',
      tick: 'sent',
      after: async () => {
        await wait(700);
      },
    },
    {
      chat: 'arsip_1',
      hint: 'woi',
      tick: 'sent',
      after: async () => {
        await wait(700);
      },
    },
    {
      chat: 'arsip_1',
      hint: 'p',
      tick: 'sent',
      after: async () => {
        await wait(700);
      },
    },
    {
      chat: 'arsip_1',
      hint: 'jing?',
      tick: 'sent',
      after: async () => {
        await wait(900);
      },
    },
    {
      chat: 'arsip_1',
      hint: 'gw di blokir jir?',
      tick: 'sent',
      after: async () => {
        // notif Davian baru muncul SETELAH semua chat di atas terkirim
        await wait(1500);

        // --- Nomor asing (Davian) baru muncul di sini: 2 pesan = 2 notif ---
        await wait(2500);
        skipTime(1);
        notify('davian', 'Dik, kamu dari kelas SI_25A ya?'); // notif #1 (chat baru muncul di beranda)
        await wait(2200);
        hideBanner('up'); // banner pertama naik & hilang
        await wait(600); // tunggu animasinya selesai (jangan kurang dari ~450ms)
        notify('davian', 'Simpan nomor saya ya. Saya kating kamu kelas SI_24A'); // notif #2
      },
    },

    // --- Langkah 9: pembaca menyimpan nomor Davian (form Kontak Baru) -> notif Author ---
    // `on: 'nama-event'` = langkah ini menunggu event, bukan ketikan. Di sini: 'contact:saved'.
    {
      chat: 'davian',
      on: 'contact:saved',
      after: async () => {
        await wait(1800);
        skipTime(1);
        notify('author', 'Davian masih menunggu di chat. Kirim kontaknya agar dia tahu nomornya sudah kamu simpan.');
        setTimeout(() => hideBanner('up'), 4500); // banner naik sendiri kalau diabaikan (tidak menahan langkah berikutnya)
      },
    },
    // --- Langkah 10: kirim kontak Kk Davian lewat klip > Kontak > cari > pilih > panah > kirim ---
    // `action: 'sendContact'` = pembaca harus mengirim kartu kontak. Kartu langsung dibaca Davian.
    {
      chat: 'davian',
      action: 'sendContact',
      contact: 'davian', // id chat yang boleh dipilih di daftar kontak
      search: 'davian', // hint ketikan di kolom cari
      hint: 'ketuk ikon klip lalu pilih Kontak, kirim kontak Kk Davian',
    },
    // --- Langkah 11: konfirmasi ke Davian (langsung dibaca), Davian membalas lalu offline ---
    {
      chat: 'davian',
      hint: 'sudah di sv ya kak',
      after: async () => {
        await wait(1100);
        await typing('davian', 1600);
        skipTime(1);
        say('davian', 'oke, terima kasih dik');
        await wait(2000);
        setChatStatus('davian', 'offline'); // Davian langsung offline begitu saja

        // --- Keluar dari WhatsApp, layar mati, monolog diketik, ketuk untuk lanjut ---
        await wait(1500);
        await screenOffScene(
          'aku harus fokus kuliahku dulu sekarang. tapi hari ini, aku mendapatkan banyak hal aneh. apa maksud pesan unknown itu? darimana kak davian dapat nomorku? dan... ini adalah kesalahan terbesarku karena berbohong dengan pacarku. tapi kurasa, tidak sepenuhnya berbohong karena aku memang akan pulang bersama jihan nantinya. huft... aku benar-benar pusing',
        );

        // --- Layar menyala: jam 15:00, besti sudah di depan fakultas ---
        setClockTo('15:00');
        setChatStatus('besti', 'online');
        await wait(900);
        notify('besti', 'sera, yuk buruan. gue udah di depan gedung fakultas lo nih.');
        await wait(2600);
        hideBanner('up');
        await wait(600);
        // besti mengirim foto sekali lihat (ganti src dengan file fotomu)
        notify('besti', '📷 Foto', { viewOnce: { src: VIEW_ONCE_PHOTO } });
      },
    },
    // --- Langkah 12: pembaca membuka foto sekali lihat lalu menutupnya (menunggu event) ---
    {
      chat: 'besti',
      on: 'viewonce:closed',
      after: async () => {
        await wait(700);
      },
    },
    // --- Langkah 13: balas besti -> layar hitam "Beberapa menit kemudian..." -> kembali ke chat besti ---
    {
      chat: 'besti',
      hint: 'oke, bentar. gue turun ke bawah',
      after: async () => {
        await wait(1300);
        await screenOffScene('Beberapa menit kemudian...', {
          center: true,
          hint: 'tekan layar dimana saja untuk melanjutkan',
          beforeWake: () => {
            AU.locked = true; // mulai dari sini semuanya otomatis: pembaca tidak bisa mengetik lagi
            skipTime(7); // jam maju beberapa menit
            setChatStatus('besti', 'online');
            openSpecificChat('besti'); // layar menyala langsung di dalam chat besti
          },
        });
        await wait(1000);
        await typing('besti', 2400);
        say('besti', 'lo gak kena marah sama pacar lo emangnya? pacar lo kan clingy parah. menurut gue redflag tapi tetep aja lo pertahanin');
      },
    },
    // --- Langkah 14 ---
    {
      chat: 'besti',
      auto: true, // diketik otomatis oleh keyboard (tanpa hint)
      hint: 'namanya juga gue sayang sama dia',
      after: async () => {
        await wait(1000);
        await typing('besti', 1500);
        skipTime(1);
        say('besti', 'itu namanya lo t0lol astaga');
      },
    },
    // --- Langkah 15: ponsel tiba-tiba berdering (nomor asing) ---
    {
      chat: 'besti',
      auto: true,
      hint: 'dih, apala',
      after: async () => {
        heartSnd.start(0.9); // detak jantung samar sebelum telepon masuk
        await wait(4500);
        startRinging();
      },
    },
    // --- Langkah 16: pamit ke besti (diketik otomatis) sambil ponsel masih berdering, lalu telepon diangkat otomatis ---
    {
      chat: 'besti',
      auto: true,
      delay: 1500, // ponsel masih berdering saat mengetik
      hint: 'eh bentar, ada orang nelpon gue',
      after: async () => {
        await wait(900);
        await typing('besti', 1300);
        say('besti', 'okey beb, aman aja');
        await wait(1500);
        await autoAnswer(); // telepon diangkat otomatis -> langkah berikutnya (call:answered)
      },
    },
    // --- Langkah 17: telepon diangkat -> rekaman -> unknown menutup -> besti nanya -> monolog -> kartu penutup ---
    {
      chat: 'besti',
      on: 'call:answered',
      after: async () => {
        await callScene(); // hanya rekamanunkwn1 (user tidak menjawab)
        await wait(1500);
        await typing('besti', 1600);
        say('besti', 'lo kenapa ser?');
        await wait(2800);
        await typing('besti', 1500);
        say('besti', 'muka lo kok tegang gitu?');
        await wait(3000); // baru setelah ini ponselnya mati
        await screenOffScene('kenapa dia bisa tahu namaku? siapa pria itu? itu bukanlah suara... pacarku', {
          hint: 'tekan layar dimana saja untuk melanjutkan',
          final: true,
        });
        await wait(600);
        showEndCard(); // PAPARAZZI - CHAPTER 01 END
      },
    },

    // --- Tambahkan langkah berikutnya di sini (letakkan di DALAM tanda [ ] STORY ini) ---
  ];

  let storyIdx = 0;
  const firedEv = {}; // event yang sudah terjadi tapi langkahnya belum siap
  function tryEvent() {
    const st = STORY[storyIdx];
    if (!st || !st.on || scriptBusy || !firedEv[st.on]) return;
    firedEv[st.on] = false;
    finishStep();
  }
  [...new Set(STORY.filter((x) => x.on).map((x) => x.on))].forEach((ev) =>
    window.addEventListener(ev, () => {
      firedEv[ev] = true;
      tryEvent();
    }),
  );
  function armStep() {
    if (naming) return; // hint form "Kontak Baru" sedang dipakai
    const st = STORY[storyIdx];
    const typed = st && st.hint && !st.action && !st.on && !st.auto;
    guide = typed ? { chat: st.chat, text: st.hint, snap: st.snap ?? SNAP_TO_HINT, tick: st.tick } : null;
    actStep = st && st.action ? st : null;
    refreshHint();
    tryEvent();
    if (st && st.auto) runAuto(st); // langkah  auto: true  = keyboard mengetik sendiri
  }

  /* ---- PENGETIKAN OTOMATIS: keyboard tampak ditekan sendiri, tanpa hint, input pembaca dikunci ---- */
  let autoRunning = false;
  const layerOf = (ch) => (/[a-z]/i.test(ch) ? 'abc' : ch === '.' || ch === ',' ? layer : LAYOUT.num.flat().includes(ch) ? 'num' : LAYOUT.sym.flat().includes(ch) ? 'sym' : null);
  async function tapKey(k) {
    const el = [...kbKeys.querySelectorAll('.kb-key')].find((x) => x.dataset.k.toLowerCase() === k.toLowerCase());
    if (el) {
      el.classList.add('down');
      showPop(el); // balon huruf muncul seperti diketik betulan
    }
    pressKey(el ? el.dataset.k : k);
    await wait(55 + Math.random() * 55);
    if (el) el.classList.remove('down');
    kbPop.classList.remove('on');
  }
  async function switchLayer(to) {
    const path = { abc: { num: ['num'], sym: ['num', 'sym'] }, num: { abc: ['abc'], sym: ['sym'] }, sym: { num: ['num'], abc: ['abc'] } };
    for (const k of path[layer][to] || []) await tapKey(k);
  }
  async function autoType(text) {
    if (kbNative) closeKb();
    openKb();
    await wait(650); // tunggu keyboard naik
    shift = 0; // ketikan tanpa kapital otomatis, sama seperti isi naskah
    buildKeys();
    for (const ch of text) {
      if (ch === ' ') await tapKey(' ');
      else {
        const need = layerOf(ch);
        if (need && need !== layer) await switchLayer(need);
        await tapKey(ch);
      }
      if (ch === ',' || ch === '.') await wait(140);
    }
    await wait(500);
  }
  async function runAuto(st) {
    if (autoRunning) return;
    autoRunning = true;
    AU.locked = true;
    try {
      await wait(st.delay ?? 1700); // jeda seolah membaca pesan lawan bicara
      if (currentChatId !== st.chat || !chatSec.classList.contains('show')) openSpecificChat(st.chat);
      await wait(400);
      await autoType(st.hint);
    } finally {
      autoRunning = false;
    }
    guide = { chat: st.chat, text: st.hint, snap: true, tick: st.tick, quiet: true }; // quiet = tanpa hint "Ketik:"
    sendMessage(); // pesan terkirim -> finishStep() -> balasan otomatis + langkah berikutnya
  }
  async function finishStep() {
    const st = STORY[storyIdx];
    guide = null; // hint hilang selama balasan otomatis berjalan
    actStep = null;
    refreshHint();
    storyIdx++;
    scriptBusy = true;
    try {
      // beri waktu pesan pembaca jadi centang biru dulu, baru lawan bicara mulai "typing…"
      const c = chatById(st.chat);
      if (!st.on && !st.tick && c && c.autoRead !== false) await wait(tickTimes(c, st).read + 250);
      if (st.after) await st.after();
      else await wait(700);
    } finally {
      scriptBusy = false;
    }
    armStep(); // munculkan hint langkah berikutnya (kalau ada)
  }
  /* =========================================================================
     NAVBAR ANDROID: Recent | Beranda | Kembali
     ========================================================================= */
  const gameStarted = () => lock.style.display === 'none';
  $('navHome').addEventListener('click', () => {
    if (!gameStarted() || AU.locked) return;
    closeSwitcher(true);
    closeKb();
    closeViewOnce();
    window.closeChatRoomCustom();
    closeWa();
    closePhotos();
    closeCC();
    closeLibrary();
    goPage(0);
  });
  $('navRecent').addEventListener('click', () => (swOpen() ? closeSwitcher() : openSwitcher()));
  $('navBack').addEventListener('click', () => {
    if (AU.locked) return;
    if (!gameStarted()) {
      if (passcode.classList.contains('show')) cancel();
      return;
    }
    if (swOpen()) return closeSwitcher();
    if (kbOn) return closeKb();
    if (phSec.classList.contains('show')) return phViewOpen() ? closePhView() : closePhotos();
    if (voSec.classList.contains('show')) return closeViewOnce();
    if (naming) return closeNaming();
    if (picking || sending) return closePicker();
    if (attOpen) return closeAtt();
    if (infoSec.classList.contains('show')) return closeInfo();
    if (chatSec.classList.contains('show')) return window.closeChatRoomCustom();
    if (waSec.classList.contains('show')) return closeWa();
    if (cc.classList.contains('show')) return closeCC();
    if (folderOpen()) return closeFolder();
    if (libOpen()) return closeLibrary();
    if (page > 0) goPage(0);
  });


  /* =========================================================================
     APLIKASI FOTO + PENGGANTI APLIKASI (RECENT)
     ========================================================================= */
  const phSec = $('ph'),
    phGrid = $('phGrid'),
    phView = $('phView'),
    phStrip = $('phStrip');
  // Foto di folder galery/ (foto01.jpg ... fotoNN.jpg). Tambah jumlahnya di sini kalau menambah foto.
  const PHOTO_COUNT = 17;
  const PHOTOS = Array.from({ length: PHOTO_COUNT }, (_, i) => `galery/foto${String(i + 1).padStart(2, '0')}.jpg`);
  phGrid.innerHTML = PHOTOS.map((s, i) => `<button data-i="${i}" aria-label="Foto ${i + 1}"><img src="${s}" alt="" loading="lazy" /></button>`).join('');
  $('phCount').innerHTML = `${PHOTOS.length} Foto<small>Diperbarui baru saja</small>`;
  phStrip.innerHTML = PHOTOS.map((s) => `<div><img src="${s}" alt="" /></div>`).join('');

  const phViewOpen = () => phView.classList.contains('show');
  function openPhotos() {
    closeLibrary();
    closeCC();
    hideBanner('up');
    $('phTime').textContent = $('statusTime').textContent;
    phSec.classList.add('show');
    phSec.setAttribute('aria-hidden', 'false');
    // seperti iPhone: Koleksi terbuka di foto paling baru (paling bawah)
    const sc = $('phScroll');
    sc.scrollTop = sc.scrollHeight;
  }
  function closePhView() {
    phView.classList.remove('show', 'bare');
    phView.setAttribute('aria-hidden', 'true');
  }
  function closePhotos() {
    closePhView();
    phSec.classList.remove('show');
    phSec.setAttribute('aria-hidden', 'true');
  }
  function openPhView(i) {
    phView.classList.remove('bare');
    phView.classList.add('show');
    phView.setAttribute('aria-hidden', 'false');
    phStrip.style.scrollBehavior = 'auto';
    phStrip.scrollLeft = i * phStrip.clientWidth;
    updatePhSub();
  }
  function updatePhSub() {
    const w = phStrip.clientWidth || 1;
    const i = Math.max(0, Math.min(PHOTOS.length - 1, Math.round(phStrip.scrollLeft / w)));
    $('phVSub').textContent = `${$('statusTime').textContent} · ${i + 1} dari ${PHOTOS.length}`;
    $('phHeart').classList.toggle('on', !!phFav[i]);
    phStrip.dataset.i = i;
  }
  const phFav = {};
  phGrid.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) openPhView(+b.dataset.i);
  });
  phStrip.addEventListener('scroll', updatePhSub, { passive: true });
  phStrip.addEventListener('click', () => phView.classList.toggle('bare'));
  $('phVBack').addEventListener('click', closePhView);
  $('phHeart').addEventListener('click', () => {
    const i = +phStrip.dataset.i || 0;
    phFav[i] = !phFav[i];
    updatePhSub();
  });
  window.addEventListener('app:open', (e) => {
    if (e.detail === 'Foto') openPhotos();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && phSec.classList.contains('show')) phViewOpen() ? closePhView() : closePhotos();
  });

  /* ---------- Pengganti aplikasi ---------- */
  const sw = $('sw'),
    swTrack = $('swTrack');
  const APPS = { WhatsApp: { icon: 'icons/whatsapp.jpg', name: 'WhatsApp' }, Foto: { icon: 'icons/gallery.jpg', name: 'Foto' } };
  let recents = []; // paling baru di depan
  const touchApp = (n) => {
    recents = [n, ...recents.filter((x) => x !== n)];
  };
  window.addEventListener('app:open', (e) => APPS[e.detail] && touchApp(e.detail));
  // aplikasi dibuka lewat cara lain (mis. ketuk banner notifikasi) juga dicatat
  const watch = (el, name) => new MutationObserver(() => el.classList.contains('show') && recents[0] !== name && touchApp(name)).observe(el, { attributes: true, attributeFilter: ['class'] });
  watch(waSec, 'WhatsApp');
  watch(chatSec, 'WhatsApp');
  watch(phSec, 'Foto');

  const swOpen = () => sw.classList.contains('show');
  const foreground = () => (phSec.classList.contains('show') ? 'Foto' : waSec.classList.contains('show') || chatSec.classList.contains('show') ? 'WhatsApp' : null);
  const busyScene = () => ['vo', 'call', 'blackout', 'endcard'].some((id) => $(id).classList.contains('show'));

  function snapshotOf(name) {
    const src = name === 'Foto' ? phSec : chatSec.classList.contains('show') ? chatSec : waSec;
    const c = src.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    c.classList.add('show');
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  function buildSwitcher() {
    const vp = $('vp'),
      vw = vp.clientWidth,
      vh = vp.clientHeight,
      k = Math.min(0.62, (vh - 110) / vh);
    swTrack.innerHTML = '';
    recents.forEach((name, idx) => {
      const a = APPS[name];
      const card = document.createElement('div');
      card.className = 'sw-card';
      card.dataset.app = name;
      card.style.animationDelay = idx * 50 + 'ms';
      card.innerHTML = `<div class="sw-meta"><img src="${a.icon}" alt="" /><span>${a.name}</span></div><div class="sw-view"><div class="sw-snap"></div></div>`;
      const view = card.querySelector('.sw-view'),
        snap = card.querySelector('.sw-snap');
      view.style.width = vw * k + 'px';
      view.style.height = vh * k + 'px';
      snap.style.width = vw + 'px';
      snap.style.height = vh + 'px';
      snap.style.transform = `scale(${k})`;
      snap.appendChild(snapshotOf(name));
      if (name === 'Foto') {
        // samakan posisi gulir foto di pratinjau dengan yang sebenarnya
        const cs = snap.querySelector('.ph-strip'),
          cg = snap.querySelector('.ph-scroll');
        if (cs) cs.scrollLeft = phStrip.scrollLeft;
        if (cg) cg.scrollTop = $('phScroll').scrollTop;
      }
      swTrack.appendChild(card);
    });
    sw.classList.toggle('none', !recents.length);
  }

  function openSwitcher() {
    if (!gameStarted() || AU.locked || busyScene()) return;
    const fg = foreground();
    if (fg) touchApp(fg);
    closeKb();
    closeLibrary();
    closeCC();
    buildSwitcher();
    sw.classList.add('show');
    sw.setAttribute('aria-hidden', 'false');
    swTrack.scrollLeft = 0;
  }
  function closeSwitcher() {
    sw.classList.remove('show');
    sw.setAttribute('aria-hidden', 'true');
  }

  function switchTo(name) {
    closeSwitcher();
    if (name === 'Foto') {
      if (!phSec.classList.contains('show')) {
        closeKb();
        window.closeChatRoomCustom();
        closeWa();
        openPhotos();
      }
    } else {
      if (phSec.classList.contains('show')) closePhotos();
      if (!waSec.classList.contains('show') && !chatSec.classList.contains('show')) openWa();
    }
    touchApp(name);
  }
  function killApp(name) {
    recents = recents.filter((x) => x !== name);
    if (name === 'Foto') closePhotos();
    else {
      closeKb();
      window.closeChatRoomCustom();
      closeWa();
    }
    if (!recents.length) sw.classList.add('none');
  }

  // geser kartu ke atas untuk menutup, ketuk untuk membuka, ketuk area kosong untuk kembali
  let swDrag = null;
  swTrack.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.sw-card');
    swDrag = card ? { card, x: e.clientX, y: e.clientY, t: performance.now(), mode: null, dy: 0 } : null;
  });
  window.addEventListener('pointermove', (e) => {
    if (!swDrag) return;
    const dx = e.clientX - swDrag.x,
      dy = e.clientY - swDrag.y;
    if (!swDrag.mode && Math.hypot(dx, dy) > 8) swDrag.mode = Math.abs(dy) > Math.abs(dx) && dy < 0 ? 'up' : 'other';
    if (swDrag.mode === 'up') {
      swDrag.dy = dy;
      swDrag.card.classList.add('drag');
      swDrag.card.style.transform = `translateY(${dy}px)`;
      swDrag.card.style.opacity = Math.max(0.2, 1 + dy / 420);
    }
  });
  const swEndDrag = () => {
    if (!swDrag) return;
    const d = swDrag;
    swDrag = null;
    if (d.mode === 'up') {
      const fast = -d.dy / (performance.now() - d.t) > 0.5;
      if (-d.dy > 110 || (fast && -d.dy > 40)) {
        d.card.classList.add('gone');
        d.card.style.transform = '';
        d.card.style.opacity = '';
        const name = d.card.dataset.app;
        setTimeout(() => {
          d.card.remove();
          killApp(name);
        }, 260);
      } else {
        d.card.style.transition = 'transform .25s var(--ease), opacity .25s';
        d.card.style.transform = '';
        d.card.style.opacity = '';
        setTimeout(() => {
          d.card.style.transition = '';
          d.card.classList.remove('drag');
        }, 260);
      }
      d.card.dataset.dragged = '1';
      setTimeout(() => delete d.card.dataset.dragged, 60);
    } else if (d.mode) {
      d.card.dataset.dragged = '1';
      setTimeout(() => delete d.card.dataset.dragged, 60);
    }
  };
  window.addEventListener('pointerup', swEndDrag);
  window.addEventListener('pointercancel', swEndDrag);
  swTrack.addEventListener('click', (e) => {
    const card = e.target.closest('.sw-card');
    if (!card) return closeSwitcher();
    if (card.dataset.dragged) return;
    switchTo(card.dataset.app);
  });
  sw.addEventListener('click', (e) => e.target === sw && closeSwitcher());

  Object.assign(AU, { say, notify, typing, wait, setChatStatus, skipTime }); // biar bisa dites dari Console
  armStep();

  renderChatList();
  render();
})();
