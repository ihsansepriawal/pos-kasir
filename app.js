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
  const formatRupiahInput = val => {
    const digits = String(val ?? '').replace(/\D/g, '');
    return digits ? new Intl.NumberFormat('id-ID').format(Number(digits)) : '';
  };
  const parseRupiahInput = val => Number(String(val ?? '').replace(/\D/g, '')) || 0;
  const fmtShort = n => {
    n = Math.round(n || 0);
    if (n >= 1e6) return 'Rp' + (n / 1e6).toFixed(2).replace('.', ',') + ' jt';
    if (n >= 1e3) return 'Rp' + Math.round(n / 1e3).toLocaleString('id-ID') + ' rb';
    return fmt(n);
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toTitleCase = str => {
    if (typeof str !== 'string' || !str) return str;
    return str.trim().replace(/\b\p{L}/gu, c => c.toUpperCase());
  };
  const bindTitleCaseBlur = (...selectors) => {
    selectors.forEach(sel => {
      const el = typeof sel === 'string' ? $(sel) : sel;
      if (el) el.addEventListener('blur', () => { el.value = toTitleCase(el.value); });
    });
  };
  const getLang = () => (typeof db !== 'undefined' && db?.store?.lang === 'en' ? 'en' : 'id');
  const getLocale = () => (getLang() === 'en' ? 'en-US' : 'id-ID');
  const fmtTime = d => new Date(d).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
  const fmtDate = d => new Date(d).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtDateTime = d => new Date(d).toLocaleString(getLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const FLAG_SVG = {
    id: '<svg class="lang-flag" viewBox="0 0 24 18" aria-hidden="true"><rect width="24" height="9" fill="#ce1126"/><rect y="9" width="24" height="9" fill="#ffffff"/></svg>',
    en: '<svg class="lang-flag" viewBox="0 0 24 18" aria-hidden="true"><rect width="24" height="18" fill="#012169"/><path d="M0 0L24 18M24 0L0 18" stroke="#fff" stroke-width="3.6"/><path d="M0 0L24 18M24 0L0 18" stroke="#C8102E" stroke-width="2"/><path d="M12 0V18M0 9H24" stroke="#fff" stroke-width="5.6"/><path d="M12 0V18M0 9H24" stroke="#C8102E" stroke-width="3.2"/></svg>'
  };
  const I18N = {
    id: {
      menu_store: 'MENU TOKO', nav_pos: 'Kasir', nav_dashboard: 'Ringkasan', nav_products: 'Produk & jasa',
      nav_inventory: 'Manajemen stok', nav_customers: 'Pelanggan & hewan', nav_bookings: 'Booking layanan',
      nav_transactions: 'Riwayat transaksi', nav_finance: 'Keuangan', nav_reports: 'Laporan laba',
      nav_users: 'Pengguna', nav_settings: 'Pengaturan', nav_guide: 'Panduan', nav_credits: 'Kredit',
      nav_home: 'Utama', nav_prod_short: 'Produk', nav_rep_short: 'Laporan', nav_more: 'Lainnya',
      nav_more_title: 'Menu lainnya', nav_inv_short: 'Stok', nav_cust_short: 'Pelanggan',
      nav_book_short: 'Booking', nav_txn_short: 'Riwayat', nav_users_short: 'Tim & Akses',
      logout: 'Keluar', lang_switch_title: 'Ganti Bahasa',
      greeting_hello: 'Halo, {name}! Senang bertemu lagi ✨', role_admin: 'Admin toko', role_cashier: 'Kasir',
      store_open: 'Toko buka · ', store_closed: 'Toko tutup · ',
      pos_sub_m: 'Pilih produk untuk mulai transaksi', pos_sub_d: 'Pilih produk, atur pesanan, lalu lanjutkan pembayaran.',
      pos_today: 'Penjualan hari ini: ', pos_pick: 'Pilih produk',
      pos_pick_sub: 'Klik barang atau scan barcode untuk menambahkan', pos_search_ph: 'Cari nama atau scan barcode...', pos_scan_cam: 'Scan barcode',
      pos_weight: '⚖ Gramasi', pos_cart_title: 'Pesanan berjalan', pos_cust_general: 'Pelanggan umum',
      pos_discount: '🏷️ Tambahkan diskon', pos_discount_set: '+ Atur', pos_subtotal: 'Subtotal',
      pos_tax: 'Pajak / biaya layanan', pos_total: 'Total pembayaran',
      pos_checkout: 'Lanjut ke pembayaran →', pos_openbill: 'Simpan Open Bill',
      pos_hold: 'Tunda', pos_held_btn: 'Tertunda ({n})',
      hold_title: 'Tunda transaksi', hold_prompt_msg: 'Tambahkan label atau catatan opsional (misal nama pelanggan/meja).',
      hold_label_ph: 'Contoh: Meja 2 / Budi', hold_saved_toast: 'Transaksi ditunda',
      hold_list_title: 'Transaksi tertunda', hold_empty: 'Belum ada transaksi tertunda.',
      hold_recall: 'Panggil', hold_delete: 'Hapus',
      hold_recalled_toast: 'Transaksi tertunda dimuat ke keranjang',
      hold_deleted_toast: 'Transaksi tertunda dihapus',
      hold_replace_title: 'Ganti keranjang saat ini?',
      hold_replace_msg: 'Keranjang saat ini berisi item. Panggil transaksi tertunda ini dan ganti isi keranjang?',
      hold_no_label: 'Tanpa label', hold_items_lbl: '{n} item',
      pos_autosave: 'Data transaksi tersimpan otomatis di perangkat ini', pos_fab_view: 'Lihat keranjang',
      pos_tip: '💡 Tips: scan arah barcode untuk memasukkan produk lebih cepat atau klik kartu produk untuk menambahkan ke pesanan.',
      pos_openbill_btn: 'Open bill →',
      dash_title: 'Ringkasan toko', dash_sub: 'Pantau kondisi toko dengan ringkasan yang mudah dibaca',
      period_today: 'Hari ini', period_week: '7 hari terakhir', period_month: 'Bulan ini', period_range: 'Rentang tanggal', period_all: 'Semua waktu',
      lbl_from: 'Dari', lbl_to: 'Sampai',
      dash_best_title: 'Produk terlaris', dash_best_sub: 'Berdasarkan jumlah terjual',
      dash_recent_title: 'Transaksi terbaru', dash_recent_sub: 'Aktivitas kasir paling baru',
      dash_low_title: 'Stok menipis', dash_low_sub: 'Perlu segera restock',
      th_time: 'WAKTU', th_customer: 'PELANGGAN', th_total: 'TOTAL', th_status: 'STATUS',
      th_product: 'PRODUK', th_left: 'SISA', th_category: 'KATEGORI', th_sku: 'SKU',
      th_cost: 'HPP', th_price: 'HARGA JUAL', th_stock: 'STOK', th_action: 'AKSI',
      th_type: 'JENIS', th_change: 'PERUBAHAN', th_final_stock: 'STOK AKHIR', th_note: 'CATATAN', th_staff: 'PETUGAS',
      th_contact: 'KONTAK', th_pet: 'HEWAN', th_visits: 'KUNJUNGAN', th_spend: 'BELANJA',
      th_hour: 'JAM', th_service: 'LAYANAN', th_txn_no: 'NO. TRANSAKSI', th_cashier: 'KASIR', th_payment: 'PEMBAYARAN',
      th_created: 'DIBUAT', th_item: 'ITEM', th_txn: 'TRANSAKSI', th_bill: 'TAGIHAN',
      th_date: 'TANGGAL', th_desc: 'KETERANGAN', th_amount: 'NOMINAL',
      th_sold: 'TERJUAL', th_sales: 'PENJUALAN', th_gross: 'LABA KOTOR', th_contrib: 'KONTRIBUSI',
      th_name: 'NAMA', th_role: 'PERAN',
      prod_sub: 'Kelola katalog, harga, HPP, dan ketersediaan produk. Impor banyak produk dari template Excel atau CSV.',
      btn_export_csv: 'Ekspor Excel', btn_export_excel: 'Ekspor Excel', btn_tpl_csv: 'Template Excel', btn_import_prod: 'Impor Excel', btn_add_prod: '+ Tambah produk',
      prod_csv_tip: 'Kolom wajib: Nama Produk, Kategori, dan Harga Jual (SKU opsional, dibuat otomatis jika kosong). SKU duplikat dilewati saat impor.',
      prod_search_ph: 'Cari nama, SKU, atau kategori...', opt_all_cat: 'Semua kategori',
      opt_all_status: 'Semua status', opt_active: 'Aktif', opt_inactive: 'Nonaktif',
      prod_cost_tip: 'Harga grosir & HPP: Perubahan HPP otomatis memperbarui perhitungan laba kotor di laporan.',
      inv_sub: 'Pantau jumlah barang dan catat setiap pergerakan stok',
      btn_opname: '📋 Stock opname', btn_stock_move: '+ Catat stok', btn_start_opname: 'Mulai opname',
      inv_log_title: 'Pergerakan stok terakhir', inv_log_sub: 'Riwayat barang masuk, penjualan, dan penyesuaian',
      inv_tip: 'Stock opname: Sesuaikan jumlah fisik di rak dengan catatan sistem secara berkala.',
      cust_sub: 'Kenali pelanggan dan sahabat bulunya agar layanan terasa personal',
      btn_export_data: 'Ekspor Excel', btn_add_cust: '+ Tambah pelanggan', cust_search_ph: 'Cari nama, nomor telepon, atau nama hewan...',
      book_sub: 'Atur jadwal grooming, penitipan, dan konsultasi tanpa bentrok',
      btn_all_bookings: 'Semua jadwal', btn_add_booking: '+ Booking baru', book_week_title: 'Jadwal minggu ini',
      st_scheduled: 'Terjadwal', st_in_progress: 'Sedang jalan', st_completed: 'Selesai', st_cancelled: 'Dibatalkan', st_unpaid: 'Belum lunas',
      txn_sub: 'Cari transaksi, periksa detail, atau cetak ulang struk dengan cepat', txn_search_ph: 'Cari ID atau pelanggan...',
      opt_all_pay: 'Semua pembayaran', pay_cash: 'Tunai', pay_debt: 'Hutang',
      fin_title: 'Keuangan toko', fin_sub: 'Open bill, piutang pelanggan, dan pengeluaran operasional',
      btn_add_exp: '+ Catat pengeluaran', opt_all: 'Semua', fin_tab_ob: 'Open bill', fin_tab_debt: 'Daftar hutang', fin_tab_exp: 'Pengeluaran',
      fin_ob_sub: 'Pesanan yang disimpan sementara', fin_ob_tip: 'Klik Lanjut untuk memuat ulang pesanan ke layar Kasir.',
      fin_debt_title: 'Hutang pelanggan', fin_debt_sub: 'Catat cicilan atau pelunasan tagihan',
      fin_exp_title: 'Pengeluaran bulan ini', fin_exp_sub: 'Biaya listrik, gaji, perlengkapan, dan operasional lainnya',
      rep_title: 'Laporan laba & penjualan', rep_sub: 'Pahami omzet, modal (HPP), pengeluaran, dan keuntungan toko',
      rep_flow_title: 'Alur pendapatan & laba', rep_flow_sub: 'Perbandingan penjualan, HPP, biaya, dan laba bersih',
      rep_pay_title: 'Metode pembayaran', rep_pay_sub: 'Komposisi transaksi masuk',
      rep_prod_title: 'Kontribusi produk terlaris', rep_prod_sub: 'Penjualan dan estimasi laba kotor per produk',
      usr_sub: 'Atur akun kasir dan batasi akses sesuai tanggung jawab', btn_add_user: '+ Tambah pengguna',
      usr_team_title: 'Anggota tim', usr_team_sub: 'Daftar akun aktif dan nonaktif',
      usr_tip: '🔒 Setiap akun login menggunakan username & password masing-masing.',
      usr_perm_title: 'Hak akses kasir', usr_perm_sub: 'Pilih fitur yang dapat dibuka oleh pengguna berstatus Kasir', btn_save_perms: 'Simpan akses',
      set_title: 'Pengaturan toko', set_sub: 'Sesuaikan identitas toko, struk, pembayaran, dan cadangan data',
      set_tab_profile: 'Profil toko', set_tab_receipt: 'Struk & printer', set_tab_payments: 'Metode pembayaran',
      set_tab_categories: 'Kategori & satuan', set_tab_backup: 'Backup data', set_tab_appearance: 'Tampilan aplikasi', set_tab_ai: 'Asisten AI', set_tab_security: 'Keamanan & Pemulihan',
      guide_title: 'Panduan Penggunaan Aplikasi',
      guide_sub: 'Panduan operasional harian, alur kerja, dan solusi cepat',
      guide_search_ph: 'Cari panduan atau fitur... (mis. shift, printer, expired)',
      cred_sub: 'Informasi pengembang, tautan resmi, dan spesifikasi aplikasi',
      cred_desc: 'Aplikasi kasir Paw POS berbasis PWA yang ringan untuk transaksi cepat, manajemen stok, pelanggan, dan cetak struk thermal.',
      cred_sw_lbl: 'Status SW:', cred_links: 'Tautan Resmi', btn_open: 'Buka ↗', btn_copy_link: 'Salin Link',
      cred_storage: 'Penyimpanan Data', cred_printer: 'Dukungan Printer',
      th_batch: 'BATCH', th_expiry: 'KEDALUWARSA',
      dash_exp_title: 'Segera kedaluwarsa', dash_exp_sub: 'Produk kedaluwarsa atau tersisa ≤ 30 hari',
      inv_exp_title: 'Pemantauan kedaluwarsa', inv_exp_sub: 'Produk dengan tanggal kedaluwarsa ≤ 30 hari atau sudah kedaluwarsa',
      exp_filter_soon: 'Segera kedaluwarsa (≤30h)', exp_filter_expired: 'Kedaluwarsa',
      btn_save: 'Simpan', btn_cancel: 'Batal', btn_delete: 'Hapus', btn_edit: 'Edit',
      btn_add: 'Tambah', btn_search: 'Cari', btn_export: 'Ekspor', btn_import: 'Impor', btn_close: 'Tutup',
      setup_title: 'Siapkan aplikasi kasir', setup_desc: 'Tentukan nama aplikasi dan buat akun Admin untuk memulai.',
      setup_brand_label: 'Nama aplikasi kasir', setup_brand_ph: 'Contoh: Kasir Toko Saya',
      setup_theme_label: 'Warna tema aplikasi', setup_lang_label: 'Bahasa aplikasi',
      setup_hint: 'Belum ada akun. Masukkan username dan password (min. 6 karakter) untuk membuat akun <b>Admin</b> pertama.',
      login_title: 'Selamat datang!', login_desc: 'Masuk untuk mengelola kasir & operasional toko.',
      login_user: 'Username', login_user_ph: 'Masukkan username',
      login_pass: 'Password', login_pass_ph: 'Masukkan password',
      login_submit: 'Masuk ke aplikasi →', login_hint: 'Masuk menggunakan username dan password yang terdaftar.', login_forgot: 'Lupa password?', install_app: 'Install App',
      help_title: 'Bantuan', help_search_ph: 'Cari bantuan (mis. barcode, printer, hutang)...',
      help_tab_faq: 'FAQ Offline', help_tab_ai: 'Tanya AI',
      help_ai_ph: 'Tulis pertanyaan...', help_ai_footer: 'Didukung oleh AI Paw POS • Offline FAQ siap sedia',
      help_guide_link: 'Lihat Panduan Lengkap →',
      help_empty: 'Topik belum ditemukan. Coba kata kunci: barcode, wa, open bill, hutang, booking, printer, backup, atau tema.'
    },
    en: {
      menu_store: 'STORE MENU', nav_pos: 'Cashier', nav_dashboard: 'Dashboard', nav_products: 'Products & services',
      nav_inventory: 'Inventory', nav_customers: 'Customers & pets', nav_bookings: 'Bookings',
      nav_transactions: 'Transactions', nav_finance: 'Finance', nav_reports: 'Profit reports',
      nav_users: 'Users', nav_settings: 'Settings', nav_guide: 'Guide', nav_credits: 'Credits',
      nav_home: 'Home', nav_prod_short: 'Products', nav_rep_short: 'Reports', nav_more: 'More',
      nav_more_title: 'More menu', nav_inv_short: 'Stock', nav_cust_short: 'Customers',
      nav_book_short: 'Booking', nav_txn_short: 'History', nav_users_short: 'Team & Access',
      logout: 'Log out', lang_switch_title: 'Switch Language',
      greeting_hello: 'Hello, {name}! Good to see you again ✨', role_admin: 'Store Admin', role_cashier: 'Cashier',
      store_open: 'Store open · ', store_closed: 'Store closed · ',
      pos_sub_m: 'Select a product to start a transaction', pos_sub_d: 'Select products, manage the order, then proceed to payment.',
      pos_today: "Today's sales: ", pos_pick: 'Select products',
      pos_pick_sub: 'Click an item or scan a barcode to add', pos_search_ph: 'Search name or scan barcode...', pos_scan_cam: 'Scan barcode',
      pos_weight: '⚖ By weight', pos_cart_title: 'Current order', pos_cust_general: 'Walk-in customer',
      pos_discount: '🏷️ Add discount', pos_discount_set: '+ Set', pos_subtotal: 'Subtotal',
      pos_tax: 'Tax / service fee', pos_total: 'Total payment',
      pos_checkout: 'Proceed to payment →', pos_openbill: 'Save Open Bill',
      pos_hold: 'Hold', pos_held_btn: 'Held ({n})',
      hold_title: 'Hold transaction', hold_prompt_msg: 'Add an optional label or note (e.g. customer/table name).',
      hold_label_ph: 'e.g. Table 2 / Alex', hold_saved_toast: 'Transaction held',
      hold_list_title: 'Held transactions', hold_empty: 'No held transactions yet.',
      hold_recall: 'Recall', hold_delete: 'Delete',
      hold_recalled_toast: 'Held transaction loaded to cart',
      hold_deleted_toast: 'Held transaction deleted',
      hold_replace_title: 'Replace current cart?',
      hold_replace_msg: 'The current cart has items. Recall this held transaction and replace the cart?',
      hold_no_label: 'No label', hold_items_lbl: '{n} item',
      pos_autosave: 'Transaction data is saved automatically on this device', pos_fab_view: 'View cart',
      pos_tip: '💡 Tip: scan a barcode to add products faster or click a product card to add it to the order.',
      pos_openbill_btn: 'Open bills →',
      dash_title: 'Store overview', dash_sub: 'Monitor store performance with an easy-to-read summary',
      period_today: 'Today', period_week: 'Last 7 days', period_month: 'This month', period_range: 'Date range', period_all: 'All time',
      lbl_from: 'From', lbl_to: 'To',
      dash_best_title: 'Top products', dash_best_sub: 'Based on quantity sold',
      dash_recent_title: 'Recent transactions', dash_recent_sub: 'Latest cashier activity',
      dash_low_title: 'Low stock', dash_low_sub: 'Needs restocking soon',
      th_time: 'TIME', th_customer: 'CUSTOMER', th_total: 'TOTAL', th_status: 'STATUS',
      th_product: 'PRODUCT', th_left: 'LEFT', th_category: 'CATEGORY', th_sku: 'SKU',
      th_cost: 'COGS', th_price: 'SELL PRICE', th_stock: 'STOCK', th_action: 'ACTION',
      th_type: 'TYPE', th_change: 'CHANGE', th_final_stock: 'FINAL STOCK', th_note: 'NOTE', th_staff: 'STAFF',
      th_contact: 'CONTACT', th_pet: 'PET', th_visits: 'VISITS', th_spend: 'SPENT',
      th_hour: 'TIME', th_service: 'SERVICE', th_txn_no: 'TXN NO.', th_cashier: 'CASHIER', th_payment: 'PAYMENT',
      th_created: 'CREATED', th_item: 'ITEMS', th_txn: 'TRANSACTION', th_bill: 'BILL',
      th_date: 'DATE', th_desc: 'DESCRIPTION', th_amount: 'AMOUNT',
      th_sold: 'SOLD', th_sales: 'SALES', th_gross: 'GROSS PROFIT', th_contrib: 'SHARE',
      th_name: 'NAME', th_role: 'ROLE',
      prod_sub: 'Manage catalog, pricing, COGS, and product availability. Import multiple products from Excel or CSV template.',
      btn_export_csv: 'Export Excel', btn_export_excel: 'Export Excel', btn_tpl_csv: 'Excel Template', btn_import_prod: 'Import Excel', btn_add_prod: '+ Add product',
      prod_csv_tip: 'Required columns: Product Name, Category, and Sell Price (SKU optional, auto-generated if empty). Duplicate SKUs are skipped on import.',
      prod_search_ph: 'Search name, SKU, or category...', opt_all_cat: 'All categories',
      opt_all_status: 'All statuses', opt_active: 'Active', opt_inactive: 'Inactive',
      prod_cost_tip: 'Wholesale price & COGS: Updating COGS automatically updates gross profit calculations in reports.',
      inv_sub: 'Monitor item quantities and record every stock movement',
      btn_opname: '📋 Stock opname', btn_stock_move: '+ Record stock', btn_start_opname: 'Start opname',
      inv_log_title: 'Recent stock movements', inv_log_sub: 'History of stock in, sales, and adjustments',
      inv_tip: 'Stock opname: Periodically match physical shelf counts with system records.',
      cust_sub: 'Know your customers and their furry friends for personalized service',
      btn_export_data: 'Export Excel', btn_add_cust: '+ Add customer', cust_search_ph: 'Search name, phone number, or pet name...',
      book_sub: 'Schedule grooming, boarding, and consultations without conflicts',
      btn_all_bookings: 'All schedules', btn_add_booking: '+ New booking', book_week_title: 'This week schedule',
      st_scheduled: 'Scheduled', st_in_progress: 'In progress', st_completed: 'Completed', st_cancelled: 'Cancelled', st_unpaid: 'Unpaid',
      txn_sub: 'Search transactions, check details, or reprint receipts quickly', txn_search_ph: 'Search ID or customer...',
      opt_all_pay: 'All payments', pay_cash: 'Cash', pay_debt: 'Debt',
      fin_title: 'Store finance', fin_sub: 'Open bills, customer receivables, and operational expenses',
      btn_add_exp: '+ Record expense', opt_all: 'All', fin_tab_ob: 'Open bills', fin_tab_debt: 'Debt list', fin_tab_exp: 'Expenses',
      fin_ob_sub: 'Temporarily saved orders', fin_ob_tip: 'Click Resume to reload the order into the Cashier screen.',
      fin_debt_title: 'Customer debts', fin_debt_sub: 'Record installments or full bill payments',
      fin_exp_title: 'This month expenses', fin_exp_sub: 'Electricity, salaries, supplies, and other operational costs',
      rep_title: 'Profit & sales report', rep_sub: 'Understand revenue, COGS, expenses, and store profit',
      rep_flow_title: 'Revenue & profit flow', rep_flow_sub: 'Comparison of sales, COGS, expenses, and net profit',
      rep_pay_title: 'Payment methods', rep_pay_sub: 'Breakdown of incoming transactions',
      rep_prod_title: 'Top product contribution', rep_prod_sub: 'Sales and estimated gross profit per product',
      usr_sub: 'Manage cashier accounts and restrict access by responsibility', btn_add_user: '+ Add user',
      usr_team_title: 'Team members', usr_team_sub: 'List of active and inactive accounts',
      usr_tip: '🔒 Each account logs in using its own username & password.',
      usr_perm_title: 'Cashier permissions', usr_perm_sub: 'Select features accessible by Cashier accounts', btn_save_perms: 'Save permissions',
      set_title: 'Store settings', set_sub: 'Customize store identity, receipts, payments, and data backups',
      set_tab_profile: 'Store profile', set_tab_receipt: 'Receipt & printer', set_tab_payments: 'Payment methods',
      set_tab_categories: 'Categories & units', set_tab_backup: 'Data backup', set_tab_appearance: 'App appearance', set_tab_ai: 'AI Assistant', set_tab_security: 'Security & Recovery',
      guide_title: 'App User Guide',
      guide_sub: 'Daily operations guide, workflows, and quick solutions',
      guide_search_ph: 'Search guides or features... (e.g. shift, printer, expired)',
      cred_sub: 'Developer info, official links, and app specifications',
      cred_desc: 'A lightweight PWA-based Paw POS cashier app for fast checkout, stock management, customers, and thermal receipt printing.',
      cred_sw_lbl: 'SW Status:', cred_links: 'Official Links', btn_open: 'Open ↗', btn_copy_link: 'Copy Link',
      cred_storage: 'Data Storage', cred_printer: 'Printer Support',
      th_batch: 'BATCH', th_expiry: 'EXPIRY',
      dash_exp_title: 'Expiring soon', dash_exp_sub: 'Expired products or ≤ 30 days remaining',
      inv_exp_title: 'Expiry monitoring', inv_exp_sub: 'Products expiring within 30 days or already expired',
      exp_filter_soon: 'Expiring soon (≤30d)', exp_filter_expired: 'Expired',
      btn_save: 'Save', btn_cancel: 'Cancel', btn_delete: 'Delete', btn_edit: 'Edit',
      btn_add: 'Add', btn_search: 'Search', btn_export: 'Export', btn_import: 'Import', btn_close: 'Close',
      setup_title: 'Set up your POS app', setup_desc: 'Set your app name and create an Admin account to get started.',
      setup_brand_label: 'POS app name', setup_brand_ph: 'Example: My Store POS',
      setup_theme_label: 'App theme color', setup_lang_label: 'App language',
      setup_hint: 'No account yet. Enter a username and password (min. 6 chars) to create the first <b>Admin</b> account.',
      login_title: 'Welcome back!', login_desc: 'Sign in to manage cashier & store operations.',
      login_user: 'Username', login_user_ph: 'Enter username',
      login_pass: 'Password', login_pass_ph: 'Enter password',
      login_submit: 'Sign in to app →', login_hint: 'Sign in using your registered username and password.', login_forgot: 'Forgot password?', install_app: 'Install App',
      help_title: 'Help', help_search_ph: 'Search help (e.g. barcode, printer, debt)...',
      help_tab_faq: 'Offline FAQ', help_tab_ai: 'Ask AI',
      help_ai_ph: 'Type a question...', help_ai_footer: 'Powered by Paw POS AI • Offline FAQ ready',
      help_guide_link: 'View Full Guide →',
      help_empty: 'No matching topics. Try keywords: barcode, wa, open bill, debt, booking, printer, backup, or theme.'
    }
  };
  const tr = (key, fallback) => {
    const dict = I18N[getLang()];
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    if (getLang() === 'id' && I18N.id && Object.prototype.hasOwnProperty.call(I18N.id, key)) return I18N.id[key];
    if (getLang() === 'en' && fallback !== undefined) return fallback;
    return I18N.id?.[key] ?? (getLang() === 'id' ? key : (fallback ?? key));
  };
  const STATUS_EN = {
    'Selesai': 'Completed', 'Belum lunas': 'Unpaid', 'Dibatalkan': 'Cancelled',
    'Terjadwal': 'Scheduled', 'Sedang jalan': 'In progress',
    'Aktif': 'Active', 'Nonaktif': 'Inactive', 'Stok rendah': 'Low stock',
    'Habis': 'Out of stock', 'Rendah': 'Low',
    'Jasa': 'Service', 'Gramasi': 'By weight', 'Produk fisik': 'Physical product',
    'Tunai': 'Cash', 'Hutang': 'Debt', 'Kasir': 'Cashier',
    'Masuk': 'In', 'Penjualan': 'Sale', 'Batal': 'Void',
    'Pecah stok (+)': 'Split stock (+)', 'Pecah stok (-)': 'Split stock (-)',
    'Pecah stok otomatis': 'Auto-split stock'
  };
  const trStatus = v => (getLang() === 'en' ? (STATUS_EN[v] ?? v) : v);

  function hasBulkUnit(p) {
    return !!(p && !p.service && p.bulkUnit && p.bulkUnit.unitName && Number(p.bulkUnit.qtyPerBulk) > 0 && Number(p.bulkUnit.bulkPrice) > 0);
  }
  function getStockBreakdown(p, stockOverride) {
    const raw = Number(stockOverride ?? p?.stock) || 0;
    const total = +Math.max(0, raw).toFixed(3);
    if (!hasBulkUnit(p)) return { total, bulkCount: 0, retailStock: total, factor: 1, unitName: '' };
    const factor = Number(p.bulkUnit.qtyPerBulk);
    const bulkCount = Math.floor((total + 1e-9) / factor);
    const retailStock = +Math.max(0, total - bulkCount * factor).toFixed(3);
    return { total, bulkCount, retailStock, factor, unitName: p.bulkUnit.unitName };
  }
  function formatStockLabel(p, stockOverride) {
    if (!p) return String(stockOverride ?? 0);
    if (p.service) return '—';
    const b = getStockBreakdown(p, stockOverride);
    if (!b.unitName) return `${b.total} ${esc(p.unit)}`;
    return `${b.total} ${esc(p.unit)} (${b.bulkCount} ${esc(b.unitName)} + ${b.retailStock} ${esc(p.unit)})`;
  }

  function getExpiryInfo(p) {
    if (!p || p.service || !p.expiryDate) return null;
    const parts = String(p.expiryDate).slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return null;
    const exp = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((exp - today) / 86400000);
    if (days < 0) return { status: 'expired', days, cls: 'red', dateText: fmtDate(exp), label: tr('Kedaluwarsa', 'Expired') };
    if (days <= 30) {
      const unit = getLang() === 'en' ? 'd' : 'h';
      const label = days === 0 ? tr('Hari ini', 'Today') : `${tr('Exp', 'Exp')} ${days}${unit}`;
      return { status: 'soon', days, cls: 'peach', dateText: fmtDate(exp), label };
    }
    return { status: 'ok', days, cls: '', dateText: fmtDate(exp), label: fmtDate(exp) };
  }
  function expiryBadge(p) {
    const info = getExpiryInfo(p);
    if (!info || info.status === 'ok') return '';
    return `<span class="badge ${info.cls}" title="${esc(info.dateText)}">${esc(info.label)}</span>`;
  }
  function getExpiringProducts() {
    return db.products
      .filter(p => p.active && !p.service && p.expiryDate)
      .map(p => ({ p, info: getExpiryInfo(p) }))
      .filter(x => x.info && x.info.status !== 'ok')
      .sort((a, b) => a.info.days - b.info.days);
  }

  function toast(msg, isError = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('error', Boolean(isError));
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 1800);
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
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error || new Error('Gagal membaca blob gambar'));
      reader.readAsDataURL(blob);
    });
  }
  async function exportAllImagesFromIDB() {
    try {
      const imageDb = await openImageDB();
      const rawEntries = await new Promise((resolve, reject) => {
        const tx = imageDb.transaction(IMAGE_STORE, 'readonly');
        const store = tx.objectStore(IMAGE_STORE);
        const entries = [];
        const req = store.openCursor();
        req.onsuccess = e => {
          const cursor = e.target.result;
          if (cursor) {
            entries.push([cursor.key, cursor.value]);
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve(entries);
        tx.onerror = () => reject(tx.error || new Error('Gagal membaca gambar dari IndexedDB'));
      });
      const result = {};
      for (const [key, value] of rawEntries) {
        if (typeof key !== 'string' || !key) continue;
        if (typeof value === 'string' && value) {
          result[key] = value;
        } else if (typeof Blob !== 'undefined' && value instanceof Blob) {
          try {
            const dataUrl = await blobToDataUrl(value);
            if (dataUrl) result[key] = dataUrl;
          } catch {}
        }
      }
      return result;
    } catch {
      return {};
    }
  }
  async function importImagesToIDB(imagesMap) {
    if (!imagesMap || typeof imagesMap !== 'object' || Array.isArray(imagesMap)) return;
    const entries = Object.entries(imagesMap).filter(([k, v]) => typeof k === 'string' && k && typeof v === 'string' && v);
    if (!entries.length) return;
    try {
      const imageDb = await openImageDB();
      await new Promise((resolve, reject) => {
        const tx = imageDb.transaction(IMAGE_STORE, 'readwrite');
        const store = tx.objectStore(IMAGE_STORE);
        for (const [key, val] of entries) store.put(val, key);
        tx.oncomplete = () => {
          IMAGE_CACHE.clear();
          cachedLogo = null;
          resolve();
        };
        tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan gambar ke IndexedDB'));
      });
    } catch (err) {
      console.error('Import gambar gagal:', err);
    }
  }
  async function buildBackupPayload() {
    const images = await exportAllImagesFromIDB();
    return { ...db, _images: images };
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
  const DEFAULT_UNITS = ['pcs', 'pack', 'kg', 'gram', 'liter', 'botol', 'kaleng', 'zak', 'sesi', 'malam'];
  function getUnits() {
    const custom = Array.isArray(db?.units) && db.units.length ? db.units : DEFAULT_UNITS;
    const fromProds = (db?.products || []).map(p => String(p.unit || '').trim()).filter(Boolean);
    const seen = new Set();
    const list = [];
    [...custom, ...fromProds].forEach(u => {
      const clean = String(u || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    });
    return list;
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
      heldBills: [],
      debts: [
        { id: 'DB-101', txnId: 'TRX-031190', customerId: 'c1', customerName: 'Nadia Putri', totalBill: 420000, paid: 200000, remaining: 220000, createdAt: iso(-2880), payments: [] },
        { id: 'DB-102', txnId: 'TRX-031172', customerId: 'c2', customerName: 'Bima Santoso', totalBill: 680000, paid: 480000, remaining: 200000, createdAt: iso(-4320), payments: [] }
      ],
      expenses: [
        { id: 'EX-101', date: iso(-1440), title: 'Listrik & Air Toko', category: 'Operasional', amount: 645000, note: 'Tagihan bulan ini', user: 'Nisa' },
        { id: 'EX-102', date: iso(-2880), title: 'Perlengkapan Grooming', category: 'Perlengkapan', amount: 600000, note: 'Handuk & sisir baru', user: 'Nisa' }
      ],
      store: {
        name: 'Paw POS',
        brand: '',
        subtitle: 'PETSHOP & CARE',
        phone: '0812-8888-1234',
        address: 'Jl. Melati No. 12, Jakarta Selatan',
        openHours: 'sampai 21.00',
        isOpen: true,
        theme: 'forest',
        darkMode: false,
        uiStyle: 'classic',
        lang: 'id',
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
        autoBackup: false,
        autoBackupFreq: 'weekly',
        lastAutoBackup: '',
        soundOnSale: true,
        adminRecoveryHash: '',
        adminRecoveryUpdatedAt: ''
      },
      cashierPermissions: { ...DEFAULT_PERMS },
      categories: [...DEFAULT_CATEGORIES],
      units: [...DEFAULT_UNITS],
      currentShift: null,
      shiftHistory: []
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
      heldBills: [],
      debts: [],
      expenses: [],
      store: { ...seed.store, name: '', brand: '', phone: '', address: '' },
      categories: [...DEFAULT_CATEGORIES],
      units: [...DEFAULT_UNITS]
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
    heldBills: Array.isArray(db.heldBills) ? db.heldBills : [],
    debts: Array.isArray(db.debts) ? db.debts : [],
    expenses: Array.isArray(db.expenses) ? db.expenses : [],
    stockMoves: Array.isArray(db.stockMoves) ? db.stockMoves : [],
    bookings: Array.isArray(db.bookings) ? db.bookings : [],
    users: Array.isArray(db.users) ? db.users : [],
    categories: Array.isArray(db.categories) && db.categories.length ? db.categories : [...DEFAULT_CATEGORIES],
    units: Array.isArray(db.units) && db.units.length ? db.units : [...DEFAULT_UNITS],
    currentShift: db.currentShift && typeof db.currentShift === 'object' && db.currentShift.status === 'open' ? db.currentShift : null,
    shiftHistory: Array.isArray(db.shiftHistory) ? db.shiftHistory : []
  };
  if (db.store.name === 'Ramah Petshop') db.store.name = 'Paw POS';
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

  function applyUiStyle(style = db.store.uiStyle) {
    const activeStyle = style === 'liquid-glass' ? 'liquid-glass' : 'classic';
    db.store.uiStyle = activeStyle;
    document.documentElement.dataset.uiStyle = activeStyle;
  }
  applyUiStyle();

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
    const b = db.store.brand || 'Paw POS';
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
    if (typeof updateShiftUI === 'function') updateShiftUI();

    if (cachedLogo === null) {
      try { cachedLogo = (await getProductImage('app_logo')) || ''; }
      catch { cachedLogo = ''; }
    }
    $$('.brand-icon, .mobile-brand-icon').forEach(el => {
      el.innerHTML = cachedLogo
        ? `<img src="${cachedLogo}" alt="${esc(b)}">`
        : '<img src="pet-shop-logo-192.png?v=5" alt="Paw POS">';
    });
    const fav = document.querySelector('link[rel="icon"]');
    if (fav) fav.setAttribute('href', cachedLogo || 'pet-shop-logo-192.png?v=5');
  }
  applyBrand();

  const SIDEBAR_KEY = 'pos_sidebar_collapsed';
  function syncNavTitles() {
    $$('#desktopNav button').forEach(btn => {
      const label = btn.querySelector('span:not(.ico)')?.textContent.trim() || btn.textContent.trim();
      if (label) btn.title = label;
    });
  }
  function applySidebarCollapsed(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', !!collapsed);
    const btn = $('#sidebarToggleBtn');
    if (btn) {
      btn.setAttribute('aria-expanded', String(!collapsed));
      const label = collapsed ? tr('Buka sidebar', 'Expand sidebar') : tr('Tutup sidebar', 'Collapse sidebar');
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
  }
  try { applySidebarCollapsed(localStorage.getItem(SIDEBAR_KEY) === '1'); } catch {}
  if ($('#sidebarToggleBtn')) {
    $('#sidebarToggleBtn').addEventListener('click', () => {
      const next = !document.body.classList.contains('sidebar-collapsed');
      applySidebarCollapsed(next);
      try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch {}
    });
  }

  function applyLanguage() {
    const lang = getLang();
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach(el => { el.textContent = tr(el.dataset.i18n, el.textContent); });
    $$('[data-i18n-placeholder]').forEach(el => { el.placeholder = tr(el.dataset.i18nPlaceholder, el.placeholder); });
    $$('[data-i18n-title]').forEach(el => {
      const val = tr(el.dataset.i18nTitle, el.title);
      el.title = val;
      el.setAttribute('aria-label', val);
    });
    const badgeHtml = `${FLAG_SVG[lang]}<span>${lang.toUpperCase()}</span>`;
    ['#langToggleBtn', '#mLangToggleBtn'].forEach(sel => { if ($(sel)) $(sel).innerHTML = badgeHtml; });
    $$('[data-lang-pick]').forEach(btn => {
      const active = btn.dataset.langPick === lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (typeof updateShiftUI === 'function') updateShiftUI();
    if (document.body.classList.contains('logged-out')) {
      const isSetup = !db.users.length;
      if ($('#loginTitle')) $('#loginTitle').textContent = tr(isSetup ? 'setup_title' : 'login_title');
      if ($('#loginDescription')) $('#loginDescription').textContent = tr(isSetup ? 'setup_desc' : 'login_desc');
      if ($('#loginHint')) $('#loginHint').innerHTML = tr(isSetup ? 'setup_hint' : 'login_hint');
    } else if (currentUser) {
      if (typeof greet === 'function') greet();
      if (typeof renderAll === 'function') renderAll();
    }
    if (typeof syncNavTitles === 'function') syncNavTitles();
    if (typeof applySidebarCollapsed === 'function') applySidebarCollapsed(document.body.classList.contains('sidebar-collapsed'));
    if (typeof window._refreshHelpLang === 'function') window._refreshHelpLang();
  }
  ['#langToggleBtn', '#mLangToggleBtn'].forEach(sel => {
    if ($(sel)) $(sel).onclick = () => {
      db.store.lang = getLang() === 'id' ? 'en' : 'id';
      save();
      applyLanguage();
    };
  });
  $$('[data-lang-pick]').forEach(btn => btn.onclick = () => {
    db.store.lang = btn.dataset.langPick === 'en' ? 'en' : 'id';
    save();
    applyLanguage();
  });

  // Auth & Session
  let currentUser = null;
  applyLanguage();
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
    $('#dateChip').textContent = new Intl.DateTimeFormat(getLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    $('#greetingTitle').textContent = tr('greeting_hello').replace('{name}', first);
    $('#sideName').textContent = name;
    $('#sideRole').textContent = currentUser?.role === 'Admin' ? tr('role_admin') : tr('role_cashier');
    $('#sideAvatar').textContent = initial;
    $('#headerAvatarInitial').textContent = initial;
    $('#headerMenuAvatar').textContent = initial;
    $('#headerMenuName').textContent = name;
    $('#headerMenuRole').textContent = currentUser?.role === 'Admin' ? tr('role_admin') : tr('role_cashier');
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
    updateBottomNavIndicator();
  }

  const RECOVERY_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function generateRecoveryCode() {
    const bytes = new Uint8Array(12);
    if (globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let raw = '';
    for (let i = 0; i < 12; i++) raw += RECOVERY_CHARSET[bytes[i] % RECOVERY_CHARSET.length];
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  }

  function formatRecoveryCode(value) {
    const clean = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    return clean.match(/.{1,4}/g)?.join('-') || '';
  }

  function sha256Fallback(ascii) {
    const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
    const maxWord = 2 ** 32;
    const words = [];
    const bytes = new TextEncoder().encode(ascii);
    const bitLength = bytes.length * 8;
    const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    for (let i = 0; i < bytes.length; i++) words[i >> 2] |= bytes[i] << ((3 - (i % 4)) * 8);
    words[bytes.length >> 2] |= 0x80 << ((3 - (bytes.length % 4)) * 8);
    const totalWords = (((bytes.length + 8) >> 6) + 1) * 16;
    while (words.length < totalWords - 2) words.push(0);
    words.push(Math.floor(bitLength / maxWord), bitLength >>> 0);
    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      for (let i = 16; i < 64; i++) {
        const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = hash;
      for (let i = 0; i < 64; i++) {
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[i] + w[i]) | 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      hash[0] = (hash[0] + a) | 0; hash[1] = (hash[1] + b) | 0;
      hash[2] = (hash[2] + c) | 0; hash[3] = (hash[3] + d) | 0;
      hash[4] = (hash[4] + e) | 0; hash[5] = (hash[5] + f) | 0;
      hash[6] = (hash[6] + g) | 0; hash[7] = (hash[7] + h) | 0;
    }
    return hash.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  async function sha256Hex(text) {
    if (globalThis.crypto?.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(text);
  }

  async function verifyUserPassword(user, plainPassword) {
    if (!user) return false;
    if (user.passwordHash) {
      return (await sha256Hex(plainPassword)) === user.passwordHash;
    }
    return user.password === plainPassword;
  }

  async function issueAdminRecoveryCode() {
    const code = generateRecoveryCode();
    db.store.adminRecoveryHash = await sha256Hex(code);
    db.store.adminRecoveryUpdatedAt = new Date().toISOString();
    save();
    return code;
  }

  async function copyRecoveryText(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast(tr('Kode pemulihan disalin', 'Recovery code copied'));
    } catch {
      toast(tr('Gagal menyalin kode. Silakan salin manual.', 'Failed to copy code. Please copy manually.'), 'error');
    }
  }

  function showRecoveryCodeModal(code, opts = {}) {
    const title = opts.title || tr('Kode Pemulihan Admin', 'Admin Recovery Code');
    const subtitle = opts.subtitle || tr('Simpan atau cetak kode ini sekarang. Kode hanya ditampilkan satu kali.', 'Save or print this code now. It is shown only once.');
    const adminUsername = opts.adminUsername || 'admin';
    const confirmLabel = opts.confirmLabel || tr('Saya sudah menyimpan kode', 'I have saved the code');
    const brandName = db.store.brand || db.store.name || 'Aplikasi Kasir';
    const issuedAt = fmtDateTime(new Date());
    modal(`
      <h2>${esc(title)}</h2>
      <p class="panel-sub">${esc(subtitle)}</p>
      <div class="recovery-print-card">
        <div class="recovery-meta"><b>${esc(brandName)}</b> &bull; Admin: @${esc(adminUsername)}</div>
        <div class="recovery-code-box" id="recoveryCodeDisplay">${esc(code)}</div>
        <div class="recovery-meta">${tr('Dibuat', 'Generated')}: ${esc(issuedAt)}<br>${tr('Simpan di tempat aman. Kode ini tidak dapat dilihat lagi setelah ditutup.', 'Keep in a safe place. This code cannot be viewed again once closed.')}</div>
      </div>
      <div class="modal-actions" style="flex-wrap:wrap">
        <button class="outline-btn" id="copyRecoveryCodeBtn" type="button">${tr('Salin kode', 'Copy code')}</button>
        <button class="outline-btn" id="printRecoveryCodeBtn" type="button">${tr('Cetak', 'Print')}</button>
        <button class="primary-btn" id="confirmRecoveryCodeBtn" type="button">${esc(confirmLabel)}</button>
      </div>
    `, { staticBackdrop: true });
    $('#copyRecoveryCodeBtn').onclick = () => copyRecoveryText(code);
    $('#printRecoveryCodeBtn').onclick = () => window.print();
    $('#confirmRecoveryCodeBtn').onclick = () => {
      closeModal();
      if (typeof opts.onDone === 'function') opts.onDone();
    };
  }

  function openForgotPasswordModal() {
    const admins = db.users.filter(u => u.active && u.role === 'Admin');
    const adminFieldHtml = admins.length > 1
      ? `<label class="field"><span>${tr('Akun Admin', 'Admin Account')}</span><select id="fpAdminSelect">${admins.map(a => `<option value="${esc(a.id)}">${esc(a.name)} (@${esc(a.username)})</option>`).join('')}</select></label>`
      : admins.length === 1
        ? `<div class="recovery-note-box" style="margin-bottom:10px"><b>${tr('Akun Admin', 'Admin Account')}:</b> ${esc(admins[0].name)} (@${esc(admins[0].username)})</div>`
        : `<div class="recovery-note-box" style="color:var(--red)">${tr('Tidak ada akun Admin aktif yang ditemukan.', 'No active Admin account found.')}</div>`;

    modal(`
      <h2>${tr('Lupa password?', 'Forgot password?')}</h2>
      <div class="recovery-note-box">
        <div><b>${tr('Khusus Admin', 'Admin Only')}:</b> ${tr('Masukkan kode pemulihan (XXXX-XXXX-XXXX) untuk mengatur password baru. Setelah reset, kode pemulihan otomatis diganti.', 'Enter the recovery code (XXXX-XXXX-XXXX) to set a new password. The recovery code rotates automatically after reset.')}</div>
        <div style="margin-top:6px"><b>${tr('Untuk Kasir', 'For Cashiers')}:</b> ${tr('Hubungi Admin untuk mereset password akun Anda melalui menu Tim & Akses.', 'Contact an Admin to reset your account password via the Team & Access menu.')}</div>
      </div>
      <form id="forgotPasswordForm">
        ${adminFieldHtml}
        <label class="field"><span>${tr('Kode pemulihan Admin', 'Admin recovery code')}</span><input id="fpRecoveryCode" autocomplete="off" placeholder="XXXX-XXXX-XXXX" maxlength="14" style="font-family:ui-monospace,Menlo,Consolas,monospace;letter-spacing:1.5px;text-transform:uppercase" required></label>
        <label class="field"><span>${tr('Password baru (min. 6 karakter)', 'New password (min. 6 chars)')}</span><input id="fpNewPass" type="password" autocomplete="new-password" minlength="6" required></label>
        <label class="field"><span>${tr('Konfirmasi password baru', 'Confirm new password')}</span><input id="fpConfirmPass" type="password" autocomplete="new-password" minlength="6" required></label>
        <div class="login-error" id="fpError"></div>
        <div class="modal-actions">
          <button class="outline-btn" data-close type="button">${tr('btn_cancel')}</button>
          <button class="primary-btn" id="fpSubmitBtn" type="submit" ${!admins.length ? 'disabled' : ''}>${tr('Reset password Admin', 'Reset Admin password')}</button>
        </div>
      </form>
    `);

    const codeInput = $('#fpRecoveryCode');
    codeInput.oninput = () => {
      codeInput.value = formatRecoveryCode(codeInput.value);
    };
    codeInput.focus();

    $('#forgotPasswordForm').onsubmit = async e => {
      e.preventDefault();
      const errEl = $('#fpError');
      errEl.textContent = '';
      if (!admins.length) return;
      if (!db.store.adminRecoveryHash) {
        errEl.textContent = tr('Kode pemulihan Admin belum dibuat di Pengaturan > Keamanan & Pemulihan.', 'Admin recovery code has not been set up in Settings > Security & Recovery.');
        return;
      }
      const targetId = admins.length > 1 ? $('#fpAdminSelect').value : admins[0].id;
      const targetAdmin = db.users.find(u => u.id === targetId && u.active && u.role === 'Admin');
      if (!targetAdmin) {
        errEl.textContent = tr('Akun Admin tidak ditemukan.', 'Admin account not found.');
        return;
      }
      const formattedCode = formatRecoveryCode(codeInput.value);
      if (formattedCode.length !== 14) {
        errEl.textContent = tr('Format kode pemulihan harus XXXX-XXXX-XXXX.', 'Recovery code format must be XXXX-XXXX-XXXX.');
        codeInput.focus();
        return;
      }
      const enteredHash = await sha256Hex(formattedCode);
      if (enteredHash !== db.store.adminRecoveryHash) {
        errEl.textContent = tr('Kode pemulihan tidak cocok atau sudah hangus.', 'Recovery code is invalid or already expired.');
        return;
      }
      const newPass = $('#fpNewPass').value;
      const confirmPass = $('#fpConfirmPass').value;
      if (newPass.length < 6) {
        errEl.textContent = tr('Password baru minimal 6 karakter.', 'New password must be at least 6 characters.');
        return;
      }
      if (newPass !== confirmPass) {
        errEl.textContent = tr('Konfirmasi password baru tidak sama.', 'Password confirmation does not match.');
        return;
      }
      targetAdmin.password = newPass;
      const nextCode = await issueAdminRecoveryCode();
      $('#loginUsername').value = targetAdmin.username;
      $('#loginPassword').value = '';
      $('#loginError').textContent = '';
      showRecoveryCodeModal(nextCode, {
        title: tr('Password Admin berhasil direset', 'Admin password reset'),
        subtitle: tr('Kode pemulihan lama sudah hangus. Simpan atau cetak kode pemulihan baru ini (hanya tampil sekali).', 'The old recovery code is now invalid. Save or print this new recovery code (shown once).'),
        adminUsername: targetAdmin.username,
        confirmLabel: tr('Kembali ke login', 'Back to login')
      });
    };
  }

  function showLogin() {
    document.body.classList.add('logged-out');
    $('#loginScreen').classList.add('show');
    if (!db.users.length) {
      $('#setupBrandField').hidden = false;
      $('#setupThemeField').hidden = false;
      $('#setupLangField').hidden = false;
      $('#loginForgotRow').hidden = true;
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
      $('#loginTitle').textContent = tr('setup_title');
      $('#loginDescription').textContent = tr('setup_desc');
      $('#loginHint').innerHTML = tr('setup_hint');
    } else {
      $('#setupBrandField').hidden = true;
      $('#setupThemeField').hidden = true;
      $('#setupLangField').hidden = true;
      $('#loginForgotRow').hidden = false;
      $('#setupBrand').required = false;
      $('#loginTitle').textContent = tr('login_title');
      $('#loginDescription').textContent = tr('login_desc');
      $('#loginHint').innerHTML = tr('login_hint');
    }
    applyLanguage();
    $(!db.users.length ? '#setupBrand' : '#loginUsername').focus();
  }

  function getBackupFilename() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `pawpos-backup-${yyyy}-${mm}-${dd}.json`;
  }

  let autoBackupTimer = null;
  let autoBackupPromptShown = false;
  function checkAutoBackup() {
    try {
      if (currentUser?.role !== 'Admin' || !db.store.autoBackup) return;
      const freqDays = { daily: 1, weekly: 7, monthly: 30 }[db.store.autoBackupFreq || 'weekly'] || 7;
      const freqMs = freqDays * 86400000;
      const rawLast = db.store.lastAutoBackup;
      const parsedTime = rawLast ? new Date(rawLast).getTime() : 0;
      const lastTime = Number.isFinite(parsedTime) ? parsedTime : 0;
      if (!lastTime || Date.now() - lastTime >= freqMs) {
        if (autoBackupPromptShown || $('#modalBackdrop')?.classList.contains('show')) return;
        autoBackupPromptShown = true;
        modal(`
          <h2>${tr('Backup otomatis siap diunduh', 'Auto backup ready to download')}</h2>
          <p class="panel-sub">${tr('Jadwal backup data toko sudah jatuh tempo. Klik tombol di bawah untuk mengunduh file cadangan JSON (termasuk gambar produk & logo).', 'Your scheduled store data backup is due. Click below to download the JSON backup file (including product images & logo).')}</p>
          <div class="modal-actions">
            <button class="outline-btn" data-close type="button">${tr('Nanti', 'Later')}</button>
            <button class="primary-btn" id="confirmAutoBackupBtn" type="button">${tr('⇩ Unduh backup sekarang', '⇩ Download backup now')}</button>
          </div>
        `);
        const btn = $('#confirmAutoBackupBtn');
        if (btn) btn.onclick = async () => {
          btn.disabled = true;
          try {
            const payload = await buildBackupPayload();
            downloadFile(JSON.stringify(payload, null, 2), getBackupFilename(), 'application/json');
            db.store.lastAutoBackup = new Date().toISOString();
            save();
            closeModal();
            toast(tr('Backup otomatis diunduh', 'Auto backup downloaded'));
            if (activeSettingsTab === 'backup' && $('#page-settings')?.classList.contains('active')) renderSettings();
          } catch (err) {
            console.error('Auto backup gagal:', err);
            toast(tr('Gagal membuat backup otomatis', 'Failed to create auto backup'));
            btn.disabled = false;
          }
        };
      }
    } catch (err) {
      console.error('Cek auto backup gagal:', err);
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
    if (db.store.autoBackup) setTimeout(checkAutoBackup, 1000);
    if (!autoBackupTimer) {
      autoBackupTimer = setInterval(() => {
        if (currentUser?.role === 'Admin' && db.store.autoBackup) checkAutoBackup();
      }, 3600000);
    }
  }

  bindTitleCaseBlur('#setupBrand');
  if ($('#forgotPasswordBtn')) $('#forgotPasswordBtn').onclick = openForgotPasswordModal;
  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    const username = $('#loginUsername').value.trim().toLowerCase();
    const password = $('#loginPassword').value;
    if (!db.users.length) {
      const brand = toTitleCase($('#setupBrand').value);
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
      const recoveryCode = await issueAdminRecoveryCode();
      $('#loginError').textContent = '';
      showRecoveryCodeModal(recoveryCode, {
        title: tr('Kode Pemulihan Admin', 'Admin Recovery Code'),
        subtitle: tr('Simpan atau cetak kode pemulihan ini untuk reset password Admin jika lupa. Kode hanya ditampilkan satu kali.', 'Save or print this recovery code to reset the Admin password if forgotten. It is only shown once.'),
        adminUsername: admin.username,
        confirmLabel: tr('Lanjut ke aplikasi →', 'Continue to app →'),
        onDone: () => establishSession(admin)
      });
      return;
    }
    const candidate = db.users.find(x => x.active && x.username.toLowerCase() === username);
    const u = (await verifyUserPassword(candidate, password)) ? candidate : null;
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
  const VALID_PAGES = ['pos', 'dashboard', 'products', 'inventory', 'customers', 'bookings', 'transactions', 'finance', 'reports', 'users', 'settings', 'guide', 'credits'];
  let activeFinanceTab = 'all';
  let activeSettingsTab = 'profile';
  let selectedBookingDay = '';
  let bottomNavIndicatorFrame = 0;

  function updateBottomNavIndicator(forceHide = false) {
    const nav = $('.bottom-nav');
    const indicator = nav?.querySelector('.bottom-nav-indicator');
    if (!nav || !indicator) return;
    if (bottomNavIndicatorFrame) {
      cancelAnimationFrame(bottomNavIndicatorFrame);
      bottomNavIndicatorFrame = 0;
    }
    if (forceHide) {
      indicator.hidden = true;
      return;
    }
    if (document.documentElement.dataset.uiStyle !== 'liquid-glass') {
      indicator.hidden = true;
      return;
    }
    bottomNavIndicatorFrame = requestAnimationFrame(() => {
      bottomNavIndicatorFrame = 0;
      if (document.documentElement.dataset.uiStyle !== 'liquid-glass') {
        indicator.hidden = true;
        return;
      }
      const active = [...nav.querySelectorAll('button.active')].find(button => button.offsetParent !== null);
      if (!active) {
        indicator.hidden = true;
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const x = activeRect.left - navRect.left - nav.clientLeft;
      indicator.style.width = `${activeRect.width}px`;
      indicator.style.transform = `translate3d(${x}px, 0, 0)`;
      indicator.hidden = false;
    });
  }
  window.addEventListener('resize', updateBottomNavIndicator, { passive: true });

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
    updateBottomNavIndicator();
    sessionStorage.setItem(PAGE_KEY, page);
    try { history.replaceState(null, '', '#' + page); } catch {}
    $('#cartPanel').classList.remove('mobile-open');
    $('#cartFab').classList.toggle('hidden', !db.cart.length || page !== 'pos');
    renderAll();
  }
  $$('[data-page]').forEach(b => b.onclick = () => navTo(b.dataset.page));
  $('#mobileMoreBtn').onclick = () => { $('#mobileMoreBackdrop').classList.add('show'); updateBottomNavIndicator(true); };
  $('#mobileMoreClose').onclick = () => { $('#mobileMoreBackdrop').classList.remove('show'); updateBottomNavIndicator(); };
  $('#mobileMoreBackdrop').onclick = e => { if (e.target === $('#mobileMoreBackdrop')) { $('#mobileMoreBackdrop').classList.remove('show'); updateBottomNavIndicator(); } };
  $$('[data-more-page]').forEach(b => b.onclick = () => {
    $('#mobileMoreBackdrop').classList.remove('show');
    navTo(b.dataset.morePage);
  });
  updateBottomNavIndicator();

  function enhancePasswordInputs(root = document) {
    if (!root) return;
    const EYE_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
    root.querySelectorAll('input[type="password"]:not([data-pw-ready])').forEach(inp => {
      inp.setAttribute('data-pw-ready', '1');
      const wrap = document.createElement('div');
      wrap.className = 'pw-wrap';
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pw-toggle';
      const syncBtn = shown => {
        const lbl = shown ? tr('Sembunyikan kata sandi', 'Hide password') : tr('Tampilkan kata sandi', 'Show password');
        btn.innerHTML = shown ? EYE_OFF : EYE_OPEN;
        btn.setAttribute('aria-label', lbl);
        btn.title = lbl;
      };
      syncBtn(false);
      btn.onclick = () => {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        syncBtn(show);
      };
      wrap.appendChild(btn);
    });
  }

  // Modal Helper
  function modal(html, opts = {}) {
    $('#modal').innerHTML = html;
    enhancePasswordInputs($('#modal'));
    $('#modalBackdrop').classList.add('show');
    $$('[data-close]').forEach(x => x.onclick = closeModal);
    $('#modalBackdrop').onclick = opts.staticBackdrop
      ? null
      : e => { if (e.target === $('#modalBackdrop')) closeModal(); };
  }
  function closeModal() {
    $('#modalBackdrop').classList.remove('show');
  }

  // Reusable Table Pagination
  const pagerState = {};
  function paginate(key, items, pagerSel, onChange, filterKey = '') {
    const st = pagerState[key] || (pagerState[key] = { page: 1, size: 10, filterKey });
    if (st.filterKey !== filterKey) { st.page = 1; st.filterKey = filterKey; }
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / st.size));
    if (st.page > pages) st.page = pages;
    if (st.page < 1) st.page = 1;
    const start = total ? (st.page - 1) * st.size : 0;
    const end = Math.min(total, start + st.size);
    const host = $(pagerSel);
    if (host) {
      const nums = [];
      for (let i = 1; i <= pages; i++) {
        if (i === 1 || i === pages || Math.abs(i - st.page) <= 1) nums.push(i);
        else if (nums[nums.length - 1] !== '…') nums.push('…');
      }
      host.innerHTML = `
        <span class="pager-info">${total ? tr(`Menampilkan ${start + 1}–${end} dari ${total}`, `Showing ${start + 1}–${end} of ${total}`) : tr('Menampilkan 0 dari 0', 'Showing 0 of 0')}</span>
        <div class="pager-controls">
          <select class="pager-size" aria-label="Baris per halaman">
            ${[10, 25, 50, 100].map(n => `<option value="${n}" ${st.size === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
          <div class="pager-btns">
            <button class="pager-btn" data-pg="${st.page - 1}" ${st.page <= 1 ? 'disabled' : ''} type="button" aria-label="Sebelumnya">‹</button>
            ${nums.map(n => n === '…'
              ? '<span class="pager-dots">…</span>'
              : `<button class="pager-btn${n === st.page ? ' active' : ''}" data-pg="${n}" type="button">${n}</button>`
            ).join('')}
            <button class="pager-btn" data-pg="${st.page + 1}" ${st.page >= pages ? 'disabled' : ''} type="button" aria-label="Berikutnya">›</button>
          </div>
        </div>`;
      host.querySelector('.pager-size').onchange = e => { st.size = Number(e.target.value); st.page = 1; onChange(); };
      host.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => {
        const p = Number(b.dataset.pg);
        if (p >= 1 && p <= pages && p !== st.page) { st.page = p; onChange(); }
      });
    }
    return items.slice(start, end);
  }
  function openStackedDialog(html, onReady) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop modal-stacked show';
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

  // Combined Store Status & Shift modal
  function toggleStoreStatus() {
    let nextOpen = Boolean(db.store.isOpen);
    const activeShift = db.currentShift?.status === 'open' ? db.currentShift : null;
    modal(`
      <h2>${tr('Status Operasional & Shift', 'Store & Shift Status')}</h2>
      <div class="field" style="margin-bottom:12px">
        <span>${tr('Status toko', 'Store status')}</span>
        <div class="store-seg" role="group" aria-label="${tr('Status toko', 'Store status')}">
          <button class="store-seg-btn ${nextOpen ? 'active open' : ''}" type="button" data-store-open="1" aria-pressed="${nextOpen}">
            <span class="store-dot"></span><span>${tr('Buka', 'Open')}</span>
          </button>
          <button class="store-seg-btn ${!nextOpen ? 'active closed' : ''}" type="button" data-store-open="0" aria-pressed="${!nextOpen}">
            <span class="store-dot closed"></span><span>${tr('Tutup', 'Closed')}</span>
          </button>
        </div>
      </div>
      <label class="field"><span>${tr('Jam buka / keterangan', 'Opening hours / note')}</span><input id="stHours" value="${esc(db.store.openHours)}"></label>
      <div class="modal-shift-box">
        <div class="modal-shift-head">
          <div>
            <b>${tr('Shift Kasir', 'Cashier Shift')}</b>
            <small>${activeShift
              ? `${tr('Dibuka', 'Opened')}: ${esc(fmtTime(activeShift.openedAt))} · ${esc(activeShift.openedBy || 'Admin')} · ${fmt(activeShift.openingCash)}`
              : tr('Belum ada shift aktif', 'No active shift')}</small>
          </div>
          <span class="badge ${activeShift ? '' : 'peach'}">${activeShift ? tr('Aktif', 'Active') : tr('Tutup', 'Closed')}</span>
        </div>
        <button class="outline-btn" id="modalShiftActionBtn" type="button" style="width:100%;justify-content:center">
          ${activeShift ? tr('Tutup Shift (Z-Report)', 'Close Shift (Z-Report)') : tr('Buka Shift', 'Open Shift')}
        </button>
      </div>
      <div class="modal-actions">
        <button class="outline-btn" type="button" data-close>${tr('Batal', 'Cancel')}</button>
        <button class="primary-btn" type="button" id="saveStBtn">${tr('Simpan', 'Save')}</button>
      </div>
    `);
    $$('[data-store-open]').forEach(btn => {
      btn.onclick = () => {
        nextOpen = btn.dataset.storeOpen === '1';
        $$('[data-store-open]').forEach(b => {
          const isOpenBtn = b.dataset.storeOpen === '1';
          const isActive = isOpenBtn === nextOpen;
          b.classList.toggle('active', isActive);
          b.classList.toggle('open', isActive && isOpenBtn);
          b.classList.toggle('closed', isActive && !isOpenBtn);
          b.setAttribute('aria-pressed', String(isActive));
        });
      };
    });
    $('#modalShiftActionBtn').onclick = openShiftModal;
    $('#saveStBtn').onclick = () => {
      db.store.openHours = $('#stHours').value.trim() || 'sampai 21.00';
      db.store.isOpen = nextOpen;
      save();
      applyBrand();
      updateShiftUI();
      closeModal();
      toast(tr('Status toko diperbarui', 'Store status updated'));
    };
  }
  $('#storeStatusBtn').onclick = toggleStoreStatus;
  $('#mStoreStatusBtn').onclick = toggleStoreStatus;

  // Buka / Tutup Kasir (Shift)
  function getShortOpenHours(raw) {
    const s = String(raw || '').trim();
    const matches = s.match(/\d{1,2}[.:]\d{2}/g);
    if (matches && matches.length) return matches[matches.length - 1];
    return s.length > 10 ? s.slice(0, 10) : s;
  }
  function updateShiftUI() {
    const storeOpen = Boolean(db.store.isOpen);
    const shiftOpen = db.currentShift?.status === 'open';
    const rawHours = db.store.openHours || '09.00–21.00';
    const shortHours = getShortOpenHours(rawHours);

    let dotCls = 'store-dot';
    let label = '';
    let tooltip = '';
    if (!storeOpen) {
      dotCls = 'store-dot closed';
      label = tr('Tutup', 'Closed');
      tooltip = `${tr('Toko tutup', 'Store closed')} · ${rawHours}`;
    } else if (shiftOpen) {
      dotCls = 'store-dot';
      label = shortHours ? `${tr('Buka', 'Open')} · ${shortHours}` : tr('Buka', 'Open');
      tooltip = `${tr('Toko buka', 'Store open')} · ${rawHours} | ${tr('Shift aktif', 'Shift open')}: ${fmtDateTime(db.currentShift.openedAt)} (${db.currentShift.openedBy || 'Admin'})`;
    } else {
      dotCls = 'store-dot warn';
      label = tr('Buka · Shift tutup', 'Open · Shift off');
      tooltip = `${tr('Toko buka', 'Store open')} · ${rawHours} | ${tr('Shift belum aktif', 'Shift not active')}`;
    }

    const btn = $('#storeStatusBtn');
    const dot = $('#storeDot');
    const txt = $('#storeStatusText');
    const mBtn = $('#mStoreStatusBtn');
    const mDot = $('#mStoreDot');
    if (dot) dot.className = dotCls;
    if (txt) txt.textContent = label;
    if (btn) btn.title = tooltip;
    if (mDot) mDot.className = `${dotCls} m-status-dot`;
    if (mBtn) mBtn.title = tooltip;
  }
  function getShiftSummary(shift) {
    const startMs = new Date(shift.openedAt).getTime();
    const txns = db.transactions.filter(t => t.status !== 'Dibatalkan' && new Date(t.date).getTime() >= startMs);
    let cashTotal = 0, nonCashTotal = 0;
    txns.forEach(t => {
      const amt = Number(t.total) || 0;
      if (t.payment === 'Tunai') cashTotal += amt;
      else nonCashTotal += amt;
    });
    const openingCash = Number(shift.openingCash) || 0;
    return {
      txnCount: txns.length,
      cashTotal,
      nonCashTotal,
      openingCash,
      expectedCash: openingCash + cashTotal
    };
  }
  function openShiftModal() {
    const active = db.currentShift?.status === 'open' ? db.currentShift : null;
    if (!active) {
      modal(`
        <h2>${tr('Buka Shift Kasir', 'Open Cashier Shift')}</h2>
        <p class="muted" style="margin:-6px 0 14px;font-size:13px">${tr('Masukkan modal awal kas di laci sebelum mulai transaksi.', 'Enter the opening cash in the drawer before starting transactions.')}</p>
        <label class="field"><span>${tr('Modal awal (Rp)', 'Opening cash (Rp)')}</span><input id="shiftOpeningCash" type="number" min="0" step="1000" value="0" inputmode="numeric"></label>
        <div class="modal-actions">
          <button class="outline-btn" type="button" data-close>${tr('Batal', 'Cancel')}</button>
          <button class="primary-btn" type="button" id="confirmOpenShiftBtn">${tr('Buka Shift', 'Open Shift')}</button>
        </div>
      `);
      setTimeout(() => { const el = $('#shiftOpeningCash'); if (el) { el.focus(); el.select(); } }, 30);
      $('#confirmOpenShiftBtn').onclick = () => {
        const openingCash = Math.max(0, Math.round(Number($('#shiftOpeningCash').value) || 0));
        db.currentShift = {
          status: 'open',
          openedAt: new Date().toISOString(),
          openedBy: currentUser?.name || 'Admin',
          openingCash
        };
        save();
        updateShiftUI();
        renderDashboard();
        closeModal();
        toast(tr(`Shift dibuka · Modal ${fmt(openingCash)}`, `Shift opened · Float ${fmt(openingCash)}`));
      };
      return;
    }

    const sum = getShiftSummary(active);
    modal(`
      <h2>${tr('Tutup Shift Kasir', 'Close Cashier Shift')}</h2>
      <p class="muted" style="margin:-6px 0 10px;font-size:12px">${tr('Dibuka', 'Opened')}: ${esc(fmtDateTime(active.openedAt))} · ${esc(active.openedBy || 'Admin')}</p>
      <div class="shift-summary-grid">
        <div class="shift-stat"><small>${tr('Modal awal', 'Opening cash')}</small><b>${fmt(sum.openingCash)}</b></div>
        <div class="shift-stat"><small>${tr('Jumlah transaksi', 'Transactions')}</small><b>${sum.txnCount}</b></div>
        <div class="shift-stat"><small>${tr('Total tunai', 'Total cash')}</small><b>${fmt(sum.cashTotal)}</b></div>
        <div class="shift-stat"><small>${tr('Total non-tunai', 'Total non-cash')}</small><b>${fmt(sum.nonCashTotal)}</b></div>
      </div>
      <div class="shift-diff-box" style="margin-bottom:12px">
        <span>${tr('Kas seharusnya', 'Expected cash')}</span>
        <b>${fmt(sum.expectedCash)}</b>
      </div>
      <label class="field"><span>${tr('Kas fisik di laci (Rp)', 'Actual cash in drawer (Rp)')}</span><input id="shiftActualCash" type="number" min="0" step="1000" value="${sum.expectedCash}" inputmode="numeric"></label>
      <div class="shift-diff-box">
        <span>${tr('Selisih kas', 'Cash difference')}</span>
        <b id="shiftDiffText">${fmt(0)} (${tr('Pas', 'Balanced')})</b>
      </div>
      <div class="modal-actions">
        <button class="outline-btn" type="button" data-close>${tr('Batal', 'Cancel')}</button>
        <button class="primary-btn" type="button" id="confirmCloseShiftBtn">${tr('Tutup Shift', 'Close Shift')}</button>
      </div>
    `);
    const updateDiff = () => {
      const actual = Math.max(0, Math.round(Number($('#shiftActualCash').value) || 0));
      const diff = actual - sum.expectedCash;
      const el = $('#shiftDiffText');
      if (!el) return;
      el.className = diff === 0 ? '' : (diff > 0 ? 'shift-diff-pos' : 'shift-diff-neg');
      const label = diff === 0 ? tr('Pas', 'Balanced') : (diff > 0 ? tr('Lebih', 'Over') : tr('Kurang', 'Short'));
      el.textContent = `${diff > 0 ? '+' : ''}${fmt(diff)} (${label})`;
    };
    $('#shiftActualCash').oninput = updateDiff;
    setTimeout(() => { const el = $('#shiftActualCash'); if (el) { el.focus(); el.select(); } }, 30);
    $('#confirmCloseShiftBtn').onclick = () => {
      const actualCash = Math.max(0, Math.round(Number($('#shiftActualCash').value) || 0));
      const diff = actualCash - sum.expectedCash;
      if (!Array.isArray(db.shiftHistory)) db.shiftHistory = [];
      const record = {
        status: 'closed',
        openedAt: active.openedAt,
        openedBy: active.openedBy || 'Admin',
        openingCash: sum.openingCash,
        closedAt: new Date().toISOString(),
        closedBy: currentUser?.name || 'Admin',
        txnCount: sum.txnCount,
        cashTotal: sum.cashTotal,
        nonCashTotal: sum.nonCashTotal,
        expectedCash: sum.expectedCash,
        actualCash,
        diff
      };
      db.shiftHistory.unshift(record);
      db.currentShift = null;
      save();
      updateShiftUI();
      renderDashboard();
      toast(tr('Shift ditutup & disimpan', 'Shift closed & saved'));
      showZReport(record);
    };
  }
  function renderShiftHistory() {
    const list = Array.isArray(db.shiftHistory) ? db.shiftHistory.slice(0, 10) : [];
    const badge = $('#shiftHistoryBadge');
    if (badge) badge.textContent = `${(db.shiftHistory || []).length} shift`;
    const rowsEl = $('#shiftHistoryRows');
    if (rowsEl) {
      rowsEl.innerHTML = list.map((s, idx) => {
        const diff = Number(s.diff) || 0;
        const diffCls = diff === 0 ? 'gray' : (diff > 0 ? '' : 'red');
        const diffLabel = diff === 0 ? fmt(0) : `${diff > 0 ? '+' : ''}${fmt(diff)}`;
        return `
          <tr>
            <td><div class="tbl-stack"><b>${esc(fmtDateTime(s.closedAt || s.openedAt))}</b><small>${tr('Buka', 'Open')}: ${esc(fmtTime(s.openedAt))}</small></div></td>
            <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc((s.closedBy || s.openedBy || 'A').charAt(0))}</span><span>${esc(s.closedBy || s.openedBy || 'Admin')}</span></span></td>
            <td>${Number(s.txnCount) || 0}</td>
            <td><div class="tbl-stack"><span>${fmt(s.cashTotal)}</span><small>${tr('Non-tunai', 'Non-cash')}: ${fmt(s.nonCashTotal)}</small></div></td>
            <td>${fmt(s.expectedCash)}</td>
            <td>${fmt(s.actualCash)}</td>
            <td><span class="badge ${diffCls}">${diffLabel}</span></td>
            <td><button class="mini-btn" type="button" data-zreport-idx="${idx}">${tr('Cetak Z-Report', 'Print Z-Report')}</button></td>
          </tr>
        `;
      }).join('') || `<tr><td colspan="8" class="muted">${tr('Belum ada riwayat shift', 'No shift history yet')}</td></tr>`;
    }
    const mobileEl = $('#shiftHistoryMobile');
    if (mobileEl) {
      mobileEl.innerHTML = list.map((s, idx) => {
        const diff = Number(s.diff) || 0;
        const diffCls = diff === 0 ? 'gray' : (diff > 0 ? '' : 'red');
        const diffLabel = diff === 0 ? fmt(0) : `${diff > 0 ? '+' : ''}${fmt(diff)}`;
        return `
          <div class="m-card">
            <div class="m-card-left">
              <div>
                <b>${esc(fmtDateTime(s.closedAt || s.openedAt))}</b>
                <small style="display:block;color:var(--muted);font-size:11px">${esc(s.closedBy || s.openedBy || 'Admin')} · ${Number(s.txnCount) || 0} trx · ${tr('Fisik', 'Actual')} ${fmt(s.actualCash)}</small>
              </div>
            </div>
            <div class="m-card-right" style="display:flex;align-items:center;gap:6px">
              <span class="badge ${diffCls}">${diffLabel}</span>
              <button class="mini-btn" type="button" data-zreport-idx="${idx}">Z-Report</button>
            </div>
          </div>
        `;
      }).join('') || `<div class="muted">${tr('Belum ada riwayat shift', 'No shift history yet')}</div>`;
    }
    $$('[data-zreport-idx]').forEach(btn => {
      btn.onclick = () => {
        const rec = db.shiftHistory?.[Number(btn.dataset.zreportIdx)];
        if (rec) showZReport(rec);
      };
    });
  }
  updateShiftUI();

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
    bindTitleCaseBlur('#pName');
    $('#saveProfBtn').onclick = () => {
      const name = toTitleCase($('#pName').value), username = $('#pUser').value.trim(), pass = $('#pPass').value;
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

  const headerMenu = $('#headerMenu');
  const headerMenuToggle = $('#headerMenuToggle');
  const closeHeaderMenu = () => {
    if (!headerMenu || !headerMenuToggle) return;
    headerMenu.hidden = true;
    headerMenuToggle.setAttribute('aria-expanded', 'false');
  };
  if (headerMenu && headerMenuToggle) {
    headerMenuToggle.addEventListener('click', () => {
      const isOpen = !headerMenu.hidden;
      headerMenu.hidden = isOpen;
      headerMenuToggle.setAttribute('aria-expanded', String(!isOpen));
    });
    headerMenu.addEventListener('click', e => {
      if (e.target.closest('button')) closeHeaderMenu();
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.header-menu-wrap')) closeHeaderMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !headerMenu.hidden) {
        closeHeaderMenu();
        headerMenuToggle.focus();
      }
    });
  }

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

  // Keep drag scrolling delegated so it survives category button re-renders.
  let filterDrag = null;
  let suppressFilterClick = false;
  let filterClickResetTimer = 0;
  document.addEventListener('pointerdown', e => {
    const filters = e.target.closest('#filters');
    if (!filters || e.button !== 0) return;
    filterDrag = { filters, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, scrollLeft: filters.scrollLeft, moved: false };
  });
  document.addEventListener('pointermove', e => {
    if (!filterDrag || e.pointerId !== filterDrag.pointerId) return;
    const dx = e.clientX - filterDrag.startX;
    const dy = e.clientY - filterDrag.startY;
    if (!filterDrag.moved && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy)) {
      filterDrag.moved = true;
      filterDrag.filters.classList.add('is-dragging');
      filterDrag.filters.setPointerCapture?.(e.pointerId);
    }
    if (filterDrag.moved) {
      filterDrag.filters.scrollLeft = filterDrag.scrollLeft - dx;
      e.preventDefault();
    }
  }, { passive: false });
  const finishFilterDrag = e => {
    if (!filterDrag || (e.pointerId != null && e.pointerId !== filterDrag.pointerId)) return;
    if (filterDrag.moved) {
      suppressFilterClick = true;
      clearTimeout(filterClickResetTimer);
      filterClickResetTimer = setTimeout(() => { suppressFilterClick = false; }, 500);
    }
    filterDrag.filters.classList.remove('is-dragging');
    filterDrag = null;
  };
  document.addEventListener('pointerup', finishFilterDrag);
  document.addEventListener('pointercancel', finishFilterDrag);
  document.addEventListener('click', e => {
    if (!suppressFilterClick || !e.target.closest('#filters .filter')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    suppressFilterClick = false;
    clearTimeout(filterClickResetTimer);
  }, true);
  document.addEventListener('wheel', e => {
    const filters = e.target.closest('#filters');
    if (!filters || filters.scrollWidth <= filters.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      filters.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  // Let the store settings tabs scroll with mouse drag and a regular wheel.
  let settingsNavDrag = null;
  let suppressSettingsNavClick = false;
  let settingsNavClickResetTimer = 0;
  document.addEventListener('pointerdown', e => {
    const nav = e.target.closest('#settingsNav');
    if (!nav || e.button !== 0 || nav.scrollWidth <= nav.clientWidth) return;
    settingsNavDrag = { nav, pointerId: e.pointerId, startX: e.clientX, scrollLeft: nav.scrollLeft, moved: false };
  });
  document.addEventListener('pointermove', e => {
    if (!settingsNavDrag || e.pointerId !== settingsNavDrag.pointerId) return;
    const dx = e.clientX - settingsNavDrag.startX;
    if (!settingsNavDrag.moved && Math.abs(dx) > 5) {
      settingsNavDrag.moved = true;
      settingsNavDrag.nav.classList.add('is-dragging');
      settingsNavDrag.nav.setPointerCapture?.(e.pointerId);
    }
    if (settingsNavDrag.moved) {
      settingsNavDrag.nav.scrollLeft = settingsNavDrag.scrollLeft - dx;
      e.preventDefault();
    }
  }, { passive: false });
  const finishSettingsNavDrag = e => {
    if (!settingsNavDrag || (e.pointerId != null && e.pointerId !== settingsNavDrag.pointerId)) return;
    if (settingsNavDrag.moved) {
      suppressSettingsNavClick = true;
      clearTimeout(settingsNavClickResetTimer);
      settingsNavClickResetTimer = setTimeout(() => { suppressSettingsNavClick = false; }, 500);
    }
    settingsNavDrag.nav.classList.remove('is-dragging');
    settingsNavDrag = null;
  };
  document.addEventListener('pointerup', finishSettingsNavDrag);
  document.addEventListener('pointercancel', finishSettingsNavDrag);
  document.addEventListener('click', e => {
    if (!suppressSettingsNavClick || !e.target.closest('#settingsNav button')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    suppressSettingsNavClick = false;
    clearTimeout(settingsNavClickResetTimer);
  }, true);
  document.addEventListener('wheel', e => {
    const nav = e.target.closest('#settingsNav');
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      nav.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  // Let the sales chart scroll horizontally with mouse drag and wheel on desktop.
  let chartDrag = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const chart = e.target.closest('#salesChart');
    if (!chart || chart.scrollWidth <= chart.clientWidth) return;
    chartDrag = { chart, pointerId: e.pointerId, startX: e.clientX, scrollLeft: chart.scrollLeft, moved: false };
  });
  document.addEventListener('pointermove', e => {
    if (!chartDrag || e.pointerId !== chartDrag.pointerId) return;
    const dx = e.clientX - chartDrag.startX;
    if (!chartDrag.moved && Math.abs(dx) > 4) {
      chartDrag.moved = true;
      chartDrag.chart.classList.add('is-dragging');
      chartDrag.chart.setPointerCapture?.(e.pointerId);
    }
    if (chartDrag.moved) {
      chartDrag.chart.scrollLeft = chartDrag.scrollLeft - dx;
      e.preventDefault();
    }
  }, { passive: false });
  const finishChartDrag = e => {
    if (!chartDrag || (e.pointerId != null && e.pointerId !== chartDrag.pointerId)) return;
    chartDrag.chart.classList.remove('is-dragging');
    chartDrag = null;
  };
  document.addEventListener('pointerup', finishChartDrag);
  document.addEventListener('pointercancel', finishChartDrag);
  document.addEventListener('wheel', e => {
    const chart = e.target.closest('#salesChart');
    if (!chart || chart.scrollWidth <= chart.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      chart.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  function drawProducts() {
    const q = posSearch.trim().toLowerCase();
    const list = db.products.filter(p => p.active && (posCategory === 'Semua' || p.category === posCategory) && (!q || [p.name, p.sku, p.category, p.variant].join(' ').toLowerCase().includes(q)));
    $('#productsGrid').innerHTML = list.length ? list.map(p => `
      <button class="product" data-add="${p.id}" type="button">
        <div class="product-art" data-img-prod="${p.id}" style="background:${p.color || '#eef3ee'}">
          <span class="art-pill">${esc(p.badge || p.category.slice(0, 4).toUpperCase())}</span>
        </div>
        <div class="product-name">${esc(p.name)}</div>
        ${String(p.variant || '').trim() ? `<div class="product-variant">${esc(String(p.variant).trim())}</div>` : ''}
        <div class="product-meta">${esc(p.sku || p.category)} · ${p.service ? tr('Jasa', 'Service') : `${tr('Stok', 'Stock')} ${hasBulkUnit(p) ? formatStockLabel(p) : `${p.stock}${p.weighted ? ' kg' : ''}`}`}</div>
        <div class="product-foot">
          <span class="price">${fmt(p.price)}${p.weighted ? '/kg' : ''}</span>
          <span class="plus">＋</span>
        </div>
      </button>
    `).join('') : `<div class="muted" style="grid-column:1/-1;text-align:center;padding:34px">${tr('Produk tidak ditemukan', 'No products found')}</div>`;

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

  function addToCart(id, weight, unitMode) {
    const p = db.products.find(x => x.id === id);
    if (!p) return false;
    const hasBulk = hasBulkUnit(p);
    if (!p.service && Number(p.stock) <= 0) { toast(`${p.name}\n${tr('Stok produk kosong', 'Product is out of stock')}`); return false; }
    if (hasBulk && weight == null && !unitMode) { openUnitPicker(p); return false; }
    const inCartStock = db.cart.filter(x => x.id === id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
    if (unitMode === 'bulk' && hasBulk) {
      const factor = Number(p.bulkUnit.qtyPerBulk);
      if (inCartStock + factor > Number(p.stock) + 1e-9) {
        toast(tr('Jumlah melebihi stok', 'Quantity exceeds stock'));
        return false;
      }
      const existingBulk = db.cart.find(x => x.id === id && !x.weight && x.unitName === p.bulkUnit.unitName);
      if (existingBulk) existingBulk.qty++;
      else db.cart.push({ id, qty: 1, unitName: p.bulkUnit.unitName, unitFactor: factor, unitPrice: Number(p.bulkUnit.bulkPrice), note: '' });
      save();
      drawCart();
      toast(`${p.name} (${p.bulkUnit.unitName}) ${tr('ditambahkan', 'added')}`);
      return true;
    }
    if (!p.service && !p.weighted && inCartStock + 1 > Number(p.stock) + 1e-9) { toast(tr('Jumlah melebihi stok', 'Quantity exceeds stock')); return false; }
    if (p.weighted && weight == null) { openWeight(p); return false; }
    if (p.weighted) {
      const requestedWeight = Number(weight);
      const availableStock = Number(p.stock);
      if (!Number.isFinite(requestedWeight) || requestedWeight <= 0) {
        toast(tr('Masukkan berat valid', 'Enter a valid weight'));
        return false;
      }
      if (!Number.isFinite(availableStock)) {
        toast(tr('Stok produk tidak valid', 'Invalid product stock'));
        return false;
      }
      if (availableStock <= 0) {
        toast(tr('Stok produk habis', 'Product is out of stock'));
        return false;
      }
      if (inCartStock + requestedWeight > availableStock + 1e-9) {
        const remainingGrams = Math.floor(Math.max(0, availableStock - inCartStock) * 1000 + 1e-9);
        toast(tr(`Stok tersisa ${remainingGrams} gram`, `Remaining stock: ${remainingGrams} grams`));
        return false;
      }
    }
    const existing = db.cart.find(x => x.id === id && !x.weight && !x.unitName);
    if (p.weighted) db.cart.push({ id, qty: Number(weight), weight: true, note: '' });
    else if (existing) existing.qty++;
    else db.cart.push({ id, qty: 1, note: '' });
    save();
    drawCart();
    toast(`${p.name} ${tr('ditambahkan', 'added')}`);
    return true;
  }

  function openUnitPicker(p) {
    const bu = p.bulkUnit;
    const inCartStock = db.cart.filter(x => x.id === p.id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
    const remaining = Math.max(0, +(Number(p.stock) - inCartStock).toFixed(3));
    const canBase = remaining >= 1 - 1e-9 || (p.weighted && remaining > 1e-9);
    const canBulk = remaining + 1e-9 >= Number(bu.qtyPerBulk);
    modal(`
      <h2>${tr('Pilih satuan jual', 'Select sale unit')}</h2>
      <p class="muted" style="font-size:12px">${esc(p.name)} · ${tr('Sisa stok', 'Remaining stock')}: <b>${formatStockLabel(p, remaining)}</b></p>
      <div class="unit-picker-list">
        <button class="unit-picker-btn" id="pickBaseUnit" type="button" ${canBase ? '' : 'disabled'}>
          <div>
            <b>${esc(p.unit)} (${tr('Satuan dasar', 'Base unit')})</b>
            <small>${p.weighted ? tr('Jual berdasarkan gramasi / per kg', 'Sell by weight / per kg') : `1 ${esc(p.unit)}`}</small>
          </div>
          <span class="unit-picker-price">${fmt(p.price)}</span>
        </button>
        <button class="unit-picker-btn" id="pickBulkUnit" type="button" ${canBulk ? '' : 'disabled'}>
          <div>
            <b>${esc(bu.unitName)}</b>
            <small>1 ${esc(bu.unitName)} = ${Number(bu.qtyPerBulk)} ${esc(p.unit)}${canBulk ? '' : ` · ${tr('Stok tidak cukup', 'Insufficient stock')}`}</small>
          </div>
          <span class="unit-picker-price">${fmt(bu.bulkPrice)}</span>
        </button>
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close type="button">${tr('btn_cancel')}</button></div>
    `);
    $('#pickBaseUnit').onclick = () => {
      if (p.weighted) {
        closeModal();
        openWeight(p);
      } else if (addToCart(p.id, null, 'base')) {
        closeModal();
      }
    };
    $('#pickBulkUnit').onclick = () => {
      if (addToCart(p.id, null, 'bulk')) closeModal();
    };
  }

  function openWeight(p) {
    if (!p.weighted) return toast(tr('Pilih produk dengan satuan kg untuk dijual berdasarkan gramasi', 'Select a kg-unit product to sell by weight'));
    if (!Number.isFinite(Number(p.stock))) return toast(tr('Stok produk tidak valid', 'Invalid product stock'));
    const inCartStock = db.cart.filter(x => x.id === p.id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
    const remainingGrams = Math.floor(Math.max(0, Number(p.stock) - inCartStock) * 1000 + 1e-9);
    if (Number(p.stock) <= 0 || remainingGrams <= 0) return toast(tr('Stok produk habis', 'Product is out of stock'));
    const quickOpts = [[100, '100g'], [250, '250g'], [500, '500g'], [1000, '1kg']];
    modal(`
      <h2>${tr('⚖ Jual berdasarkan gramasi', '⚖ Sell by weight')}</h2>
      <p class="muted" style="font-size:12px">${esc(p.name)} · ${fmt(p.price)}/kg · ${tr('Sisa stok', 'Remaining')}: <b>${remainingGrams} g</b></p>
      <div class="weight-quick-row" id="wQuickRow">
        ${quickOpts.map(([g, lbl]) => `<button type="button" class="weight-quick-btn" data-wgram="${g}" ${g > remainingGrams ? 'disabled' : ''}>${lbl}</button>`).join('')}
      </div>
      <label class="field"><span>${tr('Berat (gram)', 'Weight (grams)')}</span><input id="wGram" type="number" min="1" step="1" placeholder="${tr('Contoh: 250', 'Example: 250')}"></label>
      <div class="weight-preview" id="wPricePreview">= ${fmt(0)}</div>
      <div class="modal-actions"><button class="outline-btn" data-close type="button">${tr('btn_cancel')}</button><button class="primary-btn" id="wAdd" type="button">${tr('Tambahkan', 'Add')}</button></div>
    `);
    const updateWeightPreview = () => {
      const g = Number($('#wGram').value) || 0;
      const est = g > 0 ? Math.round((Number(p.price) * g) / 1000) : 0;
      const over = g > remainingGrams;
      $('#wPricePreview').textContent = over
        ? `= ${fmt(est)} · ${tr(`Melebihi sisa stok (${remainingGrams} g)`, `Exceeds remaining stock (${remainingGrams} g)`)}`
        : `= ${fmt(est)}`;
      $('#wPricePreview').classList.toggle('is-over', over);
      $$('[data-wgram]').forEach(b => b.classList.toggle('active', Number(b.dataset.wgram) === g));
    };
    $('#wGram').oninput = updateWeightPreview;
    $('#wGram').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#wAdd').click(); } };
    $$('[data-wgram]').forEach(b => b.onclick = () => {
      $('#wGram').value = b.dataset.wgram;
      updateWeightPreview();
      $('#wGram').focus();
    });
    setTimeout(() => $('#wGram')?.focus(), 40);
    $('#wAdd').onclick = () => {
      const g = Number($('#wGram').value);
      if (Number.isInteger(g) && g > 0) {
        if (addToCart(p.id, g / 1000)) closeModal();
      }
      else toast(tr('Masukkan berat valid', 'Enter a valid weight'));
    };
  }

  const lineTotal = i => {
    const p = db.products.find(x => x.id === i.id);
    if (!p) return 0;
    const price = i.customPrice ?? i.unitPrice ?? p.price;
    return Math.round(price * i.qty);
  };
  function totals() {
    const sub = db.cart.reduce((s, i) => s + lineTotal(i), 0);
    const disc = Math.min(db.discount || 0, sub);
    const tax = db.tax || 0;
    return { sub, discount: disc, tax, total: Math.max(0, sub - disc) + tax };
  }

  function drawCart() {
    const findCartProduct = item => db.products.find(p => String(p.id) === String(item.productId ?? item.id))
      || db.products.find(p => item.sku && String(p.sku) === String(item.sku));
    db.cart = db.cart.filter(i => findCartProduct(i));
    const count = db.cart.reduce((s, i) => s + (i.weight ? 1 : i.qty), 0);
    const t = totals();
    $('#cartCount').textContent = `${count} item`;
    $('#fabCountBadge').textContent = count;
    $('#fabCountText').textContent = `${count} item`;
    $('#fabTotal').textContent = fmt(t.total) + ' →';
    $('#subtotalText').textContent = fmt(t.sub);
    $('#taxText').textContent = fmt(t.tax);
    $('#totalText').textContent = fmt(t.total);
    $('#discountLabel').textContent = t.discount ? `- ${fmt(t.discount)}` : tr('pos_discount_set');

    const curCust = $('#saleCustomer').value;
    $('#saleCustomer').innerHTML = `<option value="">${tr('pos_cust_general')}</option>` +
      db.customers.map(c => `<option value="${c.id}" ${c.id === curCust ? 'selected' : ''}>${esc(c.name)} · ${esc(c.phone)}</option>`).join('');

    $('#cartItems').innerHTML = db.cart.length ? db.cart.map((i, idx) => {
      const p = findCartProduct(i);
      if (!p) return '';
      const unitPrice = i.customPrice ?? i.unitPrice ?? p.price;
      const itemSub = i.weight
        ? `${Math.round(i.qty * 1000)}g · ${fmt(unitPrice)}/kg`
        : (i.unitName
          ? `${i.qty} ${esc(i.unitName)} × ${fmt(unitPrice)} (${+(i.qty * (i.unitFactor || 1)).toFixed(3)} ${esc(p.unit)})`
          : `${i.qty} × ${fmt(unitPrice)}`);
      return `
        <div class="cart-item">
          <div class="cart-thumb" data-cart-thumb="${idx}" style="background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
          <div class="cart-info">
            <b>${esc(p.name)}${i.unitName ? ` <span class="badge" style="font-size:10px;padding:1px 6px">${esc(i.unitName)}</span>` : ''}</b>
            <small>${itemSub}</small>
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
    }).join('') : `<div class="muted" style="text-align:center;padding:28px 10px">${tr('Keranjang masih kosong', 'Cart is empty')}</div>`;

    $$('[data-cart-thumb]').forEach(async box => {
      const item = db.cart[Number(box.dataset.cartThumb)];
      const p = item && findCartProduct(item);
      if (!p) return;
      const data = item.image || item.photo || p.image || p.photo || await resolveProductImage(p);
      if (data && box.isConnected) box.innerHTML = `<img src="${data}" alt="${esc(p.name)}">`;
    });

    $$('[data-qty]').forEach(b => b.onclick = () => {
      const i = db.cart[+b.dataset.qty], d = Number(b.dataset.d);
      if (i.weight) {
        const p = db.products.find(x => x.id === i.id);
        const nextWeight = +(i.qty + d * 0.05).toFixed(3);
        const inCartStock = db.cart.filter(x => x.id === i.id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
        if (d > 0 && p) {
          const availableStock = Number(p.stock);
          if (!Number.isFinite(availableStock)) return toast(tr('Stok produk tidak valid', 'Invalid product stock'));
          if (inCartStock - i.qty + nextWeight > availableStock + 1e-9) {
            const remainingGrams = Math.floor(Math.max(0, availableStock - inCartStock) * 1000 + 1e-9);
            return toast(tr(`Stok tersisa ${remainingGrams} gram`, `Remaining stock: ${remainingGrams} grams`));
          }
        }
        i.qty = nextWeight;
      }
      else {
        const p = db.products.find(x => x.id === i.id);
        if (d > 0 && p && !p.service) {
          const factor = i.unitFactor || 1;
          const inCartStock = db.cart.filter(x => x.id === i.id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
          if (inCartStock + d * factor > Number(p.stock) + 1e-9) {
            return toast(tr('Jumlah melebihi stok', 'Quantity exceeds stock'));
          }
        }
        i.qty += d;
      }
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
    $('#cartFab').classList.toggle('hidden', !db.cart.length || !isPos || $('#cartPanel').classList.contains('mobile-open'));

    const holdBtn = $('#holdBillBtn');
    if (holdBtn) holdBtn.disabled = !db.cart.length;
    const heldBtn = $('#heldBillsBtn');
    if (heldBtn) {
      const heldCount = Array.isArray(db.heldBills) ? db.heldBills.length : 0;
      heldBtn.textContent = tr('pos_held_btn').replace('{n}', heldCount);
      heldBtn.classList.toggle('has-items', heldCount > 0);
    }

    // Update top today badge (local date)
    const todayStr = toDateInputValue(new Date());
    const todaySum = db.transactions.filter(x => x.status !== 'Dibatalkan' && toDateInputValue(new Date(x.date)) === todayStr).reduce((s, x) => s + x.total, 0);
    $('#posTodayBadge').textContent = tr('pos_today') + fmt(todaySum);
  }

  function processBarcodeScan(rawCode) {
    const code = String(rawCode || '').trim().toLowerCase();
    if (!code) return false;
    const exact = db.products.find(p => p.active && String(p.sku || '').trim().toLowerCase() === code);
    if (exact) {
      const added = addToCart(exact.id);
      $('#searchInput').value = '';
      posSearch = '';
      drawProducts();
      if (added) toast('Scan: ' + exact.name);
      return added;
    }
    toast(tr('Produk tidak ditemukan', 'Product not found'));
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

  function playScanBeep() {
    try { navigator.vibrate?.(50); } catch {}
    try {
      if (db.store?.soundOnSale === false) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      setTimeout(() => ctx.close().catch(() => {}), 250);
    } catch {}
  }

  function formatScannerError(err) {
    const name = String(err?.name || '');
    const msg = String(err?.message || err || '');
    const low = (name + ' ' + msg).toLowerCase();
    if (low.includes('notallowed') || low.includes('permission')) {
      return tr(
        'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi.',
        'Camera permission denied. Enable camera access in browser settings and try again.'
      );
    }
    if (low.includes('notfound') || low.includes('no camera') || low.includes('devicenotfound')) {
      return tr(
        'Kamera tidak ditemukan pada perangkat ini.',
        'No camera found on this device.'
      );
    }
    if (low.includes('notreadable') || low.includes('trackstart')) {
      return tr(
        'Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.',
        'Camera is in use by another app. Close it and try again.'
      );
    }
    return tr(`Tidak dapat membuka kamera: ${msg || 'kesalahan tidak diketahui'}`, `Unable to open camera: ${msg || 'unknown error'}`);
  }

  function openBarcodeScannerModal(onDecoded) {
    const readerId = 'barcodeReader-' + Date.now();
    openStackedDialog(`
      <h2 style="margin-bottom:6px">${tr('Scan Barcode', 'Scan Barcode')}</h2>
      <p class="muted" style="font-size:12px;margin:0 0 12px">${tr('Arahkan kamera ke barcode atau QR Code produk.', 'Point the camera at the product barcode or QR Code.')}</p>
      <div class="scan-reader-box" id="${readerId}"></div>
      <p class="scan-status" id="scanStatusMsg">${tr('Menyiapkan kamera...', 'Starting camera...')}</p>
      <div class="modal-actions scan-modal-actions">
        <button class="outline-btn" id="scanSwitchBtn" type="button" hidden>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
          <span>${tr('Ganti kamera', 'Switch camera')}</span>
        </button>
        <button class="outline-btn" id="scanCloseBtn" type="button">${tr('btn_close')}</button>
      </div>
    `, (root, wrap, finish, cancelled) => {
      if (cancelled) return;
      let scanner = null;
      let stopped = false;
      let handled = false;
      let switching = false;
      let cameras = [];
      let activeCamIndex = -1;
      let currentFacing = 'environment';
      const statusEl = wrap.querySelector('#scanStatusMsg');
      const switchBtn = wrap.querySelector('#scanSwitchBtn');
      const readerEl = wrap.querySelector('#' + readerId);

      const stopScanner = async () => {
        if (stopped) return;
        stopped = true;
        if (!scanner) return;
        try {
          if (scanner.isScanning) await scanner.stop();
        } catch {}
        try { await scanner.clear(); } catch {}
        scanner = null;
      };

      const closeScanner = async () => {
        await stopScanner();
        finish(() => {});
      };

      wrap.querySelector('#scanCloseBtn').onclick = closeScanner;
      wrap.onclick = e => { if (e.target === wrap) closeScanner(); };
      const onEsc = e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          document.removeEventListener('keydown', onEsc, true);
          closeScanner();
        }
      };
      document.addEventListener('keydown', onEsc, true);

      const showError = text => {
        if (statusEl) {
          statusEl.textContent = text;
          statusEl.classList.add('error');
        }
      };

      if (!window.isSecureContext) {
        return showError(tr('Akses kamera memerlukan koneksi HTTPS atau localhost.', 'Camera access requires HTTPS or localhost.'));
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        return showError(tr('Browser atau perangkat ini tidak mendukung akses kamera.', 'This browser or device does not support camera access.'));
      }
      if (typeof window.Html5Qrcode !== 'function') {
        return showError(tr('Modul pemindai barcode belum tersedia. Muat ulang aplikasi.', 'Barcode scanner module is unavailable. Reload the app.'));
      }

      const F = window.Html5QrcodeSupportedFormats;
      const formatsToSupport = F
        ? [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE].filter(Boolean)
        : undefined;
      const scannerOpts = {
        verbose: false,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true }
      };
      if (formatsToSupport) scannerOpts.formatsToSupport = formatsToSupport;
      scanner = new window.Html5Qrcode(readerId, scannerOpts);

      const activeMsg = tr('Kamera aktif · mendukung EAN-13, EAN-8, UPC-A/E, Code-128/39, QR Code.', 'Camera active · supports EAN-13, EAN-8, UPC-A/E, Code-128/39, QR Code.');
      const startCamera = (cameraConfig, isFront) => {
        readerEl?.classList.toggle('is-front', !!isFront);
        const scanConfig = {
          fps: 12,
          aspectRatio: 1.5,
          qrbox: (viewfinderWidth, viewfinderHeight) => ({
            width: Math.min(320, Math.max(180, Math.floor(viewfinderWidth * 0.8))),
            height: Math.min(160, Math.max(120, Math.floor(viewfinderHeight * 0.5)))
          }),
          videoConstraints: {
            ...(typeof cameraConfig === 'string' ? { deviceId: { exact: cameraConfig } } : cameraConfig),
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        };
        return scanner.start(
          cameraConfig,
          scanConfig,
          async decodedText => {
            if (handled) return;
            handled = true;
            document.removeEventListener('keydown', onEsc, true);
            playScanBeep();
            await stopScanner();
            finish(() => onDecoded?.(String(decodedText || '').trim()));
          },
          () => {}
        ).then(() => {
          if (!stopped && statusEl) {
            statusEl.classList.remove('error');
            statusEl.textContent = activeMsg;
          }
        });
      };

      switchBtn.onclick = async () => {
        if (stopped || switching || handled || !scanner) return;
        switching = true;
        switchBtn.disabled = true;
        if (statusEl) {
          statusEl.classList.remove('error');
          statusEl.textContent = tr('Mengganti kamera...', 'Switching camera...');
        }
        try {
          if (scanner.isScanning) await scanner.stop();
          if (cameras.length > 1) {
            activeCamIndex = (activeCamIndex + 1) % cameras.length;
            const nextCam = cameras[activeCamIndex];
            const isFront = /front|user|depan|selfie/i.test(nextCam.label || '')
              || (cameras.length === 2 && activeCamIndex === 0 && /back|rear|environment/i.test(cameras[1]?.label || ''));
            await startCamera(nextCam.id, isFront);
          } else {
            currentFacing = currentFacing === 'environment' ? 'user' : 'environment';
            await startCamera({ facingMode: currentFacing }, currentFacing === 'user');
          }
        } catch (err) {
          if (!stopped) showError(formatScannerError(err));
        } finally {
          if (!stopped) {
            switching = false;
            switchBtn.disabled = false;
          }
        }
      };

      startCamera({ facingMode: currentFacing }, false).then(async () => {
        if (stopped || typeof window.Html5Qrcode.getCameras !== 'function') return;
        try {
          const list = await window.Html5Qrcode.getCameras();
          if (stopped || !Array.isArray(list) || list.length <= 1) return;
          cameras = list;
          const backIdx = list.findIndex(c => /back|rear|environment|belakang/i.test(c.label || ''));
          activeCamIndex = backIdx >= 0 ? backIdx : list.length - 1;
          switchBtn.hidden = false;
        } catch {}
      }).catch(err => {
        if (!stopped) showError(formatScannerError(err));
      });
    });
  }

  if ($('#posScanBtn')) {
    $('#posScanBtn').onclick = () => {
      openBarcodeScannerModal(code => {
        if (!code) return;
        const norm = code.toLowerCase();
        const exact = db.products.find(p => p.active && String(p.sku || '').trim().toLowerCase() === norm);
        if (exact) {
          const added = addToCart(exact.id);
          $('#searchInput').value = '';
          posSearch = '';
          drawProducts();
          if (added) toast('Scan: ' + exact.name);
        } else {
          $('#searchInput').value = code;
          posSearch = code;
          drawProducts();
          toast(tr('Produk tidak ditemukan', 'Product not found'));
        }
      });
    };
  }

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
    const weightedList = db.products.filter(x => x.active && x.weighted);
    if (!weightedList.length) return toast(tr('Tambahkan produk dengan satuan kg terlebih dahulu', 'Add a kg-unit product first'));
    if (weightedList.length === 1) return openWeight(weightedList[0]);
    modal(`
      <h2>${tr('⚖ Pilih produk gramasi', '⚖ Select weighted product')}</h2>
      <p class="muted" style="font-size:12px">${tr('Pilih produk bersatuan kg untuk ditimbang.', 'Select a kg-unit product to weigh.')}</p>
      <div class="unit-picker-list weight-prod-list">
        ${weightedList.map(p => {
          const inCart = db.cart.filter(x => x.id === p.id).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
          const remGrams = Math.floor(Math.max(0, Number(p.stock) - inCart) * 1000 + 1e-9);
          return `
            <button class="unit-picker-btn" data-pick-weight="${p.id}" type="button" ${remGrams <= 0 ? 'disabled' : ''}>
              <div>
                <b>${esc(p.name)}</b>
                <small>${tr('Sisa stok', 'Remaining')}: ${remGrams} g</small>
              </div>
              <span class="unit-picker-price">${fmt(p.price)}/kg</span>
            </button>`;
        }).join('')}
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close type="button">${tr('btn_cancel')}</button></div>
    `);
    $$('[data-pick-weight]').forEach(b => b.onclick = () => {
      const prod = weightedList.find(x => x.id === b.dataset.pickWeight);
      if (prod) { closeModal(); openWeight(prod); }
    });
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

  function calcHeldBillTotal(hb) {
    const items = Array.isArray(hb.items) ? hb.items : [];
    const sub = items.reduce((s, i) => s + lineTotal(i), 0);
    const disc = Math.min(Math.max(0, Number(hb.discount || 0)), sub);
    return { sub, disc, total: Math.max(0, sub - disc) };
  }

  function openHeldBillsModal() {
    const list = Array.isArray(db.heldBills) ? db.heldBills : [];
    const rowsHtml = list.length ? list.map(hb => {
      const cust = hb.customerId ? db.customers.find(c => c.id === hb.customerId) : null;
      const items = Array.isArray(hb.items) ? hb.items : [];
      const itemCount = items.reduce((s, i) => s + (i.weight ? 1 : Number(i.qty || 0)), 0);
      const { disc, total } = calcHeldBillTotal(hb);
      const title = hb.label || cust?.name || tr('hold_no_label');
      const subParts = [fmtTime(hb.createdAt), tr('hold_items_lbl').replace('{n}', itemCount)];
      if (cust && hb.label) subParts.push(cust.name);
      if (disc > 0) subParts.push(`-${fmt(disc)}`);
      return `
        <div class="held-bill-row">
          <div class="held-bill-meta">
            <b>${esc(title)}</b>
            <small>${esc(subParts.join(' · '))}</small>
            <span class="held-bill-total">${fmt(total)}</span>
          </div>
          <div class="held-bill-actions">
            <button class="primary-btn" data-recall-hb="${esc(hb.id)}" type="button">${tr('hold_recall')}</button>
            <button class="outline-btn danger-text" data-del-hb="${esc(hb.id)}" type="button">${tr('hold_delete')}</button>
          </div>
        </div>`;
    }).join('') : `<div class="muted held-bill-empty">${tr('hold_empty')}</div>`;

    modal(`
      <h2>${tr('hold_list_title')} (${list.length})</h2>
      <div class="held-bills-list">${rowsHtml}</div>
      <div class="modal-actions"><button class="outline-btn" data-close type="button">${tr('btn_close')}</button></div>
    `);

    $$('[data-recall-hb]').forEach(btn => btn.onclick = async () => {
      const idx = db.heldBills.findIndex(x => x.id === btn.dataset.recallHb);
      if (idx < 0) return;
      if (db.cart.length) {
        const ok = await uiConfirm({
          title: tr('hold_replace_title'),
          message: tr('hold_replace_msg'),
          confirmText: tr('hold_recall')
        });
        if (!ok) return;
      }
      const hb = db.heldBills[idx];
      db.cart = (Array.isArray(hb.items) ? hb.items : []).map(i => ({ ...i }));
      db.discount = Math.max(0, Number(hb.discount || 0));
      db.tax = 0;
      db.heldBills.splice(idx, 1);
      save();
      drawCart();
      $('#saleCustomer').value = hb.customerId || '';
      closeModal();
      toast(tr('hold_recalled_toast'));
    });

    $$('[data-del-hb]').forEach(btn => btn.onclick = () => {
      db.heldBills = db.heldBills.filter(x => x.id !== btn.dataset.delHb);
      save();
      drawCart();
      openHeldBillsModal();
      toast(tr('hold_deleted_toast'));
    });
  }

  if ($('#heldBillsBtn')) $('#heldBillsBtn').onclick = openHeldBillsModal;

  if ($('#holdBillBtn')) $('#holdBillBtn').onclick = async () => {
    if (!db.cart.length) return toast(tr('Keranjang masih kosong', 'Cart is empty'));
    const label = await uiPrompt({
      title: tr('hold_title'),
      message: tr('hold_prompt_msg'),
      placeholder: tr('hold_label_ph'),
      value: '',
      confirmText: tr('pos_hold')
    });
    if (label === null) return;
    db.heldBills.unshift({
      id: 'HB-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
      label: String(label).trim(),
      createdAt: new Date().toISOString(),
      items: db.cart.map(i => ({ ...i })),
      customerId: $('#saleCustomer').value || '',
      discount: Math.max(0, Number(db.discount || 0))
    });
    db.cart = [];
    db.discount = 0;
    db.tax = 0;
    $('#saleCustomer').value = '';
    $('#cartPanel').classList.remove('mobile-open');
    save();
    drawCart();
    toast(tr('hold_saved_toast'));
  };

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
    $('#cartPanel').classList.remove('mobile-open');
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
      <h2>${tr('Pembayaran', 'Payment')}</h2>
      <div style="background:var(--green2);border-radius:12px;padding:13px 15px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <span style="font-weight:600;color:var(--green)">${tr('Total tagihan', 'Total due')}</span>
        <b style="font:800 20px Manrope;color:var(--green)">${fmt(t.total)}</b>
      </div>
      <div class="pay-methods">
        ${enabled.map(m => `<button class="method ${payMethod === m ? 'active' : ''}" data-pm="${m}" type="button" aria-pressed="${payMethod === m ? 'true' : 'false'}">${trStatus(m)}</button>`).join('')}
      </div>
      <div id="cashBox" style="${payMethod === 'Tunai' ? '' : 'display:none'}">
        <label class="field"><span>${tr('Uang diterima', 'Cash received')}</span><div class="rp-input-wrap"><span class="rp-prefix" aria-hidden="true">Rp</span><input id="cashIn" type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="${formatRupiahInput(cashPaid || '')}"></div></label>
        <div class="quick-cash">
          ${[t.total, Math.ceil(t.total / 10000) * 10000, 50000, 100000].filter((v, i, a) => v >= t.total && a.indexOf(v) === i).map(v =>
            `<button type="button" data-qc="${v}">${v === t.total ? tr('Uang pas', 'Exact amount') : fmt(v)}</button>`
          ).join('')}
        </div>
        <div class="total-line"><span>${tr('Kembalian', 'Change')}</span><b id="changeOut">${fmt(Math.max(0, cashPaid - t.total))}</b></div>
      </div>
      ${payMethod === 'Hutang' ? `<p class="muted" style="font-size:12px;background:var(--peach);color:var(--peach-ink);padding:10px;border-radius:10px">${tr('Transaksi ini akan dicatat sebagai <b>Belum lunas</b> di menu Keuangan &gt; Daftar Hutang.', 'This transaction will be recorded as <b>Unpaid</b> under Finance &gt; Debt List.')}</p>` : ''}
      <div class="modal-actions">
        <button class="outline-btn" data-close>${tr('btn_cancel')}</button>
        <button class="primary-btn" id="finishSaleBtn">${tr('Selesaikan transaksi', 'Complete sale')}</button>
      </div>
    `);

    $$('[data-pm]').forEach(b => b.onclick = () => {
      payMethod = b.dataset.pm;
      cashPaid = payMethod === 'Tunai' ? Math.max(cashPaid, t.total) : 0;
      drawPaymentModal();
    });
    $$('[data-qc]').forEach(b => b.onclick = () => {
      cashPaid = Number(b.dataset.qc);
      $('#cashIn').value = formatRupiahInput(cashPaid);
      $('#changeOut').textContent = fmt(Math.max(0, cashPaid - t.total));
    });
    if ($('#cashIn')) {
      $('#cashIn').oninput = e => {
        const formatted = formatRupiahInput(e.target.value);
        e.target.value = formatted;
        cashPaid = parseRupiahInput(formatted);
        $('#changeOut').textContent = fmt(Math.max(0, cashPaid - t.total));
      };
    }
    $('#finishSaleBtn').onclick = finishSale;
  }

  function playSuccessSound() {
    try {
      if (db.store?.soundOnSale === false) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      [
        [1318.5, 0, 0.08, 'triangle', 0.2],
        [1760.0, 0.06, 0.08, 'triangle', 0.2],
        [2093.0, 0.12, 0.35, 'sine', 0.22]
      ].forEach(([freq, offset, dur, type, peak]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(peak, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
      setTimeout(() => { try { ctx.close().catch(() => {}); } catch {} }, 900);
    } catch {}
  }

  function finishSale() {
    if (!db.cart.length) return toast('Keranjang masih kosong');
    const t = totals();
    const requestedByProduct = new Map();
    for (const item of db.cart) {
      const p = db.products.find(x => x.id === item.id);
      if (!p) return toast('Ada produk di keranjang yang sudah dihapus. Muat ulang keranjang.');
      requestedByProduct.set(item.id, (requestedByProduct.get(item.id) || 0) + item.qty * (item.unitFactor || 1));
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
    const nowIso = new Date().toISOString();
    const moveUser = currentUser?.name?.split(' ')[0] || 'Kasir';
    const autoSplitByProduct = new Map();
    const cartByProduct = new Map();
    for (const item of db.cart) {
      if (!cartByProduct.has(item.id)) cartByProduct.set(item.id, []);
      cartByProduct.get(item.id).push(item);
    }
    for (const [pid, pItems] of cartByProduct) {
      const p = db.products.find(x => x.id === pid);
      if (!hasBulkUnit(p)) continue;
      const stockBefore = Number(p.stock);
      const { bulkCount, retailStock, factor, unitName } = getStockBreakdown(p, stockBefore);
      const retailSold = pItems.filter(x => !x.unitName).reduce((s, x) => s + x.qty * (x.unitFactor || 1), 0);
      if (retailSold > retailStock + 1e-9 && bulkCount > 0) {
        const autoOpened = Math.ceil((retailSold - retailStock - 1e-9) / factor);
        const convertedQty = +(autoOpened * factor).toFixed(3);
        autoSplitByProduct.set(pid, { autoOpened, convertedQty, unitName, stockBefore });
      }
    }
    const autoSplitNotes = [];

    const items = db.cart.map(i => {
      const p = db.products.find(x => x.id === i.id);
      const factor = i.unitFactor || 1;
      const stockDelta = +(i.qty * factor).toFixed(i.weight || factor % 1 !== 0 ? 3 : 2);
      if (!p.service) {
        const splitInfo = autoSplitByProduct.get(p.id);
        if (splitInfo) {
          db.stockMoves.unshift({
            id: 'sm-' + Date.now() + Math.random(),
            date: nowIso,
            productId: p.id,
            name: p.name,
            sku: p.sku,
            type: 'Pecah stok otomatis',
            qty: 0,
            after: splitInfo.stockBefore,
            note: `${txnId}: ${splitInfo.autoOpened} ${splitInfo.unitName} → ${splitInfo.convertedQty} ${p.unit}`,
            user: moveUser
          });
          autoSplitNotes.push(`${p.name}: ${splitInfo.autoOpened} ${splitInfo.unitName} → ${splitInfo.convertedQty} ${p.unit}`);
          autoSplitByProduct.delete(p.id);
        }
        p.stock = Math.max(0, +(p.stock - stockDelta).toFixed(i.weight || stockDelta % 1 !== 0 ? 3 : 2));
        db.stockMoves.unshift({
          id: 'sm-' + Date.now() + Math.random(),
          date: nowIso,
          productId: p.id,
          name: p.name,
          sku: p.sku,
          type: 'Penjualan',
          qty: -stockDelta,
          after: p.stock,
          note: i.unitName ? `${txnId} (${i.qty} ${i.unitName})` : txnId,
          user: moveUser
        });
      }
      return {
        id: p.id,
        name: i.unitName ? `${p.name} (${i.unitName})` : p.name,
        sku: p.sku,
        qty: i.qty,
        weight: !!i.weight,
        unitName: i.unitName || '',
        unitFactor: factor,
        stockQty: stockDelta,
        price: i.customPrice ?? i.unitPrice ?? p.price,
        cost: (p.cost || 0) * factor,
        total: lineTotal(i)
      };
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
    $('#cartPanel').classList.remove('mobile-open');
    save();
    closeModal();
    renderAll();
    showReceipt(sale, { autoPrint: true });
    playSuccessSound();
    if (autoSplitNotes.length) {
      toast(`${tr('Pecah stok otomatis', 'Auto-split stock')}: ${autoSplitNotes.join(', ')}`);
    }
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
        cleanAscii(db.store.name || 'PAW POS').toUpperCase() + '\n',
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

    async function printZReport(s) {
      const w = db.store.paperSize === '80mm' ? 48 : 32;
      const dash = '-'.repeat(w) + '\n';
      const diff = Number(s.diff) || 0;
      const diffStatus = diff === 0 ? 'Pas' : (diff > 0 ? 'Lebih' : 'Kurang');
      const diffVal = `${diff > 0 ? '+' : ''}${fmt(diff)}`;
      const cmds = [
        [0x1B, 0x40],       // ESC @ Initialize
        [0x1B, 0x61, 0x01], // Center
        [0x1B, 0x45, 0x01], // Bold ON
        [0x1D, 0x21, 0x01], // Double height
        cleanAscii(db.store.name || 'PAW POS').toUpperCase() + '\n',
        [0x1D, 0x21, 0x00], // Normal size
        'Z-REPORT / TUTUP KASIR\n',
        [0x1B, 0x45, 0x00], // Bold OFF
        dash,
        [0x1B, 0x61, 0x00], // Left align
        `Buka     : ${cleanAscii(fmtDateTime(s.openedAt))}\n`,
        `Tutup    : ${cleanAscii(fmtDateTime(s.closedAt || s.openedAt))}\n`,
        `Kasir    : ${cleanAscii(s.closedBy || s.openedBy || 'Admin')}\n`,
        `Transaksi: ${Number(s.txnCount) || 0}\n`,
        dash,
        lrLine('Modal awal', fmt(s.openingCash), w) + '\n',
        lrLine('Penjualan tunai', fmt(s.cashTotal), w) + '\n',
        lrLine('Penjualan non-tunai', fmt(s.nonCashTotal), w) + '\n',
        dash,
        [0x1B, 0x45, 0x01],
        lrLine('Kas seharusnya', fmt(s.expectedCash), w) + '\n',
        [0x1B, 0x45, 0x00],
        lrLine('Kas fisik', fmt(s.actualCash), w) + '\n',
        lrLine(`Selisih (${diffStatus})`, diffVal, w) + '\n',
        dash,
        [0x1B, 0x61, 0x01],
        'Shift selesai - Terima kasih\n\n\n'
      ];
      if (db.store.printer?.autoCut !== false) {
        cmds.push([0x1D, 0x56, 0x42, 0x00]); // GS V 66 0 Partial cut
      }
      await writeBytes(encodeEscPos(cmds));
    }

    async function printTest() {
      const w = db.store.paperSize === '80mm' ? 48 : 32;
      const dash = '-'.repeat(w) + '\n';
      const st = getStatus();
      const cmds = [
        [0x1B, 0x40],
        [0x1B, 0x61, 0x01],
        [0x1B, 0x45, 0x01],
        cleanAscii(db.store.name || 'PAW POS').toUpperCase() + '\n',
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
      printZReport,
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
        <h2>${cachedLogo ? '' : '🐾 '}${esc(db.store.name || 'PAW POS')}</h2>
        <div class="center" style="font-size:11px">${esc(db.store.address || '')}<br>${esc(db.store.phone || '')}</div>
        <hr>
        <div>No: ${esc(s.id)}</div>
        <div>${fmtDateTime(s.date)}</div>
        <div>${tr('Kasir', 'Cashier')}: ${esc(s.cashier)}</div>
        <div>${tr('Pelanggan', 'Customer')}: ${esc(s.customerName)}</div>
        <hr>
        ${s.items.map(i => `
          <div style="margin:6px 0">
            <div>${esc(i.name)}</div>
            <div class="receipt-row"><span>${i.weight ? Math.round(i.qty * 1000) + 'g' : i.qty + ' × ' + fmt(i.price)}</span><span>${fmt(i.total)}</span></div>
          </div>
        `).join('')}
        <hr>
        <div class="receipt-row"><span>Subtotal</span><span>${fmt(s.subtotal)}</span></div>
        ${s.discount ? `<div class="receipt-row"><span>${tr('Diskon', 'Discount')}</span><span>-${fmt(s.discount)}</span></div>` : ''}
        ${s.tax ? `<div class="receipt-row"><span>${tr('Biaya layanan', 'Service fee')}</span><span>${fmt(s.tax)}</span></div>` : ''}
        <div class="receipt-row" style="font-weight:bold;font-size:14px"><span>TOTAL</span><span>${fmt(s.total)}</span></div>
        <div class="receipt-row"><span>${esc(trStatus(s.payment))}</span><span>${s.payment === 'Tunai' ? fmt(s.cash) : esc(trStatus(s.status))}</span></div>
        ${s.payment === 'Tunai' ? `<div class="receipt-row"><span>${tr('Kembalian', 'Change')}</span><span>${fmt(Math.max(0, s.cash - s.total))}</span></div>` : ''}
        <hr>
        <div class="center" style="font-size:11px;white-space:pre-line">${esc(db.store.receiptFooter || '')}</div>
      </div>
      <div class="modal-actions" style="justify-content:center;flex-wrap:wrap">
        <button class="outline-btn" id="printBtn" type="button">${tr('Cetak Struk', 'Print Receipt')}</button>
        <button class="outline-btn" id="waReceiptBtn" type="button">${tr('Kirim WA', 'Send WA')}</button>
        <button class="outline-btn" id="printPdfBtn" type="button">${tr('Cetak / PDF', 'Print / PDF')}</button>
        <button class="primary-btn" data-close type="button">${tr('Selesai', 'Done')}</button>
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
        `*${db.store.name || 'PAW POS'}*`,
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

  function showZReport(s) {
    if (!s) return;
    const is80 = db.store.paperSize === '80mm';
    const diff = Number(s.diff) || 0;
    const diffStatus = diff === 0 ? tr('Pas', 'Balanced') : (diff > 0 ? tr('Lebih', 'Over') : tr('Kurang', 'Short'));
    const diffVal = `${diff > 0 ? '+' : ''}${fmt(diff)}`;
    modal(`
      <div class="receipt ${is80 ? 'paper-80' : 'paper-58'}">
        ${cachedLogo ? `<img src="${cachedLogo}" alt="Logo" style="width:38px;height:38px;object-fit:contain;display:block;margin:0 auto 6px;border-radius:8px">` : ''}
        <h2>${cachedLogo ? '' : '🐾 '}${esc(db.store.name || 'PAW POS')}</h2>
        <div class="center" style="font-size:11px;font-weight:700">Z-REPORT / ${tr('TUTUP KASIR', 'CLOSE SHIFT')}</div>
        <hr>
        <div>${tr('Buka', 'Open')}: ${esc(fmtDateTime(s.openedAt))}</div>
        <div>${tr('Tutup', 'Close')}: ${esc(fmtDateTime(s.closedAt || s.openedAt))}</div>
        <div>${tr('Kasir', 'Cashier')}: ${esc(s.closedBy || s.openedBy || 'Admin')}</div>
        <div>${tr('Transaksi', 'Transactions')}: ${Number(s.txnCount) || 0}</div>
        <hr>
        <div class="receipt-row"><span>${tr('Modal awal', 'Opening cash')}</span><span>${fmt(s.openingCash)}</span></div>
        <div class="receipt-row"><span>${tr('Penjualan tunai', 'Cash sales')}</span><span>${fmt(s.cashTotal)}</span></div>
        <div class="receipt-row"><span>${tr('Penjualan non-tunai', 'Non-cash sales')}</span><span>${fmt(s.nonCashTotal)}</span></div>
        <hr>
        <div class="receipt-row" style="font-weight:bold"><span>${tr('Kas seharusnya', 'Expected cash')}</span><span>${fmt(s.expectedCash)}</span></div>
        <div class="receipt-row"><span>${tr('Kas fisik', 'Actual cash')}</span><span>${fmt(s.actualCash)}</span></div>
        <div class="receipt-row" style="font-weight:bold"><span>${tr('Selisih', 'Difference')} (${esc(diffStatus)})</span><span>${diffVal}</span></div>
        <hr>
        <div class="center" style="font-size:11px">${tr('Shift selesai · Terima kasih', 'Shift closed · Thank you')}</div>
      </div>
      <div class="modal-actions" style="justify-content:center;flex-wrap:wrap">
        <button class="outline-btn" id="printZReportBtn" type="button">${tr('Cetak Z-Report', 'Print Z-Report')}</button>
        <button class="outline-btn" id="printZPdfBtn" type="button">${tr('Cetak / PDF', 'Print / PDF')}</button>
        <button class="primary-btn" data-close type="button">${tr('Selesai', 'Done')}</button>
      </div>
    `);
    $('#printZReportBtn').onclick = async () => {
      if (!thermalPrinter.getStatus().connected) {
        toast('Mesin printer belum terhubung. Hubungkan di Pengaturan atau gunakan Cetak / PDF.');
        return;
      }
      const btn = $('#printZReportBtn');
      btn.disabled = true; btn.textContent = 'Mencetak...';
      try {
        await thermalPrinter.printZReport(s);
        toast('Z-Report berhasil dicetak ke printer');
      } catch (err) {
        toast(err?.message || 'Gagal mencetak Z-Report', true);
      } finally {
        btn.disabled = false; btn.textContent = tr('Cetak Z-Report', 'Print Z-Report');
      }
    };
    $('#printZPdfBtn').onclick = () => window.print();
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

  function localDateKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toDateInputValue(date) {
    return localDateKey(date);
  }

  function formatLocalDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return fmtDate(new Date(y, m - 1, d));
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
    const expiringItems = getExpiringProducts();
    const rangeLabel = period === 'range'
      ? `${start.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })} – ${end.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}`
      : period === 'week' ? tr('period_week') : period === 'month' ? tr('period_month') : tr('period_today');
    $('#dashboardSub').textContent = period === 'range'
      ? `${tr('Menampilkan data', 'Showing data')} ${rangeLabel}`
      : tr('dash_sub');
    $('#dashboardChartTitle').textContent = `${tr('Penjualan', 'Sales')} · ${rangeLabel}`;
    $('#dashboardChartSub').textContent = period === 'today'
      ? tr('Tren omzet per rentang jam hari ini', 'Hourly revenue trend today')
      : tr('Tren omzet dalam periode terpilih', 'Revenue trend in selected period');
    $('#dashboardChartBadge').textContent = rangeLabel;

    const metricIcons = {
      trend: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/></svg>',
      receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6"/><path d="M9 12h6"/></svg>',
      box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/></svg>',
      alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L1.8 18.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
      users: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      wallet: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="14" r="1"/></svg>'
    };
    const metricCard = ({ label, val, foot, footCls = '', variant = '', pill = '', icon = 'trend', warnDot = false }) => `
      <div class="metric${variant ? ` ${variant}` : ''}">
        <div class="metric-head">
          <div class="metric-label">${label}</div>
          ${pill ? `<span class="metric-pill${variant ? ` ${variant}` : ''}">${metricIcons[icon] || ''}${pill}</span>` : ''}
        </div>
        <div class="metric-val">${val}</div>
        <div class="metric-foot${footCls ? ` ${footCls}` : ''}">${warnDot ? '<span class="metric-dot" aria-hidden="true"></span>' : ''}<span>${foot}</span></div>
      </div>
    `;

    const cards = [
      { label: tr('Penjualan', 'Sales'), val: fmt(revenue), foot: `${txns.length} ${tr('transaksi', 'transactions')}`, variant: 'is-green', pill: tr('Omzet', 'Revenue'), icon: 'trend' },
      { label: tr('Transaksi selesai', 'Completed sales'), val: txns.length, foot: tr('Periode terpilih', 'Selected period'), footCls: 'muted', pill: tr('Order', 'Orders'), icon: 'receipt' },
      { label: tr('Laba bersih', 'Net profit'), val: fmt(netProfit), foot: tr('Setelah HPP & biaya', 'After COGS & expenses'), variant: netProfit >= 0 ? 'is-green' : 'is-warn', pill: tr('Profit', 'Profit'), icon: 'wallet' },
      { label: tr('Stok menipis', 'Low stock'), val: `${lowProducts.length} ${tr('produk', 'products')}`, foot: expiringItems.length ? `${expiringItems.length} ${tr('kedaluwarsa / ≤30h', 'expired / ≤30d')}` : tr('Perlu dicek', 'Needs attention'), footCls: 'warn', variant: (lowProducts.length > 0 || expiringItems.length > 0) ? 'is-warn' : '', pill: tr('Stok', 'Stock'), icon: 'alert', warnDot: lowProducts.length > 0 }
    ];
    $('#metrics').innerHTML = cards.map(metricCard).join('');

    const buckets = [];
    if (period === 'today') {
      const slots = [[0, 8], [8, 10], [10, 12], [12, 14], [14, 16], [16, 18], [18, 20], [20, 24]];
      slots.forEach(([hStart, hEnd]) => {
        const slotTxns = txns.filter(t => {
          const h = new Date(t.date).getHours();
          return h >= hStart && h < hEnd;
        });
        const total = slotTxns.reduce((sum, t) => sum + t.total, 0);
        const fullLabel = `${String(hStart).padStart(2, '0')}.00–${String(hEnd).padStart(2, '0')}.00`;
        const compactLabel = `${String(hStart).padStart(2, '0')}–${String(hEnd).padStart(2, '0')}`;
        buckets.push({
          label: fullLabel,
          compactLabel,
          title: `${fullLabel}: ${fmt(total)} (${slotTxns.length} ${tr('transaksi', 'transactions')})`,
          total
        });
      });
    } else {
      const firstDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      const dayCount = Math.max(1, Math.floor((lastDay - firstDay) / 86400000) + 1);
      const daysPerBucket = Math.max(1, Math.ceil(dayCount / 12));
      for (let offset = 0; offset < dayCount; offset += daysPerBucket) {
        const bucketStart = new Date(firstDay);
        bucketStart.setDate(bucketStart.getDate() + offset);
        const bucketEnd = new Date(firstDay);
        bucketEnd.setDate(bucketEnd.getDate() + Math.min(offset + daysPerBucket, dayCount) - 1);
        bucketEnd.setHours(23, 59, 59, 999);
        const bucketTxns = txns.filter(t => {
          const time = new Date(t.date).getTime();
          return time >= bucketStart.getTime() && time <= bucketEnd.getTime();
        });
        const total = bucketTxns.reduce((sum, t) => sum + t.total, 0);
        const startLabel = bucketStart.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });
        const endLabel = bucketEnd.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });
        buckets.push({
          label: daysPerBucket === 1 ? startLabel : `${startLabel}–${endLabel}`,
          title: `${bucketStart.toLocaleDateString(getLocale())} – ${bucketEnd.toLocaleDateString(getLocale())}: ${fmt(total)} (${bucketTxns.length} ${tr('transaksi', 'transactions')})`,
          total
        });
      }
    }
    const peak = Math.max(...buckets.map(b => b.total), 0);
    const max = Math.max(peak, 1);
    $('#salesChart').classList.toggle('is-hourly', period === 'today');
    $('#salesChart').innerHTML = buckets.map(bucket => {
      const isHot = peak > 0 && bucket.total === peak;
      const isEmpty = bucket.total <= 0;
      const hPx = isEmpty ? 4 : Math.max(12, Math.round(bucket.total / max * 136));
      const shortVal = bucket.total > 0 ? fmtShort(bucket.total).replace(/^Rp\s*/i, '') : '';
      return `
        <div class="bar-col" title="${esc(bucket.title)}">
          ${shortVal ? `<span class="bar-val${isHot ? ' hot' : ''}">${esc(shortVal)}</span>` : ''}
          <div class="bar-fill${isHot ? ' hot' : ''}${isEmpty ? ' is-empty' : ''}" style="height:${hPx}px"></div>
          <span class="bar-lbl">${bucket.compactLabel ? `<span class="bar-lbl-full">${esc(bucket.label)}</span><span class="bar-lbl-compact">${esc(bucket.compactLabel)}</span>` : esc(bucket.label)}</span>
        </div>
      `;
    }).join('');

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
        <div style="flex:1;min-width:0"><b style="font-size:12px">${esc(name)}</b><small style="display:block;color:var(--muted);font-size:11px">${d.qty} ${tr('terjual', 'sold')}</small></div>
        <b style="font-size:12px">${fmtShort(d.rev)}</b>
      </div>
    `).join('') : `<div class="muted">${tr('Belum ada penjualan', 'No sales yet')}</div>`;

    // Recent transactions
    const recAll = [...txns].sort((a, b) => new Date(b.date) - new Date(a.date));
    const dashFilterKey = `${period}|${startInput.value}|${endInput.value}`;
    const rec = paginate('recentTxn', recAll, '#recentTxnPager', renderDashboard, dashFilterKey);
    $('#recentTxnRows').innerHTML = rec.map(t => `
      <tr>
        <td>${fmtTime(t.date)}</td>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(t.customerName.charAt(0))}</span><b>${esc(t.customerName)}</b></span></td>
        <td>${fmt(t.total)}</td>
        <td><span class="badge ${t.status === 'Selesai' ? '' : t.status === 'Belum lunas' ? 'peach' : 'red'}">${esc(trStatus(t.status))}</span></td>
      </tr>
    `).join('') || `<tr><td colspan="4" class="muted">${tr('Belum ada transaksi', 'No transactions yet')}</td></tr>`;

    $('#recentTxnMobile').innerHTML = rec.map(t => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle green">${esc(t.customerName.charAt(0))}</div>
          <div><b>${esc(t.customerName)}</b><small style="display:block;color:var(--muted);font-size:11px">${fmtTime(t.date)} · ${esc(trStatus(t.payment))}</small></div>
        </div>
        <div class="m-card-right"><b>${fmt(t.total)}</b></div>
      </div>
    `).join('') || `<div class="muted">${tr('Belum ada transaksi', 'No transactions yet')}</div>`;

    const lowSlice = paginate('lowStock', lowProducts, '#lowStockPager', renderDashboard, dashFilterKey);
    $('#lowStockRows').innerHTML = lowSlice.map(p => `
      <tr>
        <td><span class="tbl-low-dot"></span><b>${esc(p.name)}</b></td>
        <td>${p.stock} ${esc(p.unit)}</td>
        <td><span class="badge peach">${p.stock === 0 ? trStatus('Habis') : trStatus('Rendah')}</span></td>
      </tr>
    `).join('') || `<tr><td colspan="3" class="muted">${tr('Semua stok aman', 'All stock levels OK')}</td></tr>`;

    if ($('#dashExpiryBadge')) {
      const hasExpired = expiringItems.some(x => x.info.status === 'expired');
      $('#dashExpiryBadge').className = `badge ${hasExpired ? 'red' : (expiringItems.length ? 'peach' : 'gray')}`;
      $('#dashExpiryBadge').textContent = `${expiringItems.length} ${tr('produk', 'products')}`;
    }
    const expSlice = paginate('dashExpiry', expiringItems, '#expiringSoonPager', renderDashboard);
    if ($('#expiringSoonRows')) {
      $('#expiringSoonRows').innerHTML = expSlice.map(({ p, info }) => `
        <tr>
          <td><b>${esc(p.name)}</b></td>
          <td>${p.batchNo ? `<span class="tbl-code-chip">${esc(p.batchNo)}</span>` : '—'}</td>
          <td>${esc(info.dateText)}</td>
          <td><span class="badge ${info.cls}">${esc(info.label)}</span></td>
        </tr>
      `).join('') || `<tr><td colspan="4" class="muted">${tr('Tidak ada produk mendekati kedaluwarsa', 'No expiring products')}</td></tr>`;
    }
    if ($('#expiringSoonMobile')) {
      $('#expiringSoonMobile').innerHTML = expSlice.map(({ p, info }) => `
        <div class="m-card">
          <div class="m-card-left">
            <div>
              <b>${esc(p.name)}</b>
              <small style="display:block;color:var(--muted);font-size:11px">${esc(info.dateText)}${p.batchNo ? ` · Batch ${esc(p.batchNo)}` : ''}</small>
            </div>
          </div>
          <div class="m-card-right"><span class="badge ${info.cls}">${esc(info.label)}</span></div>
        </div>
      `).join('') || `<div class="muted">${tr('Tidak ada produk mendekati kedaluwarsa', 'No expiring products')}</div>`;
    }
    renderShiftHistory();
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
    $('#productCategory').innerHTML = `<option value="all">${tr('opt_all_cat')}</option>` + cats.map(c => `<option ${cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('');

    const rows = db.products.filter(p => {
      const exp = getExpiryInfo(p);
      const statOk = stat === 'all'
        || (stat === 'active' && p.active)
        || (stat === 'inactive' && !p.active)
        || (stat === 'expiring' && p.active && exp && exp.status !== 'ok')
        || (stat === 'expired' && p.active && exp && exp.status === 'expired');
      return (!q || [p.name, p.sku, p.category, p.variant, p.batchNo || ''].join(' ').toLowerCase().includes(q)) &&
        (cat === 'all' || p.category === cat) && statOk;
    });
    $('#productCountBadge').textContent = `${rows.length} ${tr('produk', 'products')}`;
    const pagedRows = paginate('products', rows, '#productPager', renderProductsPage, `${q}|${cat}|${stat}`);

    $('#productRows').innerHTML = pagedRows.map(p => {
      const expB = expiryBadge(p);
      const expMeta = p.batchNo || expB ? `<div class="expiry-meta">${expB}${p.batchNo ? `<small class="muted" style="font-size:10px;font-family:monospace">Batch ${esc(p.batchNo)}</small>` : ''}</div>` : '';
      return `
      <tr>
        <td>
          <div class="prod-cell">
            <div class="prod-icon" data-prod-thumb="${p.id}" style="background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
            <div><b>${esc(p.name)}</b><small style="display:block;color:var(--muted);font-size:10px">${esc(p.variant || '')}</small>${expMeta}</div>
          </div>
        </td>
        <td>${esc(p.category)}</td>
        <td><span class="tbl-code-chip">${esc(p.sku)}</span></td>
        <td>${fmt(p.cost || 0)}</td>
        <td><b>${fmt(p.price)}</b></td>
        <td>${p.service ? '—' : `${p.stock <= p.min ? '<span class="tbl-low-dot"></span>' : ''}${formatStockLabel(p)}`}</td>
        <td><span class="badge ${!p.active ? 'gray' : (!p.service && p.stock <= p.min ? 'peach' : '')}">${!p.active ? trStatus('Nonaktif') : (!p.service && p.stock <= p.min ? trStatus('Stok rendah') : trStatus('Aktif'))}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-edit-prod="${p.id}" type="button">${tr('btn_edit')}</button>
            <button class="mini-btn" data-tog-prod="${p.id}" type="button">${p.active ? tr('Nonaktif', 'Deactivate') : tr('Aktifkan', 'Activate')}</button>
            <button class="mini-btn danger" data-del-prod="${p.id}" type="button">${tr('btn_delete')}</button>
          </div>
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="8" class="muted">${tr('Tidak ada produk', 'No products')}</td></tr>`;

    $('#productMobileList').innerHTML = pagedRows.map(p => {
      const expB = expiryBadge(p);
      return `
      <div class="m-card${!p.active ? ' is-inactive' : ''}">
        <div class="m-card-left" data-view-prod="${p.id}" style="cursor:pointer">
          <div class="prod-icon" data-prod-thumb="${p.id}" style="width:42px;height:42px;background:${p.color || '#eef3ee'}">${p.emoji || '🐾'}</div>
          <div>
            <b>${esc(p.name)}</b>
            <small style="display:block;color:var(--muted);font-size:11px">${esc(p.sku)} · ${esc(p.category)}</small>
            <b style="color:var(--green);font-size:12px">${fmt(p.price)}</b>
            ${expB ? `<div class="expiry-meta">${expB}</div>` : ''}
          </div>
        </div>
        <div class="m-card-right">
          <span class="badge ${!p.active ? 'gray' : (p.service ? '' : (p.stock <= p.min ? 'peach' : ''))}">${!p.active ? trStatus('Nonaktif') : (p.service ? trStatus('Jasa') : (hasBulkUnit(p) ? formatStockLabel(p) : `${tr('Stok', 'Stock')} ${p.stock}${p.weighted ? ' kg' : ''}`))}</span>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="${p.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-edit-prod="${p.id}">${tr('btn_edit')}</button>
              <button type="button" data-tog-prod="${p.id}">${p.active ? tr('Nonaktif', 'Deactivate') : tr('Aktifkan', 'Activate')}</button>
              <button type="button" class="danger" data-del-prod="${p.id}">${tr('btn_delete')}</button>
            </div>
          </div>
        </div>
      </div>`;
    }).join('') || `<div class="muted">${tr('Tidak ada produk', 'No products')}</div>`;

    $$('[data-view-prod]').forEach(el => el.onclick = () => showProductDetail(el.dataset.viewProd));
    $$('[data-edit-prod]').forEach(b => b.onclick = () => editProduct(b.dataset.editProd));
    $$('[data-tog-prod]').forEach(b => b.onclick = () => {
      const p = db.products.find(x => x.id === b.dataset.togProd);
      p.active = !p.active; save(); renderAll(); toast(p.active ? tr('Produk diaktifkan', 'Product activated') : tr('Produk dinonaktifkan', 'Product deactivated'));
    });
    $$('[data-del-prod]').forEach(b => b.onclick = async () => {
      const p = db.products.find(x => x.id === b.dataset.delProd);
      if (p && await uiConfirm({ title: tr('Hapus Produk', 'Delete Product'), message: tr(`Hapus produk "${p.name}"?`, `Delete product "${p.name}"?`), confirmText: tr('btn_delete'), danger: true })) {
        db.products = db.products.filter(x => x.id !== p.id);
        db.cart = db.cart.filter(x => x.id !== p.id);
        save(); renderAll(); toast(tr('Produk dihapus', 'Product deleted'));
      }
    });
    $$('[data-prod-thumb]').forEach(async box => {
      const p = db.products.find(x => x.id === box.dataset.prodThumb);
      if (!p) return;
      const data = await resolveProductImage(p);
      if (data) box.innerHTML = `<img src="${data}" alt="${esc(p.name)}">`;
    });
  }

  function readBlobAsDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(tr('Gagal membaca file gambar', 'Failed to read image file')));
      reader.readAsDataURL(blob);
    });
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(tr('Gagal membaca gambar', 'Failed to load image'))); };
      img.src = url;
    });
  }

  function canvasToBlobAsync(canvas, type, quality) {
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), type, quality));
  }

  async function compressImageToMaxSize(file, maxBytes = 5 * 1024 * 1024) {
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!file || !allowed.has(file.type)) {
      throw new Error(tr('Pilih file gambar JPG, PNG, atau WebP', 'Choose a valid JPG, PNG, or WebP image'));
    }
    if (file.size <= maxBytes) {
      return readBlobAsDataURL(file);
    }
    const img = await loadImageFromFile(file);
    const maxDimension = 1600;
    const initialScale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    let width = Math.max(1, Math.round(img.width * initialScale));
    let height = Math.max(1, Math.round(img.height * initialScale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const draw = (w, h) => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    };

    draw(width, height);
    let mimeType = 'image/webp';
    let testBlob = await canvasToBlobAsync(canvas, mimeType, 0.85);
    if (!testBlob || testBlob.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      testBlob = await canvasToBlobAsync(canvas, mimeType, 0.85);
    }
    if (testBlob && testBlob.size <= maxBytes) {
      return readBlobAsDataURL(testBlob);
    }

    for (let q = 0.75; q >= 0.4; q = Number((q - 0.1).toFixed(2))) {
      const blob = await canvasToBlobAsync(canvas, mimeType, q);
      if (blob && blob.size <= maxBytes) {
        return readBlobAsDataURL(blob);
      }
    }

    for (let step = 0; step < 6; step++) {
      width = Math.max(240, Math.round(width * 0.85));
      height = Math.max(240, Math.round(height * 0.85));
      draw(width, height);
      for (const q of [0.7, 0.55, 0.4]) {
        const blob = await canvasToBlobAsync(canvas, mimeType, q);
        if (blob && blob.size <= maxBytes) {
          return readBlobAsDataURL(blob);
        }
      }
    }

    throw new Error(tr('Gagal mengompres gambar di bawah 5 MB', 'Failed to compress image under 5 MB'));
  }

  async function showProductDetail(id) {
    const p = db.products.find(x => x.id === id);
    if (!p) return;
    const img = await resolveProductImage(p);
    const statusCls = !p.active ? 'gray' : (!p.service && p.stock <= p.min ? 'peach' : '');
    const statusTxt = !p.active ? trStatus('Nonaktif') : (!p.service && p.stock <= p.min ? trStatus('Stok rendah') : trStatus('Aktif'));
    const tipeTxt = p.service ? trStatus('Jasa') : (p.weighted ? trStatus('Gramasi') : trStatus('Produk fisik'));
    const stokTxt = p.service ? '—' : `${formatStockLabel(p)} (min ${p.min ?? 0})`;
    const expInfo = getExpiryInfo(p);
    const expTxt = expInfo ? `${esc(expInfo.dateText)} ${expInfo.status !== 'ok' ? expiryBadge(p) : ''}` : '—';
    modal(`
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
        <div class="prod-icon" style="width:52px;height:52px;font-size:24px;flex-shrink:0;background:${p.color || '#eef3ee'}">${img ? `<img src="${img}" alt="${esc(p.name)}">` : (p.emoji || '🐾')}</div>
        <div style="min-width:0;flex:1">
          <h2 style="margin:0 0 2px">${esc(p.name)}</h2>
          ${p.variant ? `<div style="font-size:12px;color:var(--muted);margin-bottom:4px">${esc(p.variant)}</div>` : ''}
          <span class="badge ${statusCls}">${statusTxt}</span>
        </div>
      </div>
      <div style="border-top:1px solid var(--line);font-size:13px">
        ${[
          [tr('Kategori', 'Category'), esc(p.category)],
          ['SKU', `<span style="font-family:monospace">${esc(p.sku)}</span>`],
          [tr('HPP', 'COGS'), fmt(p.cost || 0)],
          [tr('Harga jual', 'Sell price'), `<b>${fmt(p.price)}</b>${p.weighted ? '/kg' : ''}`],
          ...(p.bulkUnit?.unitName ? [[tr('Satuan konversi', 'Conversion unit'), `1 ${esc(p.bulkUnit.unitName)} = ${Number(p.bulkUnit.qtyPerBulk)} ${esc(p.unit)} · <b>${fmt(p.bulkUnit.bulkPrice)}</b>`]] : []),
          [tr('Stok', 'Stock'), stokTxt],
          [tr('Tipe', 'Type'), tipeTxt],
          ...(p.service ? [] : [
            [tr('Kedaluwarsa', 'Expiry date'), expTxt],
            [tr('No. batch', 'Batch no.'), p.batchNo ? `<span style="font-family:monospace">${esc(p.batchNo)}</span>` : '—']
          ])
        ].map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line)"><span style="color:var(--muted)">${k}</span><span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end">${v}</span></div>`).join('')}
      </div>
      <div class="modal-actions">
        <button class="outline-btn" data-close type="button">${tr('btn_close')}</button>
        <button class="primary-btn" id="detailEditProd" type="button">${tr('Edit produk', 'Edit product')}</button>
      </div>
    `);
    $('#detailEditProd').onclick = () => editProduct(p.id);
  }

  function generateNextSku(usedSet) {
    const taken = usedSet || new Set(db.products.map(p => String(p.sku || '').trim().toLowerCase()).filter(Boolean));
    let n = 1;
    while (true) {
      const candidate = `SKU-${String(n).padStart(4, '0')}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
      n++;
    }
  }

  async function editProduct(id) {
    const p = id ? db.products.find(x => x.id === id) : {
      name: '', category: getCategories()[1] || 'Makanan', sku: generateNextSku(), badge: 'NEW',
      variant: '', cost: 0, price: 0, unit: 'pcs', stock: 0, min: 5, color: '#e9f3ea', emoji: '🐾', active: true
    };
    const cats = getCategories().slice(1);
    const units = getUnits();
    const currentUnit = String(p.unit || '').trim() || units[0] || 'pcs';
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
        <div class="field">
          <span>SKU / Barcode</span>
          <div style="display:flex;gap:6px">
            <input id="fSku" value="${esc(p.sku)}" style="flex:1;min-width:0">
            <button type="button" class="outline-btn" id="skuScanBtn" title="${tr('Scan barcode dengan kamera', 'Scan barcode with camera')}" aria-label="${tr('Scan barcode dengan kamera', 'Scan barcode with camera')}" style="padding:0 10px;flex-shrink:0">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <path d="M7 8v8" />
                <path d="M10 8v8" />
                <path d="M13.5 8v8" />
                <path d="M17 8v8" />
              </svg>
            </button>
          </div>
        </div>
        <label class="field"><span>Varian</span><input id="fVar" value="${esc(p.variant || '')}"></label>
        <label class="field"><span>HPP / Modal (Rp)</span><input id="fCost" type="text" inputmode="numeric" autocomplete="off" value="${formatRupiahInput(p.cost || 0)}"></label>
        <label class="field"><span>Harga jual (Rp)</span><input id="fPrice" type="text" inputmode="numeric" autocomplete="off" value="${formatRupiahInput(p.price || 0)}"></label>
        <label class="field"><span>${tr('Satuan', 'Unit')}</span><select id="fUnit">${units.map(u => `<option value="${esc(u)}" ${u.toLowerCase() === currentUnit.toLowerCase() ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
        <label class="field"><span id="fStockLabel">Stok${p.unit === 'kg' ? ' (kg)' : ''}</span><input id="fStock" type="number" step="${p.unit === 'kg' ? 'any' : '1'}" value="${p.stock || 0}"></label>
        <label class="field"><span>Batas minimum</span><input id="fMin" type="number" value="${p.min ?? 5}"></label>
        <label class="field"><span>${tr('Label singkat kartu', 'Short card label')}</span><input id="fBadge" value="${esc(p.badge || '')}" maxlength="6"></label>
        <label class="field"><span>${tr('Tanggal kedaluwarsa (opsional)', 'Expiry date (optional)')}</span><input id="fExpiry" type="date" value="${esc(p.expiryDate || '')}"></label>
        <label class="field"><span>${tr('No. batch (opsional)', 'Batch no. (optional)')}</span><input id="fBatch" value="${esc(p.batchNo || '')}" placeholder="${tr('Contoh: B2026-01', 'Example: B2026-01')}"></label>
      </div>
      <div class="bulk-unit-box">
        <div class="bulk-unit-title">${tr('Jual satuan besar / grosir (opsional)', 'Sell in bulk / wholesale unit (optional)')}</div>
        <p class="bulk-unit-sub">${tr('Isi jika produk ini juga dijual per karung, dus, atau pack.', 'Fill in if this product is also sold per sack, box, or pack.')}</p>
        <div class="form-grid">
          <label class="field" style="margin:6px 0"><span>${tr('Nama kemasan besar', 'Bulk package name')}</span><input id="fBulkName" value="${esc(p.bulkUnit?.unitName || '')}" placeholder="${tr('Contoh: Karung / Dus', 'Example: Sack / Box')}"></label>
          <label class="field" style="margin:6px 0"><span>${tr('Isi per kemasan', 'Items per package')}</span><input id="fBulkQty" type="number" step="any" min="0" value="${p.bulkUnit?.qtyPerBulk || ''}" placeholder="${tr('Contoh: 10', 'Example: 10')}"></label>
          <label class="field" style="margin:6px 0"><span>${tr('Harga jual per kemasan (Rp)', 'Selling price per package (Rp)')}</span><input id="fBulkPrice" type="text" inputmode="numeric" autocomplete="off" value="${formatRupiahInput(p.bulkUnit?.bulkPrice || '')}" placeholder="${tr('Contoh: 200000', 'Example: 200000')}"></label>
        </div>
        <div class="bulk-unit-hint" id="fBulkHint"></div>
      </div>
      <div class="field">
        <span>Gambar produk</span>
        <div style="display:flex;align-items:center;gap:12px">
          <div id="fImgPreview" style="width:72px;height:72px;border:1px solid var(--line);border-radius:12px;background:var(--bg);display:grid;place-items:center;overflow:hidden;font-size:26px;flex-shrink:0">${p.emoji || '🐾'}</div>
          <div style="flex:1;min-width:0">
            <input id="fImgFile" type="file" accept="image/jpeg,image/png,image/webp" style="padding:6px;font-size:12px">
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px">
              <button type="button" class="outline-btn" id="fImgRemove" style="padding:5px 10px;font-size:11px">Hapus gambar</button>
              <small class="muted" style="font-size:10px">${tr('JPG/PNG/WebP (otomatis dikompres ≤ 5 MB)', 'JPG/PNG/WebP (auto-compressed ≤ 5 MB)')}</small>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveProdBtn">Simpan</button></div>
    `);
    bindTitleCaseBlur('#fName', '#fVar', '#fBulkName');
    ['#fCost', '#fPrice', '#fBulkPrice'].forEach(selector => {
      const input = $(selector);
      input.addEventListener('input', () => { input.value = formatRupiahInput(input.value); });
    });

    let tempImage = p.imageId ? await getProductImage(p.imageId) : '';
    const updateBulkHint = () => {
      const bName = $('#fBulkName').value.trim();
      const bQty = Number($('#fBulkQty').value) || 0;
      const bPrice = parseRupiahInput($('#fBulkPrice').value);
      const baseUnit = $('#fUnit').value || 'pcs';
      const hintEl = $('#fBulkHint');
      if (bName && bQty > 0) {
        hintEl.classList.add('is-preview');
        hintEl.textContent = bPrice > 0
          ? `1 ${bName} = ${bQty} ${baseUnit} · ${fmt(bPrice)}`
          : `1 ${bName} = ${bQty} ${baseUnit}`;
      } else {
        hintEl.classList.remove('is-preview');
        hintEl.textContent = tr(`Kosongkan jika hanya dijual eceran. Contoh: 1 Karung berisi 10 ${baseUnit}.`, `Leave empty if sold retail only. Example: 1 Sack contains 10 ${baseUnit}.`);
      }
    };
    updateBulkHint();
    $('#fBulkName').oninput = updateBulkHint;
    $('#fBulkQty').oninput = updateBulkHint;
    $('#fBulkPrice').addEventListener('input', updateBulkHint);
    $('#fUnit').onchange = () => {
      const isWeighted = $('#fUnit').value === 'kg';
      $('#fStockLabel').textContent = `Stok${isWeighted ? ' (kg)' : ''}`;
      $('#fStock').step = isWeighted ? 'any' : '1';
      updateBulkHint();
    };
    const renderImgPreview = () => {
      $('#fImgPreview').innerHTML = tempImage ? `<img src="${tempImage}" alt="Preview" style="width:100%;height:100%;object-fit:cover">` : (p.emoji || '🐾');
    };
    renderImgPreview();

    $('#fImgFile').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        toast(tr('Mengompres gambar...', 'Compressing image...'));
      }
      try {
        tempImage = await compressImageToMaxSize(file);
        renderImgPreview();
        toast(tr('Gambar siap disimpan', 'Image ready to save'));
      } catch (err) {
        $('#fImgFile').value = '';
        toast(err?.message || tr('Gagal memproses gambar', 'Failed to process image'), true);
      }
    };
    $('#fImgRemove').onclick = () => {
      tempImage = '';
      $('#fImgFile').value = '';
      renderImgPreview();
      toast('Gambar dihapus');
    };

    if ($('#skuScanBtn')) {
      $('#skuScanBtn').onclick = () => {
        openBarcodeScannerModal(code => {
          if (!code) return;
          $('#fSku').value = code;
          toast(tr(`Barcode "${code}" diisi`, `Barcode "${code}" filled`));
        });
      };
    }

    $('#quickAddCatBtn').onclick = async () => {
      const name = await uiPrompt({
        title: 'Kategori Baru',
        message: 'Masukkan nama kategori produk/jasa:',
        placeholder: 'Contoh: Mainan',
        confirmText: 'Tambah'
      });
      const clean = toTitleCase(String(name || ''));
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
      const name = toTitleCase($('#fName').value), price = parseRupiahInput($('#fPrice').value), cat = $('#fCat').value;
      if (!name || price <= 0) return toast('Nama dan harga jual wajib diisi');
      const bulkName = toTitleCase($('#fBulkName').value);
      const bulkQty = Number($('#fBulkQty').value);
      const bulkPrice = parseRupiahInput($('#fBulkPrice').value);
      if (bulkName && (!(bulkQty > 0) || !(bulkPrice > 0))) {
        return toast(tr('Isi faktor konversi dan harga satuan konversi dengan benar', 'Enter valid conversion factor and price'));
      }
      const taken = new Set(db.products.filter(x => x.id !== id).map(x => String(x.sku || '').trim().toLowerCase()).filter(Boolean));
      const rawSku = $('#fSku').value.trim();
      if (rawSku && taken.has(rawSku.toLowerCase())) {
        return toast(tr(`SKU "${rawSku}" sudah digunakan produk lain`, `SKU "${rawSku}" is already used by another product`));
      }
      const sku = rawSku || generateNextSku(taken);
      const pid = p.id || 'p' + Date.now();
      const item = {
        ...p,
        id: pid,
        name,
        category: cat,
        sku,
        variant: toTitleCase($('#fVar').value),
        cost: parseRupiahInput($('#fCost').value),
        price,
        unit: $('#fUnit').value,
        stock: Number($('#fStock').value) || 0,
        min: Number($('#fMin').value) || 0,
        badge: ($('#fBadge').value.trim() || name.slice(0, 4)).toUpperCase(),
        expiryDate: $('#fExpiry').value || '',
        batchNo: $('#fBatch').value.trim(),
        service: ['Grooming', 'Penitipan', 'Konsultasi'].includes(cat),
        weighted: $('#fUnit').value === 'kg'
      };
      if (bulkName) item.bulkUnit = { unitName: bulkName, qtyPerBulk: bulkQty, bulkPrice };
      else delete item.bulkUnit;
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
    const firstHeaderLine = source.split('\n').find(line => {
      const cleaned = line.trim().replace(/^"+/, '').trim();
      return cleaned && !cleaned.startsWith('#');
    }) || '';
    let commas = 0, semicolons = 0, quoted = false;
    for (let i = 0; i < firstHeaderLine.length; i++) {
      const char = firstHeaderLine[i];
      if (char === '"' && quoted && firstHeaderLine[i + 1] === '"') { i++; continue; }
      if (char === '"') { quoted = !quoted; continue; }
      if (!quoted) {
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
  const PRODUCT_CSV_GUIDE = '# Kolom wajib: Nama Produk, Kategori, dan Harga Jual (SKU opsional, dibuat otomatis jika kosong). SKU duplikat dilewati saat impor.';
  const PRODUCT_XLSX_GUIDE = 'Kolom wajib bertanda (*): Nama Produk, Kategori, dan Harga Jual. SKU opsional (otomatis jika kosong). SKU duplikat dilewati saat impor.';
  const PRODUCT_CSV_HEADERS = ['Nama Produk', 'Kategori', 'SKU', 'Varian', 'HPP', 'Harga Jual', 'Stok', 'Satuan', 'Batas Minimum', 'Tanggal Kedaluwarsa', 'No Batch'];
  const PRODUCT_XLSX_HEADERS = ['Nama Produk *', 'Kategori *', 'SKU', 'Varian', 'HPP', 'Harga Jual *', 'Stok', 'Satuan', 'Batas Minimum', 'Tanggal Kedaluwarsa', 'No Batch'];
  async function exportStyledExcel({
    sheetName,
    title,
    subtitle,
    headers,
    rows,
    filename,
    minWidths = [],
    currencyCols = [],
    numberCols = [],
    centerCols = [],
    fallbackFilename,
    fallbackToast
  }) {
    const csvFallback = () => {
      const escClean = v => {
        const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
        return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [
        headers.map(escClean).join(';'),
        ...rows.map(r => r.map(escClean).join(';'))
      ];
      downloadFile(`\uFEFF${lines.join('\r\n')}`, fallbackFilename, 'text/csv;charset=utf-8');
      toast(fallbackToast || tr('Data diekspor ke CSV (mode offline)', 'Data exported to CSV (offline mode)'));
    };

    if (typeof window.ExcelJS !== 'object' && typeof window.ExcelJS !== 'function') {
      return csvFallback();
    }
    try {
      const wb = new window.ExcelJS.Workbook();
      const ws = wb.addWorksheet(sheetName, {
        views: [{ state: 'frozen', ySplit: 3 }]
      });
      const colCount = headers.length;
      const lastColLetter = ws.getColumn(colCount).letter;

      ws.mergeCells(`A1:${lastColLetter}1`);
      const titleCell = ws.getCell('A1');
      titleCell.value = title;
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      titleCell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 14 };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      ws.getRow(1).height = 32;

      ws.mergeCells(`A2:${lastColLetter}2`);
      const subCell = ws.getCell('A2');
      subCell.value = subtitle;
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      subCell.font = { color: { argb: 'FF475569' }, size: 10 };
      subCell.alignment = { vertical: 'middle', horizontal: 'left' };
      ws.getRow(2).height = 22;

      const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
      };

      const headerRow = ws.getRow(3);
      headerRow.values = headers;
      headerRow.height = 24;
      headerRow.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 10.5 };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = thinBorder;
      });

      ws.autoFilter = {
        from: 'A3',
        to: { row: Math.max(3, 3 + rows.length), column: colCount }
      };

      const colWidths = headers.map((h, i) => Math.max(minWidths[i] || 12, String(h).length + 4));
      const currencySet = new Set(currencyCols);
      const numberSet = new Set(numberCols);
      const centerSet = new Set(centerCols);

      rows.forEach((vals, idx) => {
        const row = ws.getRow(4 + idx);
        row.values = vals;
        row.height = 20;
        vals.forEach((v, cIdx) => {
          const colNum = cIdx + 1;
          const displayLen = currencySet.has(colNum)
            ? `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`.length + 4
            : String(v ?? '').length + 4;
          if (displayLen > colWidths[cIdx]) colWidths[cIdx] = Math.min(44, displayLen);
        });
        const zebraFill = idx % 2 === 1
          ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
          : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        row.eachCell((cell, colNumber) => {
          cell.fill = zebraFill;
          cell.font = { color: { argb: 'FF0F172A' }, size: 10 };
          cell.border = thinBorder;
          const isNumeric = currencySet.has(colNumber) || numberSet.has(colNumber);
          cell.alignment = {
            vertical: 'middle',
            horizontal: isNumeric ? 'right' : (centerSet.has(colNumber) ? 'center' : 'left')
          };
          if (currencySet.has(colNumber)) cell.numFmt = '"Rp "#,##0';
          else if (numberSet.has(colNumber)) cell.numFmt = '0';
        });
      });

      colWidths.forEach((w, i) => {
        ws.getColumn(i + 1).width = w;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (err) {
      console.error('Gagal ekspor Excel:', err);
      csvFallback();
      return false;
    }
  }

  $('#exportProductsBtn').onclick = async () => {
    const formatExpiryId = iso => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
      const [y, m, d] = iso.split('-');
      return `${d}/${m}/${y}`;
    };
    const rows = db.products.map(p => [
      p.name,
      p.category,
      p.sku,
      p.variant || '',
      Number(p.cost) || 0,
      Number(p.price) || 0,
      Number(p.stock) || 0,
      p.unit || 'pcs',
      Number(p.min) || 0,
      formatExpiryId(p.expiryDate),
      p.batchNo || ''
    ]);
    const ymd = getLocalYmd();
    const ok = await exportStyledExcel({
      sheetName: 'Katalog Produk',
      title: tr('Katalog Produk & Jasa', 'Product & Service Catalog'),
      subtitle: `${tr('Diekspor', 'Exported')}: ${formatLocalDateTime(new Date())}  •  ${tr('Total produk', 'Total products')}: ${rows.length}`,
      headers: PRODUCT_CSV_HEADERS,
      rows,
      filename: `pawpos-katalog-produk-${ymd}.xlsx`,
      minWidths: [24, 15, 13, 18, 15, 15, 10, 11, 15, 19, 13],
      currencyCols: [5, 6],
      numberCols: [7, 9],
      centerCols: [3, 8, 10],
      fallbackFilename: `pawpos-katalog-produk-${ymd}.csv`,
      fallbackToast: tr('Katalog produk diekspor ke CSV (mode offline)', 'Catalog exported to CSV (offline mode)')
    });
    if (ok) toast(tr('Katalog produk diekspor (.xlsx)', 'Product catalog exported (.xlsx)'));
  };
  function downloadCsvTemplateFallback() {
    downloadFile(`\uFEFF${csvCell(PRODUCT_CSV_GUIDE)}\r\n${PRODUCT_CSV_HEADERS.map(csvCell).join(';')}\r\n`, 'pawpos-template-produk.csv', 'text/csv;charset=utf-8');
    toast(tr('Template CSV diunduh (mode offline). Buka dan isi menggunakan Excel.', 'CSV template downloaded (offline mode). Open and fill using Excel.'));
  }
  $('#downloadProductTemplateBtn').onclick = async () => {
    if (typeof window.ExcelJS !== 'object' && typeof window.ExcelJS !== 'function') {
      return downloadCsvTemplateFallback();
    }
    try {
      const wb = new window.ExcelJS.Workbook();
      const ws = wb.addWorksheet('Produk', {
        views: [{ state: 'frozen', ySplit: 2 }]
      });
      const widths = [26, 16, 14, 18, 12, 16, 10, 12, 16, 22, 14];
      ws.columns = PRODUCT_XLSX_HEADERS.map((h, i) => ({ key: `c${i}`, width: widths[i] || 16 }));

      ws.mergeCells('A1:K1');
      const bannerCell = ws.getCell('A1');
      bannerCell.value = PRODUCT_XLSX_GUIDE;
      bannerCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      bannerCell.font = { color: { argb: 'FFFFFFFF' }, size: 10.5, bold: true };
      bannerCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      ws.getRow(1).height = 30;

      const headerRow = ws.getRow(2);
      headerRow.values = PRODUCT_XLSX_HEADERS;
      headerRow.height = 24;
      headerRow.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 10.5 };
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
        };
      });

      [5, 6, 7, 9].forEach(colNumber => {
        ws.getColumn(colNumber).numFmt = '0';
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pawpos-template-produk.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(tr('Template Excel (.xlsx) diunduh.', 'Excel template (.xlsx) downloaded.'));
    } catch (err) {
      console.error('Gagal membuat template Excel:', err);
      downloadCsvTemplateFallback();
    }
  };
  $('#importProductsBtn').onclick = () => $('#importProductsFile').click();

  function extractExcelCellText(val) {
    if (val == null) return '';
    if (val instanceof Date && !isNaN(val.getTime())) return val.toISOString().slice(0, 10);
    if (typeof val === 'object') {
      if (Array.isArray(val.richText)) return val.richText.map(r => r.text || '').join('');
      if (val.result !== undefined) return extractExcelCellText(val.result);
      if (val.text !== undefined) return String(val.text);
    }
    return String(val);
  }

  function importProductRows(rawRows) {
    const isCommentOrEmptyRow = row => {
      const joined = row.map(c => String(c || '').trim()).filter(Boolean).join(' ').replace(/^"+|"+$/g, '').trim();
      const low = joined.toLowerCase();
      return !joined || joined.startsWith('#') || low.startsWith('kolom wajib');
    };
    const rows = rawRows.filter(row => !isCommentOrEmptyRow(row));
    if (rows.length < 2) throw new Error('File belum berisi baris produk.');
    const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
      min: ['batasminimum', 'stokminimum', 'minimum', 'min'],
      expiryDate: ['tanggalkedaluwarsa', 'kedaluwarsa', 'expired', 'expirydate', 'exp'],
      batchNo: ['nobatch', 'batch', 'batchno', 'lot']
    };
    const columns = Object.fromEntries(Object.entries(aliases).map(([key, names]) => [
      key, headers.findIndex(header => names.includes(header))
    ]));
    const required = ['name', 'category', 'price'];
    const missing = required.filter(key => columns[key] < 0);
    if (missing.length) {
      throw new Error('Kolom wajib tidak ditemukan. Gunakan template Excel/CSV yang disediakan.');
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
      let sku = valueAt(row, 'sku');
      const price = readNumber(row, 'price', NaN);
      const cost = readNumber(row, 'cost', 0);
      const stock = readNumber(row, 'stock', 0);
      const min = readNumber(row, 'min', 5);
      const rawUnit = valueAt(row, 'unit').trim();
      const allowedUnits = getUnits();
      const unitValue = rawUnit ? allowedUnits.find(u => u.toLowerCase() === rawUnit.toLowerCase()) : (allowedUnits[0] || 'pcs');
      let reason = '';

      if (!name || !categoryValue) reason = 'Nama dan kategori wajib diisi.';
      else if (categoryValue.toLowerCase() === 'semua') reason = 'Kategori "Semua" tidak dapat digunakan.';
      else if (!Number.isFinite(price) || price <= 0) reason = 'Harga jual harus berupa angka lebih dari 0.';
      else if (!Number.isFinite(cost) || cost < 0) reason = 'HPP harus berupa angka 0 atau lebih.';
      else if (!Number.isFinite(stock) || stock < 0) reason = 'Stok harus berupa angka 0 atau lebih.';
      else if (!Number.isFinite(min) || min < 0) reason = 'Batas minimum harus berupa angka 0 atau lebih.';
      else if (!unitValue) reason = `Satuan harus salah satu dari: ${allowedUnits.join(', ')}.`;

      if (!reason && sku && knownSkus.has(sku.toLowerCase())) {
        duplicates++;
        skipped.push({ rowNumber, reason: `SKU "${sku}" sudah ada; baris dilewati.` });
        return;
      }
      if (reason) {
        skipped.push({ rowNumber, reason });
        return;
      }
      if (!sku) sku = generateNextSku(knownSkus);
      const skuKey = sku.toLowerCase();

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
        expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(valueAt(row, 'expiryDate')) ? valueAt(row, 'expiryDate') : '',
        batchNo: valueAt(row, 'batchNo'),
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
  }

  $('#importProductsFile').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (/\.json$/i.test(f.name)) {
        const text = await f.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error('File JSON harus berisi daftar produk.');
        db.products = parsed;
        save(); renderAll(); toast('Produk JSON diimpor');
        return;
      }
      if (/\.xlsx$/i.test(f.name)) {
        if (typeof window.ExcelJS !== 'object' && typeof window.ExcelJS !== 'function') {
          throw new Error(tr('Modul Excel belum siap (offline). Gunakan file .csv atau periksa koneksi internet.', 'Excel module is unavailable (offline). Use a .csv file or check your connection.'));
        }
        const buf = await f.arrayBuffer();
        const wb = new window.ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        const ws = wb.worksheets[0];
        if (!ws) throw new Error('Sheet Excel kosong.');
        const rawRows = [];
        ws.eachRow({ includeEmpty: false }, row => {
          const arr = [];
          for (let c = 1; c <= Math.max(row.cellCount, PRODUCT_CSV_HEADERS.length); c++) {
            arr.push(extractExcelCellText(row.getCell(c).value));
          }
          rawRows.push(arr);
        });
        importProductRows(rawRows);
        return;
      }
      if (/\.xls$/i.test(f.name)) {
        throw new Error(tr('Format .xls lama tidak didukung. Simpan sebagai .xlsx atau .csv.', 'Legacy .xls format is not supported. Save as .xlsx or .csv.'));
      }
      const text = await f.text();
      importProductRows(parseCsv(text));
    } catch (error) {
      toast(error.message || 'File impor tidak valid. Gunakan Excel/CSV template atau JSON produk.');
    } finally {
      e.target.value = '';
    }
  };

  // 4. MANAJEMEN STOK
  function renderInventory() {
    const goods = db.products.filter(p => p.active && !p.service);
    const low = goods.filter(p => p.stock <= p.min).length;
    const stockVal = goods.reduce((s, p) => s + (p.cost || p.price) * p.stock, 0);
    $('#stockMetrics').innerHTML = [
      [tr('Produk dikelola', 'Managed products'), goods.length, tr('Termasuk semua varian', 'Including all variants'), '', tr('Katalog', 'Catalog'), 'box', false],
      [tr('Nilai persediaan', 'Inventory value'), fmtShort(stockVal), tr('Berdasarkan HPP', 'Based on COGS'), 'is-green', tr('Aset', 'Asset'), 'wallet', false],
      [tr('Stok menipis', 'Low stock'), low, tr('Segera restock', 'Restock soon'), low > 0 ? 'is-warn' : '', tr('Peringatan', 'Alert'), 'alert', low > 0]
    ].map((m, i) => `
      <div class="metric${m[3] ? ` ${m[3]}` : ''}">
        <div class="metric-head">
          <div class="metric-label">${m[0]}</div>
          <span class="metric-pill${m[3] ? ` ${m[3]}` : ''}">${m[5] === 'wallet' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="14" r="1"/></svg>' : m[5] === 'alert' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L1.8 18.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/></svg>'}${m[4]}</span>
        </div>
        <div class="metric-val">${m[1]}</div>
        <div class="metric-foot ${i === 2 && low > 0 ? 'warn' : 'muted'}">${m[6] ? '<span class="metric-dot" aria-hidden="true"></span>' : ''}<span>${m[2]}</span></div>
      </div>
    `).join('');

    const moves = paginate('stock', db.stockMoves, '#stockPager', renderInventory);
    $('#stockRows').innerHTML = moves.map(m => {
      const prod = db.products.find(x => x.id === m.productId);
      const afterTxt = prod ? formatStockLabel(prod, m.after) : m.after;
      return `
      <tr>
        <td><div class="tbl-stack"><b>${fmtDate(m.date)}</b><small>${fmtTime(m.date)}</small></div></td>
        <td><b>${esc(m.name)}</b></td>
        <td>${esc(trStatus(m.type))}</td>
        <td><span class="tbl-delta-pill ${m.qty >= 0 ? 'is-in' : 'is-out'}">${m.qty > 0 ? '+' : ''}${m.qty}</span></td>
        <td>${afterTxt}</td>
        <td>${esc(m.note || '—')}</td>
        <td>${m.user ? `<span class="tbl-user-cell"><span class="tbl-avatar">${esc(m.user.charAt(0))}</span><span>${esc(m.user)}</span></span>` : '—'}</td>
      </tr>
    `;
    }).join('') || `<tr><td colspan="7" class="muted">${tr('Belum ada pergerakan stok', 'No stock movements yet')}</td></tr>`;

    $('#stockMobileList').innerHTML = moves.map(m => {
      const prod = db.products.find(x => x.id === m.productId);
      const afterTxt = prod ? formatStockLabel(prod, m.after) : `${m.after} ${tr('sisa', 'left')}`;
      return `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle ${m.qty >= 0 ? 'green' : ''}">↕</div>
          <div><b>${esc(m.name)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(trStatus(m.type))} · ${fmtTime(m.date)}</small></div>
        </div>
        <div class="m-card-right">
          <b style="color:${m.qty >= 0 ? 'var(--green)' : 'var(--red)'}">${m.qty > 0 ? '+' : ''}${m.qty}</b>
          <small style="display:block;color:var(--muted);font-size:10px">${afterTxt}</small>
        </div>
      </div>
    `;
    }).join('') || `<div class="muted">${tr('Belum ada pergerakan stok', 'No stock movements yet')}</div>`;

    const expiringItems = getExpiringProducts();
    if ($('#invExpiryBadge')) {
      const hasExpired = expiringItems.some(x => x.info.status === 'expired');
      $('#invExpiryBadge').className = `badge ${hasExpired ? 'red' : (expiringItems.length ? 'peach' : 'gray')}`;
      $('#invExpiryBadge').textContent = `${expiringItems.length} ${tr('produk', 'products')}`;
    }
    const expSlice = paginate('invExpiry', expiringItems, '#invExpiryPager', renderInventory);
    if ($('#invExpiryRows')) {
      $('#invExpiryRows').innerHTML = expSlice.map(({ p, info }) => `
        <tr>
          <td><b>${esc(p.name)}</b></td>
          <td>${p.batchNo ? `<span class="tbl-code-chip">${esc(p.batchNo)}</span>` : '—'}</td>
          <td>${formatStockLabel(p)}</td>
          <td>${esc(info.dateText)}</td>
          <td><span class="badge ${info.cls}">${esc(info.label)}</span></td>
        </tr>
      `).join('') || `<tr><td colspan="5" class="muted">${tr('Tidak ada produk mendekati kedaluwarsa', 'No expiring products')}</td></tr>`;
    }
    if ($('#invExpiryMobile')) {
      $('#invExpiryMobile').innerHTML = expSlice.map(({ p, info }) => `
        <div class="m-card">
          <div class="m-card-left">
            <div>
              <b>${esc(p.name)}</b>
              <small style="display:block;color:var(--muted);font-size:11px">${formatStockLabel(p)} · ${esc(info.dateText)}${p.batchNo ? ` · Batch ${esc(p.batchNo)}` : ''}</small>
            </div>
          </div>
          <div class="m-card-right"><span class="badge ${info.cls}">${esc(info.label)}</span></div>
        </div>
      `).join('') || `<div class="muted">${tr('Tidak ada produk mendekati kedaluwarsa', 'No expiring products')}</div>`;
    }
  }

  function openStockMove() {
    const goods = db.products.filter(p => p.active && !p.service);
    if (!goods.length) return toast('Tidak ada produk stok');
    modal(`
      <h2>Catat pergerakan stok</h2>
      <label class="field"><span>Produk</span><select id="smProd">${goods.map(p => `<option value="${p.id}">${esc(p.name)} (stok ${formatStockLabel(p)})</option>`).join('')}</select></label>
      <label class="field"><span>Jenis</span><select id="smType"><option>Barang masuk</option><option>Penyesuaian bertambah</option><option>Penyesuaian berkurang</option></select></label>
      <label class="field"><span>Jumlah</span><input id="smQty" type="number" min="0.001" step="any" placeholder="Contoh: 10"></label>
      <label class="field"><span>Catatan / pemasok</span><input id="smNote" placeholder="Contoh: Kiriman supplier"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="smSave">Simpan</button></div>
    `);
    $('#smSave').onclick = () => {
      const p = db.products.find(x => x.id === $('#smProd').value);
      const q = Number($('#smQty').value), type = $('#smType').value;
      if (!p || q <= 0) return toast('Masukkan jumlah valid');
      const delta = type === 'Penyesuaian berkurang' ? -q : q;
      if (p.stock + delta < 0) return toast('Stok tidak boleh minus');
      p.stock = +(Number(p.stock) + delta).toFixed(3);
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
      <label class="search-box opname-search">
        <span>⌕</span>
        <input id="opnameSearch" type="search" placeholder="${tr('Cari nama produk atau SKU...', 'Search product name or SKU...')}" autocomplete="off">
      </label>
      <div class="opname-list" id="opnameList">
        ${goods.map(p => `
          <div class="opname-row" data-op-search="${esc([p.name, p.sku].filter(Boolean).join(' ').toLowerCase())}">
            <div><b>${esc(p.name)}</b><small style="display:block;color:var(--muted)">${p.sku ? `${esc(p.sku)} · ` : ''}Sistem: ${formatStockLabel(p)}</small></div>
            <input type="number" min="0" step="any" data-op="${p.id}" value="${p.stock}">
          </div>
        `).join('')}
        <div class="opname-empty" id="opnameEmpty" ${goods.length ? 'hidden' : ''}>${tr('Produk tidak ditemukan', 'No products found')}</div>
      </div>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveOpBtn">Simpan opname</button></div>
    `);
    const searchInput = $('#opnameSearch');
    searchInput.value = '';
    searchInput.oninput = () => {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;
      $$('[data-op-search]').forEach(row => {
        const match = !q || row.dataset.opSearch.includes(q);
        row.hidden = !match;
        if (match) visible++;
      });
      $('#opnameEmpty').hidden = visible > 0;
    };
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
      [tr('Pelanggan aktif', 'Active customers'), db.customers.length, tr('Terdaftar di sistem', 'Registered in system'), 'is-green', tr('Member', 'Members'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'],
      [tr('Hewan terdaftar', 'Registered pets'), totalPets, tr('Kucing, anjing, kelinci, dll', 'Cats, dogs, rabbits, etc.'), '', tr('Hewan', 'Pets'), '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>'],
      [tr('Transaksi member', 'Member transactions'), db.transactions.filter(t => t.customerId).length, tr('Total kunjungan tercatat', 'Total recorded visits'), '', tr('Kunjungan', 'Visits'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6"/><path d="M9 12h6"/></svg>']
    ].map(m => `<div class="metric${m[3] ? ` ${m[3]}` : ''}"><div class="metric-head"><div class="metric-label">${m[0]}</div><span class="metric-pill${m[3] ? ` ${m[3]}` : ''}">${m[5]}${m[4]}</span></div><div class="metric-val">${m[1]}</div><div class="metric-foot muted"><span>${m[2]}</span></div></div>`).join('');
    $('#customerCountBadge').textContent = `${rows.length} ${tr('pelanggan', 'customers')}`;

    const custStats = cid => {
      const ts = db.transactions.filter(t => t.customerId === cid && t.status !== 'Dibatalkan');
      return { count: ts.length, sum: ts.reduce((s, t) => s + t.total, 0) };
    };

    const pagedRows = paginate('customers', rows, '#customerPager', renderCustomers, q);
    $('#customerRows').innerHTML = pagedRows.map(c => {
      const st = custStats(c.id);
      return `
        <tr>
          <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(c.name.charAt(0))}</span><b>${esc(c.name)}</b></span></td>
          <td>${esc(c.phone || '—')}</td>
          <td>${c.pets.map(p => `${esc(p.name)} · <span class="muted">${esc(p.breed || p.type)}</span>`).join('<br>') || '—'}</td>
          <td>${st.count} ${tr('kali', 'visits')}</td>
          <td><b>${fmt(st.sum)}</b></td>
          <td>${esc(c.notes || '—')}</td>
          <td>
            <div class="action-btns">
              <button class="mini-btn" data-edit-cust="${c.id}" type="button">${tr('btn_edit')}</button>
              <button class="mini-btn danger" data-del-cust="${c.id}" type="button">${tr('btn_delete')}</button>
            </div>
          </td>
        </tr>`;
    }).join('') || `<tr><td colspan="7" class="muted">${tr('Belum ada pelanggan', 'No customers yet')}</td></tr>`;

    $('#customerMobileList').innerHTML = pagedRows.map(c => {
      const st = custStats(c.id);
      const pet = c.pets[0];
      return `
        <div class="m-card">
          <div class="m-card-left">
            <div class="avatar-circle">${esc(c.name.charAt(0))}</div>
            <div>
              <b>${esc(c.name)}</b>
              <small style="display:block;color:var(--muted);font-size:11px">${pet ? `${esc(pet.name)} · ${esc(pet.breed || pet.type)}` : esc(c.phone)}</small>
              <small style="display:block;color:var(--green);font-size:11px;font-weight:600">${st.count} ${tr('kunjungan', 'visits')} · ${fmtShort(st.sum)}</small>
            </div>
          </div>
          <div class="m-card-right">
            <div class="m-action-wrap">
              <button class="mini-btn m-action-btn" data-m-menu="cust-${c.id}" type="button" aria-label="Aksi">⋮</button>
              <div class="m-action-menu" hidden>
                <button type="button" data-edit-cust="${c.id}">${tr('btn_edit')}</button>
                <button type="button" class="danger" data-del-cust="${c.id}">${tr('btn_delete')}</button>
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
    bindTitleCaseBlur('#cName', '#pPet', '#pBreed');
    $('#saveCustBtn').onclick = () => {
      const name = toTitleCase($('#cName').value);
      if (!name) return toast('Nama pelanggan wajib diisi');
      const item = {
        id: c.id || 'c' + Date.now(),
        name,
        phone: $('#cPhone').value.trim(),
        notes: $('#cNotes').value.trim(),
        pets: $('#pPet').value.trim() ? [{ name: toTitleCase($('#pPet').value), type: $('#pType').value, breed: toTitleCase($('#pBreed').value), age: $('#pAge').value.trim() }] : []
      };
      if (id) db.customers[db.customers.findIndex(x => x.id === id)] = item;
      else db.customers.push(item);
      save(); closeModal(); renderAll(); toast('Pelanggan disimpan');
    };
  }
  $('#addCustomerBtn').onclick = () => editCustomer();
  $('#customerSearch').oninput = renderCustomers;
  $('#exportCustomersBtn').onclick = async () => {
    const rows = db.customers.map(c => [
      c.name,
      c.phone || '',
      (c.pets || []).map(p => p.name).filter(Boolean).join(', '),
      c.notes || ''
    ]);
    const ymd = getLocalYmd();
    const ok = await exportStyledExcel({
      sheetName: 'Pelanggan',
      title: tr('Daftar Pelanggan & Hewan', 'Customers & Pets List'),
      subtitle: `${tr('Diekspor', 'Exported')}: ${formatLocalDateTime(new Date())}  •  ${tr('Total pelanggan', 'Total customers')}: ${rows.length}`,
      headers: ['Nama', 'HP', 'Hewan', 'Catatan'],
      rows,
      filename: `pawpos-data-pelanggan-${ymd}.xlsx`,
      minWidths: [24, 18, 22, 28],
      centerCols: [2],
      fallbackFilename: `pawpos-data-pelanggan-${ymd}.csv`,
      fallbackToast: tr('Data pelanggan diekspor ke CSV (mode offline)', 'Customers exported to CSV (offline mode)')
    });
    if (ok) toast(tr('Data pelanggan diekspor (.xlsx)', 'Customer data exported (.xlsx)'));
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
    const dayNames = getLang() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    $('#bookingWeekRange').textContent = `${fmtDate(weekDays[0])} – ${fmtDate(weekDays[6])}`;
    $('#bookingWeekStrip').innerHTML = weekDays.map(d => {
      const key = localDateKey(d);
      const count = db.bookings.filter(b => localDateKey(new Date(b.date)) === key && b.status !== 'Dibatalkan').length;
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
    const rows = db.bookings.filter(b => (!selectedBookingDay || localDateKey(new Date(b.date)) === selectedBookingDay) && (stat === 'all' || b.status === stat))
      .sort((a, b) => a.date.localeCompare(b.date));
    $('#bookingListTitle').textContent = selectedBookingDay ? `Booking ${formatLocalDateKey(selectedBookingDay)}` : tr('Semua jadwal layanan', 'All service schedules');

    const statusBadge = st => st === 'Selesai' ? '' : st === 'Sedang jalan' ? 'peach' : st === 'Terjadwal' ? 'blue' : 'red';

    const pagedRows = paginate('bookings', rows, '#bookingPager', renderBookings, `${selectedBookingDay}|${stat}`);
    $('#bookingRows').innerHTML = pagedRows.map(b => `
      <tr>
        <td><div class="tbl-stack"><b>${fmtTime(b.date)}</b><small>${fmtDate(b.date)}</small></div></td>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(b.customerName.charAt(0))}</span><b>${esc(b.customerName)}</b></span></td>
        <td>${esc(b.pet || '—')}</td>
        <td>${esc(b.service)}</td>
        <td>${esc(b.note || '—')}</td>
        <td><span class="badge ${statusBadge(b.status)}">${esc(trStatus(b.status))}</span></td>
        <td>
          <div class="action-btns">
            ${b.status !== 'Dibatalkan' ? `<button class="soft-btn" data-book-pos="${b.id}" type="button">${tr('nav_pos')}</button>` : ''}
            ${b.status === 'Terjadwal' ? `<button class="mini-btn" data-bst="${b.id}" data-val="Sedang jalan" type="button">${tr('Mulai', 'Start')}</button>` : ''}
            ${b.status === 'Sedang jalan' || b.status === 'Terjadwal' ? `<button class="mini-btn" data-bst="${b.id}" data-val="Selesai" type="button">${tr('Selesai', 'Done')}</button>` : ''}
            ${b.status !== 'Dibatalkan' && b.status !== 'Selesai' ? `<button class="mini-btn danger" data-bst="${b.id}" data-val="Dibatalkan" type="button">${tr('btn_cancel')}</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('') || `<tr><td colspan="7" class="muted">${tr('Belum ada jadwal booking', 'No bookings scheduled')}</td></tr>`;

    $('#bookingMobileList').innerHTML = pagedRows.map(b => `
      <div class="m-card">
        <div class="m-card-left">
          <div style="background:var(--line-soft);border-radius:10px;padding:8px 10px;font-weight:800;font-size:12px">${fmtTime(b.date)}</div>
          <div><b>${esc(b.customerName)} · ${esc(b.pet || '-')}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(b.service)}</small></div>
        </div>
        <div class="m-card-right">
          <span class="badge ${statusBadge(b.status)}">${esc(trStatus(b.status))}</span>
          ${b.status !== 'Dibatalkan' || b.status === 'Terjadwal' || b.status === 'Sedang jalan' ? `
            <div class="m-action-wrap">
              <button class="mini-btn m-action-btn" data-m-menu="book-${b.id}" type="button" aria-label="Aksi">⋮</button>
              <div class="m-action-menu" hidden>
                ${b.status !== 'Dibatalkan' ? `<button type="button" data-book-pos="${b.id}">${tr('nav_pos')}</button>` : ''}
                ${b.status === 'Terjadwal' ? `<button type="button" data-bst="${b.id}" data-val="Sedang jalan">${tr('Mulai', 'Start')}</button>` : ''}
                ${b.status === 'Sedang jalan' || b.status === 'Terjadwal' ? `<button type="button" data-bst="${b.id}" data-val="Selesai">${tr('Selesai', 'Done')}</button>` : ''}
                ${b.status !== 'Dibatalkan' && b.status !== 'Selesai' ? `<button type="button" class="danger" data-bst="${b.id}" data-val="Dibatalkan">${tr('btn_cancel')}</button>` : ''}
              </div>
            </div>` : ''}
        </div>
      </div>
    `).join('') || `<div class="muted">${tr('Belum ada booking', 'No bookings yet')}</div>`;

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
    bindTitleCaseBlur('#bPet');
    $('#saveBookBtn').onclick = () => {
      const dt = $('#bWhen').value, cust = db.customers.find(c => c.id === $('#bCust').value), srv = services.find(s => s.id === $('#bSrv').value);
      if (!dt) return toast('Pilih jadwal');
      db.bookings.unshift({
        id: 'BK-' + Date.now().toString().slice(-5),
        date: new Date(dt).toISOString(),
        customerId: cust?.id || '',
        customerName: cust?.name || 'Pelanggan umum',
        pet: toTitleCase($('#bPet').value),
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
      [tr('Total penjualan', 'Total sales'), fmt(sum), tr('Filter aktif', 'Active filter'), 'is-green', tr('Omzet', 'Revenue'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/></svg>'],
      [tr('Transaksi', 'Transactions'), rows.length, `${valid.length} ${tr('valid', 'valid')}`, '', tr('Struk', 'Receipts'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6"/><path d="M9 12h6"/></svg>'],
      [tr('Rata-rata belanja', 'Avg. basket'), fmt(avg), tr('Per transaksi', 'Per transaction'), '', tr('Rata-rata', 'Average'), '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="14" r="1"/></svg>']
    ].map(m => `<div class="metric${m[3] ? ` ${m[3]}` : ''}"><div class="metric-head"><div class="metric-label">${m[0]}</div><span class="metric-pill${m[3] ? ` ${m[3]}` : ''}">${m[5]}${m[4]}</span></div><div class="metric-val">${m[1]}</div><div class="metric-foot muted"><span>${m[2]}</span></div></div>`).join('');

    const badgeCls = s => s === 'Selesai' ? '' : s === 'Belum lunas' ? 'peach' : 'red';
    const pagedRows = paginate('transactions', rows, '#transactionPager', renderTransactions, `${q}|${day}|${pay}|${stat}`);
    $('#transactionRows').innerHTML = pagedRows.map(t => `
      <tr>
        <td><span class="tbl-code-chip">${esc(t.id)}</span></td>
        <td><div class="tbl-stack"><b>${fmtDate(t.date)}</b><small>${fmtTime(t.date)}</small></div></td>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(t.customerName.charAt(0))}</span><span>${esc(t.customerName)}</span></span></td>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc((t.cashier || 'A').charAt(0))}</span><span>${esc(t.cashier)}</span></span></td>
        <td>${esc(trStatus(t.payment))}</td>
        <td><b>${fmt(t.total)}</b></td>
        <td><span class="badge ${badgeCls(t.status)}">${esc(trStatus(t.status))}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-rec="${t.id}" type="button">${tr('Struk', 'Receipt')}</button>
            ${t.status !== 'Dibatalkan' && can('voidSale') ? `<button class="mini-btn danger" data-void="${t.id}" type="button">${tr('btn_cancel')}</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('') || `<tr><td colspan="8" class="muted">${tr('Tidak ada transaksi', 'No transactions found')}</td></tr>`;

    $('#transactionMobileList').innerHTML = pagedRows.map(t => `
      <div class="m-card">
        <div class="m-card-left">
          <div>
            <b>${esc(t.id)}</b>
            <small style="display:block;color:var(--muted);font-size:11px">${fmtTime(t.date)} · ${esc(t.customerName)}</small>
            <small style="display:block;color:var(--muted);font-size:11px">${esc(trStatus(t.payment))}</small>
          </div>
        </div>
        <div class="m-card-right">
          <div>
            <b>${fmt(t.total)}</b>
            <div style="margin-top:4px"><span class="badge ${badgeCls(t.status)}">${esc(trStatus(t.status))}</span></div>
          </div>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="txn-${t.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-rec="${t.id}">${tr('Struk', 'Receipt')}</button>
              ${t.status !== 'Dibatalkan' && can('voidSale') ? `<button type="button" class="danger" data-void="${t.id}">${tr('btn_cancel')}</button>` : ''}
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
            const restoreQty = Number(i.stockQty ?? (Number(i.qty) * (Number(i.unitFactor) || 1)));
            p.stock = +(Number(p.stock) + restoreQty).toFixed(i.weight || restoreQty % 1 !== 0 ? 3 : 2);
            db.stockMoves.unshift({
              id: 'sm-' + Date.now() + Math.random(),
              date: new Date().toISOString(),
              productId: p.id,
              name: p.name,
              sku: p.sku,
              type: 'Pembatalan',
              qty: +restoreQty.toFixed(i.weight || restoreQty % 1 !== 0 ? 3 : 2),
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
  function formatLocalDateTime(val) {
    const d = val instanceof Date ? val : new Date(val);
    if (isNaN(d.getTime())) return String(val || '');
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }
  function getLocalYmd(d = new Date()) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  function downloadTransactionsCsvFallback(txns) {
    const headers = ['ID', 'Tanggal', 'Pelanggan', 'Pembayaran', 'Total', 'Status'];
    const escClean = v => {
      const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.join(';'),
      ...txns.map(t => [
        escClean(t.id),
        escClean(formatLocalDateTime(t.date)),
        escClean(t.customerName || 'Pelanggan umum'),
        escClean(t.payment),
        Number(t.total) || 0,
        escClean(t.status)
      ].join(';'))
    ];
    downloadFile(`\uFEFF${lines.join('\r\n')}`, `pawpos-riwayat-transaksi-${getLocalYmd()}.csv`, 'text/csv;charset=utf-8');
    toast(tr('Riwayat diekspor ke CSV (mode offline)', 'History exported to CSV (offline mode)'));
  }
  $('#exportBtn').onclick = async () => {
    const txns = [...db.transactions];
    if (typeof window.ExcelJS !== 'object' && typeof window.ExcelJS !== 'function') {
      return downloadTransactionsCsvFallback(txns);
    }
    try {
      const wb = new window.ExcelJS.Workbook();
      const ws = wb.addWorksheet('Riwayat Transaksi', {
        views: [{ state: 'frozen', ySplit: 3 }]
      });

      ws.mergeCells('A1:F1');
      const titleCell = ws.getCell('A1');
      titleCell.value = tr('Riwayat Transaksi', 'Transaction History');
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      titleCell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 14 };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      ws.getRow(1).height = 32;

      ws.mergeCells('A2:F2');
      const subCell = ws.getCell('A2');
      subCell.value = `${tr('Diekspor', 'Exported')}: ${formatLocalDateTime(new Date())}  •  ${tr('Total transaksi', 'Total transactions')}: ${txns.length}`;
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      subCell.font = { color: { argb: 'FF475569' }, size: 10 };
      subCell.alignment = { vertical: 'middle', horizontal: 'left' };
      ws.getRow(2).height = 22;

      const headers = ['ID', 'Tanggal', 'Pelanggan', 'Pembayaran', 'Total', 'Status'];
      const headerRow = ws.getRow(3);
      headerRow.values = headers;
      headerRow.height = 24;
      const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
      };
      headerRow.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 10.5 };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = thinBorder;
      });

      ws.autoFilter = {
        from: 'A3',
        to: { row: Math.max(3, 3 + txns.length), column: 6 }
      };

      const colWidths = [14, 19, 20, 14, 18, 14];
      const trackWidth = (colIdx, val) => {
        const len = String(val ?? '').length + 4;
        if (len > colWidths[colIdx]) colWidths[colIdx] = Math.min(42, len);
      };

      txns.forEach((t, idx) => {
        const rowNum = 4 + idx;
        const row = ws.getRow(rowNum);
        const dateStr = formatLocalDateTime(t.date);
        const custStr = t.customerName || 'Pelanggan umum';
        const totalNum = Number(t.total) || 0;
        const vals = [t.id, dateStr, custStr, t.payment, totalNum, t.status];
        row.values = vals;
        row.height = 20;
        vals.forEach((v, cIdx) => trackWidth(cIdx, cIdx === 4 ? `Rp ${totalNum.toLocaleString('id-ID')}` : v));

        const zebraFill = idx % 2 === 1
          ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
          : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        row.eachCell((cell, colNumber) => {
          cell.fill = zebraFill;
          cell.font = { color: { argb: 'FF0F172A' }, size: 10 };
          cell.border = thinBorder;
          cell.alignment = {
            vertical: 'middle',
            horizontal: colNumber === 5 ? 'right' : (colNumber === 1 || colNumber === 2 || colNumber === 4 || colNumber === 6 ? 'center' : 'left')
          };
          if (colNumber === 5) cell.numFmt = '"Rp "#,##0';
        });
      });

      const totalRowNum = 4 + txns.length;
      ws.mergeCells(`A${totalRowNum}:D${totalRowNum}`);
      const totalLabelCell = ws.getCell(`A${totalRowNum}`);
      totalLabelCell.value = tr('Total Keseluruhan', 'Grand Total');
      totalLabelCell.alignment = { vertical: 'middle', horizontal: 'right' };

      const sumTotal = txns.reduce((s, t) => s + (Number(t.total) || 0), 0);
      const totalValCell = ws.getCell(`E${totalRowNum}`);
      totalValCell.value = txns.length
        ? { formula: `SUM(E4:E${3 + txns.length})`, result: sumTotal }
        : 0;
      totalValCell.numFmt = '"Rp "#,##0';
      totalValCell.alignment = { vertical: 'middle', horizontal: 'right' };
      trackWidth(4, `Rp ${sumTotal.toLocaleString('id-ID')}`);

      const totalRow = ws.getRow(totalRowNum);
      totalRow.height = 23;
      for (let c = 1; c <= 6; c++) {
        const cell = totalRow.getCell(c);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        cell.font = { color: { argb: 'FF0F172A' }, bold: true, size: 10.5 };
        cell.border = thinBorder;
      }

      colWidths.forEach((w, i) => {
        ws.getColumn(i + 1).width = w;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pawpos-riwayat-transaksi-${getLocalYmd()}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(tr('Riwayat transaksi diekspor (.xlsx)', 'Transaction history exported (.xlsx)'));
    } catch (err) {
      console.error('Gagal ekspor Excel transaksi:', err);
      downloadTransactionsCsvFallback(txns);
    }
  };

  // 8. KEUANGAN TOKO
  function renderFinance() {
    $('#finOpenBillPanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'openbill') ? '' : 'none';
    $('#finDebtPanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'debt') ? '' : 'none';
    $('#finExpensePanel').style.display = (activeFinanceTab === 'all' || activeFinanceTab === 'expense') ? '' : 'none';

    $('#openBillCountBadge').textContent = `${db.openBills.length} bill`;
    const pagedObs = paginate('openBills', db.openBills, '#openBillPager', renderFinance);
    $('#openBillRows').innerHTML = pagedObs.map(ob => `
      <tr>
        <td>${fmtTime(ob.createdAt)}</td>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(ob.customerName.charAt(0))}</span><b>${esc(ob.customerName)}</b></span></td>
        <td>${ob.items.length} item</td>
        <td><b>${fmt(ob.total)}</b></td>
        <td>
          <button class="soft-btn" data-resume-ob="${ob.id}" type="button">${tr('Lanjut', 'Resume')}</button>
          <button class="mini-btn danger" data-del-ob="${ob.id}" type="button">×</button>
        </td>
      </tr>
    `).join('') || `<tr><td colspan="5" class="muted">${tr('Tidak ada open bill', 'No open bills')}</td></tr>`;

    $('#openBillMobile').innerHTML = pagedObs.map(ob => `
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
              <button type="button" data-resume-ob="${ob.id}">${tr('Lanjut', 'Resume')}</button>
              <button type="button" class="danger" data-del-ob="${ob.id}">${tr('btn_delete')}</button>
            </div>
          </div>
        </div>
      </div>
    `).join('') || `<div class="muted">${tr('Tidak ada open bill', 'No open bills')}</div>`;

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
      toast(tr('Open bill dimuat ke kasir', 'Open bill loaded to cashier'));
    });
    $$('[data-del-ob]').forEach(b => b.onclick = () => {
      db.openBills = db.openBills.filter(x => x.id !== b.dataset.delOb);
      save(); renderFinance(); toast(tr('Open bill dihapus', 'Open bill deleted'));
    });

    const activeDebts = db.debts.filter(d => d.remaining > 0);
    const totalDebt = activeDebts.reduce((s, d) => s + d.remaining, 0);
    $('#totalDebtBadge').textContent = tr('Total piutang ', 'Total receivables ') + fmt(totalDebt);

    const pagedDebts = paginate('debts', activeDebts, '#debtPager', renderFinance);
    $('#debtRows').innerHTML = pagedDebts.map(d => `
      <tr>
        <td><span class="tbl-user-cell"><span class="tbl-avatar">${esc(d.customerName.charAt(0))}</span><b>${esc(d.customerName)}</b></span></td>
        <td><span class="tbl-code-chip">${esc(d.txnId)}</span></td>
        <td>${fmt(d.totalBill)}</td>
        <td><b style="color:var(--peach-ink)">${fmt(d.remaining)}</b></td>
        <td><button class="soft-btn" data-pay-debt="${d.id}" type="button">${tr('Bayar', 'Pay')}</button></td>
      </tr>
    `).join('') || `<tr><td colspan="5" class="muted">${tr('Tidak ada piutang aktif', 'No active receivables')}</td></tr>`;

    $('#debtMobile').innerHTML = pagedDebts.map(d => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle">${esc(d.customerName.charAt(0))}</div>
          <div><b>${esc(d.customerName)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(d.txnId)} · ${tr('Tagihan', 'Bill')} ${fmtShort(d.totalBill)}</small></div>
        </div>
        <div class="m-card-right">
          <b>${fmtShort(d.remaining)}</b>
          <div><button class="mini-btn" data-pay-debt="${d.id}" type="button" style="margin-top:4px">${tr('Bayar ›', 'Pay ›')}</button></div>
        </div>
      </div>
    `).join('') || `<div class="muted">${tr('Tidak ada piutang aktif', 'No active receivables')}</div>`;

    $$('[data-pay-debt]').forEach(b => b.onclick = () => {
      const d = db.debts.find(x => x.id === b.dataset.payDebt);
      if (!d) return;
      modal(`
        <h2>${tr('Catat pembayaran hutang', 'Record debt payment')}</h2>
        <p class="muted" style="font-size:12px">${esc(d.customerName)} · ${tr('Sisa tagihan', 'Remaining balance')} <b>${fmt(d.remaining)}</b></p>
        <label class="field"><span>${tr('Nominal bayar (Rp)', 'Payment amount (Rp)')}</span><input id="debtPayIn" type="number" min="1" max="${d.remaining}" value="${d.remaining}"></label>
        <div class="modal-actions"><button class="outline-btn" data-close>${tr('btn_cancel')}</button><button class="primary-btn" id="saveDebtPay">${tr('Simpan pembayaran', 'Save payment')}</button></div>
      `);
      $('#saveDebtPay').onclick = () => {
        const amt = Number($('#debtPayIn').value);
        if (amt <= 0 || amt > d.remaining) return toast(tr('Nominal tidak valid', 'Invalid amount'));
        d.paid += amt;
        d.remaining -= amt;
        d.payments.push({ date: new Date().toISOString(), amount: amt });
        if (d.remaining === 0) {
          const txn = db.transactions.find(t => t.id === d.txnId);
          if (txn) txn.status = 'Selesai';
        }
        save(); closeModal(); renderAll(); toast(tr('Pembayaran hutang dicatat', 'Debt payment recorded'));
      };
    });

    const totalExp = db.expenses.reduce((s, e) => s + e.amount, 0);
    $('#totalExpenseText').textContent = fmt(totalExp);
    const pagedExps = paginate('expenses', db.expenses, '#expensePager', renderFinance);
    $('#expenseRows').innerHTML = pagedExps.map(e => `
      <tr>
        <td>${fmtDate(e.date)}</td>
        <td><div class="tbl-stack"><b>${esc(e.title)}</b>${e.note ? `<small>${esc(e.note)}</small>` : ''}</div></td>
        <td><span class="badge peach">${esc(e.category)}</span></td>
        <td><b>${fmt(e.amount)}</b></td>
        <td>${e.user ? `<span class="tbl-user-cell"><span class="tbl-avatar">${esc(e.user.charAt(0))}</span><span>${esc(e.user)}</span></span>` : '—'}</td>
        <td><button class="mini-btn danger" data-del-exp="${e.id}" type="button">${tr('btn_delete')}</button></td>
      </tr>
    `).join('') || `<tr><td colspan="6" class="muted">${tr('Belum ada pengeluaran', 'No expenses yet')}</td></tr>`;

    $('#expenseMobile').innerHTML = pagedExps.map(e => `
      <div class="m-card">
        <div class="m-card-left">
          <div><b>${esc(e.title)}</b><small style="display:block;color:var(--muted);font-size:11px">${fmtDate(e.date)} · ${esc(e.category)}</small></div>
        </div>
        <div class="m-card-right">
          <b>${fmt(e.amount)}</b>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="exp-${e.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" class="danger" data-del-exp="${e.id}">${tr('btn_delete')}</button>
            </div>
          </div>
        </div>
      </div>
    `).join('') || `<div class="muted">${tr('Belum ada pengeluaran', 'No expenses yet')}</div>`;

    $$('[data-del-exp]').forEach(b => b.onclick = () => {
      db.expenses = db.expenses.filter(x => x.id !== b.dataset.delExp);
      save(); renderAll(); toast(tr('Pengeluaran dihapus', 'Expense deleted'));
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
        <label class="field"><span>Nominal (Rp)</span><div class="rp-input-wrap"><span class="rp-prefix" aria-hidden="true">Rp</span><input id="exAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="0"></div></label>
      </div>
      <label class="field"><span>Catatan</span><input id="exNote" placeholder="Opsional"></label>
      <div class="modal-actions"><button class="outline-btn" data-close>Batal</button><button class="primary-btn" id="saveExBtn">Simpan</button></div>
    `);
    const exAmtInput = $('#exAmt');
    exAmtInput.addEventListener('input', () => {
      exAmtInput.value = formatRupiahInput(exAmtInput.value);
    });
    $('#saveExBtn').onclick = () => {
      const title = $('#exTitle').value.trim(), amount = parseRupiahInput(exAmtInput.value);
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
      [tr('Penjualan bersih', 'Net sales'), fmt(rev), `${txns.length} ${tr('transaksi', 'transactions')}`, '', 'is-green', tr('Omzet', 'Revenue'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/></svg>', false],
      [tr('HPP / modal', 'COGS / cost'), fmt(hpp), `${rev ? Math.round(hpp / rev * 100) : 0}% ${tr('dari omzet', 'of revenue')}`, 'muted', '', tr('Modal', 'Cost'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/></svg>', false],
      [tr('Laba kotor', 'Gross profit'), fmt(gross), `Margin ${margin}%`, '', gross >= 0 ? 'is-green' : 'is-warn', tr('Margin', 'Margin'), '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="14" r="1"/></svg>', false],
      [tr('Pengeluaran', 'Expenses'), fmt(exp), tr('Biaya operasional', 'Operational costs'), 'warn', exp > 0 ? 'is-warn' : '', tr('Biaya', 'Expense'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L1.8 18.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>', exp > 0]
    ].map(m => `<div class="metric${m[4] ? ` ${m[4]}` : ''}"><div class="metric-head"><div class="metric-label">${m[0]}</div><span class="metric-pill${m[4] ? ` ${m[4]}` : ''}">${m[6]}${m[5]}</span></div><div class="metric-val">${m[1]}</div><div class="metric-foot ${m[3]}">${m[7] ? '<span class="metric-dot" aria-hidden="true"></span>' : ''}<span>${m[2]}</span></div></div>`).join('');

    const maxFlow = Math.max(rev, hpp, exp, Math.abs(net), 1);
    const flows = [
      [tr('Penjualan', 'Sales'), rev, ''],
      [tr('HPP', 'COGS'), hpp, 'sage'],
      [tr('Pengeluaran', 'Expenses'), exp, 'peach'],
      [tr('Laba bersih', 'Net profit'), Math.max(0, net), 'mid']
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
          <span>${esc(trStatus(m))}</span>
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
    const pagedReportProds = paginate('reportProducts', Object.entries(prodMap).sort((a, b) => b[1].rev - a[1].rev), '#reportProductPager', renderReports, $('#reportPeriod')?.value || '');
    $('#reportProductRows').innerHTML = pagedReportProds.map(([name, d]) => `
      <tr>
        <td><b>${esc(name)}</b></td>
        <td>${Number.isInteger(d.qty) ? d.qty : +d.qty.toFixed(3)}</td>
        <td>${fmt(d.rev)}</td>
        <td><b>${fmt(d.gross)}</b></td>
        <td>${rev ? Math.round(d.rev / rev * 100) : 0}%</td>
      </tr>
    `).join('') || `<tr><td colspan="5" class="muted">${tr('Belum ada data penjualan', 'No sales data yet')}</td></tr>`;
  }
  $('#reportPeriod').onchange = renderReports;

  // 10. TIM & HAK AKSES
  function renderUsers() {
    const activeCount = db.users.filter(u => u.active).length;
    $('#activeUsersBadge').textContent = `${activeCount} ${tr('aktif', 'active')}`;

    const pagedUsers = paginate('users', db.users, '#userPager', renderUsers);
    $('#userRows').innerHTML = pagedUsers.map(u => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:9px">
            <div class="avatar-circle ${u.role === 'Admin' ? '' : 'green'}" style="width:30px;height:30px;font-size:11px">${esc(u.name.charAt(0).toUpperCase())}</div>
            <div><b>${esc(u.name)}</b><small style="display:block;color:var(--muted);font-size:10px">@${esc(u.username)}</small></div>
          </div>
        </td>
        <td>${esc(trStatus(u.role))}</td>
        <td><span class="badge ${u.active ? '' : 'gray'}">${u.active ? trStatus('Aktif') : trStatus('Nonaktif')}</span></td>
        <td>
          <div class="action-btns">
            <button class="mini-btn" data-edit-u="${u.id}" type="button">${tr('btn_edit')}</button>
            ${currentUser?.role === 'Admin' && u.role === 'Kasir' ? `<button class="mini-btn" data-reset-pw="${u.id}" type="button">${tr('Reset Password', 'Reset Password')}</button>` : ''}
            <button class="mini-btn" data-tog-u="${u.id}" ${u.id === currentUser?.id ? 'disabled' : ''} type="button">${u.active ? tr('Nonaktif', 'Deactivate') : tr('Aktifkan', 'Activate')}</button>
            ${u.id !== currentUser?.id ? `<button class="mini-btn danger" data-del-u="${u.id}" type="button">${tr('btn_delete')}</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');

    $('#userMobileList').innerHTML = pagedUsers.map(u => `
      <div class="m-card">
        <div class="m-card-left">
          <div class="avatar-circle ${u.role === 'Admin' ? '' : 'green'}">${esc(u.name.charAt(0).toUpperCase())}</div>
          <div><b>${esc(u.name)}</b><small style="display:block;color:var(--muted);font-size:11px">${esc(trStatus(u.role))}</small></div>
        </div>
        <div class="m-card-right">
          <span class="badge ${u.active ? '' : 'gray'}">${u.active ? trStatus('Aktif') : trStatus('Nonaktif')}</span>
          <div class="m-action-wrap">
            <button class="mini-btn m-action-btn" data-m-menu="usr-${u.id}" type="button" aria-label="Aksi">⋮</button>
            <div class="m-action-menu" hidden>
              <button type="button" data-edit-u="${u.id}">${tr('btn_edit')}</button>
              ${currentUser?.role === 'Admin' && u.role === 'Kasir' ? `<button type="button" data-reset-pw="${u.id}">${tr('Reset Password', 'Reset Password')}</button>` : ''}
              <button type="button" data-tog-u="${u.id}" ${u.id === currentUser?.id ? 'disabled' : ''}>${u.active ? tr('Nonaktif', 'Deactivate') : tr('Aktifkan', 'Activate')}</button>
              ${u.id !== currentUser?.id ? `<button type="button" class="danger" data-del-u="${u.id}">${tr('btn_delete')}</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `).join('');

    $$('[data-edit-u]').forEach(b => b.onclick = () => editUser(b.dataset.editU));
    $$('[data-reset-pw]').forEach(b => b.onclick = () => resetCashierPassword(b.dataset.resetPw));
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

  function resetCashierPassword(id) {
    if (currentUser?.role !== 'Admin') {
      return toast(tr('Hanya Admin yang dapat mereset password kasir', 'Only Admin can reset cashier passwords'), 'error');
    }
    const u = db.users.find(x => x.id === id);
    if (!u || u.role !== 'Kasir') return;
    modal(`
      <h2>${tr('Reset Password Kasir', 'Reset Cashier Password')}</h2>
      <div class="recovery-note-box">
        <div><b>${tr('Nama', 'Name')}:</b> ${esc(u.name)}</div>
        <div><b>Username:</b> @${esc(u.username)}</div>
      </div>
      <form id="resetCashierPwForm">
        <label class="field">
          <span>${tr('Password baru (min. 6 karakter)', 'New password (min. 6 chars)')}</span>
          <input id="resetCashierPass" type="password" autocomplete="new-password" minlength="6" placeholder="${tr('Masukkan password baru', 'Enter new password')}" required>
        </label>
        <div class="login-error" id="resetCashierErr"></div>
        <div class="modal-actions">
          <button class="outline-btn" data-close type="button">${tr('btn_cancel')}</button>
          <button class="primary-btn" id="confirmResetCashierBtn" type="submit">${tr('Simpan password baru', 'Save new password')}</button>
        </div>
      </form>
    `);
    $('#resetCashierPass').focus();
    $('#resetCashierPwForm').onsubmit = async e => {
      e.preventDefault();
      if (currentUser?.role !== 'Admin') {
        return toast(tr('Hanya Admin yang dapat mereset password kasir', 'Only Admin can reset cashier passwords'), 'error');
      }
      const newPass = $('#resetCashierPass').value;
      if (newPass.length < 6) {
        $('#resetCashierErr').textContent = tr('Password baru minimal 6 karakter.', 'New password must be at least 6 characters.');
        return;
      }
      u.passwordHash = await sha256Hex(newPass);
      delete u.password;
      save();
      closeModal();
      renderUsers();
      toast(tr(`Password ${u.name} (@${u.username}) berhasil direset`, `Password for ${u.name} (@${u.username}) has been reset`));
    };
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
    bindTitleCaseBlur('#uName');
    $('#saveUBtn').onclick = () => {
      const name = toTitleCase($('#uName').value), username = $('#uUser').value.trim(), pass = $('#uPass').value, role = $('#uRole').value;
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
        <h3>${tr('Profil toko', 'Store profile')}</h3>
        <p class="panel-sub">${tr('Informasi ini akan tampil pada struk pelanggan dan header aplikasi', 'This info appears on customer receipts and the app header')}</p>
        <div class="settings-card">
          <div class="settings-card-head">
            <span class="settings-card-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </span>
            <div>
              <b>${tr('Identitas toko', 'Store identity')}</b>
              <small>${tr('Nama, telepon, dan alamat utama toko', 'Store name, phone, and main address')}</small>
            </div>
          </div>
          <div class="form-grid">
            <label class="field"><span>${tr('Nama toko', 'Store name')}</span><input id="setStoreName" value="${esc(s.name)}"></label>
            <label class="field"><span>${tr('Nomor telepon', 'Phone number')}</span><input id="setStorePhone" value="${esc(s.phone)}"></label>
          </div>
          <label class="field" style="margin-bottom:0"><span>${tr('Alamat toko', 'Store address')}</span><textarea id="setStoreAddr" rows="2">${esc(s.address)}</textarea></label>
        </div>
        <div class="settings-info-banner">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          <span>${tr(
            'Pengaturan Warna Aksen kini berada di tab <button type="button" class="settings-info-link" data-jump-tab="appearance">Tampilan aplikasi</button>, dan Pratinjau Struk berada di tab <button type="button" class="settings-info-link" data-jump-tab="receipt">Struk &amp; printer</button>',
            'Accent Color settings are now in <button type="button" class="settings-info-link" data-jump-tab="appearance">App appearance</button>, and Receipt Preview is in <button type="button" class="settings-info-link" data-jump-tab="receipt">Receipt &amp; printer</button>'
          )}</span>
        </div>
        <div class="settings-actions">
          <button class="outline-btn" id="cancelSetProfile" type="button">${tr('Batal', 'Cancel')}</button>
          <button class="primary-btn" id="saveSetProfile" type="button">${tr('Simpan perubahan', 'Save changes')}</button>
        </div>
      `;
      $$('[data-jump-tab]', body).forEach(btn => btn.onclick = () => {
        activeSettingsTab = btn.dataset.jumpTab;
        renderSettings();
      });
      $('#cancelSetProfile').onclick = () => {
        renderSettings();
      };
      bindTitleCaseBlur('#setStoreName', '#setStoreAddr');
      $('#saveSetProfile').onclick = () => {
        s.name = toTitleCase($('#setStoreName').value) || 'Paw POS';
        s.phone = $('#setStorePhone').value.trim();
        s.address = toTitleCase($('#setStoreAddr').value);
        save(); applyBrand(); renderSettings(); toast(tr('Profil toko disimpan', 'Store profile saved'));
      };
    } else if (activeSettingsTab === 'receipt') {
      const pCfg = s.printer || (s.printer = { mode: 'browser', baudRate: 9600, autoPrint: false, autoCut: true, openDrawerAuto: false, drawerPin: 2, deviceName: '' });
      const st = thermalPrinter.getStatus();
      const typeLabel = st.type === 'bluetooth' ? 'Bluetooth' : st.type === 'serial' ? tr('Kabel Serial/COM', 'Serial/COM Cable') : st.type === 'usb' ? tr('Kabel USB', 'USB Cable') : '';
      const is80 = s.paperSize === '80mm';
      const drawerPin = Number(pCfg.drawerPin) === 5 ? 5 : 2;
      body.innerHTML = `
        <h3>${tr('Printer & Struk', 'Printer & Receipt')}</h3>
        <p class="panel-sub">${tr('Hubungkan printer thermal via Bluetooth atau Kabel, atur lebar kertas, dan laci kasir', 'Connect thermal printer via Bluetooth or Cable, set paper width, and cash drawer')}</p>
        <div class="printer-stack">
          <div class="printer-section">
            <div class="printer-summary-box">
              <div>
                <div style="font-size:12px;color:var(--muted)">${tr('Printer struk', 'Receipt printer')}</div>
                <div style="font-size:14px;font-weight:600;margin-top:2px">
                  ${st.connected
                    ? `${esc(st.name)} <span class="badge" style="margin-left:6px">${esc(typeLabel)}</span>`
                    : `<span class="muted">${tr('Belum dipilih', 'Not selected')}</span>${pCfg.deviceName ? ` <small class="muted" style="font-weight:400">(${tr('Terakhir', 'Last')}: ${esc(pCfg.deviceName)})</small>` : ''}`}
                </div>
              </div>
              ${st.connected ? `<button class="outline-btn" id="btnDisconnectPrinter" type="button" style="height:34px;font-size:12px">${tr('Putuskan', 'Disconnect')}</button>` : ''}
            </div>
            <div class="printer-btn-row">
              <button class="outline-btn" id="btnFindPrinter" type="button">${tr('🖨️ Cari printer', '🖨️ Find printer')}</button>
              <button class="outline-btn" id="btnTestPrint" type="button" ${st.connected ? '' : 'disabled'}>${tr('✓ Tes cetak', '✓ Test print')}</button>
            </div>
            <p class="printer-section-sub" style="margin:10px 0 0">
              ${tr('Printer USB: pasang driver di Windows terlebih dahulu atau pilih USB/Serial. Printer Bluetooth: hubungkan via Bluetooth atau pilih port COM-nya di sini.', 'USB Printer: install the Windows driver first or select USB/Serial. Bluetooth Printer: connect via Bluetooth or select its COM port here.')}
            </p>
          </div>

          <div class="printer-section">
            <div class="printer-section-title">${tr('Ukuran kertas', 'Paper size')}</div>
            <p class="printer-section-sub">${tr('Sesuaikan dengan kertas yang digunakan printer Anda. Pilihan yang salah dapat memotong struk atau menyisakan ruang kosong.', 'Match your printer paper width. A wrong choice may crop receipts or leave blank space.')}</p>
            <div class="printer-choice-grid">
              <button type="button" class="printer-choice-card ${!is80 ? 'active' : ''}" data-paper-pick="58mm">
                <div>
                  <b>58 mm</b>
                  <small>${tr('32 karakter per baris', '32 chars per line')}</small>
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
            <label class="toggle-row" style="border:0;padding:12px 0 0;margin:12px 0 0;border-top:1px solid var(--line)">
              <div>
                <div style="font-weight:700;font-size:14px">Suara notifikasi transaksi berhasil</div>
                <div class="muted" style="font-size:12px;margin-top:2px">Putar nada chime singkat saat pembayaran berhasil diselesaikan.</div>
              </div>
              <label class="switch"><input type="checkbox" id="setSoundOnSale" ${s.soundOnSale !== false ? 'checked' : ''}><span class="slider"></span></label>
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
            <div class="receipt-preview" style="margin-bottom:12px">
              <b>${tr('Pratinjau struk', 'Receipt preview')}</b>
              <div style="margin-top:6px;font-weight:700">${esc((s.name || 'PAW POS').toUpperCase())}</div>
              ${(s.address || s.phone) ? `<div class="muted" style="font-size:11px">${esc([s.address, s.phone].filter(Boolean).join(' · '))}</div>` : ''}
              <div class="muted" style="white-space:pre-line;margin-top:4px">${esc(s.receiptFooter)}</div>
            </div>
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
      $('#setSoundOnSale').onchange = () => {
        s.soundOnSale = $('#setSoundOnSale').checked;
        save();
        if (s.soundOnSale) playSuccessSound();
      };
      $('#setOpenDrawerAuto').onchange = () => { pCfg.openDrawerAuto = $('#setOpenDrawerAuto').checked; save(); };
      $('#setAutoCut').onchange = () => { pCfg.autoCut = $('#setAutoCut').checked; save(); };
      $('#saveSetRec').onclick = () => {
        s.receiptFooter = $('#setFooter').value;
        save(); renderSettings(); toast('Catatan struk disimpan');
      };
    } else if (activeSettingsTab === 'payments') {
      body.innerHTML = `
        <h3>${tr('set_tab_payments')}</h3>
        <p class="panel-sub">${tr('Aktifkan metode pembayaran yang tersedia di Kasir', 'Enable payment methods available in Cashier')}</p>
        ${['Tunai', 'QRIS', 'Transfer', 'Hutang'].map(m => `
          <label class="toggle-row">
            <span>${trStatus(m)}</span>
            <label class="switch"><input type="checkbox" data-pm-set="${m}" ${s.paymentMethods?.[m] !== false ? 'checked' : ''}><span class="slider"></span></label>
          </label>
        `).join('')}
      `;
      $$('[data-pm-set]').forEach(cb => cb.onchange = () => {
        s.paymentMethods[cb.dataset.pmSet] = cb.checked;
        save(); toast(tr('Metode pembayaran diperbarui', 'Payment methods updated'));
      });
    } else if (activeSettingsTab === 'categories') {
      const cats = getCategories().slice(1);
      const units = getUnits();
      body.innerHTML = `
        <div class="settings-cards-stack">
          <div class="settings-card">
            <h3>${tr('Kategori produk & layanan', 'Product & service categories')}</h3>
            <p class="panel-sub">${tr('Tambah atau kelola kategori yang muncul di Kasir dan Katalog Produk', 'Add or manage categories shown in Cashier and Product Catalog')}</p>
            <div class="settings-inline-form">
              <input id="newCatInput" placeholder="${tr('Nama kategori baru (mis. Mainan, Snack)...', 'New category name (e.g. Toys, Snacks)...')}">
              <button class="primary-btn" id="addCatSettingBtn" type="button">${tr('+ Tambah', '+ Add')}</button>
            </div>
            <div class="settings-chip-list">
              ${cats.map(c => {
                const used = db.products.filter(p => p.category === c).length;
                return `
                  <div class="settings-chip">
                    <b>${esc(c)}</b>
                    <small class="muted">(${used})</small>
                    ${used === 0 ? `<button type="button" class="settings-chip-del" data-del-cat="${esc(c)}" title="${tr('Hapus kategori', 'Delete category')}">×</button>` : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="settings-card" id="unitSettingsCard">
            <h3>${tr('Satuan produk', 'Product units')}</h3>
            <p class="panel-sub">${tr('Tambah atau kelola satuan yang muncul di Katalog Produk dan Manajemen Stok', 'Add or manage units shown in Product Catalog and Stock Management')}</p>
            <div class="settings-inline-form">
              <input id="newUnitInput" placeholder="${tr('Nama satuan baru (mis. pcs, kg, zak, botol)...', 'New unit name (e.g. pcs, kg, sack, bottle)...')}">
              <button class="primary-btn" id="addUnitSettingBtn" type="button">${tr('+ Tambah', '+ Add')}</button>
            </div>
            <div class="settings-chip-list">
              ${units.map(u => {
                const used = db.products.filter(p => String(p.unit || '').trim().toLowerCase() === u.toLowerCase()).length;
                return `
                  <div class="settings-chip">
                    <b>${esc(u)}</b>
                    <small class="muted">(${used})</small>
                    ${used === 0 ? `<button type="button" class="settings-chip-del" data-del-unit="${esc(u)}" title="${tr('Hapus satuan', 'Delete unit')}">×</button>` : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
      const addCat = () => {
        const val = toTitleCase($('#newCatInput').value);
        if (!val) return toast(tr('Masukkan nama kategori', 'Enter category name'));
        if (db.categories.some(c => c.toLowerCase() === val.toLowerCase())) return toast(tr('Kategori sudah ada', 'Category already exists'));
        db.categories.push(val);
        save(); renderAll(); toast(tr(`Kategori "${val}" ditambahkan`, `Category "${val}" added`));
      };
      bindTitleCaseBlur('#newCatInput');
      $('#addCatSettingBtn').onclick = addCat;
      $('#newCatInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } };
      $$('[data-del-cat]').forEach(b => b.onclick = () => {
        const target = b.dataset.delCat;
        db.categories = db.categories.filter(c => c !== target);
        save(); renderAll(); toast(tr(`Kategori "${target}" dihapus`, `Category "${target}" deleted`));
      });

      const addUnit = () => {
        const val = $('#newUnitInput').value.trim().replace(/\s+/g, ' ');
        if (!val) return toast(tr('Masukkan nama satuan', 'Enter unit name'));
        const existing = getUnits();
        if (existing.some(u => u.toLowerCase() === val.toLowerCase())) return toast(tr('Satuan sudah ada', 'Unit already exists'));
        if (!Array.isArray(db.units) || !db.units.length) db.units = [...existing];
        db.units.push(val);
        save(); renderAll(); toast(tr(`Satuan "${val}" ditambahkan`, `Unit "${val}" added`));
      };
      $('#addUnitSettingBtn').onclick = addUnit;
      $('#newUnitInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addUnit(); } };
      $$('[data-del-unit]').forEach(b => b.onclick = () => {
        const target = b.dataset.delUnit;
        const used = db.products.filter(p => String(p.unit || '').trim().toLowerCase() === target.toLowerCase()).length;
        if (used > 0) return toast(tr('Satuan sedang digunakan produk', 'Unit is in use by products'));
        db.units = getUnits().filter(u => u.toLowerCase() !== target.toLowerCase());
        save(); renderAll(); toast(tr(`Satuan "${target}" dihapus`, `Unit "${target}" deleted`));
      });
    } else if (activeSettingsTab === 'backup') {
      const freq = s.autoBackupFreq || 'weekly';
      const freqDays = { daily: 1, weekly: 7, monthly: 30 }[freq] || 7;
      const lastIso = s.lastAutoBackup || '';
      const nextText = !s.autoBackup
        ? trStatus('Nonaktif')
        : lastIso
          ? fmtDateTime(new Date(new Date(lastIso).getTime() + freqDays * 86400000))
          : tr('Saat login Admin berikutnya', 'On next Admin login');
      body.innerHTML = `
        <h3>${tr('Backup & pemulihan data', 'Data backup & restore')}</h3>
        <p class="panel-sub">${tr('Unduh cadangan JSON untuk menjaga keamanan data transaksi dan produk', 'Download a JSON backup to keep transaction and product data safe')}</p>
        <div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:14px;background:var(--bg)">
          <label class="toggle-row" style="border:0;padding:0;margin:0">
            <div>
              <div style="font-weight:700;font-size:13px">${tr('Backup otomatis', 'Auto backup')}</div>
              <div class="muted" style="font-size:11.5px;margin-top:2px">${tr('Unduh file JSON otomatis saat Admin login sesuai jadwal', 'Automatically download JSON file on Admin login per schedule')}</div>
            </div>
            <label class="switch"><input type="checkbox" id="setAutoBackup" ${s.autoBackup ? 'checked' : ''}><span class="slider"></span></label>
          </label>
          <div id="autoBackupFreqWrap" style="margin-top:10px;${s.autoBackup ? '' : 'display:none'}">
            <label class="field" style="margin:0">
              <span>${tr('Frekuensi backup', 'Backup frequency')}</span>
              <select id="setAutoBackupFreq">
                <option value="daily" ${freq === 'daily' ? 'selected' : ''}>${tr('Setiap hari', 'Daily')}</option>
                <option value="weekly" ${freq === 'weekly' ? 'selected' : ''}>${tr('Setiap minggu', 'Weekly')}</option>
                <option value="monthly" ${freq === 'monthly' ? 'selected' : ''}>${tr('Setiap bulan', 'Monthly')}</option>
              </select>
            </label>
          </div>
          <div class="muted" style="font-size:11.5px;margin-top:10px;line-height:1.5">
            ${tr('Backup terakhir', 'Last backup')}: <b style="color:var(--ink)">${lastIso ? fmtDateTime(lastIso) : tr('Belum pernah', 'Never')}</b> · ${tr('Jadwal berikutnya', 'Next schedule')}: <b style="color:var(--ink)">${nextText}</b><br>
            <small>${tr('Catatan: Jika browser memblokir unduhan otomatis, izinkan automatic downloads di pengaturan situs browser.', 'Note: If your browser blocks automatic downloads, allow automatic downloads in site settings.')}</small>
          </div>
        </div>
        <div class="backup-btn-row">
          <button class="primary-btn" id="dlBackupBtn" type="button">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>${tr('Unduh backup', 'Download backup')}</span>
          </button>
          <button class="outline-btn" id="upRestoreBtn" type="button">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>${tr('Pulihkan backup', 'Restore backup')}</span>
          </button>
          <input id="upRestoreFile" type="file" accept=".json" hidden>
        </div>
        <div class="reset-zone">
          <h4>${tr('Reset aplikasi', 'Reset app')}</h4>
          <p class="panel-sub">${tr('Reset menghapus akun dan data yang tersimpan di perangkat ini. Unduh backup terlebih dahulu jika masih diperlukan.', 'Resetting removes accounts and data stored on this device. Download a backup first if needed.')}</p>
          <button class="outline-btn" id="openResetAppBtn" type="button" style="border-color:var(--red);color:var(--red)">${tr('Reset aplikasi', 'Reset app')}</button>
        </div>
      `;
      $('#setAutoBackup').onchange = () => {
        s.autoBackup = $('#setAutoBackup').checked;
        save(); renderSettings();
        toast(s.autoBackup ? tr('Backup otomatis diaktifkan', 'Auto backup enabled') : tr('Backup otomatis dimatikan', 'Auto backup disabled'));
      };
      $('#setAutoBackupFreq').onchange = () => {
        s.autoBackupFreq = $('#setAutoBackupFreq').value;
        save(); renderSettings();
        toast(tr('Frekuensi backup diperbarui', 'Backup frequency updated'));
      };
      $('#dlBackupBtn').onclick = async () => {
        const btn = $('#dlBackupBtn');
        if (btn) btn.disabled = true;
        try {
          const payload = await buildBackupPayload();
          downloadFile(JSON.stringify(payload, null, 2), getBackupFilename(), 'application/json');
          db.store.lastAutoBackup = new Date().toISOString();
          save(); renderSettings();
          toast(tr('Cadangan diunduh', 'Backup downloaded'));
        } catch (err) {
          console.error('Backup manual gagal:', err);
          toast(tr('Gagal mengunduh cadangan', 'Failed to download backup'));
        } finally {
          if (btn && btn.isConnected) btn.disabled = false;
        }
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
        const input = e.target;
        const f = input.files[0];
        if (!f) { input.value = ''; return; }
        const r = new FileReader();
        r.onload = async () => {
          try {
            const x = JSON.parse(r.result);
            if (!x || typeof x !== 'object' || !Array.isArray(x.products)) throw Error();
            const restoredImages = x._images;
            delete x._images;
            const seed = makeInitialSeed();
            db = {
              ...seed,
              ...x,
              store: {
                ...seed.store,
                ...(x.store || {}),
                printer: { ...seed.store.printer, ...(x.store?.printer || {}) }
              },
              cashierPermissions: { ...seed.cashierPermissions, ...(x.cashierPermissions || {}) },
              categories: Array.isArray(x.categories) && x.categories.length ? x.categories : [...DEFAULT_CATEGORIES],
              units: Array.isArray(x.units) && x.units.length ? x.units : [...DEFAULT_UNITS]
            };
            if (restoredImages && typeof restoredImages === 'object') {
              await importImagesToIDB(restoredImages);
            }
            save(); applyTheme(db.store.theme); applyBrand(); renderAll();
            toast(tr('Data dipulihkan', 'Data restored'));
          } catch {
            toast(tr('File cadangan tidak valid', 'Invalid backup file'));
          } finally {
            input.value = '';
          }
        };
        r.onerror = () => {
          input.value = '';
          toast(tr('Gagal membaca file cadangan', 'Failed to read backup file'));
        };
        r.readAsText(f);
      };
    } else if (activeSettingsTab === 'appearance') {
      body.innerHTML = `
        <h3>${tr('Tampilan & logo aplikasi', 'App appearance & logo')}</h3>
        <p class="panel-sub">${tr('Sesuaikan logo, nama brand pada sidebar, dan tema warna', 'Customize logo, sidebar brand name, and color theme')}</p>
        <div class="field">
          <span>${tr('Logo aplikasi', 'App logo')}</span>
          <div style="display:flex;align-items:center;gap:14px;margin-top:4px">
            <div id="logoPreviewBox" style="width:56px;height:56px;border-radius:14px;background:var(--green);color:#fff;display:grid;place-items:center;font-size:24px;overflow:hidden;flex-shrink:0">
              ${cachedLogo ? `<img src="${cachedLogo}" alt="Logo" style="width:100%;height:100%;object-fit:cover">` : '<img src="pet-shop-logo-192.png?v=5" alt="Paw POS" style="width:100%;height:100%;object-fit:contain">'}
            </div>
            <div style="flex:1;min-width:0">
              <input id="logoFileInput" type="file" accept="image/*" style="padding:6px;font-size:12px">
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px">
                <button type="button" class="outline-btn" id="resetLogoBtn" style="padding:5px 10px;font-size:11px">${tr('Reset ke default', 'Reset to default')}</button>
                <small class="muted" style="font-size:10px">${tr('PNG/JPG/WebP/SVG, disarankan rasio 1:1', 'PNG/JPG/WebP/SVG, 1:1 ratio recommended')}</small>
              </div>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <label class="field"><span>${tr('Nama singkat brand', 'Short brand name')}</span><input id="setBrand" value="${esc(s.brand)}"></label>
          <label class="field"><span>${tr('Subjudul brand', 'Brand subtitle')}</span><input id="setBrandSub" value="${esc(s.subtitle)}"></label>
        </div>
        <div style="margin-top:4px">
          <span style="font-size:11px;font-weight:600;color:var(--muted)">${tr('Warna aksen', 'Accent color')}</span>
          <div class="swatch-row">
            ${Object.entries(THEMES).map(([k, t]) => `<button class="swatch ${s.theme === k ? 'active' : ''}" data-swatch="${k}" style="background:${t.primary}" title="${t.name}" type="button"></button>`).join('')}
          </div>
        </div>
        <div class="ui-style-picker">
          <span class="ui-style-label">${tr('Gaya Tampilan', 'Interface style')}</span>
          <div class="ui-style-options">
            <button class="ui-style-option ${s.uiStyle !== 'liquid-glass' ? 'active' : ''}" data-ui-style-pick="classic" type="button" aria-pressed="${s.uiStyle !== 'liquid-glass'}">
              <span class="ui-style-preview ui-style-preview-classic" aria-hidden="true"><i></i><i></i><i></i></span>
              <span><b>${tr('Klasik', 'Classic')}</b><small>${tr('Tampilan default sekarang', 'Current default appearance')}</small></span>
            </button>
            <button class="ui-style-option ${s.uiStyle === 'liquid-glass' ? 'active' : ''}" data-ui-style-pick="liquid-glass" type="button" aria-pressed="${s.uiStyle === 'liquid-glass'}">
              <span class="ui-style-preview ui-style-preview-glass" aria-hidden="true"><i></i><i></i><i></i></span>
              <span><b>Liquid Glass (iPhone)</b><small>${tr('Efek kaca transparan dan blur', 'Translucent glass and blur')}</small></span>
            </button>
          </div>
        </div>
        <div class="toggle-row" style="border-top:1px solid var(--line-soft);border-bottom:0">
          <div><b>${tr('Mode gelap', 'Dark mode')}</b><small class="muted" style="display:block">${tr('Aktifkan tampilan gelap untuk aplikasi', 'Enable dark appearance for the app')}</small></div>
          <label class="switch" aria-label="${tr('Mode gelap', 'Dark mode')}">
            <input id="darkModeToggle" type="checkbox" ${s.darkMode === true ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div style="display:flex;justify-content:flex-end"><button class="primary-btn" id="saveAppAppear" type="button">${tr('Simpan tampilan', 'Save appearance')}</button></div>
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
      $$('[data-ui-style-pick]').forEach(button => button.onclick = () => {
        s.uiStyle = button.dataset.uiStylePick === 'liquid-glass' ? 'liquid-glass' : 'classic';
        applyUiStyle(s.uiStyle);
        updateBottomNavIndicator();
        save();
        renderSettings();
        toast(s.uiStyle === 'liquid-glass'
          ? tr('Gaya Liquid Glass diterapkan', 'Liquid Glass style applied')
          : tr('Gaya Klasik diterapkan', 'Classic style applied'));
      });
      $('#darkModeToggle').onchange = e => {
        s.darkMode = e.target.checked;
        save();
        applyTheme(s.theme);
      };
      bindTitleCaseBlur('#setBrand');
      $('#saveAppAppear').onclick = () => {
        s.brand = toTitleCase($('#setBrand').value) || 'Aplikasi Kasir';
        s.subtitle = $('#setBrandSub').value.trim() || 'PETSHOP & CARE';
        save(); applyBrand(); toast('Tampilan diperbarui');
      };
    } else if (activeSettingsTab === 'ai') {
      const aiCfg = getAiConfig();
      body.innerHTML = `
        <h3>${tr('Pengaturan Asisten AI (Tanya AI)', 'AI Assistant Settings (Ask AI)')}</h3>
        <p class="panel-sub">${tr('Konfigurasi opsional untuk tab Tanya AI pada widget Bantuan. Disimpan hanya di localStorage perangkat ini.', 'Optional configuration for the Ask AI tab in the Help widget. Stored only in this device localStorage.')}</p>
        <label class="toggle-row">
          <div>
            <div style="font-weight:700;font-size:13px">${tr('Aktifkan Tanya AI', 'Enable Ask AI')}</div>
            <div class="muted" style="font-size:12px;margin-top:2px">${tr('Jika nonaktif atau offline, pertanyaan otomatis diarahkan ke FAQ Offline.', 'When disabled or offline, questions automatically fall back to Offline FAQ.')}</div>
          </div>
          <label class="switch"><input type="checkbox" id="setAiEnabled" ${aiCfg.enabled ? 'checked' : ''}><span class="slider"></span></label>
        </label>
        <div class="form-grid" style="margin-top:10px">
          <label class="field"><span>${tr('Endpoint API', 'API Endpoint')}</span><input id="setAiEndpoint" value="${esc(aiCfg.endpoint)}" placeholder="https://api.openai.com/v1/chat/completions"></label>
          <label class="field"><span>${tr('Model (opsional)', 'Model (optional)')}</span><input id="setAiModel" value="${esc(aiCfg.model)}" placeholder="gpt-4o-mini"></label>
        </div>
        <label class="field"><span>${tr('API Key', 'API Key')}</span><input id="setAiKey" type="password" value="${esc(aiCfg.apiKey)}" placeholder="sk-..." autocomplete="off"></label>
        <div class="settings-actions">
          <button class="outline-btn" id="clearAiChatBtn" type="button">${tr('Hapus riwayat chat AI', 'Clear AI chat history')}</button>
          <button class="primary-btn" id="saveAiCfgBtn" type="button">${tr('Simpan pengaturan AI', 'Save AI settings')}</button>
        </div>
      `;
      $('#saveAiCfgBtn').onclick = () => {
        saveAiConfig({
          enabled: $('#setAiEnabled').checked,
          endpoint: $('#setAiEndpoint').value.trim(),
          model: $('#setAiModel').value.trim(),
          apiKey: $('#setAiKey').value.trim()
        });
        toast(tr('Pengaturan AI disimpan di perangkat', 'AI settings saved on this device'));
      };
      $('#clearAiChatBtn').onclick = () => {
        localStorage.removeItem(AI_CHAT_KEY);
        if (typeof window._refreshHelpAi === 'function') window._refreshHelpAi();
        toast(tr('Riwayat chat AI dihapus', 'AI chat history cleared'));
      };
    } else if (activeSettingsTab === 'security') {
      const hasCode = Boolean(s.adminRecoveryHash);
      const updatedText = s.adminRecoveryUpdatedAt ? fmtDateTime(s.adminRecoveryUpdatedAt) : tr('Belum pernah dibuat', 'Not generated yet');
      body.innerHTML = `
        <h3>${tr('Keamanan & Pemulihan Admin', 'Admin Security & Recovery')}</h3>
        <p class="panel-sub">${tr('Kelola kode pemulihan darurat untuk reset password Admin saat lupa password.', 'Manage the emergency recovery code to reset the Admin password if forgotten.')}</p>
        <div class="settings-info-banner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          <div>${tr('Kode pemulihan berformat XXXX-XXXX-XXXX, disimpan sebagai hash SHA-256, dan hanya ditampilkan satu kali saat dibuat.', 'The recovery code uses XXXX-XXXX-XXXX format, is stored as a SHA-256 hash, and is shown only once when generated.')}</div>
        </div>
        <div class="recovery-note-box">
          <div><b>${tr('Status kode pemulihan', 'Recovery code status')}:</b> <span class="badge ${hasCode ? '' : 'gray'}">${hasCode ? tr('Aktif', 'Active') : tr('Belum dibuat', 'Not set')}</span></div>
          <div style="margin-top:6px"><b>${tr('Terakhir dibuat', 'Last generated')}:</b> ${esc(updatedText)}</div>
          <div style="margin-top:6px">${tr('Jika membuat ulang kode, kode pemulihan lama langsung hangus dan tidak dapat digunakan lagi.', 'Generating a new code immediately invalidates the previous recovery code.')}</div>
        </div>
        <div class="recovery-note-box">
          <b>${tr('Reset password Kasir', 'Cashier password reset')}:</b> ${tr('Akun Kasir tidak menggunakan kode pemulihan. Admin dapat mengubah password kasir kapan saja melalui menu Tim & Akses.', 'Cashier accounts do not use a recovery code. Admins can reset cashier passwords anytime via Team & Access.')}
        </div>
        <div class="settings-actions">
          <button class="primary-btn" id="regenRecoveryBtn" type="button">${hasCode ? tr('Buat ulang kode pemulihan', 'Regenerate recovery code') : tr('Buat kode pemulihan', 'Generate recovery code')}</button>
        </div>
      `;
      $('#regenRecoveryBtn').onclick = async () => {
        if (hasCode) {
          const ok = await uiConfirm({
            title: tr('Buat ulang kode pemulihan?', 'Regenerate recovery code?'),
            message: tr('Kode pemulihan yang lama akan langsung hangus dan tidak bisa dipakai lagi. Lanjutkan?', 'The old recovery code will be invalidated immediately and can no longer be used. Continue?'),
            confirmText: tr('Buat kode baru', 'Generate new code')
          });
          if (!ok) return;
        }
        const newCode = await issueAdminRecoveryCode();
        renderSettings();
        showRecoveryCodeModal(newCode, {
          title: tr('Kode Pemulihan Admin Baru', 'New Admin Recovery Code'),
          subtitle: tr('Kode pemulihan lama sudah hangus. Simpan atau cetak kode baru ini (hanya tampil sekali).', 'The old recovery code is now invalid. Save or print this new code (shown once).'),
          adminUsername: currentUser?.username || 'admin',
          confirmLabel: tr('Saya sudah menyimpan kode', 'I have saved the code')
        });
      };
    }
    enhancePasswordInputs($('#settingsBody'));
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
    updateShiftUI();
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
    renderGuide();
  }

  let guideCat = 'all';
  let guideQuery = '';
  function renderGuide() {
    const body = $('#guideBody');
    const pillsEl = $('#guidePills');
    if (!body || !pillsEl) return;

    const cats = [
      ['all', tr('Semua', 'All')],
      ['quickstart', tr('Mulai Cepat', 'Quick Start')],
      ['pos', tr('Kasir', 'Cashier')],
      ['stock', tr('Produk & Stok', 'Products & Stock')],
      ['services', tr('Layanan', 'Services')],
      ['system', tr('Sistem', 'System')]
    ];
    pillsEl.innerHTML = cats.map(([k, lbl]) =>
      `<button class="guide-pill ${guideCat === k ? 'active' : ''}" data-guide-cat="${k}" type="button">${lbl}</button>`
    ).join('');
    $$('[data-guide-cat]').forEach(b => b.onclick = () => { guideCat = b.dataset.guideCat; renderGuide(); });
    if ($('#guideSearch') && !$('#guideSearch').dataset.bound) {
      $('#guideSearch').dataset.bound = '1';
      $('#guideSearch').oninput = e => { guideQuery = e.target.value; renderGuide(); };
    }

    const q = guideQuery.trim().toLowerCase();
    const match = (cat, ...texts) => (guideCat === 'all' || guideCat === cat) && (!q || texts.join(' ').toLowerCase().includes(q));

    const steps = [
      tr('Atur Toko & Kasir', 'Setup Store & Cashier'),
      tr('Input Produk / CSV', 'Add Products / CSV'),
      tr('Koneksi Printer & Laci', 'Connect Printer & Drawer'),
      tr('Buka Shift (Modal)', 'Open Shift (Float)'),
      tr('Aktifkan Backup', 'Enable Backup')
    ].map((lbl, idx) => ({ num: idx + 1, lbl })).filter(s => match('quickstart', s.lbl, 'mulai cepat quick start langkah'));

    const features = [
      {
        cat: 'pos', ico: '🧾', badge: 'Z-Report', badgeCls: 'blue',
        title: tr('Tutup Kasir / Shift (Z-Report)', 'Close Register / Shift (Z-Report)'),
        desc: tr('Buka/tutup shift dari tombol status header, input kas fisik, hitung selisih otomatis, simpan riwayat, dan cetak Z-Report.', 'Open/close shift from header status button, enter physical cash, auto-calc variance, save history, and print Z-Report.')
      },
      {
        cat: 'pos', ico: '⏸️', badge: tr('Tunda', 'Hold'), badgeCls: 'peach',
        title: tr('Tunda Transaksi (Hold Bill)', 'Hold Transaction (Hold Bill)'),
        desc: tr('Simpan keranjang sementara dengan catatan opsional, lalu panggil kembali atau hapus dari daftar tertunda.', 'Save cart temporarily with an optional note, then recall or delete it from the held list.')
      },
      {
        cat: 'stock', ico: '📦', badge: '', badgeCls: '',
        title: tr('Konversi Satuan (Pecah Karung)', 'Unit Conversion (Bulk Split)'),
        desc: tr('Jual eceran dari satuan besar (mis. 1 Karung = 10 Kg) dengan pengurangan stok induk otomatis.', 'Sell retail from bulk units (e.g. 1 Sack = 10 Kg) with automatic parent stock deduction.')
      },
      {
        cat: 'stock', ico: '📅', badge: tr('Kedaluwarsa', 'Expiry'), badgeCls: 'red',
        title: tr('Tanggal Kedaluwarsa & Batch', 'Expiry Date & Batch'),
        desc: tr('Pantau masa berlaku produk dengan badge merah (Kedaluwarsa) dan peach (<= 30 hari / hari ini) serta dukungan kolom CSV.', 'Monitor product expiry with red (Expired) and peach (<= 30 days / today) badges plus CSV column support.')
      },
      {
        cat: 'system', ico: '🖨️', badge: '', badgeCls: '',
        title: tr('Printer Thermal & Laci Kasir', 'Thermal Printer & Cash Drawer'),
        desc: tr('Koneksi ESC/POS (Bluetooth, Serial/COM, WebUSB) untuk cetak struk dan buka laci kasir RJ11 otomatis.', 'ESC/POS connection (Bluetooth, Serial/COM, WebUSB) for receipt printing and automatic RJ11 cash drawer kick.')
      },
      {
        cat: 'system', ico: '💾', badge: '', badgeCls: '',
        title: tr('Backup & Impor CSV', 'Backup & CSV Import'),
        desc: tr('Aktifkan backup otomatis terjadwal serta gunakan template CSV untuk ekspor/impor banyak produk sekaligus.', 'Enable scheduled auto-backup and use the CSV template to export/import bulk products at once.')
      }
    ].filter(f => match(f.cat, f.title, f.badge, f.desc));

    const menus = [
      { cat: 'pos', title: tr('Kasir', 'Cashier'), desc: tr('Transaksi penjualan, gramasi, konversi satuan, & hold bill', 'Sales checkout, by weight, unit conversion, & hold bill') },
      { cat: 'pos', title: tr('Ringkasan', 'Dashboard'), desc: tr('Omzet harian, produk terlaris, stok menipis, & kedaluwarsa', 'Daily revenue, top products, low stock, & expiry alerts') },
      { cat: 'stock', title: tr('Produk', 'Products'), desc: tr('Kelola katalog, HPP, harga, satuan konversi, & impor CSV', 'Manage catalog, COGS, pricing, conversion units, & CSV import') },
      { cat: 'stock', title: tr('Stok', 'Inventory'), desc: tr('Riwayat pergerakan, pecah stok, stock opname, & pantau expired', 'Stock movements, split stock, opname, & expiry monitoring') },
      { cat: 'services', title: tr('Pelanggan', 'Customers'), desc: tr('Data pemilik, hewan peliharaan, & riwayat kunjungan', 'Owner profiles, pets, & visit history') },
      { cat: 'services', title: tr('Booking', 'Bookings'), desc: tr('Jadwal grooming, penitipan, & konsultasi tanpa bentrok', 'Schedule grooming, boarding, & consultations conflict-free') },
      { cat: 'pos', title: tr('Riwayat', 'Transactions'), desc: tr('Cari transaksi, cetak ulang struk, kirim WA, & pembatalan', 'Search orders, reprint receipts, send WA, & void') },
      { cat: 'system', title: tr('Keuangan', 'Finance'), desc: tr('Open bill, piutang pelanggan, & catat pengeluaran toko', 'Open bills, customer receivables, & store expenses') },
      { cat: 'system', title: tr('Laporan', 'Reports'), desc: tr('Alur pendapatan, HPP, laba kotor, & kontribusi produk', 'Revenue flow, COGS, gross profit, & product contribution') },
      { cat: 'system', title: tr('Pengguna', 'Users'), desc: tr('Akun Admin/Kasir & pengaturan hak akses fitur', 'Admin/Cashier accounts & feature permissions') },
      { cat: 'system', title: tr('Pengaturan', 'Settings'), desc: tr('Profil toko, printer thermal, pembayaran, kategori, & backup', 'Store profile, thermal printer, payments, categories, & backup') },
      { cat: 'pos', title: tr('Status Toko & Shift', 'Store Status & Shift'), desc: tr('Buka/tutup toko, modal awal, kas fisik, & cetak Z-Report', 'Open/close store, opening float, physical cash, & Z-Report') }
    ].filter(m => match(m.cat, m.title, m.desc));

    const tips = [
      {
        cat: 'system',
        q: tr('Tampilan atau fitur terbaru belum muncul setelah update PWA?', 'Latest UI or features not showing after PWA update?'),
        a: tr('Lakukan hard refresh dengan menekan Ctrl+Shift+R (atau Cmd+Shift+R di Mac) agar browser memuat cache aset versi terbaru.', 'Perform a hard refresh with Ctrl+Shift+R (or Cmd+Shift+R on Mac) so the browser loads the latest cached assets.')
      },
      {
        cat: 'system',
        q: tr('Printer Bluetooth / USB tidak merespons atau gagal cetak?', 'Bluetooth / USB printer not responding or failing to print?'),
        a: tr('Pastikan printer menyala dan kertas terpasang benar, lalu hubungkan ulang melalui Pengaturan → Struk & printer dan lakukan tes cetak.', 'Make sure the printer is on and paper is loaded, then reconnect via Settings → Receipt & printer and run a test print.')
      },
      {
        cat: 'system',
        q: tr('Butuh jawaban cepat saat offline tanpa meninggalkan halaman?', 'Need quick answers offline without leaving your current page?'),
        a: tr('Klik ikon tanda tanya (?) di pojok kanan bawah kapan saja untuk membuka widget Bantuan Cepat offline.', 'Click the question mark (?) icon at the bottom-right corner anytime to open the offline Quick Help widget.')
      }
    ].filter(t => match(t.cat, t.q, t.a, 'troubleshooting tips ctrl+shift+r bluetooth usb faq'));

    let html = '';
    if (steps.length) {
      html += `
        <div class="guide-section">
          <h3 class="guide-sec-title">${tr('Mulai Cepat (5 Langkah Pertama)', 'Quick Start (First 5 Steps)')}</h3>
          <div class="guide-steps">
            ${steps.map(s => `<div class="guide-step-card"><span class="guide-step-num">${s.num}</span><span>${esc(s.lbl)}</span></div>`).join('')}
          </div>
        </div>`;
    }
    if (features.length) {
      html += `
        <div class="guide-section">
          <h3 class="guide-sec-title">${tr('Panduan Fitur Utama Harian', 'Daily Core Features Guide')}</h3>
          <div class="guide-feat-grid">
            ${features.map(f => `
              <div class="guide-feat-card">
                <div class="guide-feat-head">
                  <div class="guide-feat-title"><span class="guide-feat-ico">${f.ico}</span><span>${esc(f.title)}</span></div>
                  ${f.badge ? `<span class="badge ${f.badgeCls}">${esc(f.badge)}</span>` : ''}
                </div>
                <p class="guide-feat-desc">${esc(f.desc)}</p>
              </div>
            `).join('')}
          </div>
        </div>`;
    }
    if (menus.length) {
      html += `
        <div class="guide-section">
          <h3 class="guide-sec-title">${tr('Daftar Menu Utama (12 Fitur)', 'Main Menu Directory (12 Features)')}</h3>
          <div class="guide-menu-grid">
            ${menus.map(m => `<div class="guide-menu-item"><b>${esc(m.title)}</b><small>${esc(m.desc)}</small></div>`).join('')}
          </div>
        </div>`;
    }
    if (tips.length) {
      html += `
        <div class="guide-section">
          <h3 class="guide-sec-title">${tr('Troubleshooting & Tips', 'Troubleshooting & Tips')}</h3>
          <div class="guide-acc-list">
            ${tips.map((t, idx) => `<details class="guide-acc"${idx === 0 ? ' open' : ''}><summary>${esc(t.q)}</summary><p>${esc(t.a)}</p></details>`).join('')}
          </div>
        </div>`;
    }
    body.innerHTML = html || `<div class="panel muted" style="text-align:center;padding:28px">${tr('Tidak ada panduan yang cocok dengan pencarian Anda.', 'No guides match your search.')}</div>`;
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
  requestAnimationFrame(() => document.documentElement.classList.remove('app-booting'));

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
          if ($('#creditsSwStatus')) $('#creditsSwStatus').textContent = serviceWorker.controller ? tr('Aktif (Offline Ready)', 'Active (Offline Ready)') : tr('Terdaftar', 'Registered');
        })
        .catch(error => {
          console.error('Pembaruan aplikasi gagal:', error);
          if ($('#creditsSwStatus')) $('#creditsSwStatus').textContent = trStatus('Tidak aktif') || tr('Tidak aktif', 'Inactive');
        });
    });
  } else if ($('#creditsSwStatus')) {
    $('#creditsSwStatus').textContent = !location.protocol.startsWith('http') ? tr('Nonaktif (non-HTTP)', 'Inactive (non-HTTP)') : tr('Tidak didukung', 'Not supported');
  }

  async function updateSwVersionUI() {
    const el = $('#sw-version');
    if (!el || !('caches' in window)) return;
    try {
      const keys = await caches.keys();
      const active = keys
        .filter(key => key.startsWith('pos-petshop-pwa-') || key.startsWith('pawpos-pwa-'))
        .sort((a, b) => Number(b.match(/v(\d+)$/)?.[1] || 0) - Number(a.match(/v(\d+)$/)?.[1] || 0))[0];
      el.textContent = active || 'Belum aktif';
    } catch {
      el.textContent = 'Tidak tersedia';
    }
  }
  updateSwVersionUI();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', updateSwVersionUI);
    navigator.serviceWorker.ready.then(updateSwVersionUI);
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
      toast(tr('Tautan disalin ke clipboard', 'Link copied to clipboard'));
    } catch {
      toast(tr('Gagal menyalin tautan', 'Failed to copy link'));
    }
  });

  const AI_CFG_KEY = 'pos_kasir_ai_cfg_v1';
  const AI_CHAT_KEY = 'pos_kasir_help_ai_chat_v1';
  function getAiConfig() {
    const def = { enabled: false, endpoint: '', apiKey: '', model: '' };
    try {
      const raw = localStorage.getItem(AI_CFG_KEY);
      return raw ? { ...def, ...JSON.parse(raw) } : def;
    } catch { return def; }
  }
  function saveAiConfig(cfg) {
    try { localStorage.setItem(AI_CFG_KEY, JSON.stringify({ ...getAiConfig(), ...cfg })); } catch {}
  }

  const initHelpWidget = () => {
    const fab = $('#helpFab'), panel = $('#helpPanel'), closeBtn = $('#helpClose'), searchIn = $('#helpSearch'), chipsEl = $('#helpChips'), listEl = $('#helpList'), guideLink = $('#helpGuideLink');
    const tabFaq = $('#helpTabFaq'), tabAi = $('#helpTabAi'), faqView = $('#helpFaqView'), aiView = $('#helpAiView');
    const aiMsgsEl = $('#helpAiMessages'), aiPromptsEl = $('#helpAiPrompts'), aiForm = $('#helpAiForm'), aiInput = $('#helpAiInput'), aiSend = $('#helpAiSend');
    if (!fab || !panel) return;
    const HELP_CATS = [
      { id: 'Kasir', label: 'Kasir', enLabel: 'Cashier' },
      { id: 'Stok', label: 'Stok', enLabel: 'Stock' },
      { id: 'Layanan', label: 'Layanan', enLabel: 'Services' },
      { id: 'Sistem', label: 'Sistem', enLabel: 'System' }
    ];
    const HELP_TOPICS = [
      { id: 'pecah', cat: 'Stok', icon: '📦', label: 'Pecah stok', enLabel: 'Split stock', title: 'Konversi Satuan & Pecah Stok Otomatis', enTitle: 'Unit Conversion & Auto-Split Stock', keywords: ['pecah', 'stok', 'karung', 'eceran', 'konversi', 'bulk', 'satuan', 'split'], answer: '1. Atur satuan konversi (mis. 1 Karung = 10 kg) di Produk & jasa → Edit produk.\n2. Saat transaksi Kasir, pilih jual eceran atau satuan besar.\n3. Jika stok eceran kurang dan stok karung tersedia, pecah stok berjalan otomatis saat pembayaran dan tercatat di Manajemen stok.', enAnswer: '1. Set conversion unit (e.g. 1 Sack = 10 kg) in Products & services → Edit product.\n2. At Cashier, choose retail or bulk unit.\n3. When retail stock is insufficient and bulk stock is available, stock splits automatically at checkout and is logged in Inventory.' },
      { id: 'shift', cat: 'Kasir', icon: '🧾', label: 'Tutup shift', enLabel: 'Close shift', title: 'Buka & Tutup Shift (Z-Report)', enTitle: 'Open & Close Shift (Z-Report)', keywords: ['shift', 'tutup shift', 'buka shift', 'z-report', 'modal awal', 'kas'], answer: '1. Klik tombol status toko (Buka/Tutup) di pojok kanan atas untuk buka shift dengan modal kas awal.\n2. Di akhir sesi, klik status toko → Tutup Shift & Cetak Z-Report.\n3. Masukkan kas fisik akhir untuk menghitung selisih otomatis dan mencetak ringkasan.', enAnswer: '1. Click the store status button (Open/Closed) at top-right to open a shift with starting cash.\n2. At end of shift, click store status → Close Shift & Print Z-Report.\n3. Enter actual closing cash to calculate variance and print the summary.' },
      { id: 'barcode', cat: 'Kasir', icon: '⌕', label: 'Scan barcode', enLabel: 'Barcode scan', title: 'Scan Barcode & SKU', enTitle: 'Barcode & SKU Scan', keywords: ['sku', 'barcode', 'scan', 'scanner'], answer: 'Arahkan scanner USB/BT langsung di halaman Kasir (atau ketik SKU di kolom pencarian lalu tekan Enter) untuk memasukkan produk ke keranjang.', enAnswer: 'Point your USB/BT scanner directly on the Cashier page (or type the SKU in the search box and press Enter) to add items to the cart.' },
      { id: 'gramasi', cat: 'Kasir', icon: '⚖', label: 'Gramasi', enLabel: 'By weight', title: 'Produk Gramasi (kg/gram)', enTitle: 'Weight-based Products (kg/gram)', keywords: ['gram', 'kg', 'timbang', 'berat', 'weight', '100g', '250g', '500g', '1kg'], answer: '1. Klik produk bersatuan kg atau tombol ⚖ Gramasi (pilih produk jika lebih dari satu).\n2. Pilih tombol cepat (100g, 250g, 500g, 1kg) atau ketik berat dalam gram — estimasi harga & sisa stok tampil otomatis.\n3. Di keranjang, gunakan tombol ＋/ − (±50g) atau kurangi hingga 0 untuk menghapus.', enAnswer: '1. Click a kg-unit product or the ⚖ By weight button (pick a product if more than one exists).\n2. Choose a quick preset (100g, 250g, 500g, 1kg) or enter grams — price preview & remaining stock update automatically.\n3. In cart, use ＋/ − (±50g) or decrease to 0 to remove.' },
      { id: 'openbill', cat: 'Kasir', icon: '🗂', label: 'Tunda / Open bill', enLabel: 'Hold / Open bill', title: 'Tunda (Hold Bill) & Open Bill', enTitle: 'Hold Bill & Open Bill', keywords: ['open bill', 'tunda', 'simpan pesanan', 'hold', 'hold bill'], answer: 'Klik Tunda di keranjang Kasir untuk menahan pesanan sementara, atau Simpan Open Bill untuk tagihan berjalan di Keuangan → Open bill.', enAnswer: 'Click Hold in the Cashier cart to hold an order temporarily, or Save Open Bill to manage ongoing tabs under Finance → Open bills.' },
      { id: 'hutang', cat: 'Kasir', icon: '💳', label: 'Hutang', enLabel: 'Debt', title: 'Hutang & Pembayaran Cicilan', enTitle: 'Debts & Installment Payments', keywords: ['hutang', 'piutang', 'cicil', 'belum lunas', 'debt', 'unpaid'], answer: 'Pilih pelanggan terlebih dahulu lalu pilih metode bayar Hutang. Catat cicilan atau pelunasan di menu Keuangan → Daftar hutang.', enAnswer: 'Select a customer first, then choose Debt as the payment method. Record installments or full payments under Finance → Debt list.' },
      { id: 'batal', cat: 'Kasir', icon: '↩', label: 'Batal transaksi', enLabel: 'Void sale', title: 'Pembatalan Transaksi (Void)', enTitle: 'Void Transaction', keywords: ['batal', 'void', 'refund', 'hapus transaksi', 'cancel'], answer: 'Buka Riwayat transaksi → klik Batal pada transaksi terkait. Stok otomatis kembali dan tagihan hutang dibersihkan (butuh izin voidSale).', enAnswer: 'Open Transactions → click Cancel on the target transaction. Stock is automatically restored and debt records are cleared (requires voidSale permission).' },
      { id: 'booking', cat: 'Layanan', icon: '📅', label: 'Booking', enLabel: 'Booking', title: 'Booking Layanan & Kasir', enTitle: 'Service Booking & Cashier', keywords: ['booking', 'grooming', 'jadwal', 'kasir', 'schedule'], answer: 'Buat jadwal di Booking layanan dan ubah statusnya (Terjadwal / Sedang jalan / Selesai). Klik tombol Kasir pada jadwal (status selain Dibatalkan) untuk otomatis memasukkan layanan & pelanggan ke keranjang Kasir.', enAnswer: 'Create a schedule in Bookings and update its status (Scheduled / In progress / Completed). Click Cashier on a non-cancelled booking to load the service & customer into the Cashier cart.' },
      { id: 'wa', cat: 'Layanan', icon: '💬', label: 'Kirim WA', enLabel: 'Send WA', title: 'Kirim Struk WhatsApp', enTitle: 'Send WhatsApp Receipt', keywords: ['wa', 'whatsapp', 'kirim struk', 'struk wa', 'pesan', 'receipt'], answer: 'Setelah transaksi selesai (atau buka ulang dari Riwayat → Struk), klik Kirim WA. Jika pelanggan belum punya nomor HP, isi lewat dialog aplikasi (format 08xx otomatis diubah ke 62xx) lalu tekan Kirim di WhatsApp.', enAnswer: 'After completing a sale (or reopening from Transactions → Receipt), click Send WA. If the customer has no phone number, enter it in the dialog (08xx is auto-converted to 62xx) and send via WhatsApp.' },
      { id: 'printer', cat: 'Sistem', icon: '🖨', label: 'Printer & laci', enLabel: 'Printer & drawer', title: 'Printer Thermal & Laci Kasir', enTitle: 'Thermal Printer & Cash Drawer', keywords: ['printer', 'thermal', 'koneksi', 'bluetooth', 'usb', 'serial', 'com', 'struk', 'laci', 'drawer', 'rj11', 'kertas', 'paper'], answer: '1. Buka aplikasi lewat http://localhost atau https:// di Chrome/Edge.\n2. Masuk ke Pengaturan → Struk & printer → Cari printer (Bluetooth / Serial COM / USB).\n3. Pilih ukuran kertas 58mm/80mm dan Pin 2/5 untuk laci kasir RJ11.', enAnswer: '1. Open the app via http://localhost or https:// in Chrome/Edge.\n2. Go to Settings → Receipt & printer → Find printer (Bluetooth / Serial COM / USB).\n3. Choose 58mm/80mm paper and Pin 2/5 for the RJ11 cash drawer.' },
      { id: 'backup', cat: 'Sistem', icon: '💾', label: 'Backup & CSV', enLabel: 'Backup & CSV', title: 'Backup Data, Impor CSV & Reset', enTitle: 'Data Backup, CSV Import & Reset', keywords: ['backup', 'otomatis', 'harian', 'mingguan', 'bulanan', 'restore', 'json', 'csv', 'excel', 'reset'], answer: 'Backup otomatis nonaktif secara default saat setup awal dan dapat diaktifkan kapan saja oleh Admin di Pengaturan → Backup data (Harian / Mingguan / Bulanan; izinkan automatic downloads di browser jika terblokir). Impor produk massal pakai Template CSV di menu Produk & jasa.', enAnswer: 'Auto backup is off by default on initial setup and can be enabled anytime by Admin in Settings → Data backup (Daily / Weekly / Monthly; allow automatic downloads if blocked). Bulk import products using CSV Template in Products & services.' },
      { id: 'tema', cat: 'Sistem', icon: '🎨', label: 'Tema & gelap', enLabel: 'Theme & dark', title: 'Tema & Mode Gelap', enTitle: 'Theme & Dark Mode', keywords: ['tema', 'warna', 'dark mode', 'gelap', 'terang', 'tampilan', 'logo', 'theme'], answer: 'Ubah warna aksen tema, logo toko, dan Mode gelap di Pengaturan → Tampilan aplikasi. Semua elemen termasuk grafik laporan otomatis mengikuti warna tema yang dipilih.', enAnswer: 'Change accent color, store logo, and Dark mode in Settings → App appearance. All elements including report charts automatically follow the selected theme.' },
      { id: 'pemulihan', cat: 'Sistem', icon: '🔐', label: 'Lupa password', enLabel: 'Forgot password', title: 'Lupa Password & Kode Pemulihan Admin', enTitle: 'Forgot Password & Admin Recovery Code', keywords: ['lupa', 'password', 'sandi', 'reset', 'kode pemulihan', 'recovery', 'admin', 'kasir', 'keamanan'], answer: '1. Admin: Klik Lupa password? di layar login, masukkan Kode Pemulihan (XXXX-XXXX-XXXX), lalu atur password baru. Kode otomatis berganti setelah reset.\n2. Buat ulang kode: Buka Pengaturan → Keamanan & Pemulihan → Buat ulang kode pemulihan (kode lama langsung hangus).\n3. Kasir: Hubungi Admin untuk reset cepat via menu Tim & Akses → Reset Password.', enAnswer: '1. Admin: Click Forgot password? on the login screen, enter the Recovery Code (XXXX-XXXX-XXXX), and set a new password. The code rotates automatically after reset.\n2. Regenerate code: Open Settings → Security & Recovery → Regenerate recovery code (old code becomes invalid).\n3. Cashier: Contact an Admin for a quick reset via Team & Access → Reset Password.' }
    ];
    let activeTab = 'faq';
    let activeCat = '';
    let activeTopic = '';
    let isAiBusy = false;

    const loadAiChat = () => {
      try {
        const raw = localStorage.getItem(AI_CHAT_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch { return []; }
    };
    const saveAiChat = list => {
      try { localStorage.setItem(AI_CHAT_KEY, JSON.stringify(list.slice(-30))); } catch {}
    };
    let aiChat = loadAiChat();

    const formatAiText = raw => {
      const lines = String(raw || '').split(/\r?\n/);
      let html = '', listType = '';
      const closeList = () => { if (listType) { html += `</${listType}>`; listType = ''; } };
      const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      for (const line of lines) {
        const t = line.trim();
        if (!t) { closeList(); continue; }
        const ol = t.match(/^\d+[.)]\s+(.*)$/);
        const ul = t.match(/^[-*•]\s+(.*)$/);
        if (ol) {
          if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
          html += `<li>${inline(ol[1])}</li>`;
        } else if (ul) {
          if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
          html += `<li>${inline(ul[1])}</li>`;
        } else {
          closeList();
          html += `<p>${inline(t)}</p>`;
        }
      }
      closeList();
      return html || `<p>${esc(raw)}</p>`;
    };

    const findRelevantFaq = query => {
      const words = String(query || '').toLowerCase().split(/\s+/).filter(w => w.length >= 2);
      if (!words.length) return null;
      let best = null, bestScore = 0;
      for (const t of HELP_TOPICS) {
        const titleHay = `${t.title} ${t.enTitle} ${t.label} ${t.enLabel}`.toLowerCase();
        const kwHay = t.keywords.join(' ').toLowerCase();
        const bodyHay = `${t.answer} ${t.enAnswer}`.toLowerCase();
        let score = 0;
        for (const w of words) {
          if (kwHay.includes(w)) score += 3;
          if (titleHay.includes(w)) score += 2;
          if (bodyHay.includes(w)) score += 1;
        }
        if (score > bestScore) { bestScore = score; best = t; }
      }
      return bestScore > 0 ? best : null;
    };

    const switchHelpTab = tab => {
      activeTab = tab === 'ai' ? 'ai' : 'faq';
      const isAi = activeTab === 'ai';
      tabFaq?.classList.toggle('active', !isAi);
      tabAi?.classList.toggle('active', isAi);
      tabFaq?.setAttribute('aria-selected', String(!isAi));
      tabAi?.setAttribute('aria-selected', String(isAi));
      faqView?.classList.toggle('hidden', isAi);
      aiView?.classList.toggle('hidden', !isAi);
      if (isAi) { renderAiChat(); setTimeout(() => aiInput?.focus(), 60); }
      else { renderHelp(); setTimeout(() => searchIn?.focus(), 60); }
    };

    const renderHelp = () => {
      const isEn = getLang() === 'en';
      const raw = (searchIn.value || '').trim().toLowerCase();
      const terms = raw.split(/\s+/).filter(Boolean);
      if (chipsEl) {
        chipsEl.innerHTML = HELP_CATS.map(c => `<button type="button" class="help-chip${activeCat === c.id && !raw ? ' active' : ''}" data-hcat="${c.id}">${isEn ? c.enLabel : c.label}</button>`).join('');
        $$('[data-hcat]').forEach(b => b.onclick = () => {
          activeCat = activeCat === b.dataset.hcat ? '' : b.dataset.hcat;
          activeTopic = '';
          searchIn.value = '';
          renderHelp();
        });
      }
      const items = raw
        ? HELP_TOPICS.filter(t => {
            const hay = [t.title, t.enTitle, t.answer, t.enAnswer, t.cat, ...t.keywords].join(' ').toLowerCase();
            return terms.every(w => hay.includes(w));
          })
        : (activeCat ? HELP_TOPICS.filter(t => t.cat === activeCat) : HELP_TOPICS);
      listEl.innerHTML = items.length
        ? items.map(t => {
            const isOpen = raw ? true : activeTopic === t.id;
            return `
              <div class="help-item${isOpen ? ' open' : ''}">
                <button type="button" class="help-acc-btn" data-ht="${t.id}" aria-expanded="${isOpen}">
                  <span class="help-acc-title"><span class="help-acc-ico" aria-hidden="true">${t.icon}</span><span>${esc(isEn ? t.enTitle : t.title)}</span></span>
                  <span class="help-acc-chev" aria-hidden="true">⌄</span>
                </button>
                <div class="help-acc-body">${formatAiText(isEn ? t.enAnswer : t.answer)}</div>
              </div>`;
          }).join('')
        : `<p class="help-empty">${tr('help_empty')}</p>`;
      $$('[data-ht]').forEach(c => c.onclick = () => {
        activeTopic = activeTopic === c.dataset.ht ? '' : c.dataset.ht;
        if (raw) searchIn.value = '';
        renderHelp();
      });
    };

    const renderAiChat = () => {
      if (!aiMsgsEl || !aiPromptsEl) return;
      const isEn = getLang() === 'en';
      const prompts = isEn
        ? ['How to split stock', 'How to close shift', 'Thermal printer setup', 'How to reset Admin password']
        : ['Cara pecah stok', 'Cara tutup shift', 'Koneksi printer thermal', 'Cara reset password Admin'];
      aiPromptsEl.innerHTML = prompts.map(p => `<button type="button" class="help-prompt-chip" data-ai-prompt="${esc(p)}">${esc(p)}</button>`).join('');
      $$('[data-ai-prompt]').forEach(b => b.onclick = () => askAiAssistant(b.dataset.aiPrompt));

      const welcome = {
        role: 'bot',
        text: isEn
          ? 'Hi! Ask me anything about Paw POS features:\n1. Cashier, unit conversion & auto-split stock\n2. Shift / Z-Report, Hold Bill & Debt\n3. Thermal Printer, WA, Backup & Admin Recovery'
          : 'Halo! Tanyakan seputar fitur Paw POS:\n1. Kasir, konversi satuan & pecah stok otomatis\n2. Shift / Z-Report, Tunda / Open Bill & Hutang\n3. Printer Thermal, WA, Backup & Pemulihan Akun',
        time: ''
      };
      const displayList = aiChat.length ? aiChat : [welcome];
      aiMsgsEl.innerHTML = displayList.map(m => `
        <div class="help-msg ${m.role === 'user' ? 'user' : 'bot'}">
          ${m.role === 'user' ? '' : '<span class="help-bot-ava" aria-hidden="true">🤖</span>'}
          <div class="help-msg-bubble">
            ${m.role === 'user' ? `<p>${esc(m.text)}</p>` : formatAiText(m.text)}
            ${m.faqId ? `<button type="button" class="help-ai-faq-btn" data-open-faq="${esc(m.faqId)}">${tr('Lihat di FAQ Offline', 'View in Offline FAQ')}</button>` : ''}
            ${m.time ? `<span class="help-msg-time">${esc(m.time)}</span>` : ''}
          </div>
        </div>
      `).join('') + (isAiBusy ? `<div class="help-msg bot"><span class="help-bot-ava" aria-hidden="true">🤖</span><div class="help-msg-bubble"><p class="muted">${tr('Menyusun jawaban...', 'Thinking...')}</p></div></div>` : '');

      $$('[data-open-faq]').forEach(btn => btn.onclick = () => {
        activeTopic = btn.dataset.openFaq;
        searchIn.value = '';
        switchHelpTab('faq');
      });
      aiMsgsEl.scrollTop = aiMsgsEl.scrollHeight;
    };

    const buildFallbackReply = (reasonText, question) => {
      const match = findRelevantFaq(question);
      const isEn = getLang() === 'en';
      if (match) {
        const title = isEn ? match.enTitle : match.title;
        const ans = isEn ? match.enAnswer : match.answer;
        return {
          text: `${reasonText}\n\n**${title}**\n${ans}`,
          faqId: match.id
        };
      }
      return {
        text: `${reasonText} ${tr('Silakan cek topik lengkap di tab FAQ Offline.', 'Please check the full topics in the Offline FAQ tab.')}`,
        faqId: 'pecah'
      };
    };

    const askAiAssistant = async rawQuestion => {
      const q = String(rawQuestion || '').trim();
      if (!q || isAiBusy) return;
      if (aiInput) aiInput.value = '';
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      aiChat.push({ role: 'user', text: q, time: nowTime });
      saveAiChat(aiChat);

      const cfg = getAiConfig();
      const isEn = getLang() === 'en';
      if (!cfg.enabled || !navigator.onLine || !cfg.endpoint || !cfg.apiKey) {
        const reason = !navigator.onLine
          ? tr('Perangkat sedang offline. Berikut panduan dari FAQ Offline:', 'Device is offline. Here is a guide from Offline FAQ:')
          : (!cfg.enabled
            ? tr('Asisten AI belum diaktifkan di Pengaturan → Asisten AI. Berikut jawaban dari FAQ Offline:', 'AI Assistant is disabled in Settings → AI Assistant. Here is the answer from Offline FAQ:')
            : tr('API key / endpoint AI belum diisi di Pengaturan → Asisten AI. Berikut jawaban dari FAQ Offline:', 'AI API key / endpoint is not set in Settings → AI Assistant. Here is the answer from Offline FAQ:'));
        const fb = buildFallbackReply(reason, q);
        aiChat.push({ role: 'bot', text: fb.text, faqId: fb.faqId, time: nowTime });
        saveAiChat(aiChat);
        renderAiChat();
        return;
      }

      isAiBusy = true;
      if (aiSend) aiSend.disabled = true;
      renderAiChat();

      const sysPrompt = isEn
        ? 'You are the Paw POS Cashier Assistant. Answer concisely using numbered steps (1., 2., 3.) in English. Focus strictly on Paw POS features: Cashier, Shift/Z-Report, Hold/Open Bill, Unit Conversion/Auto-Split Stock, Thermal Printer/RJ11 Cash Drawer, WhatsApp Receipt, Backup, and Admin Recovery/Cashier Password Reset.'
        : 'Anda adalah Asisten Kasir Paw POS. Jawab singkat, jelas, dan terstruktur dengan langkah bernomor (1., 2., 3.) dalam Bahasa Indonesia. Fokus hanya pada fitur Paw POS: Kasir, Shift/Z-Report, Tunda/Open Bill, Konversi Satuan/Pecah Stok otomatis, Printer Thermal/Laci RJ11, Kirim Struk WA, Backup, dan Pemulihan Password Admin/Reset Kasir.';

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        let replyText = '';
        const isGemini = /generativelanguage\.googleapis\.com|:generateContent/i.test(cfg.endpoint);
        if (isGemini) {
          const url = cfg.endpoint.includes('key=') ? cfg.endpoint : `${cfg.endpoint}${cfg.endpoint.includes('?') ? '&' : '?'}key=${encodeURIComponent(cfg.apiKey)}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sysPrompt }] },
              contents: [{ role: 'user', parts: [{ text: q }] }]
            })
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          replyText = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
        } else {
          const res = await fetch(cfg.endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${cfg.apiKey}`
            },
            signal: ctrl.signal,
            body: JSON.stringify({
              model: cfg.model || 'gpt-4o-mini',
              messages: [
                { role: 'system', content: sysPrompt },
                ...aiChat.slice(-6, -1).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
                { role: 'user', content: q }
              ],
              temperature: 0.3
            })
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          replyText = data?.choices?.[0]?.message?.content || '';
        }
        if (!replyText.trim()) throw new Error('Empty response');
        aiChat.push({ role: 'bot', text: replyText.trim(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      } catch {
        const fb = buildFallbackReply(tr('Koneksi AI sedang terkendala. Berikut panduan dari FAQ Offline:', 'AI request failed. Here is a guide from Offline FAQ:'), q);
        aiChat.push({ role: 'bot', text: fb.text, faqId: fb.faqId, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      } finally {
        clearTimeout(timer);
        isAiBusy = false;
        if (aiSend) aiSend.disabled = false;
        saveAiChat(aiChat);
        renderAiChat();
      }
    };

    window._refreshHelpLang = () => {
      if (panel.classList.contains('show')) {
        if (activeTab === 'ai') renderAiChat();
        else renderHelp();
      }
    };
    window._refreshHelpAi = () => {
      aiChat = loadAiChat();
      if (panel.classList.contains('show') && activeTab === 'ai') renderAiChat();
    };
    fab.onclick = () => {
      const open = panel.classList.toggle('show');
      if (open) switchHelpTab(activeTab);
    };
    closeBtn.onclick = () => panel.classList.remove('show');
    if (tabFaq) tabFaq.onclick = () => switchHelpTab('faq');
    if (tabAi) tabAi.onclick = () => switchHelpTab('ai');
    searchIn.oninput = () => { activeTopic = ''; renderHelp(); };
    if (guideLink) guideLink.onclick = () => { panel.classList.remove('show'); navTo('guide'); };
    if (aiForm) aiForm.onsubmit = e => { e.preventDefault(); askAiAssistant(aiInput?.value); };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHelpWidget);
  else initHelpWidget();
  enhancePasswordInputs();

  // PWA Install App
  (() => {
    const installBtns = [$('#installAppBtn'), $('#mobileInstallAppBtn')].filter(Boolean);
    if (!installBtns.length) return;
    let deferredInstallPrompt = null;
    const isStandalone = () =>
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    const isIosSafari = () => {
      const ua = navigator.userAgent || '';
      const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isWebkit = /WebKit/i.test(ua);
      const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
      return isIos && isWebkit && !isOtherIosBrowser;
    };
    const syncInstallButtons = () => {
      const canShow = !isStandalone() && (Boolean(deferredInstallPrompt) || isIosSafari());
      installBtns.forEach(btn => { btn.hidden = !canShow; });
    };
    const showIosInstallGuide = () => {
      modal(`
        <h2>${tr('Pasang Aplikasi di iPhone / iPad', 'Install App on iPhone / iPad')}</h2>
        <p class="panel-sub">${tr('Safari di iOS belum mendukung instalasi otomatis sekali klik. Ikuti langkah berikut:', 'iOS Safari does not support one-click install prompts yet. Follow these steps:')}</p>
        <div class="recovery-note-box">
          <div>1. ${tr('Ketuk ikon <b>Share</b> (kotak dengan panah ke atas) di bar Safari.', 'Tap the <b>Share</b> icon (square with an upward arrow) in Safari.')}</div>
          <div style="margin-top:6px">2. ${tr('Gulir ke bawah lalu pilih <b>Add to Home Screen</b> (Tambahkan ke Layar Utama).', 'Scroll down and select <b>Add to Home Screen</b>.')}</div>
          <div style="margin-top:6px">3. ${tr('Ketuk <b>Add</b> (Tambah) untuk memasang aplikasi.', 'Tap <b>Add</b> to install the app.')}</div>
        </div>
        <div class="modal-actions">
          <button class="primary-btn" data-close type="button">${tr('Mengerti', 'Got it')}</button>
        </div>
      `);
    };
    const handleInstallClick = async () => {
      $('#mobileMoreBackdrop')?.classList.remove('show');
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          deferredInstallPrompt = null;
          syncInstallButtons();
        }
        return;
      }
      if (isIosSafari()) showIosInstallGuide();
    };
    installBtns.forEach(btn => { btn.onclick = handleInstallClick; });
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredInstallPrompt = e;
      syncInstallButtons();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      syncInstallButtons();
      toast(tr('Aplikasi berhasil diinstal', 'App installed'));
    });
    window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', syncInstallButtons);
    syncInstallButtons();
  })();

  // Credits avatar photo lightbox
  const creditsAvatar = $('.credits-avatar');
  const photoModal = $('#photoPreviewModal');
  const photoClose = $('#photoPreviewClose');
  if (creditsAvatar && photoModal) {
    const openPhoto = () => {
      photoModal.classList.add('show');
      photoModal.setAttribute('aria-hidden', 'false');
    };
    const closePhoto = () => {
      photoModal.classList.remove('show');
      photoModal.setAttribute('aria-hidden', 'true');
    };
    creditsAvatar.addEventListener('click', openPhoto);
    creditsAvatar.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPhoto(); }
    });
    if (photoClose) photoClose.addEventListener('click', closePhoto);
    photoModal.addEventListener('click', e => {
      if (e.target === photoModal) closePhoto();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && photoModal.classList.contains('show')) closePhoto();
    });
  }
})();
