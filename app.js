(() => {
  'use strict';

  const KEY = 'ramah_petshop_pos_v1';
  const SESSION_KEY = 'ramah_pos_session';
  const PAGE_KEY = 'ramah_active_page_v1';
  const IMAGE_DB = 'pos_petshop_images', IMAGE_STORE = 'images';
  const IMAGE_CACHE = new Map();

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const fmt = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
  const fmtShort = n => {
    n = Math.round(n || 0);
    if (n >= 1e6) return 'Rp' + (n / 1e6).toFixed(2).replace('.', ',') + ' jt';
    if (n >= 1e3) return 'Rp' + Math.round(n / 1e3).toLocaleString('id-ID') + ' rb';
    return fmt(n);
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const fmtDate = d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtDateTime = d => new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function toast(msg, isError = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('error', Boolean(isError));
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2300);
  }

  // IndexedDB for product images
  function openImageDB() {
    return new Promise((res, rej) => {
      const req = indexedDB.open(IMAGE_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IMAGE_STORE);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  async function saveProductImage(id, data) {
    if (!data) return deleteProductImage(id);
    const db = await openImageDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(IMAGE_STORE, 'readwrite');
      tx.objectStore(IMAGE_STORE).put(data, id);
      tx.oncomplete = () => res(id);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function getProductImage(id) {
    if (!id) return null;
    const db = await openImageDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(IMAGE_STORE, 'readonly');
      const req = tx.objectStore(IMAGE_STORE).get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  }
  async function deleteProductImage(id) {
    if (!id) return;
    const db = await openImageDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(IMAGE_STORE, 'readwrite');
      tx.objectStore(IMAGE_STORE).delete(id);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }
  async function clearProductImages(appLogo = null) {
    const imageDb = await openImageDB();
    return new Promise((resolve, reject) => {
      const tx = imageDb.transaction(IMAGE_STORE, 'readwrite');
      const store = tx.objectStore(IMAGE_STORE);
      store.clear();
      if (appLogo) store.put(appLogo, 'app_logo');
      tx.oncomplete = () => { IMAGE_CACHE.clear(); resolve(); };
      tx.onerror = () => reject(tx.error || new Error('Gagal menghapus gambar aplikasi'));
      tx.onabort = () => reject(tx.error || new Error('Penghapusan gambar dibatalkan'));
    });
  }
  async function resolveProductImage(p) {
    if (p.imageId) {
      if (IMAGE_CACHE.has(p.imageId)) return IMAGE_CACHE.get(p.imageId);
      const data = await getProductImage(p.imageId);
      if (data) IMAGE_CACHE.set(p.imageId, data);
      return data;
    }
    return null;
  }

  // Theme presets
  const THEMES = {
    forest: { name: 'Hijau Daun', primary: '#1f6549', dark: '#174f38', soft: '#e7f2ec', bg: '#f4f6f3' },
    ocean: { name: 'Biru Laut', primary: '#256b8e', dark: '#1c536f', soft: '#e7f1f6', bg: '#f3f7f9' },
    brown: { name: 'Cokelat Hangat', primary: '#8d5b42', dark: '#704732', soft: '#f5ece7', bg: '#f8f6f4' },
    olive: { name: 'Zaitun', primary: '#627345', dark: '#4b5934', soft: '#eef2e7', bg: '#f6f7f3' },
    purple: { name: 'Ungu Lembut', primary: '#6d5498', dark: '#544078', soft: '#f0ecf7', bg: '#f7f6fa' }
  };

  const DEFAULT_PERMS = {
    createTxn: true,
    viewSummary: true,
    manageProducts: false,
    recordStock: true,
    viewCustomers: false,
    editPrice: false,
    backdateSale: false,
    voidSale: false
  };

  const PERM_LABELS = [
    ['createTxn', 'Membuat transaksi kasir'],
    ['viewSummary', 'Melihat ringkasan toko'],
    ['manageProducts', 'Mengelola produk & jasa'],
    ['recordStock', 'Mencatat pergerakan stok'],
    ['viewCustomers', 'Melihat data pelanggan'],
    ['editPrice', 'Mengubah harga saat transaksi'],
    ['backdateSale', 'Mencatat penjualan tanggal sebelumnya'],
    ['voidSale', 'Membatalkan transaksi']
  ];

  const DEFAULT_CATEGORIES = ['Makanan', 'Aksesoris', 'Vitamin', 'Perawatan', 'Grooming', 'Penitipan', 'Konsultasi'];
  function getCategories() {
    const custom = Array.isArray(db?.categories) ? db.categories : DEFAULT_CATEGORIES;
    const fromProds = (db?.products || []).map(p => p.category).filter(Boolean);
    return ['Semua', ...new Set([...custom, ...fromProds])];
  }

  function makeInitialSeed() {
    const now = Date.now();
    const iso = (offsetMin = 0) => new Date(now + offsetMin * 60000).toISOString();
    return {
      products: [
        { id: 'p1', name: 'Me-O Adult Tuna', category: 'Makanan', sku: 'SKU-0001', badge: 'ME-O', variant: 'Makanan kering', cost: 42000, price: 55000, unit: 'pcs', stock: 18, min: 5, color: '#fdf0e4', emoji: '🐱', service: false, weighted: false, active: true },
        { id: 'p2', name: 'Snack Salmon Bites', category: 'Makanan', sku: 'SKU-0002', badge: 'PET', variant: 'Camilan kucing', cost: 17000, price: 28000, unit: 'pcs', stock: 26, min: 6, color: '#e9f3ea', emoji: '🐟', service: false, weighted: false, active: true },
        { id: 'p3', name: 'Shampoo Anti Kutu', category: 'Perawatan', sku: 'SKU-0003', badge: 'CARE', variant: '250 ml', cost: 24000, price: 39000, unit: 'botol', stock: 3, min: 5, color: '#f3eaf5', emoji: '🧴', service: false, weighted: false, active: true },
        { id: 'p4', name: 'Pasir Kucing 5 Liter', category: 'Aksesoris', sku: 'SKU-0004', badge: '5L', variant: 'Wangi lavender', cost: 21000, price: 32000, unit: 'pcs', stock: 10, min: 4, color: '#e7f0fa', emoji: '🪣', service: false, weighted: false, active: true },
        { id: 'p5', name: 'Vitamin Bulu Sehat', category: 'Vitamin', sku: 'SKU-0005', badge: 'VIT', variant: '30 kapsul', cost: 24000, price: 35000, unit: 'botol', stock: 7, min: 5, color: '#f7f2dc', emoji: '💊', service: false, weighted: false, active: true },
        { id: 'p6', name: 'Grooming Mandi', category: 'Grooming', sku: 'SKU-0006', badge: 'JASA', variant: 'Mandi lengkap', cost: 25000, price: 65000, unit: 'sesi', stock: 99, min: 0, color: '#fdf0e4', emoji: '✂️', service: true, weighted: false, active: true }
      ],
      customers: [
        { id: 'c1', name: 'Nadia Putri', phone: '0812-3456-7890', notes: 'Alergi ayam', pets: [{ name: 'Mochi', type: 'Kucing', breed: 'Persia', age: '2 thn' }] },
        { id: 'c2', name: 'Bima Santoso', phone: '0813-9812-4411', notes: 'Kulit sensitif', pets: [{ name: 'Bruno', type: 'Anjing', breed: 'Golden Retriever', age: '3 thn' }] },
        { id: 'c3', name: 'Citra Lestari', phone: '0821-7712-3309', notes: 'Kontrol rutin', pets: [{ name: 'Oreo', type: 'Kelinci', breed: 'Lop', age: '1 thn' }] }
      ],
      transactions: [
        { id: 'TRX-031284', date: iso(-45), cashier: 'Nisa Rahma', customerId: 'c1', customerName: 'Nadia Putri', items: [{ id: 'p1', name: 'Me-O Adult Tuna', sku: 'SKU-0001', qty: 1, price: 55000, cost: 42000, total: 55000 }, { id: 'p2', name: 'Snack Salmon Bites', sku: 'SKU-0002', qty: 2, price: 28000, cost: 17000, total: 56000 }, { id: 'p6', name: 'Grooming Mandi', sku: 'SKU-0006', qty: 1, price: 65000, cost: 25000, total: 65000 }], subtotal: 176000, discount: 0, tax: 0, total: 176000, payment: 'Tunai', status: 'Selesai', cash: 200000 },
        { id: 'TRX-031283', date: iso(-90), cashier: 'Ayu Lestari', customerId: 'c2', customerName: 'Bima Santoso', items: [{ id: 'p3', name: 'Shampoo Anti Kutu', sku: 'SKU-0003', qty: 1, price: 39000, cost: 24000, total: 39000 }, { id: 'p4', name: 'Pasir Kucing 5 Liter', sku: 'SKU-0004', qty: 1, price: 32000, cost: 21000, total: 32000 }], subtotal: 71000, discount: 0, tax: 0, total: 71000, payment: 'QRIS', status: 'Selesai', cash: 0 },
        { id: 'TRX-031282', date: iso(-160), cashier: 'Nisa Rahma', customerId: '', customerName: 'Pelanggan umum', items: [{ id: 'p6', name: 'Grooming Mandi', sku: 'SKU-0006', qty: 1, price: 65000, cost: 25000, total: 65000 }], subtotal: 65000, discount: 0, tax: 0, total: 65000, payment: 'Tunai', status: 'Selesai', cash: 65000 }
      ],
      cart: [],
      discount: 0,
      tax: 0,
      users: [],
      stockMoves: [
        { id: 'sm1', date: iso(-120), productId: 'p1', name: 'Me-O Adult Tuna', sku: 'SKU-0001', type: 'Barang masuk', qty: 12, after: 18, note: 'Restock mingguan', user: 'Nisa' },
        { id: 'sm2', date: iso(-90), productId: 'p3', name: 'Shampoo Anti Kutu', sku: 'SKU-0003', type: 'Penjualan', qty: -1, after: 3, note: 'TRX-031283', user: 'Ayu' }
      ],
      bookings: [
        { id: 'BK-101', date: iso(60), customerId: 'c1', customerName: 'Nadia Putri', pet: 'Mochi', serviceId: 'p6', service: 'Grooming Mandi', price: 65000, note: 'Air hangat', status: 'Terjadwal' },
        { id: 'BK-102', date: iso(-30), customerId: 'c2', customerName: 'Bima Santoso', pet: 'Bruno', serviceId: 'p6', service: 'Grooming Mandi', price: 65000, note: 'Kulit sensitif', status: 'Sedang jalan' }
      ],
      openBills: [
        { id: 'OB-101', createdAt: iso(-25), customerId: 'c1', customerName: 'Mochi · Nadia Putri', items: [{ id: 'p1', qty: 2 }, { id: 'p6', qty: 1 }], discount: 0, tax: 0, total: 175000 }
      ],
      debts: [
        { id: 'DB-101', txnId: 'TRX-031190', customerId: 'c1', customerName: 'Nadia Putri', totalBill: 420000, paid: 200000, remaining: 220000, createdAt: iso(-2880), payments: [] },
        { id: 'DB-102', txnId: 'TRX-031172', customerId: 'c2', customerName: 'Bima Santoso', totalBill: 680000, paid: 480000, remaining: 200000, createdAt: iso(-4320), payments: [] }
      ],
      expenses: [
        { id: 'EX-101', date: iso(-1440), title: 'Listrik & Air Toko', category: 'Operasional', amount: 645000, note: 'Tagihan bulan ini', user: 'Nisa' },
        { id: 'EX-102', date: iso(-2880), title: 'Perlengkapan Grooming', category: 'Perlengkapan', amount: 600000, note: 'Handuk & sisir baru', user: 'Nisa' }
      ],
      store: {
        name: 'Pet Shop',
        brand: '',
        subtitle: 'PETSHOP & CARE',
        phone: '0812-8888-1234',
        address: 'Jl. Melati No. 12, Jakarta Selatan',
        openHours: 'sampai 21.00',
        isOpen: true,
        theme: 'forest',
        darkMode: false,
        receiptFooter: 'Terima kasih sudah berbelanja bersama kami 🐾\nSampai jumpa lagi!',
        paperSize: '58mm',
        printer: {
          mode: 'browser',
          baudRate: 9600,
          autoPrint: false,
          autoCut: true,
          openDrawerAuto: false,
          drawerPin: 2,
          deviceName: ''
        },
        paymentMethods: { Tunai: true, QRIS: true, Transfer: true, Hutang: true },
        autoBackup: true,
        autoBackupFreq: 'weekly',
        lastAutoBackup: ''
      },
      cashierPermissions: { ...DEFAULT_PERMS },
      categories: [...DEFAULT_CATEGORIES]
    };
  }
  function makeEmptySeed() {
    const seed = makeInitialSeed();
    return {
      ...seed,
      products: [],
      customers: [],
      transactions: [],
      cart: [],
      discount: 0,
      tax: 0,
      users: [],
      stockMoves: [],
      bookings: [],
      openBills: [],
      debts: [],
      expenses: [],
      store: { ...seed.store, name: '', brand: '', phone: '', address: '' },
      categories: [...DEFAULT_CATEGORIES]
    };
  }

  let db;
  try {
    const raw = localStorage.getItem(KEY);
    db = raw ? JSON.parse(raw) : makeInitialSeed();
  } catch {
    db = makeInitialSeed();
  }
  const baseSeed = makeInitialSeed();
  db = {
    ...baseSeed,
    ...db,
    store: {
      ...baseSeed.store,
      ...(db.store || {}),
      printer: { ...baseSeed.store.printer, ...(db.store?.printer || {}) }
    },
    cashierPermissions: { ...DEFAULT_PERMS, ...(db.cashierPermissions || {}) },
    openBills: Array.isArray(db.openBills) ? db.openBills : [],
    debts: Array.isArray(db.debts) ? db.debts : [],
    expenses: Array.isArray(db.expenses) ? db.expenses : [],
    stockMoves: Array.isArray(db.stockMoves) ? db.stockMoves : [],
    bookings: Array.isArray(db.bookings) ? db.bookings : [],
    users: Array.isArray(db.users) ? db.users : [],
    categories: Array.isArray(db.categories) && db.categories.length ? db.categories : [...DEFAULT_CATEGORIES]
  };
  if (db.store.name === 'Ramah Petshop') db.store.name = 'Pet Shop';
  if (String(db.store.brand || '').trim().toLowerCase() === 'ramah') db.store.brand = '';
  const LEGACY_SKU_MAP = {
    '10000001': 'SKU-0001',
    '10000002': 'SKU-0002',
    '14000001': 'SKU-0003',
    '11000001': 'SKU-0004',
    '13000001': 'SKU-0005',
    '15000001': 'SKU-0006'
  };
  db.products.forEach(p => { if (LEGACY_SKU_MAP[p.sku]) p.sku = LEGACY_SKU_MAP[p.sku]; });
  db.stockMoves.forEach(sm => { if (LEGACY_SKU_MAP[sm.sku]) sm.sku = LEGACY_SKU_MAP[sm.sku]; });
  db.transactions.forEach(t => { if (String(t.id || '').startsWith('RMH-')) t.id = 'TRX-' + t.id.slice(4); });
  db.debts.forEach(d => { if (String(d.txnId || '').startsWith('RMH-')) d.txnId = 'TRX-' + d.txnId.slice(4); });

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch { toast('Penyimpanan browser penuh'); }
  };
  save();
  async function resetApplication(mode) {
    if (mode !== 'data-only' && mode !== 'total') throw new Error('Mode reset tidak dikenal');
    const appLogo = mode === 'data-only' ? await getProductImage('app_logo') : null;
    const resetDb = makeEmptySeed();
    if (mode === 'data-only') {
      resetDb.store.brand = db.store.brand;
      resetDb.store.subtitle = db.store.subtitle;
      resetDb.store.theme = db.store.theme;
      resetDb.store.darkMode = db.store.darkMode === true;
    }
    await clearProductImages(appLogo);
    localStorage.setItem(KEY, JSON.stringify(resetDb));
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PAGE_KEY);
    location.reload();
  }

  function applyTheme(key) {
    const t = THEMES[key] || THEMES.forest;
    const darkMode = db.store.darkMode === true;
    const blendHex = (foreground, background, foregroundWeight) => {
      const foregroundRgb = foreground.match(/[a-f\d]{2}/gi).map(channel => parseInt(channel, 16));
      const backgroundRgb = background.match(/[a-f\d]{2}/gi).map(channel => parseInt(channel, 16));
      const channels = foregroundRgb.map((channel, index) =>
        Math.round(channel * foregroundWeight + backgroundRgb[index] * (1 - foregroundWeight))
      );
      return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
    };
    const accentSoft = darkMode ? blendHex(t.primary, '#1b2420', .24) : t.soft;
    const accentMid = darkMode
      ? blendHex(t.primary, '#33423a', .55)
      : blendHex(t.primary, '#ffffff', .24);
    const accentText = darkMode ? blendHex('#ffffff', t.primary, .55) : t.primary;
    const accentRgb = t.primary.match(/[a-f\d]{2}/gi).map(channel => parseInt(channel, 16));
    const r = document.documentElement.style;
    r.setProperty('--green', t.primary);
    r.setProperty('--green-rgb', accentRgb.join(', '));
    r.setProperty('--accent-text', accentText);
    r.setProperty('--green-dark', t.dark);
    r.setProperty('--green2', accentSoft);
    r.setProperty('--green-mid', accentMid);
    r.setProperty('--bg', darkMode ? '#111815' : t.bg);
    document.documentElement.dataset.colorMode = darkMode ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', darkMode ? '#111815' : t.primary);
  }
  applyTheme(db.store.theme);

  let cachedLogo = null;
  async function applyBrand() {
    const b = db.store.brand || 'Aplikasi Kasir';
    const sub = db.store.subtitle || 'PETSHOP & CARE';
    $('#brandTitle').textContent = b;
    $('#brandSub').textContent = sub;
    $('#mBrandTitle').textContent = b;
    $('#mBrandSub').textContent = sub;
    const loginBrand = $('#loginBrandTitle');
    const loginSub = $('#loginBrandSub');
    if (loginBrand) loginBrand.textContent = b;
    if (loginSub) loginSub.textContent = sub;
    document.title = `${b} — ${sub}`;
    ['application-name', 'apple-mobile-web-app-title'].forEach(name => {
      const meta = document.querySelector(`meta[name="${name}"]`);
      if (meta) meta.setAttribute('content', b);
    });
    const dot = $('#storeDot');
    dot.classList.toggle('closed', !db.store.isOpen);
    $('#storeStatusText').textContent = (db.store.isOpen ? 'Toko buka · ' : 'Toko tutup · ') + (db.store.openHours || '09.00–21.00');

    if (cachedLogo === null) {
      try { cachedLogo = (await getProductImage('app_logo')) || ''; }
      catch { cachedLogo = ''; }
    }
    $$('.brand-icon, .mobile-brand-icon').forEach(el => {
      el.innerHTML = cachedLogo
        ? `<img src="${cachedLogo}" alt="${esc(b)}">`
        : '<img src="pet-shop-logo-192.png?v=3" alt="Pet Shop">';
    });
    const fav = document.querySelector('link[rel="icon"]');
    if (fav) fav.setAttribute('href', cachedLogo || 'pet-shop-logo-192.png?v=3');
  }
  applyBrand();

  // Auth & Session
  let currentUser = null;
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    currentUser = db.users.find(u => u.id === s?.id && u.active) || null;
  } catch {}

  function can(perm) {
    if (!currentUser) return false;
    if (currentUser.role === 'Admin') return true;
    return !!db.cashierPermissions[perm];
  }

  function greet() {
    const name = currentUser?.name || 'Admin';
    const first = name.split(' ')[0];
    const initial = first.charAt(0).toUpperCase();
    $('#dateChip').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    $('#greetingTitle').textContent = `Halo, ${first}! Senang bertemu lagi ✨`;
    $('#sideName').textContent = name;
    $('#sideRole').textContent = currentUser?.role === 'Admin' ? 'Admin toko' : 'Kasir';
    $('#sideAvatar').textContent = initial;
    $('#profileBtn').textContent = initial;
    $('#mAvatarBtn').textContent = initial;
  }

  function applyRole() {
    const isAdmin = currentUser?.role === 'Admin';
    $$('[data-admin-only]').forEach(el => {
      const page = el.dataset.page || el.dataset.morePage;
      let allowed = isAdmin;
      if (!isAdmin) {
        if (page === 'products' && can('manageProducts')) allowed = true;
        if (page === 'inventory' && can('recordStock')) allowed = true;
        if (page === 'customers' && can('viewCustomers')) allowed = true;
        if ((page === 'dashboard' || page === 'reports') && can('viewSummary')) allowed = true;
      }
      el.style.display = allowed ? '' : 'none';
    });
  }

  function showLogin() {
    document.body.classList.add('logged-out');
    $('#loginScreen').classList.add('show');
    if (!db.users.length) {
      $('#setupBrandField').hidden = false;
      $('#setupThemeField').hidden = false;
      $('#setupBrand').value = db.store.brand || '';
      $('#setupBrand').required = true;
      $('#setupThemeSwatches').innerHTML = Object.entries(THEMES).map(([key, theme]) => {
        const selected = db.store.theme === key;
        return `<button class="swatch${selected ? ' active' : ''}" data-setup-theme="${key}" style="background:${theme.primary}" type="button" title="${esc(theme.name)}" aria-label="${esc(theme.name)}" aria-pressed="${selected}"></button>`;
      }).join('');
      $$('[data-setup-theme]').forEach(button => button.onclick = () => {
        db.store.theme = button.dataset.setupTheme;
        applyTheme(db.store.theme);
        save();
        $$('[data-setup-theme]').forEach(swatch => {
          const selected = swatch === button;
          swatch.classList.toggle('active', selected);
          swatch.setAttribute('aria-pressed', String(selected));
        });
      });
      $('#loginTitle').textContent = 'Siapkan aplikasi kasir';
      $('#loginDescription').textContent = 'Tentukan nama aplikasi dan buat akun Admin untuk memulai.';
      $('#loginHint').innerHTML = 'Belum ada akun. Masukkan username dan password (min. 6 karakter) untuk membuat akun <b>Admin</b> pertama.';
    } else {
      $('#setupBrandField').hidden = true;
      $('#setupThemeField').hidden = true;
      $('#setupBrand').required = false;
      $('#loginTitle').textContent = 'Selamat datang!';
      $('#loginDescription').textContent = 'Masuk untuk mengelola kasir & operasional toko.';
      $('#loginHint').innerHTML = 'Masuk menggunakan username dan password yang terdaftar.';
    }
    $(!db.users.length ? '#setupBrand' : '#loginUsername').focus();
  }

  function checkAutoBackup() {
    if (currentUser?.role !== 'Admin' || !db.store.autoBackup) return;
    const freqDays = { daily: 1, weekly: 7, monthly: 30 }[db.store.autoBackupFreq || 'weekly'] || 7;
    const freqMs = freqDays * 86400000;
    const lastTime = db.store.lastAutoBackup ? new Date(db.store.lastAutoBackup).getTime() : 0;
    if (!lastTime || Date.now() - lastTime >= freqMs) {
      const filename = 'pos-backup-' + toDateInputValue(new Date()) + '.json';
      downloadFile(JSON.stringify(db, null, 2), filename, 'application/json');
      db.store.lastAutoBackup = new Date().toISOString();
      save();
      toast('Backup otomatis diunduh');
      if (activeSettingsTab === 'backup' && $('#page-settings')?.classList.contains('active')) renderSettings();
    }
  }

  function establishSession(u) {
    currentUser = u;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: u.id }));
    $('#loginScreen').classList.remove('show');
    document.body.classList.remove('logged-out');
    applyBrand();
    greet();
    applyRole();
    const savedPage = location.hash.replace('#', '') || sessionStorage.getItem(PAGE_KEY) || 'pos';
    navTo(savedPage);
    setTimeout(checkAutoBackup, 1000);
  }

  $('#loginForm').onsubmit = e => {
    e.preventDefault();
    const username = $('#loginUsername').value.trim().toLowerCase();
    const password = $('#loginPassword').value;
    if (!db.users.length) {
      const brand = $('#setupBrand').value.trim();
      if (!brand) {
        $('#loginError').textContent = 'Masukkan nama aplikasi kasir terlebih dahulu.';
        $('#setupBrand').focus();
        return;
      }
      if (!username || password.length < 6) {
        $('#loginError').textContent = 'Username dan password minimal 6 karakter wajib diisi.';
        return;
      }
      db.store.brand = brand;
      const admin = { id: 'u-' + Date.now(), name: username.charAt(0).toUpperCase() + username.slice(1), username, password, role: 'Admin', active: true };
      db.users.push(admin);
      save();
      $('#loginError').textContent = '';
      establishSession(admin);
      return;
    }
    const u = db.users.find(x => x.active && x.username.toLowerCase() === username && x.password === password);
    if (!u) {
      $('#loginError').textContent = 'Username atau password salah, atau akun nonaktif.';
      return;
    }
    $('#loginError').textContent = '';
    establishSession(u);
  };

  function doLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    currentUser = null;
    $('#loginPassword').value = '';
    $('#loginError').textContent = '';
    showLogin();
  }
  $('#logoutBtn').onclick = doLogout;
  $('#mobileLogoutBtn').onclick = () => { $('#mobileMoreBackdrop').classList.remove('show'); doLogout(); };

  // Navigation
  const VALID_PAGES = ['pos', 'dashboard', 'products', 'inventory', 'customers', 'bookings', 'transactions', 'finance', 'reports', 'users', 'settings', 'credits'];
  let activeFinanceTab = 'all';
  let activeSettingsTab = 'profile';
  let selectedBookingDay = '';

  function navTo(page) {
    if (!VALID_PAGES.includes(page)) page = 'pos';
    if (currentUser?.role !== 'Admin') {
      const guard = { dashboard: 'viewSummary', products: 'manageProducts', inventory: 'recordStock', customers: 'viewCustomers', reports: 'viewSummary', finance: 'admin', users: 'admin', settings: 'admin' }[page];
      if (guard === 'admin' || (guard && !can(guard))) {
        page = 'pos';
      }
    }
    $$('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
    $$('[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    sessionStorage.setItem(PAGE_KEY, page);
    try { history.replaceState(null, '', '#' + page); } catch {}
    $('#cartPanel').classList.remove('mobile-open');
    $('#cartFab').classList.toggle('hidden', !db.cart.length || page !== 'pos');
    renderAll();
  }
  $$('[data-page]').forEach(b => b.onclick = () => navTo(b.dataset.page));
  $('#mobileMoreBtn').onclick = () => $('#mobileMoreBackdrop').classList.add('show');
  $('#mobileMoreClose').onclick = () => $('#mobileMoreBackdrop').classList.remove('show');
  $('#mobileMoreBackdrop').onclick = e => { if (e.target === $('#mobileMoreBackdrop')) $('#mobileMoreBackdrop').classList.remove('show'); };
  $$('[data-more-page]').forEach(b => b.onclick = () => {
    $('#mobileMoreBackdrop').classList.remove('show');
    navTo(b.dataset.morePage);
  });

  // Modal Helper
  function modal(html) {
    $('#modal').innerHTML = html;
    $('#modalBackdrop').classList.add('show');
    $$('[data-close]').forEach(x => x.onclick = closeModal);
    $('#modalBackdrop').onclick = e => { if (e.target === $('#modalBackdrop')) closeModal(); };
  }
  function closeModal() {
    $('#modalBackdrop').classList.remove('show');
  }
  function openStackedDialog(html, onReady) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop show';
    wrap.style.zIndex = '75';
    wrap.innerHTML = `<div class="modal" style="max-width:410px">${html}</div>`;
    document.body.appendChild(wrap);
    let closed = false;
    const finish = (cb) => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      cb();
    };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); finish(() => onReady(null, wrap, finish, true)); } };
    document.addEventListener('keydown', onKey);
    wrap.onclick = e => { if (e.target === wrap) finish(() => onReady(null, wrap, finish, true)); };
    onReady(wrap, wrap, finish, false);
  }
  function uiPrompt({ title, message = '', placeholder = '', value = '', confirmText = 'Lanjutkan', inputType = 'text' }) {
    return new Promise(resolve => {
      openStackedDialog(`
        <h2 style="margin-bottom:8px">${esc(title)}</h2>
        ${message ? `<p class="muted" style="font-size:13px;margin:0 0 10px">${esc(message)}</p>` : ''}
        <label class="field" style="margin:0"><input id="uiPromptIn" type="${esc(inputType)}" placeholder="${esc(placeholder)}" value="${esc(value)}"></label>
        <div class="modal-actions">
          <button class="outline-btn" id="uiPromptCancel" type="button">Batal</button>
          <button class="primary-btn" id="uiPromptOk" type="button">${esc(confirmText)}</button>
        </div>
      `, (root, wrap, finish, cancelled) => {
        if (cancelled) return resolve(null);
        const inp = wrap.querySelector('#uiPromptIn');
        const submit = () => finish(() => resolve(inp.value));
        wrap.querySelector('#uiPromptOk').onclick = submit;
        wrap.querySelector('#uiPromptCancel').onclick = () => finish(() => resolve(null));
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
        setTimeout(() => { inp.focus(); inp.select(); }, 30);
      });
    });
  }
  function uiConfirm({ title, message = '', confirmText = 'Ya, Lanjutkan', danger = false }) {
    return new Promise(resolve => {
      openStackedDialog(`
        <h2 style="margin-bottom:8px">${esc(title)}</h2>
        ${message ? `<p class="muted" style="font-size:13px;margin:0">${esc(message)}</p>` : ''}
        <div class="modal-actions">
          <button class="outline-btn" id="uiConfirmCancel" type="button">Batal</button>
          <button class="primary-btn" id="uiConfirmOk" type="button" style="${danger ? 'background:var(--red);border-color:var(--red)' : ''}">${esc(confirmText)}</button>
        </div>
      `, (root, wrap, finish, cancelled) => {
        if (cancelled) return resolve(false);
        const okBtn = wrap.querySelector('#uiConfirmOk');
        okBtn.onclick = () => finish(() => resolve(true));
        wrap.querySelector('#uiConfirmCancel').onclick = () => finish(() => resolve(false));
        setTimeout(() => okBtn.focus(), 30);
      });
    });
  }

  // Store status toggle
  function toggleStoreStatus() {
    modal(`
      <h2>Status operasional toko</h2>
      <label class="field"><span>Jam buka / keterangan</span><input id="stHours" value="${esc(db.store.openHours)}"></label>
      <label class="toggle-row"><span>Toko sedang buka</span><label class="switch"><input id="stOpen" type="checkbox" ${db.store.isOpen ? 'checked' : ''}><span class="slider"></span></label></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveStBtn">Simpan</button></div>
    `);
    $('#saveStBtn').onclick = () => {
      db.store.openHours = $('#stHours').value.trim() || 'sampai 21.00';
      db.store.isOpen = $('#stOpen').checked;
      save();
      applyBrand();
      closeModal();
      toast('Status toko diperbarui');
    };
  }
  $('#storeStatusBtn').onclick = toggleStoreStatus;
  $('#mStoreStatusBtn').onclick = toggleStoreStatus;

  // Profile modal
  function openProfile() {
    if (!currentUser) return;
    modal(`
      <h2>Profil Saya</h2>
      <label class="field"><span>Nama lengkap</span><input id="pName" value="${esc(currentUser.name)}"></label>
      <label class="field"><span>Username</span><input id="pUser" value="${esc(currentUser.username)}"></label>
      <label class="field"><span>Password baru (opsional)</span><input id="pPass" type="password" placeholder="Minimal 6 karakter"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveProfBtn">Simpan</button></div>
    `);
    $('#saveProfBtn').onclick = () => {
      const name = $('#pName').value.trim(), username = $('#pUser').value.trim(), pass = $('#pPass').value;
      if (!name || !username) return toast('Nama dan username wajib diisi');
      if (pass && pass.length < 6) return toast('Password minimal 6 karakter');
      currentUser.name = name;
      currentUser.username = username;
      if (pass) currentUser.password = pass;
      save();
      greet();
      closeModal();
      toast('Profil diperbarui');
    };
  }
  $('#profileBtn').onclick = openProfile;
  $('#sideProfileBtn').onclick = openProfile;
  $('#mAvatarBtn').onclick = openProfile;

  // 1. KASIR (POS)
  let posCategory = 'Semua';
  let posSearch = '';
  let payMethod = 'Tunai';
  let cashPaid = 0;

  function drawFilters() {
    $('#filters').innerHTML = getCategories().map(c =>
      `<button class="filter ${c === posCategory ? 'active' : ''}" data-cat="${esc(c)}" type="button">${esc(c)}</button>`
    ).join('');
    $$('#filters .filter').forEach(b => b.onclick = () => {
      posCategory = b.dataset.cat;
      drawFilters();
      drawProducts();
    });
  }

  function drawProducts() {
    const q = posSearch.trim().toLowerCase();
    const list = db.products.filter(p => p.active && (posCategory === 'Semua' || p.category === posCategory) && (!q || [p.name, p.sku, p.category, p.variant].join(' ').toLowerCase().includes(q)));
    $('#productsGrid').innerHTML = list.length ? list.map(p => `
      <button class="product" data-add="${p.id}" type="button">
        <div class="product-art" data-img-prod="${p.id}" style="background:${p.color || '#eef3ee'}">
          <span class="art-pill">${esc(p.badge || p.category.slice(0, 4).toUpperCase())}</span>
        </div>
        <div class="product-name">${esc(p.name)}</div>
        <div class="product-meta">${esc(p.sku || p.category)} · ${p.service ? 'Jasa' : `Stok ${p.stock}${p.weighted ? ' kg' : ''}`}</div>
        <div class="product-foot">
          <span class="price">${fmt(p.price)}${p.weighted ? '/kg' : ''}</span>
          <span class="plus">＋</span>
        </div>
      </button>
    `).join('') : '<div class="muted" style="grid-column:1/-1;text-align:center;padding:34px">Produk tidak ditemukan</div>';

    $$('[data-add]').forEach(b => b.onclick = () => addToCart(b.dataset.add));
    $$('[data-img-prod]').forEach(async box => {
      const p = db.products.find(x => x.id === box.dataset.imgProd);
      if (!p) return;
      const data = await resolveProductImage(p);
      if (data) {
        box.classList.add('has-image');
        box.style.backgroundImage = `url('${data}')`;
      }
    });
  }

  function addToCart(id, weight) {
    const p = db.products.find(x => x.id === id);
    if (!p) return false;
    if (!p.service && !p.weighted && p.stock <= 0) { toast('Stok produk habis'); return false; }
    const inCart = db.cart.filter(x => x.id === id).reduce((s, x) => s + x.qty, 0);
    if (!p.service && !p.weighted && inCart >= p.stock) { toast('Jumlah melebihi stok'); return false; }
    if (p.weighted && weight == null) { openWeight(p); return false; }
    if (p.weighted) {
      const requestedWeight = Number(weight);
      const availableStock = Number(p.stock);
      const currentWeight = db.cart.filter(x => x.id === id && x.weight).reduce((s, x) => s + x.qty, 0);
      if (!Number.isFinite(requestedWeight) || requestedWeight <= 0) {
        toast('Masukkan berat valid');
        return false;
      }
      if (!Number.isFinite(availableStock)) {
        toast('Stok produk tidak valid');
        return false;
      }
      if (availableStock <= 0) {
        toast('Stok produk habis');
        return false;
      }
      if (currentWeight + requestedWeight > availableStock + 1e-9) {
        const remainingGrams = Math.floor(Math.max(0, availableStock - currentWeight) * 1000 + 1e-9);
        toast(`Stok tersisa ${remainingGrams} gram`);
        return false;
      }
    }
    const existing = db.cart.find(x => x.id === id && !x.weight);
    if (p.weighted) db.cart.push({ id, qty: Number(weight), weight: true, note: '' });
    else if (existing) existing.qty++;
    else db.cart.push({ id, qty: 1, note: '' });
    save();
    drawCart();
    if (innerWidth <= 768) toast(p.name + ' ditambahkan');
    return true;
  }

  function openWeight(p) {
    if (!p.weighted) return toast('Pilih produk dengan satuan kg untuk dijual berdasarkan gramasi');
    if (!Number.isFinite(Number(p.stock))) return toast('Stok produk tidak valid');
    if (Number(p.stock) <= 0) return toast('Stok produk habis');
    modal(`
      <h2>⚖ Jual berdasarkan gramasi</h2>
      <p class="muted" style="font-size:12px">${esc(p.name)} · ${fmt(p.price)}/kg</p>
      <label class="field"><span>Berat (gram)</span><input id="wGram" type="number" min="1" step="1" placeholder="Contoh: 250"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="wAdd">Tambahkan</button></div>
    `);
    $('#wAdd').onclick = () => {
      const g = Number($('#wGram').value);
      if (Number.isInteger(g) && g > 0) {
        if (addToCart(p.id, g / 1000)) closeModal();
      }
      else toast('Masukkan berat valid');
    };
  }

  const lineTotal = i => {
    const p = db.products.find(x => x.id === i.id);
    if (!p) return 0;
    const price = i.customPrice ?? p.price;
    return i.weight ? Math.round(price * i.qty) : price * i.qty;
  };
  function totals() {
    const sub = db.cart.reduce((s, i) => s + lineTotal(i), 0);
    const disc = Math.min(db.discount || 0, sub);
    const tax = db.tax || 0;
    return { sub, discount: disc, tax, total: Math.max(0, sub - disc) + tax };
  }

  function drawCart() {
    db.cart = db.cart.filter(i => db.products.some(p => p.id === i.id));
    const count = db.cart.reduce((s, i) => s + (i.weight ? 1 : i.qty), 0);
    const t = totals();
    $('#cartCount').textContent = `${count} item`;
    $('#fabCountBadge').textContent = count;
    $('#fabCountText').textContent = `${count} item`;
    $('#fabTotal').textContent = fmt(t.total) + ' →';
    $('#subtotalText').textContent = fmt(t.sub);
    $('#taxText').textContent = fmt(t.tax);
    $('#totalText').textContent = fmt(t.total);
    $('#discountLabel').textContent = t.discount ? `- ${fmt(t.discount)}` : '+ Atur';

    const curCust = $('#saleCustomer').value;
    $('#saleCustomer').innerHTML = '<option value="">Pelanggan umum</option>' +
      db.customers.map(c => `<option value="${c.id}" ${c.id === curCust ? 'selected' : ''}>${esc(c.name)} · ${esc(c.phone)}</option>`).join('');

    $('#cartItems').innerHTML = db.cart.length ? db.cart.map((i, idx) => {
      const p = db.products.find(x => x.id === i.id);
      if (!p) return '';
      const unitPrice = i.customPrice ?? p.price;
      return `
        <div class="cart-item">
          <div class="cart-thumb" style="background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
          <div class="cart-info">
            <b>${esc(p.name)}</b>
            <small>${i.weight ? `${Math.round(i.qty * 1000)}g · ${fmt(unitPrice)}/kg` : `${i.qty} × ${fmt(unitPrice)}`}</small>
            <div class="qty-row">
              <button class="qty-btn" data-qty="${idx}" data-d="-1" type="button">−</button>
              <span class="qty-val">${i.weight ? Math.round(i.qty * 1000) + 'g' : i.qty}</span>
              <button class="qty-btn" data-qty="${idx}" data-d="1" type="button">＋</button>
            </div>
          </div>
          <div class="cart-price-col">
            <b>${fmt(lineTotal(i))}</b>
            <button class="cart-del" data-del="${idx}" type="button" title="Hapus">✕</button>
          </div>
        </div>`;
    }).join('') : '<div class="muted" style="text-align:center;padding:28px 10px">Keranjang masih kosong</div>';

    $$('[data-qty]').forEach(b => b.onclick = () => {
      const i = db.cart[+b.dataset.qty], d = Number(b.dataset.d);
      if (i.weight) {
        const p = db.products.find(x => x.id === i.id);
        const nextWeight = Math.max(0.001, +(i.qty + d * 0.05).toFixed(3));
        const currentWeight = db.cart.filter(x => x.id === i.id && x.weight).reduce((s, x) => s + x.qty, 0);
        if (d > 0 && p) {
          const availableStock = Number(p.stock);
          if (!Number.isFinite(availableStock)) return toast('Stok produk tidak valid');
          if (currentWeight - i.qty + nextWeight > availableStock + 1e-9) {
            const remainingGrams = Math.floor(Math.max(0, availableStock - currentWeight) * 1000 + 1e-9);
            return toast(`Stok tersisa ${remainingGrams} gram`);
          }
        }
        i.qty = nextWeight;
      }
      else i.qty += d;
      if (i.qty <= 0) db.cart.splice(+b.dataset.qty, 1);
      save();
      drawCart();
    });
    $$('[data-del]').forEach(b => b.onclick = () => {
      db.cart.splice(+b.dataset.del, 1);
      save();
      drawCart();
    });

    const isPos = $('.page.active')?.id === 'page-pos';
    $('#cartFab').classList.toggle('hidden', !db.cart.length || !isPos);

    // Update top today badge (local date)
    const todayStr = toDateInputValue(new Date());
    const todaySum = db.transactions.filter(x => x.status !== 'Dibatalkan' && toDateInputValue(new Date(x.date)) === todayStr).reduce((s, x) => s + x.total, 0);
    $('#posTodayBadge').textContent = 'Penjualan hari ini: ' + fmt(todaySum);
  }

  function processBarcodeScan(rawCode) {
    const code = String(rawCode || '').trim().toLowerCase();
    if (!code) return false;
    const exact = db.products.find(p => p.active && String(p.sku || '').trim().toLowerCase() === code);
    if (exact) {
      addToCart(exact.id);
      $('#searchInput').value = '';
      posSearch = '';
      drawProducts();
      toast('Scan: ' + exact.name);
      return true;
    }
    toast(`Kode / SKU "${String(rawCode || '').trim()}" tidak ditemukan`);
    return false;
  }

  $('#searchInput').oninput = e => {
    posSearch = e.target.value;
    drawProducts();
  };
  $('#searchInput').onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      processBarcodeScan($('#searchInput').value);
    }
  };

  // Global hardware barcode scanner support (USB/Bluetooth HID keyboard mode)
  (() => {
    let buf = '';
    let lastKeyTime = 0;
    document.addEventListener('keydown', e => {
      if (!$('#page-pos')?.classList.contains('active')) return;
      if ($('#modalBackdrop')?.classList.contains('show')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const now = Date.now();
      if (now - lastKeyTime > 80) buf = '';
      lastKeyTime = now;
      if (e.key === 'Enter') {
        if (buf.length >= 3) {
          e.preventDefault();
          processBarcodeScan(buf);
        }
        buf = '';
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buf += e.key;
      }
    });
  })();
  $('#weightBtn').onclick = () => {
    const p = db.products.find(x => x.active && x.weighted);
    if (p) openWeight(p);
    else toast('Tambahkan produk dengan satuan kg terlebih dahulu');
  };
  $('#discountBtn').onclick = () => {
    modal(`
      <h2>Diskon transaksi</h2>
      <label class="field"><span>Nominal diskon (Rp)</span><input id="dIn" type="number" min="0" value="${db.discount || ''}"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="dSave">Simpan</button></div>
    `);
    $('#dSave').onclick = () => { db.discount = Math.max(0, Number($('#dIn').value)); save(); drawCart(); closeModal(); };
  };
  $('#taxBtn').onclick = () => {
    modal(`
      <h2>Pajak / biaya layanan</h2>
      <label class="field"><span>Nominal biaya (Rp)</span><input id="tIn" type="number" min="0" value="${db.tax || ''}"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="tSave">Simpan</button></div>
    `);
    $('#tSave').onclick = () => { db.tax = Math.max(0, Number($('#tIn').value)); save(); drawCart(); closeModal(); };
  };

  $('#cartFab').onclick = () => { $('#cartPanel').classList.add('mobile-open'); $('#cartFab').classList.add('hidden'); };
  $('#closeCart').onclick = () => { $('#cartPanel').classList.remove('mobile-open'); $('#cartFab').classList.toggle('hidden', !db.cart.length); };
  $('#openBillsQuickBtn').onclick = () => navTo('finance');

  $('#saveOpenBillBtn').onclick = () => {
    if (!db.cart.length) return toast('Keranjang masih kosong');
    const cust = db.customers.find(c => c.id === $('#saleCustomer').value);
    const t = totals();
    db.openBills.unshift({
      id: 'OB-' + Date.now().toString().slice(-5),
      createdAt: new Date().toISOString(),
      customerId: cust?.id || '',
      customerName: cust ? (cust.pets[0]?.name ? `${cust.pets[0].name} · ${cust.name}` : cust.name) : 'Pelanggan umum',
      items: db.cart.map(i => ({ ...i })),
      discount: t.discount,
      tax: t.tax,
      total: t.total
    });
    db.cart = [];
    db.discount = 0;
    db.tax = 0;
    save();
    renderAll();
    toast('Disimpan ke Open Bill');
  };

  $('#checkoutBtn').onclick = () => {
    if (!db.cart.length) return toast('Keranjang masih kosong');
    payMethod = 'Tunai';
    cashPaid = totals().total;
    drawPaymentModal();
  };

  function drawPaymentModal() {
    const t = totals();
    const enabled = Object.entries(db.store.paymentMethods || { Tunai: true, QRIS: true, Transfer: true, Hutang: true })
      .filter(([, v]) => v).map(([k]) => k);
    if (!enabled.includes(payMethod)) payMethod = enabled[0] || 'Tunai';

    modal(`
      <h2>Pembayaran</h2>
      <div style="background:var(--green2);border-radius:12px;padding:13px 15px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <span style="font-weight:600;color:var(--green)">Total tagihan</span>
        <b style="font:800 20px Manrope;color:var(--green)">${fmt(t.total)}</b>
      </div>
      <div class="pay-methods">
        ${enabled.map(m => `<button class="method ${payMethod === m ? 'active' : ''}" data-pm="${m}" type="button">${m}</button>`).join('')}
      </div>
      <div id="cashBox" style="${payMethod === 'Tunai' ? '' : 'display:none'}">
        <label class="field"><span>Uang diterima</span><input id="cashIn" type="number" min="0" value="${cashPaid}"></label>
        <div class="quick-cash">
          ${[t.total, Math.ceil(t.total / 10000) * 10000, 50000, 100000].filter((v, i, a) => v >= t.total && a.indexOf(v) === i).map(v =>
            `<button type="button" data-qc="${v}">${v === t.total ? 'Uang pas' : fmt(v)}</button>`
          ).join('')}
        </div>
        <div class="total-line"><span>Kembalian</span><b id="changeOut">${fmt(Math.max(0, cashPaid - t.total))}</b></div>
      </div>
      ${payMethod === 'Hutang' ? `<p class="muted" style="font-size:12px;background:var(--peach);color:var(--peach-ink);padding:10px;border-radius:10px">Transaksi ini akan dicatat sebagai <b>Belum lunas</b> di menu Keuangan &gt; Daftar Hutang.</p>` : ''}
      <div class="modal-actions">
        <button class="outline-btn" data-close>Batal</button>
        <button class="primary-btn" id="finishSaleBtn">Selesaikan transaksi</button>
      </div>
    `);

    $$('[data-pm]').forEach(b => b.onclick = () => {
      payMethod = b.dataset.pm;
      cashPaid = payMethod === 'Tunai' ? Math.max(cashPaid, t.total) : 0;
      drawPaymentModal();
    });
    $$('[data-qc]').forEach(b => b.onclick = () => {
      cashPaid = Number(b.dataset.qc);
      $('#cashIn').value = cashPaid;
      $('#changeOut').textContent = fmt(Math.max(0, cashPaid - t.total));
    });
    if ($('#cashIn')) {
      $('#cashIn').oninput = e => {
        cashPaid = Number(e.target.value);
        $('#changeOut').textContent = fmt(Math.max(0, cashPaid - t.total));
      };
    }
    $('#finishSaleBtn').onclick = finishSale;
  }

  function finishSale() {
    if (!db.cart.length) return toast('Keranjang masih kosong');
    const t = totals();
    const requestedByProduct = new Map();
    for (const item of db.cart) {
      const p = db.products.find(x => x.id === item.id);
      if (!p) return toast('Ada produk di keranjang yang sudah dihapus. Muat ulang keranjang.');
      requestedByProduct.set(item.id, (requestedByProduct.get(item.id) || 0) + item.qty);
    }
    for (const [id, qty] of requestedByProduct) {
      const p = db.products.find(x => x.id === id);
      if (p && !p.service) {
        const availableStock = Number(p.stock);
        if (!Number.isFinite(availableStock)) return toast(`Stok ${p.name} tidak valid`);
        if (qty > availableStock + 1e-9) return toast(`Stok ${p.name} tidak mencukupi (tersisa ${availableStock})`);
      }
    }
    if (payMethod === 'Tunai' && cashPaid < t.total) return toast('Uang tunai belum mencukupi');
    const cust = db.customers.find(c => c.id === $('#saleCustomer').value);
    if (payMethod === 'Hutang' && !cust) return toast('Pilih pelanggan terlebih dahulu untuk transaksi Hutang');
    const txnId = 'TRX-' + Date.now().toString().slice(-6);

    const items = db.cart.map(i => {
      const p = db.products.find(x => x.id === i.id);
      if (!p.service) {
        p.stock = Math.max(0, +(p.stock - i.qty).toFixed(i.weight ? 3 : 2));
        db.stockMoves.unshift({
          id: 'sm-' + Date.now() + Math.random(),
          date: new Date().toISOString(),
          productId: p.id,
          name: p.name,
          sku: p.sku,
          type: 'Penjualan',
          qty: -i.qty,
          after: p.stock,
          note: txnId,
          user: currentUser?.name?.split(' ')[0] || 'Kasir'
        });
      }
      return { id: p.id, name: p.name, sku: p.sku, qty: i.qty, weight: !!i.weight, price: i.customPrice ?? p.price, cost: p.cost || 0, total: lineTotal(i) };
    });

    const sale = {
      id: txnId,
      date: new Date().toISOString(),
      cashier: currentUser?.name || 'Admin',
      customerId: cust?.id || '',
      customerName: cust?.name || 'Pelanggan umum',
      items,
      subtotal: t.sub,
      discount: t.discount,
      tax: t.tax,
      total: t.total,
      payment: payMethod,
      status: payMethod === 'Hutang' ? 'Belum lunas' : 'Selesai',
      cash: payMethod === 'Tunai' ? cashPaid : 0
    };
    db.transactions.unshift(sale);

    if (payMethod === 'Hutang') {
      db.debts.unshift({
        id: 'DB-' + Date.now().toString().slice(-5),
        txnId: sale.id,
        customerId: cust.id,
        customerName: cust.name,
        totalBill: sale.total,
        paid: 0,
        remaining: sale.total,
        createdAt: sale.date,
        payments: []
      });
    }

    db.cart = [];
    db.discount = 0;
    db.tax = 0;
    save();
    closeModal();
    renderAll();
    showReceipt(sale, { autoPrint: true });
  }

  // ---- THERMAL PRINTER (BLUETOOTH, SERIAL/COM, WEBUSB) ----
  const thermalPrinter = (() => {
    const BLE_SERVICES = [
      '000018f0-0000-1000-8000-00805f9b34fb',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      '0000ffe0-0000-1000-8000-00805f9b34fb',
      '0000ff00-0000-1000-8000-00805f9b34fb',
      '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
    ];
    const BLE_CHARS = [
      '00002af1-0000-1000-8000-00805f9b34fb',
      'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
      '49535343-8841-43f4-a8d4-ecbe34729bb3',
      '0000ffe1-0000-1000-8000-00805f9b34fb',
      '0000ff02-0000-1000-8000-00805f9b34fb',
      '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
    ];

    const state = {
      type: null, // 'bluetooth' | 'serial' | 'usb'
      name: '',
      bleDevice: null,
      bleChar: null,
      serialPort: null,
      serialWriter: null,
      usbDevice: null,
      usbEndpoint: 0,
      usbInterface: 0,
      writeChain: Promise.resolve(),
      onStatusChange: null
    };

    const notify = () => {
      if (typeof state.onStatusChange === 'function') state.onStatusChange(getStatus());
    };

    function getStatus() {
      const connected = Boolean(
        (state.type === 'bluetooth' && state.bleDevice?.gatt?.connected && state.bleChar) ||
        (state.type === 'serial' && state.serialPort?.writable) ||
        (state.type === 'usb' && state.usbDevice?.opened)
      );
      return {
        connected,
        type: connected ? state.type : null,
        name: connected ? state.name : (db.store.printer?.deviceName || '')
      };
    }

    async function disconnect(silent = false) {
      try {
        if (state.bleDevice?.gatt?.connected) state.bleDevice.gatt.disconnect();
      } catch {}
      try {
        if (state.serialWriter) {
          try { await state.serialWriter.abort(); } catch {}
          try { state.serialWriter.releaseLock(); } catch {}
          state.serialWriter = null;
        }
        if (state.serialPort) await state.serialPort.close();
      } catch {}
      try {
        if (state.usbDevice?.opened) {
          try { await state.usbDevice.releaseInterface(state.usbInterface); } catch {}
          await state.usbDevice.close();
        }
      } catch {}
      state.type = null;
      state.name = '';
      state.bleDevice = null;
      state.bleChar = null;
      state.serialPort = null;
      state.serialWriter = null;
      state.usbDevice = null;
      state.usbEndpoint = 0;
      state.usbInterface = 0;
      notify();
      if (!silent) toast('Koneksi printer diputus');
    }

    async function connectBluetooth() {
      if (!navigator.bluetooth) {
        throw new Error('Browser ini belum mendukung Web Bluetooth. Gunakan Chrome/Edge di Android atau Desktop (HTTPS/localhost).');
      }
      await disconnect(true);
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLE_SERVICES
      });
      const server = await device.gatt.connect();
      const services = await server.getPrimaryServices();
      let writableChar = null;
      for (const svc of services) {
        const chars = await svc.getCharacteristics();
        const preferred = chars.find(c => BLE_CHARS.includes(c.uuid.toLowerCase()) && (c.properties.write || c.properties.writeWithoutResponse));
        if (preferred) { writableChar = preferred; break; }
        const fallback = chars.find(c => c.properties.write || c.properties.writeWithoutResponse);
        if (fallback && !writableChar) writableChar = fallback;
      }
      if (!writableChar) {
        device.gatt.disconnect();
        throw new Error('Printer Bluetooth tidak memiliki karakteristik tulis (GATT Write) yang kompatibel.');
      }
      device.addEventListener('gattserverdisconnected', () => {
        if (state.bleDevice === device) {
          state.type = null;
          state.bleChar = null;
          notify();
        }
      });
      state.type = 'bluetooth';
      state.name = device.name || 'Printer Bluetooth';
      state.bleDevice = device;
      state.bleChar = writableChar;
      db.store.printer.mode = 'bluetooth';
      db.store.printer.deviceName = state.name;
      save();
      notify();
      return getStatus();
    }

    async function openSerialPort(port, baudRate) {
      if (!port.writable) await port.open({ baudRate: Number(baudRate) || 9600 });
      const info = port.getInfo ? port.getInfo() : {};
      const label = info.usbVendorId
        ? `Printer Kabel (VID:${info.usbVendorId.toString(16).toUpperCase()})`
        : 'Printer Kabel (Serial/COM)';
      state.type = 'serial';
      state.name = label;
      state.serialPort = port;
      db.store.printer.mode = 'serial';
      db.store.printer.deviceName = label;
      save();
      notify();
      return getStatus();
    }

    async function connectSerial(baudRate = db.store.printer?.baudRate || 9600) {
      if (!navigator.serial) {
        throw new Error('Browser ini belum mendukung Web Serial. Gunakan Chrome/Edge di Desktop (HTTPS/localhost).');
      }
      await disconnect(true);
      const port = await navigator.serial.requestPort();
      return openSerialPort(port, baudRate);
    }

    async function openUsbDevice(device) {
      if (!device.opened) await device.open();
      if (device.configuration === null && device.configurations?.length) {
        await device.selectConfiguration(device.configurations[0].configurationValue);
      }
      let targetIface = null;
      let targetEp = null;
      const interfaces = device.configuration?.interfaces || [];
      for (const iface of interfaces) {
        for (const alt of iface.alternates || []) {
          const ep = (alt.endpoints || []).find(e => e.direction === 'out' && e.type === 'bulk');
          if (ep && (alt.interfaceClass === 7 || !targetEp)) {
            targetIface = { number: iface.interfaceNumber, alternate: alt.alternateSetting };
            targetEp = ep.endpointNumber;
            if (alt.interfaceClass === 7) break;
          }
        }
        if (targetIface && targetEp) break;
      }
      if (targetIface === null || targetEp === null) {
        await device.close();
        throw new Error('Endpoint cetak USB (Bulk OUT) tidak ditemukan pada perangkat ini.');
      }
      await device.claimInterface(targetIface.number);
      if (targetIface.alternate) {
        try { await device.selectAlternateInterface(targetIface.number, targetIface.alternate); } catch {}
      }
      state.type = 'usb';
      state.name = device.productName || 'Printer Kabel USB';
      state.usbDevice = device;
      state.usbInterface = targetIface.number;
      state.usbEndpoint = targetEp;
      db.store.printer.mode = 'usb';
      db.store.printer.deviceName = state.name;
      save();
      notify();
      return getStatus();
    }

    async function connectUSB() {
      if (!navigator.usb) {
        throw new Error('Browser ini belum mendukung WebUSB. Gunakan Chrome/Edge (HTTPS/localhost).');
      }
      await disconnect(true);
      const device = await navigator.usb.requestDevice({ filters: [] });
      return openUsbDevice(device);
    }

    async function tryAutoReconnect() {
      const mode = db.store.printer?.mode;
      try {
        if (mode === 'serial' && navigator.serial?.getPorts) {
          const ports = await navigator.serial.getPorts();
          if (ports.length) await openSerialPort(ports[0], db.store.printer?.baudRate || 9600);
        } else if (mode === 'usb' && navigator.usb?.getDevices) {
          const devices = await navigator.usb.getDevices();
          if (devices.length) await openUsbDevice(devices[0]);
        }
      } catch {
        // Silent fallback: user can reconnect manually when ready
      }
    }

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    async function writeBleChunks(bytes, chunkSize) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const slice = bytes.slice(i, i + chunkSize);
        if (state.bleChar.properties.writeWithoutResponse && state.bleChar.writeValueWithoutResponse) {
          await state.bleChar.writeValueWithoutResponse(slice);
        } else {
          await state.bleChar.writeValue(slice);
        }
        await sleep(12);
      }
    }

    async function writeSerialWithTimeout(bytes, timeoutMs = 8000) {
      const writable = state.serialPort?.writable;
      if (!writable) throw new Error('Port Serial tidak tersedia.');
      if (writable.locked && !state.serialWriter) {
        throw new Error('Port Serial sedang sibuk/terkunci. Putuskan lalu hubungkan ulang printer.');
      }
      const writer = state.serialWriter || writable.getWriter();
      state.serialWriter = writer;
      let timer;
      try {
        const writeTask = (async () => {
          for (let i = 0; i < bytes.length; i += 256) {
            await writer.write(bytes.slice(i, i + 256));
          }
        })();
        const timeoutTask = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Printer tidak merespons (timeout). Pastikan printer menyala & port COM benar.')), timeoutMs);
        });
        await Promise.race([writeTask, timeoutTask]);
      } catch (err) {
        try { await writer.abort(); } catch {}
        throw err;
      } finally {
        clearTimeout(timer);
        try { writer.releaseLock(); } catch {}
        state.serialWriter = null;
      }
    }

    function writeBytes(bytes) {
      const run = state.writeChain.then(async () => {
        const status = getStatus();
        if (!status.connected) {
          throw new Error('Printer belum terhubung. Hubungkan lewat Bluetooth atau Kabel di Pengaturan.');
        }
        if (state.type === 'bluetooth') {
          try {
            await writeBleChunks(bytes, 100);
          } catch {
            await writeBleChunks(bytes, 20);
          }
          return;
        }
        if (state.type === 'serial') {
          await writeSerialWithTimeout(bytes);
          return;
        }
        if (state.type === 'usb') {
          await state.usbDevice.transferOut(state.usbEndpoint, bytes);
        }
      });
      state.writeChain = run.catch(() => {});
      return run;
    }

    const cleanAscii = str => String(str ?? '')
      .replace(/×/g, 'x')
      .replace(/[^\x20-\x7E\n]/g, '')
      .trim();

    function wrapText(text, width) {
      const words = cleanAscii(text).split(/\s+/).filter(Boolean);
      const lines = [];
      let line = '';
      for (const w of words) {
        if (!line) {
          line = w.length > width ? w.slice(0, width) : w;
        } else if (line.length + 1 + w.length <= width) {
          line += ' ' + w;
        } else {
          lines.push(line);
          line = w.length > width ? w.slice(0, width) : w;
        }
      }
      if (line) lines.push(line);
      return lines.length ? lines : [''];
    }

    function lrLine(left, right, width) {
      const l = cleanAscii(left);
      const r = cleanAscii(right);
      const space = width - l.length - r.length;
      if (space >= 1) return l + ' '.repeat(space) + r;
      const maxL = Math.max(1, width - r.length - 1);
      return l.slice(0, maxL) + ' ' + r;
    }

    function encodeEscPos(commands) {
      const out = [];
      const pushStr = s => {
        for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7F);
      };
      for (const cmd of commands) {
        if (typeof cmd === 'string') pushStr(cmd);
        else if (Array.isArray(cmd)) out.push(...cmd);
      }
      return new Uint8Array(out);
    }

    function buildReceiptCommands(s) {
      const w = db.store.paperSize === '80mm' ? 48 : 32;
      const dash = '-'.repeat(w) + '\n';
      const cmds = [
        [0x1B, 0x40],       // ESC @ Initialize
        [0x1B, 0x61, 0x01], // Center
        [0x1B, 0x45, 0x01], // Bold ON
        [0x1D, 0x21, 0x01], // Double height
        cleanAscii(db.store.name || 'PET SHOP').toUpperCase() + '\n',
        [0x1D, 0x21, 0x00], // Normal size
        [0x1B, 0x45, 0x00]  // Bold OFF
      ];
      if (db.store.address) wrapText(db.store.address, w).forEach(l => cmds.push(l + '\n'));
      if (db.store.phone) cmds.push(cleanAscii(db.store.phone) + '\n');
      cmds.push([0x1B, 0x61, 0x00], dash); // Left align
      cmds.push(`No       : ${cleanAscii(s.id)}\n`);
      cmds.push(`Tanggal  : ${cleanAscii(fmtDateTime(s.date))}\n`);
      cmds.push(`Kasir    : ${cleanAscii(s.cashier)}\n`);
      cmds.push(`Pelanggan: ${cleanAscii(s.customerName)}\n`);
      cmds.push(dash);

      for (const i of s.items) {
        wrapText(i.name, w).forEach(l => cmds.push(l + '\n'));
        const qtyLabel = i.weight ? `${Math.round(i.qty * 1000)}g` : `${i.qty} x ${fmt(i.price)}`;
        cmds.push(lrLine('  ' + qtyLabel, fmt(i.total), w) + '\n');
      }
      cmds.push(dash);
      cmds.push(lrLine('Subtotal', fmt(s.subtotal), w) + '\n');
      if (s.discount) cmds.push(lrLine('Diskon', '-' + fmt(s.discount), w) + '\n');
      if (s.tax) cmds.push(lrLine('Biaya layanan', fmt(s.tax), w) + '\n');
      cmds.push([0x1B, 0x45, 0x01]); // Bold ON
      cmds.push(lrLine('TOTAL', fmt(s.total), w) + '\n');
      cmds.push([0x1B, 0x45, 0x00]); // Bold OFF
      cmds.push(lrLine(s.payment, s.payment === 'Tunai' ? fmt(s.cash) : s.status, w) + '\n');
      if (s.payment === 'Tunai') {
        cmds.push(lrLine('Kembalian', fmt(Math.max(0, s.cash - s.total)), w) + '\n');
      }
      cmds.push(dash);
      cmds.push([0x1B, 0x61, 0x01]); // Center
      const footerLines = String(db.store.receiptFooter || '').split('\n');
      for (const fl of footerLines) {
        if (fl.trim()) wrapText(fl, w).forEach(l => cmds.push(l + '\n'));
      }
      cmds.push('\n\n\n');
      if (db.store.printer?.autoCut !== false) {
        cmds.push([0x1D, 0x56, 0x42, 0x00]); // GS V 66 0 Partial cut
      }
      return encodeEscPos(cmds);
    }

    async function printReceipt(s) {
      const bytes = buildReceiptCommands(s);
      await writeBytes(bytes);
    }

    async function printTest() {
      const w = db.store.paperSize === '80mm' ? 48 : 32;
      const dash = '-'.repeat(w) + '\n';
      const st = getStatus();
      const cmds = [
        [0x1B, 0x40],
        [0x1B, 0x61, 0x01],
        [0x1B, 0x45, 0x01],
        cleanAscii(db.store.name || 'PET SHOP').toUpperCase() + '\n',
        [0x1B, 0x45, 0x00],
        'TES CETAK PRINTER THERMAL\n',
        dash,
        [0x1B, 0x61, 0x00],
        `Koneksi : ${cleanAscii((st.type || '-').toUpperCase())}\n`,
        `Perangkat: ${cleanAscii(st.name || '-')}\n`,
        `Kertas  : ${db.store.paperSize || '58mm'} (${w} kolom)\n`,
        `Waktu   : ${cleanAscii(fmtDateTime(new Date().toISOString()))}\n`,
        dash,
        [0x1B, 0x61, 0x01],
        'Printer siap digunakan!\n\n\n'
      ];
      if (db.store.printer?.autoCut !== false) cmds.push([0x1D, 0x56, 0x42, 0x00]);
      await writeBytes(encodeEscPos(cmds));
    }

    async function openCashDrawer(pin = db.store.printer?.drawerPin || 2) {
      const m = Number(pin) === 5 ? 1 : 0;
      const bytes = new Uint8Array([0x1B, 0x70, m, 0x19, 0xFA]);
      await writeBytes(bytes);
    }

    return {
      getStatus,
      connectBluetooth,
      connectSerial,
      connectUSB,
      disconnect,
      printReceipt,
      printTest,
      openCashDrawer,
      tryAutoReconnect,
      setStatusListener(fn) { state.onStatusChange = fn; }
    };
  })();

  function showReceipt(s, opts = {}) {
    if (!s) return;
    const is80 = db.store.paperSize === '80mm';
    const st = thermalPrinter.getStatus();
    modal(`
      <div class="receipt ${is80 ? 'paper-80' : 'paper-58'}">
        ${cachedLogo ? `<img src="${cachedLogo}" alt="Logo" style="width:38px;height:38px;object-fit:contain;display:block;margin:0 auto 6px;border-radius:8px">` : ''}
        <h2>${cachedLogo ? '' : '🐾 '}${esc(db.store.name || 'PET SHOP')}</h2>
        <div class="center" style="font-size:11px">${esc(db.store.address || '')}<br>${esc(db.store.phone || '')}</div>
        <hr>
        <div>No: ${esc(s.id)}</div>
        <div>${fmtDateTime(s.date)}</div>
        <div>Kasir: ${esc(s.cashier)}</div>
        <div>Pelanggan: ${esc(s.customerName)}</div>
        <hr>
        ${s.items.map(i => `
          <div style="margin:6px 0">
            <div>${esc(i.name)}</div>
            <div class="receipt-row"><span>${i.weight ? Math.round(i.qty * 1000) + 'g' : i.qty + ' × ' + fmt(i.price)}</span><span>${fmt(i.total)}</span></div>
          </div>
        `).join('')}
        <hr>
        <div class="receipt-row"><span>Subtotal</span><span>${fmt(s.subtotal)}</span></div>
        ${s.discount ? `<div class="receipt-row"><span>Diskon</span><span>-${fmt(s.discount)}</span></div>` : ''}
        ${s.tax ? `<div class="receipt-row"><span>Biaya layanan</span><span>${fmt(s.tax)}</span></div>` : ''}
        <div class="receipt-row" style="font-weight:bold;font-size:14px"><span>TOTAL</span><span>${fmt(s.total)}</span></div>
        <div class="receipt-row"><span>${esc(s.payment)}</span><span>${s.payment === 'Tunai' ? fmt(s.cash) : esc(s.status)}</span></div>
        ${s.payment === 'Tunai' ? `<div class="receipt-row"><span>Kembalian</span><span>${fmt(Math.max(0, s.cash - s.total))}</span></div>` : ''}
        <hr>
        <div class="center" style="font-size:11px;white-space:pre-line">${esc(db.store.receiptFooter || '')}</div>
      </div>
      <div class="modal-actions" style="justify-content:center;flex-wrap:wrap">
        <button class="outline-btn" id="printBtn" type="button">Cetak Struk</button>
        <button class="outline-btn" id="waReceiptBtn" type="button">Kirim WA</button>
        <button class="outline-btn" id="printPdfBtn" type="button">Cetak / PDF</button>
        <button class="primary-btn" data-close type="button">Selesai</button>
      </div>
    `);
    $('#waReceiptBtn').onclick = async () => {
      let rawPhone = db.customers.find(c => c.id === s.customerId)?.phone || '';
      const normPhone = v => {
        const d = String(v || '').replace(/\D/g, '');
        return d.startsWith('0') ? '62' + d.slice(1) : d;
      };
      let waPhone = normPhone(rawPhone);
      if (!waPhone) {
        const input = await uiPrompt({
          title: 'Kirim Struk ke WhatsApp',
          message: 'Masukkan nomor WhatsApp pelanggan:',
          placeholder: 'Contoh: 081234567890',
          confirmText: 'Kirim WA',
          inputType: 'tel'
        });
        waPhone = normPhone(input);
        if (!waPhone) return;
      }
      const lines = [
        `*${db.store.name || 'PET SHOP'}*`,
        `No: ${s.id}`,
        `Tanggal: ${fmtDateTime(s.date)}`,
        `Pelanggan: ${s.customerName}`,
        '--------------------------------',
        ...s.items.map(i => `${i.name} (${i.weight ? Math.round(i.qty * 1000) + 'g' : i.qty + ' x ' + fmt(i.price)}) = ${fmt(i.total)}`),
        '--------------------------------',
        `Subtotal: ${fmt(s.subtotal)}`,
        ...(s.discount ? [`Diskon: -${fmt(s.discount)}`] : []),
        ...(s.tax ? [`Biaya layanan: ${fmt(s.tax)}`] : []),
        `*TOTAL: ${fmt(s.total)}*`,
        `${s.payment}: ${s.payment === 'Tunai' ? fmt(s.cash) : s.status}`,
        ...(s.payment === 'Tunai' ? [`Kembalian: ${fmt(Math.max(0, s.cash - s.total))}`] : []),
        ...(db.store.receiptFooter ? ['', db.store.receiptFooter] : [])
      ];
      const win = window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
      if (!win) toast('Pop-up WhatsApp diblokir browser. Izinkan pop-up untuk situs ini.', true);
    };
    const doThermalPrint = async (isAuto = false) => {
      const btn = $('#printBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Mencetak...'; }
      try {
        await thermalPrinter.printReceipt(s);
        if (isAuto && s.payment === 'Tunai' && db.store.printer?.openDrawerAuto) {
          try { await thermalPrinter.openCashDrawer(); } catch {}
        }
        toast('Struk berhasil dicetak ke printer');
      } catch (err) {
        toast(err?.message || 'Gagal mencetak ke printer', true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Cetak Struk'; }
      }
    };
    $('#printBtn').onclick = () => {
      if (thermalPrinter.getStatus().connected) doThermalPrint(false);
      else toast('Mesin printer belum terhubung. Hubungkan di Pengaturan atau gunakan Cetak / PDF.');
    };
    $('#printPdfBtn').onclick = () => window.print();
    if (opts.autoPrint && db.store.printer?.autoPrint && st.connected) {
      doThermalPrint(true);
    } else if (opts.autoPrint && s.payment === 'Tunai' && db.store.printer?.openDrawerAuto && st.connected) {
      thermalPrinter.openCashDrawer().catch(() => {});
    }
  }

  // 2. RINGKASAN (DASHBOARD)
  function getPeriodStart(period) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === 'week') d.setDate(d.getDate() - 6);
    else if (period === 'month') d.setDate(1);
    else if (period === 'all') return new Date(0);
    return d;
  }

  function toDateInputValue(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function parseDateInput(value, endOfDay = false) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (endOfDay) date.setHours(23, 59, 59, 999);
    return date;
  }

  function updateDashboardDateLimits(changedInput) {
    const startInput = $('#dashboardStartDate');
    const endInput = $('#dashboardEndDate');
    const todayValue = toDateInputValue(new Date());
    if (startInput.value > endInput.value) {
      if (changedInput === startInput) endInput.value = startInput.value;
      else startInput.value = endInput.value;
    }
    startInput.max = endInput.value || todayValue;
    endInput.min = startInput.value;
    endInput.max = todayValue;
    renderDashboard();
  }

  function renderDashboard() {
    const period = $('#periodSelect')?.value || 'today';
    const startInput = $('#dashboardStartDate');
    const endInput = $('#dashboardEndDate');
    const now = new Date();
    if (!startInput.value) startInput.value = toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1));
    if (!endInput.value) endInput.value = toDateInputValue(now);
    if (startInput.value > endInput.value) startInput.value = endInput.value;
    startInput.max = endInput.value;
    endInput.min = startInput.value;
    endInput.max = toDateInputValue(now);
    const dateRange = $('#dashboardDateRange');
    dateRange.hidden = period !== 'range';
    const start = period === 'range' ? parseDateInput(startInput.value) : getPeriodStart(period);
    const end = period === 'range'
      ? parseDateInput(endInput.value, true)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const inPeriod = value => {
      const time = new Date(value).getTime();
      return Number.isFinite(time) && time >= start.getTime() && time <= end.getTime();
    };
    const txns = db.transactions.filter(t => t.status !== 'Dibatalkan' && inPeriod(t.date));
    const revenue = txns.reduce((s, t) => s + t.total, 0);
    const cogs = txns.reduce((s, t) => s + t.items.reduce((a, i) => a + (i.cost || 0) * i.qty, 0), 0);
    const expenses = db.expenses.filter(e => inPeriod(e.date)).reduce((s, e) => s + e.amount, 0);
    const netProfit = revenue - cogs - expenses;
    const lowProducts = db.products.filter(p => p.active && !p.service && p.stock <= p.min);
    const rangeLabel = period === 'range'
      ? `${start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} – ${end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`
      : period === 'week' ? '7 hari terakhir' : period === 'month' ? 'Bulan ini' : 'Hari ini';
    $('#dashboardSub').textContent = period === 'range'
      ? `Menampilkan data ${rangeLabel}`
      : 'Pantau kondisi toko dengan ringkasan yang mudah dibaca';
    $('#dashboardChartTitle').textContent = `Penjualan · ${rangeLabel}`;
    $('#dashboardChartSub').textContent = 'Tren omzet dalam periode terpilih';
    $('#dashboardChartBadge').textContent = rangeLabel;

    const cards = [
      ['Penjualan', fmt(revenue), `${txns.length} transaksi`, ''],
      ['Transaksi selesai', txns.length, 'Periode terpilih', 'muted'],
      ['Laba bersih', fmt(netProfit), 'Setelah HPP & biaya', ''],
      ['Stok menipis', `${lowProducts.length} produk`, 'Perlu dicek', 'warn']
    ];
    $('#metrics').innerHTML = cards.map(c => `
      <div class="metric">
        <div class="metric-label">${c[0]}</div>
        <div class="metric-val">${c[1]}</div>
        <div class="metric-foot ${c[3]}">${c[2]}</div>
      </div>
    `).join('');

    const firstDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    const dayCount = Math.max(1, Math.floor((lastDay - firstDay) / 86400000) + 1);
    const daysPerBucket = Math.max(1, Math.ceil(dayCount / 12));
    const buckets = [];
    for (let offset = 0; offset < dayCount; offset += daysPerBucket) {
      const bucketStart = new Date(firstDay);
      bucketStart.setDate(bucketStart.getDate() + offset);
      const bucketEnd = new Date(firstDay);
      bucketEnd.setDate(bucketEnd.getDate() + Math.min(offset + daysPerBucket, dayCount) - 1);
      bucketEnd.setHours(23, 59, 59, 999);
      const total = txns.filter(t => {
        const time = new Date(t.date).getTime();
        return time >= bucketStart.getTime() && time <= bucketEnd.getTime();
      }).reduce((sum, t) => sum + t.total, 0);
      const startLabel = bucketStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const endLabel = bucketEnd.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      buckets.push({
        label: daysPerBucket === 1 ? startLabel : `${startLabel}–${endLabel}`,
        title: `${bucketStart.toLocaleDateString('id-ID')} – ${bucketEnd.toLocaleDateString('id-ID')}: ${fmt(total)}`,
        total
      });
    }
    const max = Math.max(...buckets.map(bucket => bucket.total), 1);
    $('#salesChart').innerHTML = buckets.map((bucket, idx) => `
      <div class="bar-col">
        <div class="bar-fill ${idx === buckets.length - 1 ? 'hot' : ''}" style="height:${Math.max(8, Math.round(bucket.total / max * 150))}px" title="${esc(bucket.title)}"></div>
        <span class="bar-lbl">${esc(bucket.label)}</span>
      </div>
    `).join('');

    // Best products
    const best = {};
    txns.forEach(t => t.items.forEach(i => {
      if (!best[i.name]) best[i.name] = { qty: 0, rev: 0 };
      best[i.name].qty += i.qty;
      best[i.name].rev += i.total;
    }));
    const top = Object.entries(best).sort((a, b) => b[1].rev - a[1].rev).slice(0, 4);
    $('#bestProducts').innerHTML = top.length ? top.map(([name, d], idx) => `
      <div class="best-row">
        <span class="rank-num ${idx === 0 ? 'top' : ''}">${idx + 1}</span>
        <div style="flex:1;min-width:0"><b style="font-size:12px">${esc(name)}</b><small style="display:block;color:var(--muted);font-size:11px">${d.qty} terjual</small></div>
        <b style="font-size:12px">${fmtShort(d.rev)}</b>
      </div>
    `).join('') : '<div class="muted">Belum ada penjualan</div>';

    // Recent transactions
    const rec = [...txns].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 4);
    $('#recentTxnRows').innerHTML = rec.map(t => `
      <tr>
        <td>${fmtTime(t.date)}</td>
        <td><b>${esc(t.customerName)}</b></td>
        <td>${fmt(t.total)}</td>
        <td><span class="badge ${t.status === 'Selesai' ? '' : t.status === 'Belum lunas' ? 'peach' : 'red'}">${esc(t.status)}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="muted">Belum ada transaksi</td></tr>';

    $('#recentTxnMobile').innerHTML = rec.map(t => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle green">${esc(t.customerName.charAt(0))}</div>
          <div><b>${esc(t.customerName)}</b><small style="display:block;color:var(--muted);font-size:11px">${fmtTime(t.date)} · ${esc(t.payment)}</small></div>
        </div>
        <div class="m-card-right"><b>${fmt(t.total)}</b></div>
      </div>
    `).join('') || '<div class="muted">Belum ada transaksi</div>';

    $('#lowStockRows').innerHTML = lowProducts.slice(0, 5).map(p => `
      <tr>
        <td><b>${esc(p.name)}</b></td>
        <td>${p.stock} ${esc(p.unit)}</td>
        <td><span class="badge peach">${p.stock === 0 ? 'Habis' : 'Rendah'}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="3" class="muted">Semua stok aman</td></tr>';
  }
  $('#periodSelect').onchange = renderDashboard;
  $('#dashboardStartDate').onchange = () => updateDashboardDateLimits($('#dashboardStartDate'));
  $('#dashboardEndDate').onchange = () => updateDashboardDateLimits($('#dashboardEndDate'));

  // 3. PRODUK & JASA
  function renderProductsPage() {
    const q = ($('#productSearch').value || '').toLowerCase();
    const cat = $('#productCategory').value || 'all';
    const stat = $('#productStatus').value || 'all';
    const cats = getCategories().slice(1);
    $('#productCategory').innerHTML = '<option value="all">Semua kategori</option>' + cats.map(c => `<option ${cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('');

    const rows = db.products.filter(p =>
      (!q || [p.name, p.sku, p.category, p.variant].join(' ').toLowerCase().includes(q)) &&
      (cat === 'all' || p.category === cat) &&
      (stat === 'all' || (stat === 'active') === p.active)
    );
    $('#productCountBadge').textContent = `${rows.length} produk`;

    $('#productRows').innerHTML = rows.map(p => `
      <tr>
        <td>
          <div class="prod-cell">
            <div class="prod-icon" data-prod-thumb="${p.id}" style="background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
            <div><b>${esc(p.name)}</b><small style="display:block;color:var(--muted);font-size:10px">${esc(p.variant || '')}</small></div>
          </div>
        </td>
        <td>${esc(p.category)}</td>
        <td style="font-family:monospace">${esc(p.sku)}</td>
        <td>${fmt(p.cost || 0)}</td>
        <td><b>${fmt(p.price)}</b></td>
        <td>${p.service ? '—' : `${p.stock} ${esc(p.unit)}`}</td>
        <td><span class="badge ${!p.active ? 'gray' : (!p.service && p.stock <= p.min ? 'peach' : '')}">${!p.active ? 'Nonaktif' : (!p.service && p.stock <= p.min ? 'Stok rendah' : 'Aktif')}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-edit-prod="${p.id}" type="button">Edit</button>
            <button class="mini-btn" data-tog-prod="${p.id}" type="button">${p.active ? 'Nonaktif' : 'Aktifkan'}</button>
            <button class="mini-btn danger" data-del-prod="${p.id}" type="button">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="8" class="muted">Tidak ada produk</td></tr>';

    $('#productMobileList').innerHTML = rows.map(p => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="prod-icon" data-prod-thumb="${p.id}" style="width:42px;height:42px;background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
          <div>
            <b>${esc(p.name)}</b>
            <small style="display:block;color:var(--muted);font-size:11px">${esc(p.sku)} · ${esc(p.category)}</small>
            <b style="color:var(--green);font-size:12px">${fmt(p.price)}</b>
          </div>
        </div>
        <div class="m-card-right">
          <span class="badge ${p.service ? '' : (p.stock <= p.min ? 'peach' : '')}">${p.service ? 'Jasa' : `Stok ${p.stock}`}</span>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="${p.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-edit-prod="${p.id}">Edit</button>
              <button type="button" data-tog-prod="${p.id}">${p.active ? 'Nonaktif' : 'Aktifkan'}</button>
              <button type="button" class="danger" data-del-prod="${p.id}">Hapus</button>
            </div>
          </div>
        </div>
      </div>
    `).join('') || '<div class="muted">Tidak ada produk</div>';

    $$('[data-edit-prod]').forEach(b => b.onclick = () => editProduct(b.dataset.editProd));
    $$('[data-tog-prod]').forEach(b => b.onclick = () => {
      const p = db.products.find(x => x.id === b.dataset.togProd);
      p.active = !p.active; save(); renderAll(); toast(p.active ? 'Produk diaktifkan' : 'Produk dinonaktifkan');
    });
    $$('[data-del-prod]').forEach(b => b.onclick = async () => {
      const p = db.products.find(x => x.id === b.dataset.delProd);
      if (p && await uiConfirm({ title: 'Hapus Produk', message: `Hapus produk "${p.name}"?`, confirmText: 'Hapus', danger: true })) {
        db.products = db.products.filter(x => x.id !== p.id);
        db.cart = db.cart.filter(x => x.id !== p.id);
        save(); renderAll(); toast('Produk dihapus');
      }
    });
    $$('[data-prod-thumb]').forEach(async box => {
      const p = db.products.find(x => x.id === box.dataset.prodThumb);
      if (!p) return;
      const data = await resolveProductImage(p);
      if (data) box.innerHTML = `<img src="${data}" alt="${esc(p.name)}">`;
    });
  }

  function resizeProductImage(file, cb) {
    if (!file || !file.type.startsWith('image/')) return cb(null, 'Pilih file gambar yang valid');
    if (file.size > 5 * 1024 * 1024) return cb(null, 'Ukuran gambar maksimal 5 MB');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 800, scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        try { cb(canvas.toDataURL('image/jpeg', 0.82), ''); }
        catch { cb(null, 'Gagal memproses gambar'); }
      };
      img.onerror = () => cb(null, 'Gagal membaca gambar');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function editProduct(id) {
    const p = id ? db.products.find(x => x.id === id) : {
      name: '', category: getCategories()[1] || 'Makanan', sku: 'SKU-' + String(db.products.length + 1).padStart(4, '0'), badge: 'NEW',
      variant: '', cost: 0, price: 0, unit: 'pcs', stock: 0, min: 5, color: '#e9f3ea', emoji: '🐾', active: true
    };
    const cats = getCategories().slice(1);
    modal(`
      <h2>${id ? 'Edit' : 'Tambah'} produk / jasa</h2>
      <div class="form-grid">
        <label class="field"><span>Nama produk</span><input id="fName" value="${esc(p.name)}"></label>
        <div class="field">
          <span>Kategori</span>
          <div style="display:flex;gap:6px">
            <select id="fCat" style="flex:1">${cats.map(c => `<option ${c === p.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
            <button type="button" class="outline-btn" id="quickAddCatBtn" title="Tambah kategori baru" style="padding:0 10px;flex-shrink:0">＋</button>
          </div>
        </div>
        <label class="field"><span>SKU / Barcode</span><input id="fSku" value="${esc(p.sku)}"></label>
        <label class="field"><span>Varian</span><input id="fVar" value="${esc(p.variant || '')}"></label>
        <label class="field"><span>HPP / Modal (Rp)</span><input id="fCost" type="number" value="${p.cost || 0}"></label>
        <label class="field"><span>Harga jual (Rp)</span><input id="fPrice" type="number" value="${p.price || 0}"></label>
        <label class="field"><span>Satuan</span><select id="fUnit">${['pcs', 'kaleng', 'botol', 'kg', 'sesi', 'malam'].map(u => `<option ${u === p.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
        <label class="field"><span id="fStockLabel">Stok${p.unit === 'kg' ? ' (kg)' : ''}</span><input id="fStock" type="number" step="${p.unit === 'kg' ? 'any' : '1'}" value="${p.stock || 0}"></label>
        <label class="field"><span>Batas minimum</span><input id="fMin" type="number" value="${p.min ?? 5}"></label>
        <label class="field"><span>Label singkat kartu</span><input id="fBadge" value="${esc(p.badge || '')}" maxlength="6"></label>
      </div>
      <div class="field">
        <span>Gambar produk</span>
        <div style="display:flex;align-items:center;gap:12px">
          <div id="fImgPreview" style="width:72px;height:72px;border:1px solid var(--line);border-radius:12px;background:var(--bg);display:grid;place-items:center;overflow:hidden;font-size:26px;flex-shrink:0">${p.emoji || '🐾'}</div>
          <div style="flex:1;min-width:0">
            <input id="fImgFile" type="file" accept="image/*" style="padding:6px;font-size:12px">
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px">
              <button type="button" class="outline-btn" id="fImgRemove" style="padding:5px 10px;font-size:11px">Hapus gambar</button>
              <small class="muted" style="font-size:10px">JPG/PNG/WebP, maks. 5 MB</small>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveProdBtn">Simpan</button></div>
    `);

    let tempImage = p.imageId ? await getProductImage(p.imageId) : '';
    $('#fUnit').onchange = () => {
      const isWeighted = $('#fUnit').value === 'kg';
      $('#fStockLabel').textContent = `Stok${isWeighted ? ' (kg)' : ''}`;
      $('#fStock').step = isWeighted ? 'any' : '1';
    };
    const renderImgPreview = () => {
      $('#fImgPreview').innerHTML = tempImage ? `<img src="${tempImage}" alt="Preview" style="width:100%;height:100%;object-fit:cover">` : (p.emoji || '🐾');
    };
    renderImgPreview();

    $('#fImgFile').onchange = e => {
      const file = e.target.files?.[0];
      if (!file) return;
      resizeProductImage(file, (img, err) => {
        if (err) return toast(err);
        tempImage = img || '';
        renderImgPreview();
        toast('Gambar siap disimpan');
      });
    };
    $('#fImgRemove').onclick = () => {
      tempImage = '';
      $('#fImgFile').value = '';
      renderImgPreview();
      toast('Gambar dihapus');
    };

    $('#quickAddCatBtn').onclick = async () => {
      const name = await uiPrompt({
        title: 'Kategori Baru',
        message: 'Masukkan nama kategori produk/jasa:',
        placeholder: 'Contoh: Mainan',
        confirmText: 'Tambah'
      });
      const clean = String(name || '').trim();
      if (!clean) return;
      if (!db.categories.some(c => c.toLowerCase() === clean.toLowerCase())) {
        db.categories.push(clean);
        save();
      }
      const sel = $('#fCat');
      if (![...sel.options].some(o => o.value.toLowerCase() === clean.toLowerCase())) {
        const opt = document.createElement('option');
        opt.value = clean;
        opt.textContent = clean;
        sel.appendChild(opt);
      }
      sel.value = [...sel.options].find(o => o.value.toLowerCase() === clean.toLowerCase()).value;
      toast(`Kategori "${clean}" ditambahkan`);
    };

    $('#saveProdBtn').onclick = async () => {
      const name = $('#fName').value.trim(), price = Number($('#fPrice').value), cat = $('#fCat').value;
      if (!name || price <= 0) return toast('Nama dan harga jual wajib diisi');
      const pid = p.id || 'p' + Date.now();
      const item = {
        ...p,
        id: pid,
        name,
        category: cat,
        sku: $('#fSku').value.trim() || ('SKU-' + String(Date.now()).slice(-6)),
        variant: $('#fVar').value.trim(),
        cost: Number($('#fCost').value) || 0,
        price,
        unit: $('#fUnit').value,
        stock: Number($('#fStock').value) || 0,
        min: Number($('#fMin').value) || 0,
        badge: ($('#fBadge').value.trim() || name.slice(0, 4)).toUpperCase(),
        service: ['Grooming', 'Penitipan', 'Konsultasi'].includes(cat),
        weighted: $('#fUnit').value === 'kg'
      };
      if (tempImage) {
        const imageId = p.imageId || ('img-' + pid);
        item.imageId = imageId;
        await saveProductImage(imageId, tempImage);
        IMAGE_CACHE.set(imageId, tempImage);
      } else if (p.imageId) {
        await deleteProductImage(p.imageId);
        IMAGE_CACHE.delete(p.imageId);
        delete item.imageId;
      }
      if (id) db.products[db.products.findIndex(x => x.id === id)] = item;
      else db.products.push(item);
      save(); closeModal(); renderAll(); toast('Produk disimpan');
    };
  }
  $('#addProductBtn').onclick = () => editProduct();
  ['productSearch', 'productCategory', 'productStatus'].forEach(id => $('#' + id).oninput = renderProductsPage);
  function csvCell(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
  }
  function parseCsv(text) {
    const source = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    let delimiter = ',';
    let commas = 0, semicolons = 0, quoted = false;
    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (char === '"' && quoted && source[i + 1] === '"') { i++; continue; }
      if (char === '"') { quoted = !quoted; continue; }
      if (!quoted) {
        if (char === '\n') break;
        if (char === ',') commas++;
        if (char === ';') semicolons++;
      }
    }
    if (semicolons > commas) delimiter = ';';

    const rows = [];
    let row = [], cell = '';
    quoted = false;
    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (char === '"' && quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = !quoted;
      } else if (!quoted && char === delimiter) {
        row.push(cell);
        cell = '';
      } else if (!quoted && char === '\n') {
        row.push(cell);
        if (row.some(value => value.trim())) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += char;
      }
    }
    if (quoted) throw new Error('CSV memiliki tanda kutip yang belum ditutup.');
    row.push(cell);
    if (row.some(value => value.trim())) rows.push(row);
    return rows;
  }
  function parseCsvNumber(value) {
    let text = String(value || '').trim().replace(/[^\d.,+-]/g, '');
    if (!text) return NaN;
    const comma = text.lastIndexOf(',');
    const dot = text.lastIndexOf('.');
    let decimalSeparator = '';
    if (comma >= 0 && dot >= 0) decimalSeparator = comma > dot ? ',' : '.';
    else if (comma >= 0) decimalSeparator = text.split(',').pop().length === 3 ? '' : ',';
    else if (dot >= 0) {
      const plain = text.replace(/^[+-]/, '');
      decimalSeparator = /^\d{1,3}(?:\.\d{3})+$/.test(plain) ? '' : '.';
    }
    if (!decimalSeparator) return Number(text.replace(/[.,]/g, ''));
    const separatorIndex = text.lastIndexOf(decimalSeparator);
    const whole = text.slice(0, separatorIndex).replace(/[.,]/g, '');
    const fraction = text.slice(separatorIndex + 1).replace(/[.,]/g, '');
    return Number(`${whole}.${fraction}`);
  }
  const PRODUCT_CSV_HEADERS = ['Nama Produk', 'Kategori', 'SKU', 'Varian', 'HPP', 'Harga Jual', 'Stok', 'Satuan', 'Batas Minimum'];
  $('#exportProductsBtn').onclick = () => {
    const rows = [PRODUCT_CSV_HEADERS, ...db.products.map(p => [
      p.name, p.category, p.sku, p.variant || '', p.cost, p.price, p.stock, p.unit, p.min
    ])];
    downloadFile(`\uFEFF${rows.map(row => row.map(csvCell).join(';')).join('\r\n')}`, 'pos-produk.csv', 'text/csv;charset=utf-8');
    toast('Katalog produk diekspor');
  };
  $('#downloadProductTemplateBtn').onclick = () => {
    downloadFile(`\uFEFF${PRODUCT_CSV_HEADERS.map(csvCell).join(';')}\r\n`, 'template-produk.csv', 'text/csv;charset=utf-8');
    toast('Template CSV diunduh. Buka dan isi menggunakan Excel.');
  };
  $('#importProductsBtn').onclick = () => $('#importProductsFile').click();
  $('#importProductsFile').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        if (/\.json$/i.test(f.name)) {
          const parsed = JSON.parse(r.result);
          if (!Array.isArray(parsed)) throw new Error('File JSON harus berisi daftar produk.');
          db.products = parsed;
          save(); renderAll(); toast('Produk JSON diimpor');
          return;
        }

        const rows = parseCsv(r.result);
        if (rows.length < 2) throw new Error('CSV belum berisi baris produk.');
        const normalizeHeader = value => value.toLowerCase().replace(/[^a-z0-9]/g, '');
        const headers = rows[0].map(normalizeHeader);
        const aliases = {
          name: ['namaproduk', 'nama', 'name', 'productname'],
          category: ['kategori', 'category'],
          sku: ['sku', 'barcode', 'kode', 'kodeproduk'],
          variant: ['varian', 'variant'],
          cost: ['hpp', 'modal', 'hargamodal', 'cost'],
          price: ['hargajual', 'harga', 'price'],
          stock: ['stok', 'stock'],
          unit: ['satuan', 'unit'],
          min: ['batasminimum', 'stokminimum', 'minimum', 'min']
        };
        const columns = Object.fromEntries(Object.entries(aliases).map(([key, names]) => [
          key, headers.findIndex(header => names.includes(header))
        ]));
        const required = ['name', 'category', 'sku', 'price'];
        const missing = required.filter(key => columns[key] < 0);
        if (missing.length) {
          throw new Error('Kolom wajib tidak ditemukan. Gunakan template CSV yang disediakan.');
        }

        const products = [], categories = [];
        const knownCategories = new Set(db.categories.map(category => category.toLowerCase()));
        const knownSkus = new Set(db.products.map(product => String(product.sku || '').trim().toLowerCase()));
        const skipped = [];
        let duplicates = 0;
        const valueAt = (row, key) => columns[key] < 0 ? '' : String(row[columns[key]] || '').trim();
        const readNumber = (row, key, fallback) => {
          const value = valueAt(row, key);
          return value ? parseCsvNumber(value) : fallback;
        };

        rows.slice(1).forEach((row, index) => {
          const rowNumber = index + 2;
          const name = valueAt(row, 'name');
          const categoryValue = valueAt(row, 'category');
          const sku = valueAt(row, 'sku');
          const price = readNumber(row, 'price', NaN);
          const cost = readNumber(row, 'cost', 0);
          const stock = readNumber(row, 'stock', 0);
          const min = readNumber(row, 'min', 5);
          const unitValue = valueAt(row, 'unit').toLowerCase() || 'pcs';
          const allowedUnits = ['pcs', 'kaleng', 'botol', 'kg', 'sesi', 'malam'];
          let reason = '';

          if (!name || !categoryValue || !sku) reason = 'Nama, kategori, dan SKU wajib diisi.';
          else if (categoryValue.toLowerCase() === 'semua') reason = 'Kategori "Semua" tidak dapat digunakan.';
          else if (!Number.isFinite(price) || price <= 0) reason = 'Harga jual harus berupa angka lebih dari 0.';
          else if (!Number.isFinite(cost) || cost < 0) reason = 'HPP harus berupa angka 0 atau lebih.';
          else if (!Number.isFinite(stock) || stock < 0) reason = 'Stok harus berupa angka 0 atau lebih.';
          else if (!Number.isFinite(min) || min < 0) reason = 'Batas minimum harus berupa angka 0 atau lebih.';
          else if (!allowedUnits.includes(unitValue)) reason = 'Satuan harus pcs, kaleng, botol, kg, sesi, atau malam.';

          const skuKey = sku.toLowerCase();
          if (!reason && knownSkus.has(skuKey)) {
            duplicates++;
            skipped.push({ rowNumber, reason: `SKU "${sku}" sudah ada; baris dilewati.` });
            return;
          }
          if (reason) {
            skipped.push({ rowNumber, reason });
            return;
          }

          const category = db.categories.find(value => value.toLowerCase() === categoryValue.toLowerCase()) || categoryValue;
          if (!knownCategories.has(category.toLowerCase())) {
            categories.push(category);
            knownCategories.add(category.toLowerCase());
          }
          knownSkus.add(skuKey);
          products.push({
            id: `p-import-${Date.now()}-${index}`,
            name,
            category,
            sku,
            badge: name.slice(0, 4).toUpperCase(),
            variant: valueAt(row, 'variant'),
            cost,
            price,
            unit: unitValue,
            stock,
            min,
            color: '#e9f3ea',
            emoji: '🐾',
            service: ['grooming', 'penitipan', 'konsultasi'].includes(category.toLowerCase()),
            weighted: unitValue === 'kg',
            active: true
          });
        });

        db.categories.push(...categories);
        db.products.push(...products);
        if (products.length) {
          save();
          renderAll();
        }
        const invalidCount = skipped.length - duplicates;
        const details = skipped.slice(0, 8).map(item =>
          `<li>Baris ${item.rowNumber}: ${esc(item.reason)}</li>`
        ).join('');
        modal(`
          <h2>Hasil impor produk</h2>
          <p class="panel-sub">${products.length} produk ditambahkan, ${duplicates} SKU duplikat dilewati, dan ${invalidCount} baris tidak valid.</p>
          ${details ? `<ul style="padding-left:20px;font-size:12px">${details}</ul>` : '<p class="muted">Semua baris berhasil diproses.</p>'}
          ${skipped.length > 8 ? `<p class="muted">Dan ${skipped.length - 8} baris lainnya dilewati.</p>` : ''}
          <div class="modal-actions"><button class="primary-btn" data-close type="button">Selesai</button></div>
        `);
      } catch (error) {
        toast(error.message || 'File impor tidak valid. Gunakan CSV template atau JSON produk.');
      }
    };
    r.onerror = () => toast('File tidak dapat dibaca.');
    r.readAsText(f);
    e.target.value = '';
  };

  // 4. MANAJEMEN STOK
  function renderInventory() {
    const goods = db.products.filter(p => p.active && !p.service);
    const low = goods.filter(p => p.stock <= p.min).length;
    const stockVal = goods.reduce((s, p) => s + (p.cost || p.price) * p.stock, 0);
    $('#stockMetrics').innerHTML = [
      ['Produk dikelola', goods.length, 'Termasuk semua varian'],
      ['Nilai persediaan', fmtShort(stockVal), 'Berdasarkan HPP'],
      ['Stok menipis', low, 'Segera restock']
    ].map((m, i) => `
      <div class="metric">
        <div class="metric-label">${m[0]}</div>
        <div class="metric-val">${m[1]}</div>
        <div class="metric-foot ${i === 2 && low > 0 ? 'warn' : 'muted'}">${m[2]}</div>
      </div>
    `).join('');

    $('#stockRows').innerHTML = db.stockMoves.slice(0, 30).map(m => `
      <tr>
        <td>${fmtDateTime(m.date)}</td>
        <td><b>${esc(m.name)}</b></td>
        <td>${esc(m.type)}</td>
        <td style="font-weight:700;color:${m.qty >= 0 ? 'var(--green)' : 'var(--red)'}">${m.qty > 0 ? '+' : ''}${m.qty}</td>
        <td>${m.after}</td>
        <td>${esc(m.note || '—')}</td>
        <td>${esc(m.user || '—')}</td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="muted">Belum ada pergerakan stok</td></tr>';

    $('#stockMobileList').innerHTML = db.stockMoves.slice(0, 15).map(m => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle ${m.qty >= 0 ? 'green' : ''}">↕</div>
          <div><b>${esc(m.name)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(m.type)} · ${fmtTime(m.date)}</small></div>
        </div>
        <div class="m-card-right">
          <b style="color:${m.qty >= 0 ? 'var(--green)' : 'var(--red)'}">${m.qty > 0 ? '+' : ''}${m.qty}</b>
          <small style="display:block;color:var(--muted);font-size:10px">${m.after} sisa</small>
        </div>
      </div>
    `).join('') || '<div class="muted">Belum ada pergerakan stok</div>';
  }

  function openStockMove() {
    const goods = db.products.filter(p => p.active && !p.service);
    if (!goods.length) return toast('Tidak ada produk stok');
    modal(`
      <h2>Catat pergerakan stok</h2>
      <label class="field"><span>Produk</span><select id="smProd">${goods.map(p => `<option value="${p.id}">${esc(p.name)} (stok ${p.stock} ${esc(p.unit)})</option>`).join('')}</select></label>
      <label class="field"><span>Jenis</span><select id="smType"><option>Barang masuk</option><option>Penyesuaian bertambah</option><option>Penyesuaian berkurang</option></select></label>
      <label class="field"><span>Jumlah</span><input id="smQty" type="number" min="1" placeholder="Contoh: 10"></label>
      <label class="field"><span>Catatan / pemasok</span><input id="smNote" placeholder="Contoh: Kiriman supplier"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="smSave">Simpan</button></div>
    `);
    $('#smSave').onclick = () => {
      const p = db.products.find(x => x.id === $('#smProd').value);
      const q = Number($('#smQty').value), type = $('#smType').value;
      if (!p || q <= 0) return toast('Masukkan jumlah valid');
      const delta = type === 'Penyesuaian berkurang' ? -q : q;
      if (p.stock + delta < 0) return toast('Stok tidak boleh minus');
      p.stock += delta;
      db.stockMoves.unshift({
        id: 'sm-' + Date.now(), date: new Date().toISOString(),
        productId: p.id, name: p.name, sku: p.sku, type, qty: delta, after: p.stock,
        note: $('#smNote').value.trim(), user: currentUser?.name?.split(' ')[0] || 'Admin'
      });
      save(); closeModal(); renderAll(); toast('Stok diperbarui');
    };
  }
  function openOpname() {
    const goods = db.products.filter(p => p.active && !p.service);
    modal(`
      <h2>Stock opname cepat</h2>
      <p class="muted" style="font-size:12px">Masukkan stok fisik aktual untuk menyesuaikan sistem.</p>
      <div style="max-height:50vh;overflow-y:auto">
        ${goods.map(p => `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line-soft)">
            <div><b>${esc(p.name)}</b><small style="display:block;color:var(--muted)">Sistem: ${p.stock} ${esc(p.unit)}</small></div>
            <input type="number" min="0" data-op="${p.id}" value="${p.stock}" style="width:78px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;text-align:right">
          </div>
        `).join('')}
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveOpBtn">Simpan opname</button></div>
    `);
    $('#saveOpBtn').onclick = () => {
      let changed = 0;
      $$('[data-op]').forEach(inp => {
        const p = db.products.find(x => x.id === inp.dataset.op);
        const actual = Number(inp.value);
        if (p && Number.isFinite(actual) && actual !== p.stock) {
          const delta = actual - p.stock;
          p.stock = actual;
          db.stockMoves.unshift({
            id: 'sm-' + Date.now() + Math.random(), date: new Date().toISOString(),
            productId: p.id, name: p.name, sku: p.sku, type: 'Stock opname', qty: delta, after: actual,
            note: 'Penyesuaian fisik', user: currentUser?.name?.split(' ')[0] || 'Admin'
          });
          changed++;
        }
      });
      save(); closeModal(); renderAll(); toast(changed ? `${changed} produk disesuaikan` : 'Tidak ada perubahan stok');
    };
  }
  $('#stockMoveBtn').onclick = openStockMove;
  $('#opnameBtn').onclick = openOpname;
  $('#opnameBtn2').onclick = openOpname;

  // 5. PELANGGAN & HEWAN
  function renderCustomers() {
    const q = ($('#customerSearch').value || '').toLowerCase();
    const rows = db.customers.filter(c => !q || [c.name, c.phone, ...c.pets.map(p => p.name)].join(' ').toLowerCase().includes(q));
    const totalPets = db.customers.reduce((s, c) => s + (c.pets?.length || 0), 0);
    $('#customerMetrics').innerHTML = [
      ['Pelanggan aktif', db.customers.length, 'Terdaftar di sistem'],
      ['Hewan terdaftar', totalPets, 'Kucing, anjing, kelinci, dll'],
      ['Transaksi member', db.transactions.filter(t => t.customerId).length, 'Total kunjungan tercatat']
    ].map(m => `<div class="metric"><div class="metric-label">${m[0]}</div><div class="metric-val">${m[1]}</div><div class="metric-foot muted">${m[2]}</div></div>`).join('');
    $('#customerCountBadge').textContent = `${rows.length} pelanggan`;

    const custStats = cid => {
      const ts = db.transactions.filter(t => t.customerId === cid && t.status !== 'Dibatalkan');
      return { count: ts.length, sum: ts.reduce((s, t) => s + t.total, 0) };
    };

    $('#customerRows').innerHTML = rows.map(c => {
      const st = custStats(c.id);
      return `
        <tr>
          <td><b>${esc(c.name)}</b></td>
          <td>${esc(c.phone || '—')}</td>
          <td>${c.pets.map(p => `${esc(p.name)} · <span class="muted">${esc(p.breed || p.type)}</span>`).join('<br>') || '—'}</td>
          <td>${st.count} kali</td>
          <td><b>${fmt(st.sum)}</b></td>
          <td>${esc(c.notes || '—')}</td>
          <td>
            <div class="action-btns">
              <button class="mini-btn" data-edit-cust="${c.id}" type="button">Edit</button>
              <button class="mini-btn danger" data-del-cust="${c.id}" type="button">Hapus</button>
            </div>
          </td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" class="muted">Belum ada pelanggan</td></tr>';

    $('#customerMobileList').innerHTML = rows.map(c => {
      const st = custStats(c.id);
      const pet = c.pets[0];
      return `
        <div class="m-card">
          <div class="m-card-left">
            <div class="avatar-circle">${esc(c.name.charAt(0))}</div>
            <div>
              <b>${esc(c.name)}</b>
              <small style="display:block;color:var(--muted);font-size:11px">${pet ? `${esc(pet.name)} · ${esc(pet.breed || pet.type)}` : esc(c.phone)}</small>
              <small style="display:block;color:var(--green);font-size:11px;font-weight:600">${st.count} kunjungan · ${fmtShort(st.sum)}</small>
            </div>
          </div>
          <div class="m-card-right">
            <div class="m-action-wrap">
              <button class="mini-btn m-action-btn" data-m-menu="cust-${c.id}" type="button" aria-label="Aksi">⋮</button>
              <div class="m-action-menu" hidden>
                <button type="button" data-edit-cust="${c.id}">Edit</button>
                <button type="button" class="danger" data-del-cust="${c.id}">Hapus</button>
              </div>
            </div>
          </div>
        </div>`;
    }).join('') || '<div class="muted">Belum ada pelanggan</div>';

    $$('[data-edit-cust]').forEach(b => b.onclick = () => editCustomer(b.dataset.editCust));
    $$('[data-del-cust]').forEach(b => b.onclick = async () => {
      const c = db.customers.find(x => x.id === b.dataset.delCust);
      if (c && await uiConfirm({ title: 'Hapus Pelanggan', message: `Hapus pelanggan "${c.name}"?`, confirmText: 'Hapus', danger: true })) {
        db.customers = db.customers.filter(x => x.id !== c.id);
        save(); renderAll(); toast('Pelanggan dihapus');
      }
    });
  }

  function editCustomer(id) {
    const c = id ? db.customers.find(x => x.id === id) : { name: '', phone: '', notes: '', pets: [] };
    const pet = c.pets[0] || { name: '', type: 'Kucing', breed: '', age: '' };
    modal(`
      <h2>${id ? 'Edit' : 'Tambah'} pelanggan &amp; hewan</h2>
      <div class="form-grid">
        <label class="field"><span>Nama pelanggan</span><input id="cName" value="${esc(c.name)}"></label>
        <label class="field"><span>No. HP</span><input id="cPhone" value="${esc(c.phone)}"></label>
      </div>
      <div class="form-grid">
        <label class="field"><span>Nama hewan</span><input id="pPet" value="${esc(pet.name)}"></label>
        <label class="field"><span>Jenis</span><select id="pType">${['Kucing', 'Anjing', 'Kelinci', 'Burung', 'Hamster', 'Lainnya'].map(x => `<option ${pet.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="field"><span>Ras</span><input id="pBreed" value="${esc(pet.breed || '')}"></label>
        <label class="field"><span>Usia</span><input id="pAge" value="${esc(pet.age || '')}"></label>
      </div>
      <label class="field"><span>Catatan khusus</span><textarea id="cNotes">${esc(c.notes || '')}</textarea></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveCustBtn">Simpan</button></div>
    `);
    $('#saveCustBtn').onclick = () => {
      const name = $('#cName').value.trim();
      if (!name) return toast('Nama pelanggan wajib diisi');
      const item = {
        id: c.id || 'c' + Date.now(),
        name,
        phone: $('#cPhone').value.trim(),
        notes: $('#cNotes').value.trim(),
        pets: $('#pPet').value.trim() ? [{ name: $('#pPet').value.trim(), type: $('#pType').value, breed: $('#pBreed').value.trim(), age: $('#pAge').value.trim() }] : []
      };
      if (id) db.customers[db.customers.findIndex(x => x.id === id)] = item;
      else db.customers.push(item);
      save(); closeModal(); renderAll(); toast('Pelanggan disimpan');
    };
  }
  $('#addCustomerBtn').onclick = () => editCustomer();
  $('#customerSearch').oninput = renderCustomers;
  $('#exportCustomersBtn').onclick = () => {
    const rows = [['Nama', 'HP', 'Hewan', 'Catatan'], ...db.customers.map(c => [c.name, c.phone, c.pets.map(p => p.name).join(';'), c.notes])];
    downloadFile(rows.map(r => r.join(',')).join('\n'), 'pos-pelanggan.csv', 'text/csv');
    toast('Data pelanggan diekspor');
  };

  // 6. BOOKING LAYANAN
  function renderBookings() {
    const today = new Date();
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      weekDays.push(d);
    }
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    $('#bookingWeekRange').textContent = `${fmtDate(weekDays[0])} – ${fmtDate(weekDays[6])}`;
    $('#bookingWeekStrip').innerHTML = weekDays.map(d => {
      const key = d.toISOString().slice(0, 10);
      const count = db.bookings.filter(b => b.date.slice(0, 10) === key && b.status !== 'Dibatalkan').length;
      const active = selectedBookingDay === key;
      return `
        <button class="day-card ${active ? 'active' : ''}" data-bday="${key}" type="button">
          <div><small>${dayNames[d.getDay()]}</small><b>${d.getDate()}</b></div>
          <span class="day-count">${count}</span>
        </button>`;
    }).join('');
    $$('[data-bday]').forEach(b => b.onclick = () => {
      selectedBookingDay = selectedBookingDay === b.dataset.bday ? '' : b.dataset.bday;
      renderBookings();
    });

    const stat = $('#bookingStatus').value || 'all';
    const rows = db.bookings.filter(b => (!selectedBookingDay || b.date.slice(0, 10) === selectedBookingDay) && (stat === 'all' || b.status === stat))
      .sort((a, b) => a.date.localeCompare(b.date));
    $('#bookingListTitle').textContent = selectedBookingDay ? `Booking ${fmtDate(selectedBookingDay)}` : 'Semua jadwal layanan';

    const statusBadge = st => st === 'Selesai' ? '' : st === 'Sedang jalan' ? 'peach' : st === 'Terjadwal' ? 'blue' : 'red';

    $('#bookingRows').innerHTML = rows.map(b => `
      <tr>
        <td><b>${fmtTime(b.date)}</b><small style="display:block;color:var(--muted);font-size:10px">${fmtDate(b.date)}</small></td>
        <td><b>${esc(b.customerName)}</b></td>
        <td>${esc(b.pet || '—')}</td>
        <td>${esc(b.service)}</td>
        <td>${esc(b.note || '—')}</td>
        <td><span class="badge ${statusBadge(b.status)}">${esc(b.status)}</span></td>
        <td>
          <div class="action-btns">
            ${b.status !== 'Dibatalkan' ? `<button class="soft-btn" data-book-pos="${b.id}" type="button">Kasir</button>` : ''}
            ${b.status === 'Terjadwal' ? `<button class="mini-btn" data-bst="${b.id}" data-val="Sedang jalan" type="button">Mulai</button>` : ''}
            ${b.status === 'Sedang jalan' || b.status === 'Terjadwal' ? `<button class="mini-btn" data-bst="${b.id}" data-val="Selesai" type="button">Selesai</button>` : ''}
            ${b.status !== 'Dibatalkan' && b.status !== 'Selesai' ? `<button class="mini-btn danger" data-bst="${b.id}" data-val="Dibatalkan" type="button">Batal</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="muted">Belum ada jadwal booking</td></tr>';

    $('#bookingMobileList').innerHTML = rows.map(b => `
      <div class="m-card">
        <div class="m-card-left">
          <div style="background:var(--line-soft);border-radius:10px;padding:8px 10px;font-weight:800;font-size:12px">${fmtTime(b.date)}</div>
          <div><b>${esc(b.customerName)} · ${esc(b.pet || '-')}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(b.service)}</small></div>
        </div>
        <div class="m-card-right">
          <span class="badge ${statusBadge(b.status)}">${esc(b.status)}</span>
          ${b.status !== 'Dibatalkan' || b.status === 'Terjadwal' || b.status === 'Sedang jalan' ? `
            <div class="m-action-wrap">
              <button class="mini-btn m-action-btn" data-m-menu="book-${b.id}" type="button" aria-label="Aksi">⋮</button>
              <div class="m-action-menu" hidden>
                ${b.status !== 'Dibatalkan' ? `<button type="button" data-book-pos="${b.id}">Kasir</button>` : ''}
                ${b.status === 'Terjadwal' ? `<button type="button" data-bst="${b.id}" data-val="Sedang jalan">Mulai</button>` : ''}
                ${b.status === 'Sedang jalan' || b.status === 'Terjadwal' ? `<button type="button" data-bst="${b.id}" data-val="Selesai">Selesai</button>` : ''}
                ${b.status !== 'Dibatalkan' && b.status !== 'Selesai' ? `<button type="button" class="danger" data-bst="${b.id}" data-val="Dibatalkan">Batal</button>` : ''}
              </div>
            </div>` : ''}
        </div>
      </div>
    `).join('') || '<div class="muted">Belum ada booking</div>';

    $$('[data-book-pos]').forEach(btn => btn.onclick = () => {
      const b = db.bookings.find(x => x.id === btn.dataset.bookPos);
      const srv = b ? db.products.find(p => p.id === b.serviceId) : null;
      if (!srv) return toast('Layanan tidak ditemukan di produk', true);
      const existing = db.cart.find(x => x.id === srv.id && !x.weight);
      if (existing) existing.qty++;
      else db.cart.push({ id: srv.id, qty: 1, note: b.pet ? 'Hewan: ' + b.pet : '' });
      save();
      navTo('pos');
      $('#saleCustomer').value = b.customerId || '';
      toast('Booking dimuat ke kasir');
    });

    $$('[data-bst]').forEach(b => b.onclick = () => {
      const item = db.bookings.find(x => x.id === b.dataset.bst);
      if (item) { item.status = b.dataset.val; save(); renderBookings(); toast('Status booking diperbarui'); }
    });
  }

  $('#addBookingBtn').onclick = () => {
    const services = db.products.filter(p => p.active && p.service);
    const now = new Date(Date.now() + 3600000);
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    modal(`
      <h2>Booking layanan baru</h2>
      <label class="field"><span>Jadwal</span><input id="bWhen" type="datetime-local" value="${local}"></label>
      <label class="field"><span>Pelanggan</span><select id="bCust"><option value="">Pelanggan umum</option>${db.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Nama hewan</span><input id="bPet" placeholder="Contoh: Mochi"></label>
      <label class="field"><span>Layanan</span><select id="bSrv">${services.length ? services.map(s => `<option value="${s.id}">${esc(s.name)} (${fmt(s.price)})</option>`).join('') : '<option value="">Grooming / Layanan</option>'}</select></label>
      <label class="field"><span>Catatan</span><textarea id="bNote"></textarea></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveBookBtn">Simpan</button></div>
    `);
    $('#saveBookBtn').onclick = () => {
      const dt = $('#bWhen').value, cust = db.customers.find(c => c.id === $('#bCust').value), srv = services.find(s => s.id === $('#bSrv').value);
      if (!dt) return toast('Pilih jadwal');
      db.bookings.unshift({
        id: 'BK-' + Date.now().toString().slice(-5),
        date: new Date(dt).toISOString(),
        customerId: cust?.id || '',
        customerName: cust?.name || 'Pelanggan umum',
        pet: $('#bPet').value.trim(),
        serviceId: srv?.id || '',
        service: srv?.name || 'Grooming',
        price: srv?.price || 0,
        note: $('#bNote').value.trim(),
        status: 'Terjadwal'
      });
      save(); closeModal(); renderBookings(); toast('Booking dibuat');
    };
  };
  $('#bookingStatus').onchange = renderBookings;
  $('#toggleAllBookingsBtn').onclick = () => { selectedBookingDay = ''; renderBookings(); };

  // 7. RIWAYAT TRANSAKSI
  function renderTransactions() {
    const q = ($('#txnSearch').value || '').toLowerCase();
    const day = $('#txnDate').value || '';
    const pay = $('#txnPayment').value || 'all';
    const stat = $('#txnStatus').value || 'all';
    const rows = db.transactions.filter(t =>
      (!q || [t.id, t.customerName, t.cashier].join(' ').toLowerCase().includes(q)) &&
      (!day || toDateInputValue(new Date(t.date)) === day) &&
      (pay === 'all' || t.payment === pay) &&
      (stat === 'all' || t.status === stat)
    );
    const valid = rows.filter(t => t.status !== 'Dibatalkan');
    const sum = valid.reduce((s, t) => s + t.total, 0);
    const avg = valid.length ? sum / valid.length : 0;

    $('#txnMetrics').innerHTML = [
      ['Total penjualan', fmt(sum), 'Filter aktif'],
      ['Transaksi', rows.length, `${valid.length} valid`],
      ['Rata-rata belanja', fmt(avg), 'Per transaksi']
    ].map(m => `<div class="metric"><div class="metric-label">${m[0]}</div><div class="metric-val">${m[1]}</div><div class="metric-foot muted">${m[2]}</div></div>`).join('');

    const badgeCls = s => s === 'Selesai' ? '' : s === 'Belum lunas' ? 'peach' : 'red';
    $('#transactionRows').innerHTML = rows.map(t => `
      <tr>
        <td><b>${esc(t.id)}</b></td>
        <td>${fmtDateTime(t.date)}</td>
        <td>${esc(t.customerName)}</td>
        <td>${esc(t.cashier)}</td>
        <td>${esc(t.payment)}</td>
        <td><b>${fmt(t.total)}</b></td>
        <td><span class="badge ${badgeCls(t.status)}">${esc(t.status)}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-rec="${t.id}" type="button">Struk</button>
            ${t.status !== 'Dibatalkan' && can('voidSale') ? `<button class="mini-btn danger" data-void="${t.id}" type="button">Batal</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="8" class="muted">Tidak ada transaksi</td></tr>';

    $('#transactionMobileList').innerHTML = rows.map(t => `
      <div class="m-card">
        <div class="m-card-left">
          <div>
            <b>${esc(t.id)}</b>
            <small style="display:block;color:var(--muted);font-size:11px">${fmtTime(t.date)} · ${esc(t.customerName)}</small>
            <small style="display:block;color:var(--muted);font-size:11px">${esc(t.payment)}</small>
          </div>
        </div>
        <div class="m-card-right">
          <div>
            <b>${fmt(t.total)}</b>
            <div style="margin-top:4px"><span class="badge ${badgeCls(t.status)}">${esc(t.status)}</span></div>
          </div>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="txn-${t.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-rec="${t.id}">Struk</button>
              ${t.status !== 'Dibatalkan' && can('voidSale') ? `<button type="button" class="danger" data-void="${t.id}">Batal</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `).join('') || '<div class="muted">Tidak ada transaksi</div>';

    $$('[data-rec]').forEach(b => b.onclick = () => showReceipt(db.transactions.find(x => x.id === b.dataset.rec)));
    $$('[data-void]').forEach(b => b.onclick = async () => {
      const t = db.transactions.find(x => x.id === b.dataset.void);
      if (t && await uiConfirm({ title: 'Batalkan Transaksi', message: `Batalkan transaksi ${t.id}? Stok akan dikembalikan.`, confirmText: 'Batalkan', danger: true })) {
        t.status = 'Dibatalkan';
        t.items.forEach(i => {
          const p = db.products.find(x => x.id === i.id || x.sku === i.sku);
          if (p && !p.service) {
            p.stock = +(Number(p.stock) + Number(i.qty)).toFixed(i.weight ? 3 : 2);
            db.stockMoves.unshift({
              id: 'sm-' + Date.now() + Math.random(),
              date: new Date().toISOString(),
              productId: p.id,
              name: p.name,
              sku: p.sku,
              type: 'Pembatalan',
              qty: +Number(i.qty).toFixed(i.weight ? 3 : 2),
              after: p.stock,
              note: `Batal ${t.id}`,
              user: currentUser?.name?.split(' ')[0] || 'Admin'
            });
          }
        });
        if (t.payment === 'Hutang') {
          db.debts = db.debts.filter(d => d.txnId !== t.id);
        }
        save(); renderAll(); toast('Transaksi dibatalkan');
      }
    });
  }
  ['txnSearch', 'txnDate', 'txnPayment', 'txnStatus'].forEach(id => $('#' + id).oninput = renderTransactions);
  $('#exportBtn').onclick = () => {
    const rows = [['ID', 'Tanggal', 'Pelanggan', 'Pembayaran', 'Total', 'Status'], ...db.transactions.map(t => [t.id, t.date, t.customerName, t.payment, t.total, t.status])];
    downloadFile(rows.map(r => r.map(csvCell).join(',')).join('\n'), 'pos-riwayat-transaksi.csv', 'text/csv');
    toast('Riwayat diekspor');
  };

  // 8. KEUANGAN TOKO
  function renderFinance() {
    $('#finOpenBillPanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'openbill') ? '' : 'none';
    $('#finDebtPanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'debt') ? '' : 'none';
    $('#finExpensePanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'expense') ? '' : 'none';

    $('#openBillCountBadge').textContent = `${db.openBills.length} bill`;
    $('#openBillRows').innerHTML = db.openBills.map(ob => `
      <tr>
        <td>${fmtTime(ob.createdAt)}</td>
        <td><b>${esc(ob.customerName)}</b></td>
        <td>${ob.items.length} item</td>
        <td><b>${fmt(ob.total)}</b></td>
        <td>
          <button class="soft-btn" data-resume-ob="${ob.id}" type="button">Lanjut</button>
          <button class="mini-btn danger" data-del-ob="${ob.id}" type="button">×</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="5" class="muted">Tidak ada open bill</td></tr>';

    $('#openBillMobile').innerHTML = db.openBills.map(ob => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle green">🧾</div>
          <div><b>${esc(ob.customerName)}</b><small style="display:block;color:var(--muted);font-size:11px">${fmtTime(ob.createdAt)} · ${ob.items.length} item</small></div>
        </div>
        <div class="m-card-right">
          <b>${fmt(ob.total)}</b>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="ob-${ob.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-resume-ob="${ob.id}">Lanjut</button>
              <button type="button" class="danger" data-del-ob="${ob.id}">Hapus</button>
            </div>
          </div>
        </div>
      </div>
    `).join('') || '<div class="muted">Tidak ada open bill</div>';

    $$('[data-resume-ob]').forEach(b => b.onclick = () => {
      const idx = db.openBills.findIndex(x => x.id === b.dataset.resumeOb);
      if (idx < 0) return;
      const ob = db.openBills[idx];
      db.cart = ob.items.map(i => ({ ...i }));
      db.discount = ob.discount || 0;
      db.tax = ob.tax || 0;
      db.openBills.splice(idx, 1);
      save();
      navTo('pos');
      $('#saleCustomer').value = ob.customerId || '';
      toast('Open bill dimuat ke kasir');
    });
    $$('[data-del-ob]').forEach(b => b.onclick = () => {
      db.openBills = db.openBills.filter(x => x.id !== b.dataset.delOb);
      save(); renderFinance(); toast('Open bill dihapus');
    });

    const activeDebts = db.debts.filter(d => d.remaining > 0);
    const totalDebt = activeDebts.reduce((s, d) => s + d.remaining, 0);
    $('#totalDebtBadge').textContent = 'Total piutang ' + fmt(totalDebt);

    $('#debtRows').innerHTML = activeDebts.map(d => `
      <tr>
        <td><b>${esc(d.customerName)}</b></td>
        <td>${esc(d.txnId)}</td>
        <td>${fmt(d.totalBill)}</td>
        <td><b style="color:var(--peach-ink)">${fmt(d.remaining)}</b></td>
        <td><button class="soft-btn" data-pay-debt="${d.id}" type="button">Bayar</button></td>
      </tr>
    `).join('') || '<tr><td colspan="5" class="muted">Tidak ada piutang aktif</td></tr>';

    $('#debtMobile').innerHTML = activeDebts.map(d => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle">${esc(d.customerName.charAt(0))}</div>
          <div><b>${esc(d.customerName)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(d.txnId)} · Tagihan ${fmtShort(d.totalBill)}</small></div>
        </div>
        <div class="m-card-right">
          <b>${fmtShort(d.remaining)}</b>
          <div><button class="mini-btn" data-pay-debt="${d.id}" type="button" style="margin-top:4px">Bayar ›</button></div>
        </div>
      </div>
    `).join('') || '<div class="muted">Tidak ada piutang aktif</div>';

    $$('[data-pay-debt]').forEach(b => b.onclick = () => {
      const d = db.debts.find(x => x.id === b.dataset.payDebt);
      if (!d) return;
      modal(`
        <h2>Catat pembayaran hutang</h2>
        <p class="muted" style="font-size:12px">${esc(d.customerName)} · Sisa tagihan <b>${fmt(d.remaining)}</b></p>
        <label class="field"><span>Nominal bayar (Rp)</span><input id="debtPayIn" type="number" min="1" max="${d.remaining}" value="${d.remaining}"></label>
        <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveDebtPay">Simpan pembayaran</button></div>
      `);
      $('#saveDebtPay').onclick = () => {
        const amt = Number($('#debtPayIn').value);
        if (amt <= 0 || amt > d.remaining) return toast('Nominal tidak valid');
        d.paid += amt;
        d.remaining -= amt;
        d.payments.push({ date: new Date().toISOString(), amount: amt });
        if (d.remaining === 0) {
          const txn = db.transactions.find(t => t.id === d.txnId);
          if (txn) txn.status = 'Selesai';
        }
        save(); closeModal(); renderAll(); toast('Pembayaran hutang dicatat');
      };
    });

    const totalExp = db.expenses.reduce((s, e) => s + e.amount, 0);
    $('#totalExpenseText').textContent = fmt(totalExp);
    $('#expenseRows').innerHTML = db.expenses.map(e => `
      <tr>
        <td>${fmtDate(e.date)}</td>
        <td><b>${esc(e.title)}</b><small style="display:block;color:var(--muted);font-size:10px">${esc(e.note || '')}</small></td>
        <td><span class="badge peach">${esc(e.category)}</span></td>
        <td><b>${fmt(e.amount)}</b></td>
        <td>${esc(e.user || '—')}</td>
        <td><button class="mini-btn danger" data-del-exp="${e.id}" type="button">Hapus</button></td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="muted">Belum ada pengeluaran</td></tr>';

    $('#expenseMobile').innerHTML = db.expenses.map(e => `
      <div class="m-card">
        <div class="m-card-left">
          <div><b>${esc(e.title)}</b><small style="display:block;color:var(--muted);font-size:11px">${fmtDate(e.date)} · ${esc(e.category)}</small></div>
        </div>
        <div class="m-card-right">
          <b>${fmt(e.amount)}</b>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="exp-${e.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" class="danger" data-del-exp="${e.id}">Hapus</button>
            </div>
          </div>
        </div>
      </div>
    `).join('') || '<div class="muted">Belum ada pengeluaran</div>';

    $$('[data-del-exp]').forEach(b => b.onclick = () => {
      db.expenses = db.expenses.filter(x => x.id !== b.dataset.delExp);
      save(); renderAll(); toast('Pengeluaran dihapus');
    });
  }

  $$('[data-fin-tab]').forEach(b => b.onclick = () => {
    activeFinanceTab = b.dataset.finTab;
    $$('[data-fin-tab]').forEach(x => x.classList.toggle('active', x === b));
    renderFinance();
  });

  $('#addExpenseBtn').onclick = () => {
    modal(`
      <h2>Catat pengeluaran toko</h2>
      <label class="field"><span>Judul pengeluaran</span><input id="exTitle" placeholder="Contoh: Listrik toko"></label>
      <div class="form-grid">
        <label class="field"><span>Kategori</span><select id="exCat"><option>Operasional</option><option>Perlengkapan</option><option>Gaji</option><option>Lainnya</option></select></label>
        <label class="field"><span>Nominal (Rp)</span><input id="exAmt" type="number" min="1"></label>
      </div>
      <label class="field"><span>Catatan</span><input id="exNote" placeholder="Opsional"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveExBtn">Simpan</button></div>
    `);
    $('#saveExBtn').onclick = () => {
      const title = $('#exTitle').value.trim(), amount = Number($('#exAmt').value);
      if (!title || amount <= 0) return toast('Judul dan nominal wajib diisi');
      db.expenses.unshift({
        id: 'EX-' + Date.now().toString().slice(-5),
        date: new Date().toISOString(),
        title,
        category: $('#exCat').value,
        amount,
        note: $('#exNote').value.trim(),
        user: currentUser?.name?.split(' ')[0] || 'Admin'
      });
      save(); closeModal(); renderAll(); toast('Pengeluaran dicatat');
    };
  };

  // 9. LAPORAN LABA
  function renderReports() {
    const period = $('#reportPeriod')?.value || 'month';
    const start = getPeriodStart(period);
    const txns = db.transactions.filter(t => t.status !== 'Dibatalkan' && new Date(t.date) >= start);
    const rev = txns.reduce((s, t) => s + t.total, 0);
    const hpp = txns.reduce((s, t) => s + t.items.reduce((a, i) => a + (i.cost || 0) * i.qty, 0), 0);
    const gross = rev - hpp;
    const exp = db.expenses.filter(e => new Date(e.date) >= start).reduce((s, e) => s + e.amount, 0);
    const net = gross - exp;
    const margin = rev ? Math.round(gross / rev * 100) : 0;

    $('#reportMetrics').innerHTML = [
      ['Penjualan bersih', fmt(rev), `${txns.length} transaksi`, ''],
      ['HPP / modal', fmt(hpp), `${rev ? Math.round(hpp / rev * 100) : 0}% dari omzet`, 'muted'],
      ['Laba kotor', fmt(gross), `Margin ${margin}%`, ''],
      ['Pengeluaran', fmt(exp), 'Biaya operasional', 'warn']
    ].map(m => `<div class="metric"><div class="metric-label">${m[0]}</div><div class="metric-val">${m[1]}</div><div class="metric-foot ${m[3]}">${m[2]}</div></div>`).join('');

    const maxFlow = Math.max(rev, hpp, exp, Math.abs(net), 1);
    const flows = [
      ['Penjualan', rev, ''],
      ['HPP', hpp, 'sage'],
      ['Pengeluaran', exp, 'peach'],
      ['Laba bersih', Math.max(0, net), 'mid']
    ];
    $('#profitFlowBars').innerHTML = flows.map(([lbl, val, cls]) => `
      <div class="hbar-row">
        <span>${lbl}</span>
        <div class="hbar-track"><div class="hbar-fill ${cls}" style="width:${Math.round(val / maxFlow * 100)}%"></div></div>
        <b>${fmtShort(val)}</b>
      </div>
    `).join('');

    const pmTotals = { Tunai: 0, QRIS: 0, Transfer: 0, Hutang: 0 };
    txns.forEach(t => { pmTotals[t.payment] = (pmTotals[t.payment] || 0) + t.total; });
    const pmSum = Math.max(Object.values(pmTotals).reduce((a, b) => a + b, 0), 1);
    $('#paymentMixBars').innerHTML = Object.entries(pmTotals).map(([m, val], idx) => {
      const pct = Math.round(val / pmSum * 100);
      const cls = idx === 0 ? '' : idx === 1 ? 'mid' : idx === 2 ? 'sage' : 'peach';
      return `
        <div class="hbar-row">
          <span>${esc(m)}</span>
          <div class="hbar-track"><div class="hbar-fill ${cls}" style="width:${pct}%"></div></div>
          <b>${fmtShort(val)} (${pct}%)</b>
        </div>`;
    }).join('');

    const prodMap = {};
    txns.forEach(t => t.items.forEach(i => {
      if (!prodMap[i.name]) prodMap[i.name] = { qty: 0, rev: 0, gross: 0 };
      prodMap[i.name].qty += i.qty;
      prodMap[i.name].rev += i.total;
      prodMap[i.name].gross += i.total - (i.cost || 0) * i.qty;
    }));
    $('#reportProductRows').innerHTML = Object.entries(prodMap).sort((a, b) => b[1].rev - a[1].rev).slice(0, 8).map(([name, d]) => `
      <tr>
        <td><b>${esc(name)}</b></td>
        <td>${Number.isInteger(d.qty) ? d.qty : +d.qty.toFixed(3)}</td>
        <td>${fmt(d.rev)}</td>
        <td><b>${fmt(d.gross)}</b></td>
        <td>${rev ? Math.round(d.rev / rev * 100) : 0}%</td>
      </tr>
    `).join('') || '<tr><td colspan="5" class="muted">Belum ada data penjualan</td></tr>';
  }
  $('#reportPeriod').onchange = renderReports;

  // 10. TIM & HAK AKSES
  function renderUsers() {
    const activeCount = db.users.filter(u => u.active).length;
    $('#activeUsersBadge').textContent = `${activeCount} aktif`;

    $('#userRows').innerHTML = db.users.map(u => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:9px">
            <div class="avatar-circle ${u.role === 'Admin' ? '' : 'green'}" style="width:30px;height:30px;font-size:11px">${esc(u.name.charAt(0).toUpperCase())}</div>
            <div><b>${esc(u.name)}</b><small style="display:block;color:var(--muted);font-size:10px">@${esc(u.username)}</small></div>
          </div>
        </td>
        <td>${esc(u.role)}</td>
        <td><span class="badge ${u.active ? '' : 'gray'}">${u.active ? 'Aktif' : 'Nonaktif'}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-edit-u="${u.id}" type="button">Edit</button>
            <button class="mini-btn" data-tog-u="${u.id}" ${u.id === currentUser?.id ? 'disabled' : ''} type="button">${u.active ? 'Nonaktif' : 'Aktifkan'}</button>
            ${u.id !== currentUser?.id ? `<button class="mini-btn danger" data-del-u="${u.id}" type="button">Hapus</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');

    $('#userMobileList').innerHTML = db.users.map(u => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle ${u.role === 'Admin' ? '' : 'green'}">${esc(u.name.charAt(0).toUpperCase())}</div>
          <div><b>${esc(u.name)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(u.role)}</small></div>
        </div>
        <div class="m-card-right">
          <span class="badge ${u.active ? '' : 'gray'}">${u.active ? 'Aktif' : 'Nonaktif'}</span>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="usr-${u.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-edit-u="${u.id}">Edit</button>
              <button type="button" data-tog-u="${u.id}" ${u.id === currentUser?.id ? 'disabled' : ''}>${u.active ? 'Nonaktif' : 'Aktifkan'}</button>
              ${u.id !== currentUser?.id ? `<button type="button" class="danger" data-del-u="${u.id}">Hapus</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `).join('');

    $$('[data-edit-u]').forEach(b => b.onclick = () => editUser(b.dataset.editU));
    $$('[data-tog-u]').forEach(b => b.onclick = () => {
      const u = db.users.find(x => x.id === b.dataset.togU);
      if (!u || u.id === currentUser?.id) return;
      u.active = !u.active;
      save(); renderUsers(); toast('Status pengguna diperbarui');
    });
    $$('[data-del-u]').forEach(b => b.onclick = async () => {
      if (currentUser?.role !== 'Admin') return toast('Hanya Admin yang dapat menghapus akun');
      const u = db.users.find(x => x.id === b.dataset.delU);
      if (!u || u.id === currentUser?.id) return;
      if (await uiConfirm({ title: 'Hapus Akun Pengguna', message: `Hapus akun ${u.name} (@${u.username}) secara permanen?`, confirmText: 'Hapus', danger: true })) {
        db.users = db.users.filter(x => x.id !== u.id);
        save(); renderUsers(); toast('Akun pengguna dihapus');
      }
    });

    $('#permissionToggles').innerHTML = PERM_LABELS.map(([key, label]) => `
      <label class="toggle-row">
        <span>${label}</span>
        <label class="switch">
          <input type="checkbox" data-perm="${key}" ${db.cashierPermissions[key] ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </label>
    `).join('');
  }

  function editUser(id) {
    const u = id ? db.users.find(x => x.id === id) : { name: '', username: '', password: '', role: 'Kasir', active: true };
    modal(`
      <h2>${id ? 'Edit' : 'Tambah'} pengguna</h2>
      <label class="field"><span>Nama lengkap</span><input id="uName" value="${esc(u.name)}"></label>
      <label class="field"><span>Username</span><input id="uUser" value="${esc(u.username)}"></label>
      <label class="field"><span>${id ? 'Password baru (kosongkan jika tetap)' : 'Password'}</span><input id="uPass" type="password"></label>
      <label class="field"><span>Peran</span><select id="uRole"><option ${u.role === 'Kasir' ? 'selected' : ''}>Kasir</option><option ${u.role === 'Admin' ? 'selected' : ''}>Admin</option></select></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveUBtn">Simpan</button></div>
    `);
    $('#saveUBtn').onclick = () => {
      const name = $('#uName').value.trim(), username = $('#uUser').value.trim(), pass = $('#uPass').value, role = $('#uRole').value;
      if (!name || !username || (!id && pass.length < 6)) return toast('Isi nama, username, dan password min. 6 karakter');
      if (db.users.some(x => x.id !== id && x.username.toLowerCase() === username.toLowerCase())) {
        return toast('Username sudah digunakan akun lain');
      }
      if (id) {
        u.name = name; u.username = username; u.role = role;
        if (pass) u.password = pass;
      } else {
        db.users.push({ id: 'u-' + Date.now(), name, username, password: pass, role, active: true });
      }
      save(); closeModal(); renderUsers(); toast('Pengguna disimpan');
    };
  }
  $('#addUserBtn').onclick = () => editUser();
  $('#savePermsBtn').onclick = () => {
    $$('[data-perm]').forEach(cb => { db.cashierPermissions[cb.dataset.perm] = cb.checked; });
    save(); toast('Hak akses kasir disimpan');
  };

  // 11. PENGATURAN TOKO
  function renderSettings() {
    $$('[data-set-tab]').forEach(b => b.classList.toggle('active', b.dataset.setTab === activeSettingsTab));
    const s = db.store;
    const body = $('#settingsBody');

    if (activeSettingsTab === 'profile') {
      body.innerHTML = `
        <h3>Profil toko</h3>
        <p class="panel-sub">Informasi ini akan tampil pada struk pelanggan dan header aplikasi</p>
        <div class="form-grid">
          <label class="field"><span>Nama toko</span><input id="setStoreName" value="${esc(s.name)}"></label>
          <label class="field"><span>Nomor telepon</span><input id="setStorePhone" value="${esc(s.phone)}"></label>
        </div>
        <label class="field"><span>Alamat toko</span><input id="setStoreAddr" value="${esc(s.address)}"></label>
        <div style="margin-top:14px">
          <span style="font-size:11px;font-weight:600;color:var(--muted)">Warna aksen</span>
          <div class="swatch-row">
            ${Object.entries(THEMES).map(([k, t]) => `<button class="swatch ${s.theme === k ? 'active' : ''}" data-swatch="${k}" style="background:${t.primary}" title="${t.name}" type="button"></button>`).join('')}
          </div>
        </div>
        <div class="receipt-preview">
          <b>Pratinjau struk</b><br>
          <div style="margin-top:6px;font-weight:700">${esc((s.name || 'PET SHOP').toUpperCase())}</div>
          <div class="muted" style="white-space:pre-line">${esc(s.receiptFooter)}</div>
        </div>
        <div style="display:flex;justify-content:flex-end"><button class="primary-btn" id="saveSetProfile" type="button">Simpan perubahan</button></div>
      `;
      $$('[data-swatch]').forEach(b => b.onclick = () => {
        s.theme = b.dataset.swatch;
        applyTheme(s.theme);
        save();
        renderSettings();
      });
      $('#saveSetProfile').onclick = () => {
        s.name = $('#setStoreName').value.trim() || 'Pet Shop';
        s.phone = $('#setStorePhone').value.trim();
        s.address = $('#setStoreAddr').value.trim();
        save(); applyBrand(); renderSettings(); toast('Profil toko disimpan');
      };
    } else if (activeSettingsTab === 'receipt') {
      const pCfg = s.printer || (s.printer = { mode: 'browser', baudRate: 9600, autoPrint: false, autoCut: true, openDrawerAuto: false, drawerPin: 2, deviceName: '' });
      const st = thermalPrinter.getStatus();
      const typeLabel = st.type === 'bluetooth' ? 'Bluetooth' : st.type === 'serial' ? 'Kabel Serial/COM' : st.type === 'usb' ? 'Kabel USB' : '';
      const is80 = s.paperSize === '80mm';
      const drawerPin = Number(pCfg.drawerPin) === 5 ? 5 : 2;
      body.innerHTML = `
        <h3>Printer &amp; Struk</h3>
        <p class="panel-sub">Hubungkan printer thermal via Bluetooth atau Kabel, atur lebar kertas, dan laci kasir</p>
        <div class="printer-stack">
          <div class="printer-section">
            <div class="printer-summary-box">
              <div>
                <div style="font-size:12px;color:var(--muted)">Printer struk</div>
                <div style="font-size:14px;font-weight:600;margin-top:2px">
                  ${st.connected
                    ? `${esc(st.name)} <span class="badge" style="margin-left:6px">${esc(typeLabel)}</span>`
                    : `<span class="muted">Belum dipilih</span>${pCfg.deviceName ? ` <small class="muted" style="font-weight:400">(Terakhir: ${esc(pCfg.deviceName)})</small>` : ''}`}
                </div>
              </div>
              ${st.connected ? `<button class="outline-btn" id="btnDisconnectPrinter" type="button" style="height:34px;font-size:12px">Putuskan</button>` : ''}
            </div>
            <div class="printer-btn-row">
              <button class="outline-btn" id="btnFindPrinter" type="button">🖨️ Cari printer</button>
              <button class="outline-btn" id="btnTestPrint" type="button" ${st.connected ? '' : 'disabled'}>✓ Tes cetak</button>
            </div>
            <p class="printer-section-sub" style="margin:10px 0 0">
              Printer USB: pasang driver di Windows terlebih dahulu atau pilih USB/Serial. Printer Bluetooth: hubungkan via Bluetooth atau pilih port COM-nya di sini.
            </p>
          </div>

          <div class="printer-section">
            <div class="printer-section-title">Ukuran kertas</div>
            <p class="printer-section-sub">Sesuaikan dengan kertas yang digunakan printer Anda. Pilihan yang salah dapat memotong struk atau menyisakan ruang kosong.</p>
            <div class="printer-choice-grid">
              <button type="button" class="printer-choice-card ${!is80 ? 'active' : ''}" data-paper-pick="58mm">
                <div>
                  <b>58 mm</b>
                  <small>32 karakter per baris</small>
                </div>
                ${!is80 ? '<span class="printer-check">✓</span>' : ''}
              </button>
              <button type="button" class="printer-choice-card ${is80 ? 'active' : ''}" data-paper-pick="80mm">
                <div>
                  <b>80 mm</b>
                  <small>48 karakter per baris</small>
                </div>
                ${is80 ? '<span class="printer-check">✓</span>' : ''}
              </button>
            </div>
          </div>

          <div class="printer-section">
            <label class="toggle-row" style="border:0;padding:0;margin:0">
              <div>
                <div style="font-weight:700;font-size:14px">Cetak struk otomatis</div>
                <div class="muted" style="font-size:12px;margin-top:2px">Struk langsung dicetak ke printer utama tepat setelah transaksi selesai.</div>
              </div>
              <label class="switch"><input type="checkbox" id="setAutoPrint" ${pCfg.autoPrint ? 'checked' : ''}><span class="slider"></span></label>
            </label>
          </div>

          <div class="printer-section">
            <div class="printer-section-title">🗃️ Laci kasir (Cash drawer)</div>
            <p class="printer-section-sub">Untuk laci uang yang terhubung ke port RJ11 (biasanya berlabel DK) pada printer. Printer tanpa port ini tidak terpengaruh.</p>
            <label class="toggle-row" style="border:0;padding:0 0 12px;margin:0">
              <div>
                <div style="font-weight:600;font-size:13px">Buka laci otomatis</div>
                <div class="muted" style="font-size:12px;margin-top:2px">Laci terbuka saat struk pembayaran tunai dicetak dari Kasir. Cetak ulang dari Riwayat tidak membuka laci.</div>
              </div>
              <label class="switch"><input type="checkbox" id="setOpenDrawerAuto" ${pCfg.openDrawerAuto ? 'checked' : ''}><span class="slider"></span></label>
            </label>
            <div style="font-weight:600;font-size:13px;margin-bottom:2px">Pin laci</div>
            <p class="printer-section-sub" style="margin-bottom:8px">Sebagian besar laci memakai Pin 2. Coba Pin 5 jika laci tidak terbuka.</p>
            <div class="printer-choice-grid">
              <button type="button" class="printer-choice-card ${drawerPin === 2 ? 'active' : ''}" data-pin-pick="2">
                <div><b>Pin 2</b></div>
                ${drawerPin === 2 ? '<span class="printer-check">✓</span>' : ''}
              </button>
              <button type="button" class="printer-choice-card ${drawerPin === 5 ? 'active' : ''}" data-pin-pick="5">
                <div><b>Pin 5</b></div>
                ${drawerPin === 5 ? '<span class="printer-check">✓</span>' : ''}
              </button>
            </div>
            <button class="outline-btn printer-full-btn" id="btnTestDrawer" type="button" ${st.connected ? '' : 'disabled'}>🗃️ Tes buka laci</button>
          </div>

          <div class="printer-section">
            <div class="printer-section-title">Catatan struk &amp; pemotong kertas</div>
            <label class="toggle-row" style="border:0;padding:6px 0 12px;margin:0">
              <div>
                <div style="font-weight:600;font-size:13px">Potong kertas otomatis (Auto-cut ESC/POS)</div>
                <div class="muted" style="font-size:12px;margin-top:2px">Kirim perintah potong kertas setelah selesai mencetak.</div>
              </div>
              <label class="switch"><input type="checkbox" id="setAutoCut" ${pCfg.autoCut !== false ? 'checked' : ''}><span class="slider"></span></label>
            </label>
            <label class="field" style="margin-bottom:10px"><span>Catatan bawah struk</span><textarea id="setFooter">${esc(s.receiptFooter)}</textarea></label>
            <div style="display:flex;justify-content:flex-end"><button class="primary-btn" id="saveSetRec" type="button">Simpan catatan</button></div>
          </div>
        </div>
      `;

      const openFindPrinterModal = () => {
        modal(`
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px">
            <h3 style="margin:0">Cari &amp; Hubungkan Printer</h3>
            <button class="outline-btn" data-close type="button" style="width:32px;height:32px;padding:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0" aria-label="Tutup">✕</button>
          </div>
          <p class="muted" style="font-size:12px;margin:0 0 14px;line-height:1.45">Pilih metode koneksi sesuai jenis printer thermal Anda (Chrome/Edge melalui HTTPS atau localhost).</p>
          <div style="display:flex;flex-direction:column;gap:10px">
            <button class="printer-choice-card" id="pickBT" type="button" style="width:100%">
              <div>
                <b>🔵 Bluetooth (Web Bluetooth)</b>
                <small>Untuk printer thermal BLE (Xprinter, Zjiang, EppOS, Rongta, dll.)</small>
              </div>
              <span style="color:var(--muted);font-size:16px">›</span>
            </button>
            <div class="printer-section" style="padding:12px 14px;border-radius:12px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
                <div>
                  <b style="font-size:14px;display:block">🔌 Kabel / Port COM (Web Serial)</b>
                  <small class="muted" style="font-size:11px;display:block;margin-top:2px">Untuk kabel USB-Serial atau Bluetooth SPP via port COM</small>
                </div>
                <select id="pickBaud" style="height:34px;border:1px solid var(--line);border-radius:8px;padding:0 10px;background:var(--paper);color:var(--ink);font-size:12px">
                  ${[9600, 19200, 38400, 115200].map(b => `<option value="${b}" ${Number(pCfg.baudRate || 9600) === b ? 'selected' : ''}>${b} bps</option>`).join('')}
                </select>
              </div>
              <button class="primary-btn" id="pickSerial" type="button" style="width:100%;height:38px">Pilih Port Serial / COM</button>
            </div>
            <button class="printer-choice-card" id="pickUSB" type="button" style="width:100%">
              <div>
                <b>🔗 Kabel USB Langsung (WebUSB)</b>
                <small>Untuk printer USB dengan akses WebUSB langsung</small>
              </div>
              <span style="color:var(--muted);font-size:16px">›</span>
            </button>
          </div>
          <div class="modal-actions" style="margin-top:14px"><button class="outline-btn" data-close type="button">Tutup</button></div>
        `);
        const runConnect = async (fn, btnId) => {
          const b = $(btnId);
          if (b) b.disabled = true;
          try {
            const res = await fn();
            closeModal();
            toast(`Terhubung ke ${res.name}`);
            renderSettings();
          } catch (err) {
            if (err?.name !== 'NotFoundError') toast(err?.message || 'Gagal menghubungkan printer', true);
            if (b) b.disabled = false;
          }
        };
        $('#pickBT').onclick = () => runConnect(() => thermalPrinter.connectBluetooth(), '#pickBT');
        $('#pickSerial').onclick = () => {
          pCfg.baudRate = Number($('#pickBaud').value) || 9600;
          save();
          runConnect(() => thermalPrinter.connectSerial(pCfg.baudRate), '#pickSerial');
        };
        $('#pickUSB').onclick = () => runConnect(() => thermalPrinter.connectUSB(), '#pickUSB');
      };

      $('#btnFindPrinter').onclick = openFindPrinterModal;
      if ($('#btnDisconnectPrinter')) {
        $('#btnDisconnectPrinter').onclick = async () => {
          await thermalPrinter.disconnect();
          renderSettings();
        };
      }
      if ($('#btnTestPrint')) {
        $('#btnTestPrint').onclick = async () => {
          const btn = $('#btnTestPrint');
          btn.disabled = true; btn.textContent = 'Mencetak...';
          try {
            await thermalPrinter.printTest();
            toast('Tes cetak dikirim ke printer');
          } catch (err) {
            toast(err?.message || 'Gagal tes cetak', true);
          } finally {
            btn.disabled = false; btn.textContent = '✓ Tes cetak';
          }
        };
      }
      if ($('#btnTestDrawer')) {
        $('#btnTestDrawer').onclick = async () => {
          const btn = $('#btnTestDrawer');
          btn.disabled = true; btn.textContent = 'Membuka laci...';
          try {
            await thermalPrinter.openCashDrawer(pCfg.drawerPin);
            toast('Perintah buka laci dikirim');
          } catch (err) {
            toast(err?.message || 'Gagal membuka laci', true);
          } finally {
            btn.disabled = false; btn.textContent = '🗃️ Tes buka laci';
          }
        };
      }
      $$('[data-paper-pick]').forEach(btn => btn.onclick = () => {
        s.paperSize = btn.dataset.paperPick;
        save(); renderSettings(); toast(`Ukuran kertas diubah ke ${s.paperSize}`);
      });
      $$('[data-pin-pick]').forEach(btn => btn.onclick = () => {
        pCfg.drawerPin = Number(btn.dataset.pinPick);
        save(); renderSettings(); toast(`Pin laci diubah ke Pin ${pCfg.drawerPin}`);
      });
      $('#setAutoPrint').onchange = () => { pCfg.autoPrint = $('#setAutoPrint').checked; save(); };
      $('#setOpenDrawerAuto').onchange = () => { pCfg.openDrawerAuto = $('#setOpenDrawerAuto').checked; save(); };
      $('#setAutoCut').onchange = () => { pCfg.autoCut = $('#setAutoCut').checked; save(); };
      $('#saveSetRec').onclick = () => {
        s.receiptFooter = $('#setFooter').value;
        save(); toast('Catatan struk disimpan');
      };
    } else if (activeSettingsTab === 'payments') {
      body.innerHTML = `
        <h3>Metode pembayaran</h3>
        <p class="panel-sub">Aktifkan metode pembayaran yang tersedia di Kasir</p>
        ${['Tunai', 'QRIS', 'Transfer', 'Hutang'].map(m => `
          <label class="toggle-row">
            <span>${m}</span>
            <label class="switch"><input type="checkbox" data-pm-set="${m}" ${s.paymentMethods?.[m] !== false ? 'checked' : ''}><span class="slider"></span></label>
          </label>
        `).join('')}
      `;
      $$('[data-pm-set]').forEach(cb => cb.onchange = () => {
        s.paymentMethods[cb.dataset.pmSet] = cb.checked;
        save(); toast('Metode pembayaran diperbarui');
      });
    } else if (activeSettingsTab === 'categories') {
      const cats = getCategories().slice(1);
      body.innerHTML = `
        <h3>Kategori produk &amp; layanan</h3>
        <p class="panel-sub">Tambah atau kelola kategori yang muncul di Kasir dan Katalog Produk</p>
        <div style="display:flex;gap:8px;margin-bottom:16px">
          <input id="newCatInput" placeholder="Nama kategori baru (mis. Mainan, Snack)..." style="flex:1;height:38px;border:1px solid var(--line);border-radius:10px;padding:0 12px">
          <button class="primary-btn" id="addCatSettingBtn" type="button">+ Tambah</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${cats.map(c => {
            const used = db.products.filter(p => p.category === c).length;
            return `
              <div style="display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border:1px solid var(--line);border-radius:999px;background:var(--bg);font-size:12px">
                <b>${esc(c)}</b>
                <small class="muted">(${used})</small>
                ${used === 0 ? `<button type="button" data-del-cat="${esc(c)}" style="border:0;background:none;color:var(--red);font-weight:700;padding:0 2px" title="Hapus kategori">×</button>` : ''}
              </div>`;
          }).join('')}
        </div>
      `;
      const addCat = () => {
        const val = $('#newCatInput').value.trim();
        if (!val) return toast('Masukkan nama kategori');
        if (db.categories.some(c => c.toLowerCase() === val.toLowerCase())) return toast('Kategori sudah ada');
        db.categories.push(val);
        save(); renderAll(); toast(`Kategori "${val}" ditambahkan`);
      };
      $('#addCatSettingBtn').onclick = addCat;
      $('#newCatInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } };
      $$('[data-del-cat]').forEach(b => b.onclick = () => {
        const target = b.dataset.delCat;
        db.categories = db.categories.filter(c => c !== target);
        save(); renderAll(); toast(`Kategori "${target}" dihapus`);
      });
    } else if (activeSettingsTab === 'backup') {
      const freq = s.autoBackupFreq || 'weekly';
      const freqDays = { daily: 1, weekly: 7, monthly: 30 }[freq] || 7;
      const lastIso = s.lastAutoBackup || '';
      const nextText = !s.autoBackup
        ? 'Nonaktif'
        : lastIso
          ? fmtDateTime(new Date(new Date(lastIso).getTime() + freqDays * 86400000))
          : 'Saat login Admin berikutnya';
      body.innerHTML = `
        <h3>Backup &amp; pemulihan data</h3>
        <p class="panel-sub">Unduh cadangan JSON untuk menjaga keamanan data transaksi dan produk</p>
        <div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:14px;background:var(--bg)">
          <label class="toggle-row" style="border:0;padding:0;margin:0">
            <div>
              <div style="font-weight:700;font-size:13px">Backup otomatis</div>
              <div class="muted" style="font-size:11.5px;margin-top:2px">Unduh file JSON otomatis saat Admin login sesuai jadwal</div>
            </div>
            <label class="switch"><input type="checkbox" id="setAutoBackup" ${s.autoBackup ? 'checked' : ''}><span class="slider"></span></label>
          </label>
          <div id="autoBackupFreqWrap" style="margin-top:10px;${s.autoBackup ? '' : 'display:none'}">
            <label class="field" style="margin:0">
              <span>Frekuensi backup</span>
              <select id="setAutoBackupFreq">
                <option value="daily" ${freq === 'daily' ? 'selected' : ''}>Setiap hari</option>
                <option value="weekly" ${freq === 'weekly' ? 'selected' : ''}>Setiap minggu</option>
                <option value="monthly" ${freq === 'monthly' ? 'selected' : ''}>Setiap bulan</option>
              </select>
            </label>
          </div>
          <div class="muted" style="font-size:11.5px;margin-top:10px;line-height:1.5">
            Backup terakhir: <b style="color:var(--ink)">${lastIso ? fmtDateTime(lastIso) : 'Belum pernah'}</b> · Jadwal berikutnya: <b style="color:var(--ink)">${nextText}</b><br>
            <small>Catatan: Jika browser memblokir unduhan otomatis, izinkan <i>automatic downloads</i> di pengaturan situs browser.</small>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
          <button class="primary-btn" id="dlBackupBtn" type="button">⇩ Unduh cadangan JSON</button>
          <button class="outline-btn" id="upRestoreBtn" type="button">⇧ Pulihkan dari JSON</button>
          <input id="upRestoreFile" type="file" accept=".json" hidden>
        </div>
        <div class="reset-zone">
          <h4>Reset aplikasi</h4>
          <p class="panel-sub">Reset menghapus akun dan data yang tersimpan di perangkat ini. Unduh backup terlebih dahulu jika masih diperlukan.</p>
          <button class="outline-btn" id="openResetAppBtn" type="button" style="border-color:var(--red);color:var(--red)">Reset aplikasi</button>
        </div>
      `;
      $('#setAutoBackup').onchange = () => {
        s.autoBackup = $('#setAutoBackup').checked;
        save(); renderSettings();
        toast(s.autoBackup ? 'Backup otomatis diaktifkan' : 'Backup otomatis dimatikan');
      };
      $('#setAutoBackupFreq').onchange = () => {
        s.autoBackupFreq = $('#setAutoBackupFreq').value;
        save(); renderSettings();
        toast('Frekuensi backup diperbarui');
      };
      $('#dlBackupBtn').onclick = () => {
        downloadFile(JSON.stringify(db, null, 2), 'pos-backup.json', 'application/json');
        db.store.lastAutoBackup = new Date().toISOString();
        save(); renderSettings();
        toast('Cadangan diunduh');
      };
      $('#upRestoreBtn').onclick = () => $('#upRestoreFile').click();
      $('#openResetAppBtn').onclick = () => {
        let selectedMode = '';
        modal(`
          <h2>Reset aplikasi</h2>
          <p class="panel-sub">Pilih data yang ingin dihapus. Reset hanya berlaku di perangkat/browser ini dan akun Admin akan dihapus.</p>
          <button class="reset-choice" data-reset-mode="data-only" type="button" aria-pressed="false">
            <strong>Reset data toko saja</strong>
            <span>Hapus profil toko, akun, produk, pelanggan, transaksi, stok, booking, dan data operasional. Pertahankan nama aplikasi, tema, dan logo.</span>
          </button>
          <button class="reset-choice" data-reset-mode="total" type="button" aria-pressed="false">
            <strong>Reset total</strong>
            <span>Hapus semua data, akun, nama aplikasi, tema pilihan, logo unggahan, dan gambar produk.</span>
          </button>
          <div class="modal-actions">
            <button class="outline-btn" data-close type="button">Batal</button>
            <button class="primary-btn" id="continueResetBtn" type="button" disabled>Lanjutkan</button>
          </div>
        `);
        $$('[data-reset-mode]').forEach(button => button.onclick = () => {
          selectedMode = button.dataset.resetMode;
          $$('[data-reset-mode]').forEach(choice => {
            const selected = choice === button;
            choice.classList.toggle('active', selected);
            choice.setAttribute('aria-pressed', String(selected));
          });
          $('#continueResetBtn').disabled = false;
        });
        $('#continueResetBtn').onclick = () => {
          if (!selectedMode) return;
          const mode = selectedMode;
          const resetLabel = mode === 'total' ? 'Reset total' : 'Reset data toko';
          modal(`
            <h2>Konfirmasi ${resetLabel.toLowerCase()}</h2>
            <p class="panel-sub">Tindakan ini tidak dapat dibatalkan. Setelah reset, buat akun Admin baru untuk mulai menggunakan aplikasi.</p>
            <label class="field"><span>Ketik RESET untuk mengonfirmasi</span><input id="resetConfirmInput" autocomplete="off" placeholder="RESET"></label>
            <p id="resetError" style="color:var(--red);font-size:12px"></p>
            <div class="modal-actions">
              <button class="outline-btn" data-close type="button">Batal</button>
              <button class="primary-btn" id="confirmResetBtn" type="button" disabled style="background:var(--red)">Hapus data</button>
            </div>
          `);
          $('#resetConfirmInput').oninput = () => {
            $('#confirmResetBtn').disabled = $('#resetConfirmInput').value.trim().toUpperCase() !== 'RESET';
          };
          $('#confirmResetBtn').onclick = async () => {
            if ($('#resetConfirmInput').value.trim().toUpperCase() !== 'RESET') return;
            const button = $('#confirmResetBtn');
            button.disabled = true;
            try {
              await resetApplication(mode);
            } catch (error) {
              console.error('Reset aplikasi gagal:', error);
              $('#resetError').textContent = 'Reset gagal. Data utama belum dihapus sepenuhnya. Coba lagi atau muat ulang aplikasi.';
              button.disabled = false;
            }
          };
        };
      };
      $('#upRestoreFile').onchange = e => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const x = JSON.parse(r.result);
            if (!Array.isArray(x.products)) throw Error();
            db = { ...makeInitialSeed(), ...x };
            save(); applyTheme(db.store.theme); applyBrand(); renderAll(); toast('Data dipulihkan');
          } catch { toast('File cadangan tidak valid'); }
        };
        r.readAsText(f);
      };
    } else {
      body.innerHTML = `
        <h3>Tampilan &amp; logo aplikasi</h3>
        <p class="panel-sub">Sesuaikan logo, nama brand pada sidebar, dan tema warna</p>
        <div class="field">
          <span>Logo aplikasi</span>
          <div style="display:flex;align-items:center;gap:14px;margin-top:4px">
            <div id="logoPreviewBox" style="width:56px;height:56px;border-radius:14px;background:var(--green);color:#fff;display:grid;place-items:center;font-size:24px;overflow:hidden;flex-shrink:0">
              ${cachedLogo ? `<img src="${cachedLogo}" alt="Logo" style="width:100%;height:100%;object-fit:cover">` : '<img src="pet-shop-logo-192.png?v=3" alt="Pet Shop" style="width:100%;height:100%;object-fit:contain">'}
            </div>
            <div style="flex:1;min-width:0">
              <input id="logoFileInput" type="file" accept="image/*" style="padding:6px;font-size:12px">
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px">
                <button type="button" class="outline-btn" id="resetLogoBtn" style="padding:5px 10px;font-size:11px">Reset ke default</button>
                <small class="muted" style="font-size:10px">PNG/JPG/WebP/SVG, disarankan rasio 1:1</small>
              </div>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <label class="field"><span>Nama singkat brand</span><input id="setBrand" value="${esc(s.brand)}"></label>
          <label class="field"><span>Subjudul brand</span><input id="setBrandSub" value="${esc(s.subtitle)}"></label>
        </div>
        <div class="swatch-row">
          ${Object.entries(THEMES).map(([k, t]) => `<button class="swatch ${s.theme === k ? 'active' : ''}" data-swatch="${k}" style="background:${t.primary}" title="${t.name}" type="button"></button>`).join('')}
        </div>
        <div class="toggle-row" style="border-top:1px solid var(--line-soft);border-bottom:0">
          <div><b>Mode gelap</b><small class="muted" style="display:block">Aktifkan tampilan gelap untuk aplikasi</small></div>
          <label class="switch" aria-label="Mode gelap">
            <input id="darkModeToggle" type="checkbox" ${s.darkMode === true ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div style="display:flex;justify-content:flex-end"><button class="primary-btn" id="saveAppAppear" type="button">Simpan tampilan</button></div>
      `;
      $('#logoFileInput').onchange = e => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return toast('Pilih file gambar yang valid');
        if (file.size > 5 * 1024 * 1024) return toast('Ukuran logo maksimal 5 MB');
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = async () => {
            const max = 256, scale = Math.min(1, max / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/png');
            await saveProductImage('app_logo', dataUrl);
            cachedLogo = dataUrl;
            await applyBrand();
            renderSettings();
            toast('Logo aplikasi diperbarui');
          };
          img.onerror = () => toast('Gagal membaca gambar logo');
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      };
      $('#resetLogoBtn').onclick = async () => {
        await deleteProductImage('app_logo');
        cachedLogo = '';
        await applyBrand();
        renderSettings();
        toast('Logo dikembalikan ke default');
      };
      $$('[data-swatch]').forEach(b => b.onclick = () => { s.theme = b.dataset.swatch; applyTheme(s.theme); save(); renderSettings(); });
      $('#darkModeToggle').onchange = e => {
        s.darkMode = e.target.checked;
        save();
        applyTheme(s.theme);
      };
      $('#saveAppAppear').onclick = () => {
        s.brand = $('#setBrand').value.trim() || 'Aplikasi Kasir';
        s.subtitle = $('#setBrandSub').value.trim() || 'PETSHOP & CARE';
        save(); applyBrand(); toast('Tampilan diperbarui');
      };
    }
  }
  $$('[data-set-tab]').forEach(b => b.onclick = () => { activeSettingsTab = b.dataset.setTab; renderSettings(); });

  function downloadFile(content, filename, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function renderAll() {
    drawFilters();
    drawProducts();
    drawCart();
    renderDashboard();
    renderProductsPage();
    renderInventory();
    renderCustomers();
    renderBookings();
    renderTransactions();
    renderFinance();
    renderReports();
    renderUsers();
    renderSettings();
  }

  // Global mobile action menu (⋮) delegation
  document.addEventListener('click', e => {
    const closeAll = () => $$('.m-action-menu').forEach(m => { m.hidden = true; });
    const trigger = e.target.closest('[data-m-menu]');
    if (trigger) {
      e.stopPropagation();
      const menu = trigger.nextElementSibling;
      const willOpen = menu.hidden;
      closeAll();
      menu.hidden = !willOpen;
      return;
    }
    if (e.target.closest('.m-action-menu button') || !e.target.closest('.m-action-wrap')) {
      closeAll();
    }
  });

  if (currentUser) establishSession(currentUser);
  else showLogin();

  thermalPrinter.setStatusListener(() => {
    if (document.body && activeSettingsTab === 'receipt' && $('#page-settings')?.classList.contains('active')) {
      renderSettings();
    }
  });
  thermalPrinter.tryAutoReconnect();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const serviceWorker = navigator.serviceWorker;
    if (serviceWorker.controller) {
      serviceWorker.addEventListener('controllerchange', () => {
        const hasLoginInput = ['#setupBrand', '#loginUsername', '#loginPassword'].some(selector => $(selector).value);
        if (document.body.classList.contains('logged-out') && !hasLoginInput) location.reload();
      }, { once: true });
    }
    window.addEventListener('load', () => {
      serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then(registration => {
          registration.update();
          if ($('#creditsSwStatus')) $('#creditsSwStatus').textContent = serviceWorker.controller ? 'Aktif (Offline Ready)' : 'Terdaftar';
        })
        .catch(error => {
          console.error('Pembaruan aplikasi gagal:', error);
          if ($('#creditsSwStatus')) $('#creditsSwStatus').textContent = 'Tidak aktif';
        });
    });
  } else if ($('#creditsSwStatus')) {
    $('#creditsSwStatus').textContent = !location.protocol.startsWith('http') ? 'Nonaktif (non-HTTP)' : 'Tidak didukung';
  }

  if ($('#creditsYear')) $('#creditsYear').textContent = new Date().getFullYear();
  $$('[data-copy-url]').forEach(btn => btn.onclick = async () => {
    const url = btn.dataset.copyUrl;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast('Tautan disalin ke clipboard');
    } catch {
      toast('Gagal menyalin tautan');
    }
  });

  const initHelpWidget = () => {
    const fab = $('#helpFab'), panel = $('#helpPanel'), closeBtn = $('#helpClose'), searchIn = $('#helpSearch'), chipsEl = $('#helpChips'), listEl = $('#helpList');
    if (!fab || !panel) return;
    const HELP_TOPICS = [
      { id: 'barcode', label: 'Scan barcode', title: 'Scan Barcode & SKU', keywords: ['sku', 'barcode', 'scan', 'scanner'], answer: 'Arahkan scanner USB/BT langsung di halaman Kasir (atau ketik SKU di kolom pencarian lalu tekan Enter) untuk memasukkan produk ke keranjang.' },
      { id: 'gramasi', label: 'Gramasi', title: 'Produk Gramasi (kg/gram)', keywords: ['gram', 'kg', 'timbang', 'berat'], answer: 'Klik tombol ⚖ Gramasi atau klik produk bersatuan kg, lalu masukkan berat dalam satuan gram. Harga dihitung otomatis.' },
      { id: 'openbill', label: 'Open bill', title: 'Simpan & Lanjut Open Bill', keywords: ['open bill', 'tahan', 'simpan pesanan'], answer: 'Klik Simpan Open Bill di keranjang Kasir untuk menahan pesanan. Untuk melanjutkan bayar, buka Keuangan → Open bill → klik Lanjut.' },
      { id: 'hutang', label: 'Hutang', title: 'Hutang & Pembayaran Cicilan', keywords: ['hutang', 'piutang', 'cicil', 'belum lunas'], answer: 'Pilih pelanggan terlebih dahulu lalu pilih metode bayar Hutang. Catat cicilan atau pelunasan di menu Keuangan → Daftar hutang.' },
      { id: 'batal', label: 'Batal transaksi', title: 'Pembatalan Transaksi (Void)', keywords: ['batal', 'void', 'refund', 'hapus transaksi'], answer: 'Buka Riwayat transaksi → klik Batal pada transaksi terkait. Stok otomatis kembali dan tagihan hutang dibersihkan (butuh izin voidSale).' },
      { id: 'booking', label: 'Booking', title: 'Booking Layanan & Kasir', keywords: ['booking', 'grooming', 'jadwal', 'kasir'], answer: 'Buat jadwal di Booking layanan dan ubah statusnya (Terjadwal / Sedang jalan / Selesai). Klik tombol Kasir pada jadwal (status selain Dibatalkan) untuk otomatis memasukkan layanan & pelanggan ke keranjang Kasir.' },
      { id: 'wa', label: 'Kirim WA', title: 'Kirim Struk WhatsApp', keywords: ['wa', 'whatsapp', 'kirim struk', 'struk wa', 'pesan'], answer: 'Setelah transaksi selesai (atau buka ulang dari Riwayat → Struk), klik Kirim WA. Jika pelanggan belum punya nomor HP, isi lewat dialog aplikasi (format 08xx otomatis diubah ke 62xx) lalu tekan Kirim di WhatsApp.' },
      { id: 'printer', label: 'Printer & laci', title: 'Printer Thermal & Laci Kasir', keywords: ['printer', 'bluetooth', 'usb', 'serial', 'com', 'struk', 'laci', 'drawer', 'kertas'], answer: 'Wajib buka aplikasi lewat http://localhost atau https:// di Chrome/Edge → Pengaturan → Struk & printer → Cari printer. Pilih kertas 58mm/80mm dan Pin 2/5 untuk laci RJ11.' },
      { id: 'backup', label: 'Backup & CSV', title: 'Backup Data, Impor CSV & Reset', keywords: ['backup', 'otomatis', 'harian', 'mingguan', 'bulanan', 'restore', 'json', 'csv', 'excel', 'reset'], answer: 'Aktifkan Backup otomatis (Harian / Mingguan / Bulanan) untuk akun Admin di Pengaturan → Backup data (izinkan automatic downloads di browser jika terblokir). Impor produk massal pakai Template CSV di menu Produk & jasa.' },
      { id: 'tema', label: 'Tema & gelap', title: 'Tema & Mode Gelap', keywords: ['tema', 'warna', 'dark mode', 'gelap', 'terang', 'tampilan', 'logo'], answer: 'Ubah warna aksen tema, logo toko, dan Mode gelap di Pengaturan → Tampilan aplikasi. Semua elemen termasuk grafik laporan otomatis mengikuti warna tema yang dipilih.' }
    ];
    let activeTopic = '';
    const renderHelp = () => {
      const raw = (searchIn.value || '').trim().toLowerCase();
      const terms = raw.split(/\s+/).filter(Boolean);
      chipsEl.innerHTML = HELP_TOPICS.map(t => `<button type="button" class="help-chip ${activeTopic === t.id && !raw ? 'active' : ''}" data-ht="${t.id}">${t.label}</button>`).join('');
      const items = raw
        ? HELP_TOPICS.filter(t => {
            const hay = [t.title, t.answer, ...t.keywords].join(' ').toLowerCase();
            return terms.every(w => hay.includes(w));
          })
        : (activeTopic ? HELP_TOPICS.filter(t => t.id === activeTopic) : HELP_TOPICS);
      listEl.innerHTML = items.length
        ? items.map(t => `<div class="help-item"><b>${t.title}</b><p>${t.answer}</p></div>`).join('')
        : '<div class="help-item"><p>Topik belum ditemukan. Coba kata kunci: barcode, wa, open bill, hutang, booking, printer, backup, atau tema.</p></div>';
      $$('[data-ht]').forEach(c => c.onclick = () => {
        activeTopic = activeTopic === c.dataset.ht ? '' : c.dataset.ht;
        searchIn.value = '';
        renderHelp();
      });
    };
    fab.onclick = () => {
      const open = panel.classList.toggle('show');
      if (open) { renderHelp(); setTimeout(() => searchIn.focus(), 60); }
    };
    closeBtn.onclick = () => panel.classList.remove('show');
    searchIn.oninput = () => { activeTopic = ''; renderHelp(); };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHelpWidget);
  else initHelpWidget();
})();
