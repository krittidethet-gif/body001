/* ==========================================================
   Body Scent — shared script (product / order / admin)
   Each page is detected by the element IDs it contains.
   ========================================================== */

const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbycvthctCMfj1PLNOAtwKjWshItcb-UY6KtsfShHRvEl4DxizlOnaPT5HcXKbzXTfpn/exec';

const SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ4FUzbRjvWUQvTqVFLxhCFpMfNz1iqklAanDKinJEhdZStvejs0YljaAMHtzUUrCMwkrner_BeCGKD/pub?gid=0&single=true&output=csv';

const MOODS = [
  { key: 'all',       label: 'ทั้งหมด' },
  { key: 'fresh',     label: 'Fresh' },
  { key: 'sweet',     label: 'Sweet' },
  { key: 'confident', label: 'Confident' },
  { key: 'romance',   label: 'Romance' }
];

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('product-list')) initProductPage();
  if (document.getElementById('orderForm'))    initOrderPage();
  if (document.getElementById('ordersTable'))  initAdminPage();
});

/* ==========================================================
   1) product.html
   ========================================================== */
function initProductPage() {
  const filterBar = document.getElementById('filter-bar');
  const list = document.getElementById('product-list');
  let products = [];

  const params = new URLSearchParams(window.location.search);
  const requested = (params.get('mood') || '').toLowerCase();
  let activeMood = MOODS.some(m => m.key === requested) ? requested : 'all';

  function renderFilters() {
    if (!filterBar) return;
    filterBar.innerHTML = '';
    MOODS.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn' + (m.key === activeMood ? ' is-active' : '');
      btn.dataset.mood = m.key === 'all' ? '' : m.key;
      btn.textContent = m.label;
      if (m.key !== 'all') {
        const dot = document.createElement('span');
        dot.className = 'mood-dot';
        btn.prepend(dot);
      }
      btn.addEventListener('click', () => {
        activeMood = m.key;
        renderFilters();
        renderProducts();
      });
      filterBar.appendChild(btn);
    });
  }

  function createCard(p) {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.mood = p.mood;

    const media = document.createElement('div');
    media.className = 'product-card__media';
    const img = document.createElement('img');
    img.src = p.image;
    img.alt = p.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
    media.appendChild(img);

    const mood = document.createElement('div');
    mood.className = 'product-card__mood';
    const dot = document.createElement('span');
    dot.className = 'mood-dot';
    mood.append(dot, p.mood.charAt(0).toUpperCase() + p.mood.slice(1));

    const name = document.createElement('h3');
    name.className = 'product-card__name';
    name.textContent = p.name;

    const meta = document.createElement('div');
    meta.className = 'product-card__meta';
    const size = document.createElement('span');
    size.className = 'product-card__size';
    size.textContent = p.size || (p.type === 'rollon' ? 'โรลออน' : '');
    const price = document.createElement('span');
    price.className = 'price';
    price.textContent = Number(p.price).toLocaleString('th-TH');
    const unit = document.createElement('small');
    unit.textContent = 'บาท';
    price.appendChild(unit);
    meta.append(size, price);

    const buy = document.createElement('a');
    buy.className = 'btn btn--accent btn--block';
    buy.textContent = 'สั่งซื้อ';
    buy.href =
      'order.html?item=' + encodeURIComponent(p.name) +
      '&price=' + encodeURIComponent(p.price);

    card.append(media, mood, name, meta, buy);
    return card;
  }

  function renderProducts() {
    list.innerHTML = '';
    const shown = activeMood === 'all'
      ? products
      : products.filter(p => p.mood === activeMood);

    if (!shown.length) {
      const empty = document.createElement('p');
      empty.className = 'text-soft';
      empty.textContent = 'ไม่พบสินค้าในหมวดนี้';
      list.appendChild(empty);
      return;
    }
    shown.forEach(p => list.appendChild(createCard(p)));
  }

  renderFilters();
  list.textContent = 'กำลังโหลดสินค้า...';

  fetch('products.json')
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(data => {
      products = data;
      renderProducts();
    })
    .catch(err => {
      console.error(err);
      list.textContent = 'โหลดสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง';
    });
}

/* ==========================================================
   2) order.html
   ========================================================== */
function initOrderPage() {
  const form = document.getElementById('orderForm');
  const params = new URLSearchParams(window.location.search);

  const itemsEl = document.getElementById('items');
  const totalEl = document.getElementById('total');

  const item = params.get('item');
  const price = params.get('price');
  if (item && itemsEl) itemsEl.value = item;
  if (price && totalEl) totalEl.value = price;

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const payload = {
      customerName: document.getElementById('customerName').value.trim(),
      contact:      document.getElementById('contact').value.trim(),
      items:        itemsEl.value.trim(),
      total:        totalEl.value.trim(),
      note:         document.getElementById('note').value.trim()
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });
}

/* ==========================================================
   3) admin.html
   ========================================================== */

/* CSV parser (no external library): handles quoted fields,
   escaped quotes (""), commas and line breaks inside quotes. */
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // strip BOM
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  return rows.filter(r => r.some(cell => cell.trim() !== ''));
}

function initAdminPage() {
  const tbody = document.querySelector('#ordersTable tbody');
  const COLS = 6;

  function message(text) {
    tbody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = COLS;
    td.textContent = text;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  /* Find columns by header name so an extra column (e.g. quantity)
     in the sheet does not shift the data. Falls back to position. */
  function findIndex(headers, keyword, fallback) {
    const i = headers.findIndex(h => h.includes(keyword));
    return i >= 0 ? i : fallback;
  }

  message('กำลังโหลดข้อมูล...');

  fetch(SHEET_CSV_URL, { cache: 'no-store' })
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    })
    .then(text => {
      const rows = parseCSV(text);
      if (rows.length < 2) { message('ยังไม่มีรายการสั่งซื้อ'); return; }

      const headers = rows[0].map(h => h.trim());
      const last = headers.length - 1;
      const cols = [
        findIndex(headers, 'วันเวลา', 0),
        findIndex(headers, 'ชื่อ', 1),
        findIndex(headers, 'เบอร์', 2),
        findIndex(headers, 'รายการ', 3),
        findIndex(headers, 'เงิน', Math.max(last - 1, 0)),
        findIndex(headers, 'หมายเหตุ', last)
      ];

      const data = rows.slice(1).reverse(); // newest first
      tbody.innerHTML = '';
      data.forEach(r => {
        const tr = document.createElement('tr');
        cols.forEach(ci => {
          const td = document.createElement('td');
          td.textContent = (r[ci] || '').trim();
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    })
    .catch(err => {
      console.error(err);
      message('โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง');
    });
}
