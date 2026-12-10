/**
 * Revasser shop sheet: orders and products.
 *
 * Orders tab: the website writes each order here and emails you. Track Order on
 * the website reads the Status column, so change Status as the order moves.
 *
 * Products tab: the website reads prices, stock and visibility from here every
 * few minutes. New pieces added in Pages CMS appear here by themselves.
 * Cost Price, Profit Margin % and Notes are never sent to the website.
 *
 * Setup (once): Extensions → Apps Script, paste this file, run `setup`,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Requests without the secret are refused, so "Anyone" only means "anyone holding the secret".
 */

const TAB = 'Orders';
const STATUSES = ['New', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
const HEADERS = [
  'Order no', 'Date', 'Status', 'Name', 'Mobile', 'Email', 'District', 'Area / thana', 'Address',
  'Items', 'Subtotal', 'Delivery', 'Total', 'Payment', 'Customer note', 'Message for customer',
];

const PRODUCTS_TAB = 'Products';
const AVAILABILITY = ['In stock', 'Pre-order', 'Sold out', 'Confirm by phone'];
// The website reads only Product Id, Regular Price, Promo Price, In Stock, Availability and Show on website.
const PRODUCT_HEADERS = [
  'Product Id', 'Product Name', 'Category', 'Brand', 'Colour / Size', 'Regular Price', 'Promo Price',
  'In Stock', 'Availability', 'Show on website', 'Cost Price', 'Profit Margin %', 'Image', 'Notes',
];

/** Run once from the editor. It prepares the tabs and prints the secret for Vercel. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) {
    props.setProperty('SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  SpreadsheetApp.getActive().setSpreadsheetTimeZone('Asia/Dhaka');
  ordersTab_();
  productsTab_();
  couponsTab_();
  console.log('ORDERS_SECRET for Vercel: ' + props.getProperty('SECRET'));
}

/**
 * Run once from the editor before using the admin dashboard. It prints a second secret for the
 * Vercel setting ADMIN_SHEET_SECRET. Reports are refused without it, so the website's ordering
 * secret alone cannot read your whole order list.
 */
function setupAdmin() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_SECRET')) {
    props.setProperty('ADMIN_SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  console.log('ADMIN_SHEET_SECRET for Vercel: ' + props.getProperty('ADMIN_SECRET'));
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ error: 'bad request' });
  }
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || body.secret !== secret) return reply_({ error: 'forbidden' });
  // Admin dashboard actions need the second secret as well.
  if (['report', 'admin_products', 'update_product', 'admin_orders', 'update_order', 'admin_coupons', 'save_coupon', 'log', 'admin_activity', 'admin_team', 'save_team'].indexOf(body.action) >= 0) {
    const admin = PropertiesService.getScriptProperties().getProperty('ADMIN_SECRET');
    if (!admin || body.admin !== admin) return reply_({ error: 'admin forbidden' });
    if (body.action === 'report') return reply_(report_());
    if (body.action === 'admin_products') return reply_(adminProducts_());
    if (body.action === 'admin_orders') return reply_(adminOrders_());
    if (body.action === 'admin_coupons') return reply_(adminCoupons_());
    if (body.action === 'admin_activity') return reply_(adminActivity_());
    if (body.action === 'admin_team') return reply_(adminTeam_());
    if (body.action === 'save_team') return reply_(saveTeam_(String(body.email || ''), body.next || null, String(body.by || '')));
    if (body.action === 'log') return reply_(log_(String(body.by || ''), String(body.subject || ''), String(body.field || ''), String(body.oldValue || ''), String(body.newValue || '')));
    if (body.action === 'save_coupon') return reply_(saveCoupon_(String(body.code || ''), body.expected || null, body.next || {}, String(body.by || '')));
    if (body.action === 'update_order') return reply_(updateOrder_(String(body.orderNo || ''), body.expected || {}, body.changes || {}, String(body.stock || ''), String(body.by || '')));
    return reply_(updateProduct_(String(body.id || ''), body.expected || {}, body.changes || {}, String(body.by || '')));
  }
  if (body.action === 'create') return reply_(create_(body.order || {}));
  if (body.action === 'track') return reply_(track_(String(body.orderNo || ''), String(body.phone || '')));
  if (body.action === 'history') return reply_(history_(String(body.email || '')));
  if (body.action === 'coupon') return reply_(coupon_(String(body.code || ''), Number(body.subtotal) || 0));
  if (body.action === 'catalog') return reply_(catalog_(Array.isArray(body.products) ? body.products : []));
  return reply_({ error: 'unknown action' });
}

function create_(o) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  // The website sends one key per checkout. If the same key comes back (the shopper pressed again
  // after a slow answer), the first order is returned instead of saving a second one.
  const cache = CacheService.getScriptCache();
  const requestKey = /^[A-Za-z0-9-]{16,64}$/.test(String(o.requestId || '')) ? 'order-request:' + o.requestId : '';
  // Set when this bKash/Nagad Transaction ID is already on another order. The order is still saved.
  let flag = '';
  try {
    if (requestKey) {
      const seen = cache.get(requestKey);
      if (seen) {
        const first = JSON.parse(seen);
        return { ok: true, repeat: true, orderNo: first.orderNo, total: first.total };
      }
    }
    const lines = Array.isArray(o.lines) ? o.lines : [];
    // Firm limits against flooding, checked under the lock before anything is changed.
    const busy = tooManyOrders_(o.phone);
    if (busy) return busy;
    // Final word on stock: the sheet, under the lock, so two customers cannot buy the last piece.
    const short = shortOfStock_(lines);
    if (short) return short;
    const sheet = ordersTab_();
    const col = columns_(sheet);
    flag = repeatedTrxId_(sheet, col, o.trxId);
    const row = new Array(sheet.getLastColumn()).fill('');
    const put = (name, value) => { if (col[name] !== undefined) row[col[name]] = value; };
    put('Order no', text_(o.orderNo));
    put('Date', new Date());
    put('Status', 'New');
    put('Name', text_(o.name));
    // The apostrophe keeps the leading 0: Sheets would otherwise read the number as 1712345678.
    put('Mobile', "'" + String(o.phone || ''));
    put('Email', text_(o.email));
    put('District', text_(o.district));
    put('Area / thana', text_(o.area));
    put('Address', text_(o.address));
    put('Items', text_(o.items));
    put('Subtotal', Number(o.subtotal) || 0);
    put('Delivery', Number(o.delivery) || 0);
    put('Total', Number(o.total) || 0);
    put('Discount', Number(o.discount) || 0);
    put('Coupon', text_(o.coupon));
    put('Account', text_(o.account));
    put('Payment', text_(o.payment));
    put('Customer note', text_(o.note));
    put('Payment flag', text_(flag));
    sheet.appendRow(row);
    const added = sheet.getLastRow();
    const taken = takeStock_(lines);
    // What was taken from stock, so a cancelled order can be put back. "-" means nothing was counted.
    if (col['Lines'] !== undefined) sheet.getRange(added, col['Lines'] + 1).setValue(taken || '-');
    if (requestKey) cache.put(requestKey, JSON.stringify({ orderNo: String(o.orderNo), total: Number(o.total) || 0 }), 21600);
  } finally {
    lock.releaseLock();
  }

  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: (flag ? 'CHECK PAYMENT · ' : '') + 'New order ' + o.orderNo + ' · Tk ' + o.total,
      body: [
        'New website order ' + o.orderNo,
        ...(flag ? ['', flag + '. Check this payment in your ' + String(o.payment).split(' · ')[0] + ' app before shipping.'] : []),
        '',
        o.items,
        '',
        'Subtotal: Tk ' + o.subtotal,
        'Delivery: Tk ' + o.delivery,
        Number(o.discount) > 0 ? 'Discount (' + o.coupon + '): - Tk ' + o.discount : '',
        'Total: Tk ' + o.total + ' (' + o.payment + ')',
        '',
        o.name + ', ' + o.phone + (o.email ? ', ' + o.email : ''),
        [o.address, o.area, o.district].filter(String).join(', '),
        o.note ? 'Note: ' + o.note : '',
        '',
        'Call the customer to confirm, then change Status in the sheet:',
        SpreadsheetApp.getActive().getUrl(),
      ].join('\n'),
    });
  } catch (err) {
    // The order is already saved. A failed alert email must not lose it.
    console.error('Order email failed: ' + err);
  }
  buyerEmail_(o);
  return { ok: true };
}

// ---------- Buyer confirmation ----------
// The website the buyer ordered on, for the tracking link in their email.
const SHOP_URL = 'https://www.revasserbd.shop';

/**
 * A copy of the order for the buyer, when they typed an email at checkout. It comes from the owner's
 * Gmail, so a reply reaches the shop. It never blocks or undoes an order, and it leaves room in the
 * daily email allowance for the owner's own new-order emails.
 * The address is unverified, so the name, street address and other free text the buyer typed are
 * left out: otherwise anyone could make the shop email their own words to a stranger.
 */
function buyerEmail_(o) {
  try {
    const to = String(o.email || '').trim();
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) || to.length > 120) return;
    if (MailApp.getRemainingDailyQuota() < 10) return;
    const wallet = String(o.payment || '').split(' · ')[0];
    const cod = wallet === 'Cash on Delivery';
    const money = (n) => 'Tk ' + Number(n || 0).toLocaleString('en-US');
    const track = SHOP_URL + '/track-order?ref=' + encodeURIComponent(String(o.orderNo));
    MailApp.sendEmail({
      to: to,
      name: 'Revasser',
      subject: 'Your Revasser order ' + o.orderNo,
      body: [
        'Hello,',
        '',
        'Thank you for your order. Here is your copy.',
        '',
        'Order number: ' + o.orderNo,
        '',
        String(o.items || '').replace(/ @ Tk (\d+)/g, (m, p) => ', ' + money(p) + ' each'),
        '',
        'Subtotal: ' + money(o.subtotal),
        'Delivery: ' + money(o.delivery),
        Number(o.discount) > 0 ? 'Discount (' + o.coupon + '): - ' + money(o.discount) : null,
        'Total: ' + money(o.total),
        '',
        'Payment: ' + (cod ? 'Cash on Delivery, paid when it arrives.' : wallet + '. We check your Transaction ID before we send your order.'),
        'Delivery district: ' + o.district,
        '',
        'We will call you on ' + o.phone + ' to confirm before we send it.',
        'Track your order: ' + track,
        '',
        'Questions? Just reply to this email.',
        'Revasser',
      ].filter((line) => line !== null).join('\n'),
    });
  } catch (err) {
    console.error('Buyer email failed: ' + err);
  }
}

/**
 * The orders that already carry this bKash/Nagad Transaction ID, as a note for staff, or '' when
 * none do. Older rows hold the ID only inside the Payment text ("bKash · TrxID ABC123 ..."), so that
 * text is searched. Called under the order lock.
 */
function repeatedTrxId_(sheet, col, trxId) {
  const wanted = String(trxId || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6,20}$/.test(wanted) || col['Payment'] === undefined || col['Order no'] === undefined) return '';
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return '';
  const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
  const found = values
    .filter((r) => {
      const m = String(r[col['Payment']]).toUpperCase().match(/TRXID\s+([A-Z0-9]+)/);
      return m && m[1] === wanted;
    })
    .map((r) => String(r[col['Order no']]).trim())
    .filter(String);
  if (!found.length) return '';
  const shown = found.slice(-3).join(', ') + (found.length > 3 ? ' and ' + (found.length - 3) + ' more' : '');
  return 'Repeated TrxID: also on ' + shown;
}

/**
 * Stops a script from flooding the sheet with fake orders. Counts the last hour of orders: at most
 * MAX_ORDERS_PER_MOBILE_HOUR (default 3) from one mobile and MAX_ORDERS_PER_HOUR (default 60) in all.
 * Both numbers can be changed under Project Settings > Script Properties.
 */
function tooManyOrders_(phone) {
  const props = PropertiesService.getScriptProperties();
  const number = (name, fallback) => { const n = Number(props.getProperty(name)); return n > 0 ? n : fallback; };
  const perMobile = number('MAX_ORDERS_PER_MOBILE_HOUR', 3);
  const overall = number('MAX_ORDERS_PER_HOUR', 60);
  const sheet = ordersTab_();
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return null;
  const col = columns_(sheet);
  if (col['Date'] === undefined || col['Mobile'] === undefined) return null;
  const first = Math.max(2, sheet.getLastRow() - 299);
  const values = sheet.getRange(first, 1, sheet.getLastRow() - first + 1, sheet.getLastColumn()).getValues();
  const since = Date.now() - 3600000;
  const digits = (v) => String(v).replace(/\D/g, '');
  const mine = digits(phone);
  let all = 0;
  let same = 0;
  values.forEach((r) => {
    const when = r[col['Date']] instanceof Date ? r[col['Date']].getTime() : new Date(String(r[col['Date']])).getTime();
    if (!(when >= since)) return;
    all++;
    if (mine && digits(r[col['Mobile']]) === mine) same++;
  });
  return same >= perMobile || all >= overall ? { error: 'limit' } : null;
}

/** Returns an error when a counted piece has fewer left than ordered (pre-orders are never short). */
function shortOfStock_(lines) {
  if (!lines.length) return null;
  const sheet = productsTab_();
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return null;
  const col = columns_(sheet);
  if (col['Product Id'] === undefined || col['In Stock'] === undefined) return null;
  const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
  for (const line of lines) {
    const row = values.find((r) => String(r[col['Product Id']]).trim() === String(line.id));
    if (!row) continue;
    const left = count_(row[col['In Stock']]);
    const preorder = col['Availability'] !== undefined && String(row[col['Availability']]).trim() === 'Pre-order';
    if (left !== null && !preorder && Number(line.quantity) > left) {
      return { error: 'stock', id: String(line.id), left: Math.max(0, left), name: String(row[col['Product Name']] || line.id) };
    }
  }
  return null;
}

/**
 * Lowers In Stock for each ordered piece, where you keep a count. Blank counts are left alone.
 * Returns what was lowered, as "product-id:2, other-id:1".
 */
function takeStock_(lines) {
  if (!lines.length) return '';
  const sheet = productsTab_();
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return '';
  const col = columns_(sheet);
  if (col['Product Id'] === undefined || col['In Stock'] === undefined) return '';
  const taken = [];
  const ids = sheet.getRange(2, col['Product Id'] + 1, rows, 1).getValues().map((r) => String(r[0]).trim());
  const stock = sheet.getRange(2, col['In Stock'] + 1, rows, 1);
  const counts = stock.getValues();
  lines.forEach((line) => {
    const i = ids.indexOf(String(line.id));
    const qty = Number(line.quantity) || 0;
    if (i < 0 || qty <= 0) return;
    const current = counts[i][0];
    if (current === '' || current === null || isNaN(Number(current))) return;
    counts[i][0] = Number(current) - qty;
    taken.push(String(line.id) + ':' + qty);
  });
  stock.setValues(counts);
  return taken.join(', ');
}

/**
 * The website sends its product list. Missing pieces are added as new rows, then
 * the public columns of every row are returned. Private columns never leave the sheet.
 */
function catalog_(products) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = productsTab_();
    const col = columns_(sheet);
    const width = sheet.getLastColumn();
    const known = {};
    const existing = sheet.getLastRow() - 1;
    if (existing > 0) {
      sheet.getRange(2, col['Product Id'] + 1, existing, 1).getValues()
        .forEach((r) => { known[String(r[0]).trim()] = true; });
    }
    products.forEach((p) => {
      const id = String(p.id || '').trim();
      if (!/^[a-z0-9ঀ-৿-]{1,120}$/.test(id) || known[id]) return;
      known[id] = true;
      const row = new Array(width).fill('');
      const put = (name, value) => { if (col[name] !== undefined) row[col[name]] = value; };
      put('Product Id', id);
      put('Product Name', text_(p.name));
      put('Category', text_(p.category));
      put('Colour / Size', text_(p.options));
      if (Number(p.price) > 0) put('Regular Price', Number(p.price));
      put('Availability', AVAILABILITY.indexOf(p.availability) >= 0 ? p.availability : 'Confirm by phone');
      put('Show on website', 'Yes');
      put('Image', text_(p.image));
      sheet.appendRow(row);
      const at = sheet.getLastRow();
      if (col['Profit Margin %'] !== undefined) sheet.getRange(at, col['Profit Margin %'] + 1).setFormula(marginFormula_(col, at));
    });

    const rows = sheet.getLastRow() - 1;
    const out = {};
    if (rows < 1) return { products: out };
    const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
    const cell = (r, name) => (col[name] === undefined ? '' : r[col[name]]);
    values.forEach((r) => {
      const id = String(cell(r, 'Product Id')).trim();
      if (!id) return;
      out[id] = {
        name: String(cell(r, 'Product Name')).trim(),
        regular: positive_(cell(r, 'Regular Price')),
        promo: positive_(cell(r, 'Promo Price')),
        stock: count_(cell(r, 'In Stock')),
        availability: AVAILABILITY.indexOf(String(cell(r, 'Availability')).trim()) >= 0 ? String(cell(r, 'Availability')).trim() : '',
        show: !/^(no|n|false|0|hide|hidden)$/i.test(String(cell(r, 'Show on website')).trim()),
      };
    });
    return { products: out };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Coupons tab: Code, Type (percent or taka), Value, Minimum order, Active (Yes/No), Expires (a date,
 * or empty for no end date). Empty tab: no codes work.
 */
function couponsTab_() {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName('Coupons');
  if (!sheet) {
    sheet = book.insertSheet('Coupons');
    sheet.getRange(1, 1, 1, 5).setValues([['Code', 'Type', 'Value', 'Minimum order', 'Active']]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange(2, 2, sheet.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['percent', 'taka'], true).setAllowInvalid(false).build());
    sheet.getRange(2, 5, sheet.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  }
  // Added on the end for sheets made before coupons could expire, so existing codes keep working.
  if (columns_(sheet)['Expires'] === undefined) {
    sheet.getRange(1, sheet.getLastColumn() + 1).setValue('Expires').setFontWeight('bold')
      .setNote('Last day the code works (Dhaka time). Empty: no end date.');
  }
  return sheet;
}

/** Today's date in Dhaka (UTC+6, no daylight saving) as YYYY-MM-DD. */
function dhakaToday_() {
  return new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
}

/**
 * A coupon's end date as YYYY-MM-DD, '' when the cell is empty, or the cell's own text when it is not
 * a date (such a code is refused until the date is fixed).
 */
function expiryText_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    // Sheets keeps a date as midnight in the sheet's time zone (Dhaka).
    return isNaN(v.getTime()) ? 'not a date' : new Date(v.getTime() + 6 * 3600000).toISOString().slice(0, 10);
  }
  return String(v === undefined || v === null ? '' : v).trim();
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function coupon_(code, subtotal) {
  const wanted = code.trim().toUpperCase();
  const sheet = couponsTab_();
  const rows = sheet.getLastRow() - 1;
  if (!wanted || rows < 1) return { error: 'invalid' };
  const col = columns_(sheet);
  const row = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues()
    .find((r) => String(r[col['Code']]).trim().toUpperCase() === wanted);
  if (!row || String(row[col['Active']]).trim().toLowerCase() !== 'yes') return { error: 'invalid' };
  const expires = col['Expires'] === undefined ? '' : expiryText_(row[col['Expires']]);
  if (expires && !DATE_ONLY.test(expires)) return { error: 'invalid' };
  // The code works until the end of its last day.
  if (expires && dhakaToday_() > expires) return { error: 'expired' };
  const value = Number(row[col['Value']]) || 0;
  const minimum = Number(row[col['Minimum order']]) || 0;
  if (value <= 0) return { error: 'invalid' };
  if (subtotal < minimum) return { error: 'minimum', minimum: minimum };
  const off = String(row[col['Type']]).trim().toLowerCase() === 'percent' ? Math.floor((subtotal * Math.min(value, 100)) / 100) : value;
  return { ok: true, code: wanted, discount: Math.min(off, subtotal) };
}

function track_(orderNo, phone) {
  const sheet = ordersTab_();
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return { error: 'not found' };
  const col = columns_(sheet);
  const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getDisplayValues();
  const wanted = orderNo.trim().toUpperCase();
  const row = values.find((r) => String(r[col['Order no']]).trim().toUpperCase() === wanted);
  // The whole mobile number must match, so nobody can look up someone else's order.
  if (!row || mobile_(row[col['Mobile']]) !== mobile_(phone) || !mobile_(phone)) return { error: 'not found' };
  return {
    orderNo: row[col['Order no']],
    date: row[col['Date']],
    status: row[col['Status']],
    items: row[col['Items']],
    total: row[col['Total']],
    district: row[col['District']],
    message: col['Message for customer'] === undefined ? '' : row[col['Message for customer']],
  };
}

/**
 * Orders placed while signed in with this Google account. Newest first.
 * The email typed at checkout is not used: anyone can type someone else's email.
 */
function history_(email) {
  const wanted = email.trim().toLowerCase();
  const sheet = ordersTab_();
  const rows = sheet.getLastRow() - 1;
  if (!wanted || rows < 1) return { orders: [] };
  const col = columns_(sheet);
  const cell = (r, name) => (col[name] === undefined ? '' : String(r[col[name]]));
  const mine = (r) => cell(r, 'Account').trim().toLowerCase() === wanted;
  return {
    orders: sheet.getRange(2, 1, rows, sheet.getLastColumn()).getDisplayValues()
      .filter(mine).reverse().slice(0, 30)
      .map((r) => ({ orderNo: cell(r, 'Order no'), date: cell(r, 'Date'), status: cell(r, 'Status'), items: cell(r, 'Items'), total: cell(r, 'Total') })),
  };
}

/**
 * For the admin dashboard. Only reads: it never creates tabs, adds columns or changes cells.
 * Names, phone numbers, emails, addresses, notes and cost prices are not sent.
 */
function report_() {
  const book = SpreadsheetApp.getActive();
  const read = (tab) => {
    const sheet = book.getSheetByName(tab);
    if (!sheet || sheet.getLastRow() < 2) return [];
    const col = columns_(sheet);
    return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
      .map((r) => (name) => (col[name] === undefined ? '' : r[col[name]]));
  };
  const text = (v) => String(v).trim();
  const money = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
  const date = (v) => {
    const d = Object.prototype.toString.call(v) === '[object Date]' ? v : new Date(String(v));
    return isNaN(d.getTime()) ? '' : d.toISOString();
  };
  const orders = read(TAB).filter((c) => text(c('Order no'))).slice(-5000).map((c) => ({
    orderNo: text(c('Order no')),
    date: date(c('Date')),
    status: text(c('Status')),
    items: text(c('Items')),
    subtotal: money(c('Subtotal')),
    delivery: money(c('Delivery')),
    discount: money(c('Discount')),
    total: money(c('Total')),
    coupon: text(c('Coupon')),
    district: text(c('District')),
    // Only the method, never the transaction ID.
    payment: text(c('Payment')).split(' · ')[0],
  }));
  const products = read(PRODUCTS_TAB).filter((c) => text(c('Product Id'))).map((c) => ({
    id: text(c('Product Id')),
    name: text(c('Product Name')),
    regular: positive_(c('Regular Price')),
    promo: positive_(c('Promo Price')),
    stock: count_(c('In Stock')),
    show: !/^(no|n|false|0|hide|hidden)$/i.test(text(c('Show on website'))),
  }));
  return { ok: true, orders: orders, products: products };
}

// The product cells the admin dashboard may change. Cost Price, Margin and Notes are never touched.
const EDITABLE = {
  name: 'Product Name', regular: 'Regular Price', promo: 'Promo Price', stock: 'In Stock',
  availability: 'Availability', show: 'Show on website',
};

function productValues_(cell) {
  return {
    name: String(cell('Product Name')).trim(),
    regular: positive_(cell('Regular Price')),
    promo: positive_(cell('Promo Price')),
    stock: count_(cell('In Stock')),
    availability: String(cell('Availability')).trim(),
    show: !/^(no|n|false|0|hide|hidden)$/i.test(String(cell('Show on website')).trim()),
  };
}

/** For the admin Products screen. Only reads. */
function adminProducts_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(PRODUCTS_TAB);
  if (!sheet || sheet.getLastRow() < 2) return { ok: true, products: [] };
  const col = columns_(sheet);
  const products = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues().map((r) => {
    const cell = (name) => (col[name] === undefined ? '' : r[col[name]]);
    const p = productValues_(cell);
    p.id = String(cell('Product Id')).trim();
    p.category = String(cell('Category')).trim();
    p.image = String(cell('Image')).trim();
    return p;
  }).filter((p) => p.id);
  return { ok: true, products: products };
}

function validProduct_(p) {
  const whole = (v, min, max) => v === null || (typeof v === 'number' && Math.floor(v) === v && v >= min && v <= max);
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 120 || /[\u0000-\u001f]/.test(p.name)) return 'name';
  if (!whole(p.regular, 1, 10000000)) return 'regular';
  if (!whole(p.promo, 1, 10000000) || (p.promo !== null && (p.regular === null || p.promo >= p.regular))) return 'promo';
  // Below 0 happens when pre-orders are taken with nothing in stock.
  if (!whole(p.stock, -10000, 100000)) return 'stock';
  if (p.availability !== '' && AVAILABILITY.indexOf(p.availability) < 0) return 'availability';
  if (typeof p.show !== 'boolean') return 'show';
  return '';
}

/**
 * Changes some cells of one product. `expected` holds what the admin saw: if a cell being changed
 * is different now (for example an order lowered the stock), nothing is written.
 */
function updateProduct_(id, expected, changes, by) {
  const fields = Object.keys(changes).filter((f) => EDITABLE.hasOwnProperty(f));
  if (!id || !fields.length || fields.length !== Object.keys(changes).length) return { error: 'bad request' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = productsTab_();
    const col = columns_(sheet);
    if (col['Product Id'] === undefined || fields.some((f) => col[EDITABLE[f]] === undefined)) return { error: 'missing column' };
    const rows = sheet.getLastRow() - 1;
    if (rows < 1) return { error: 'not found' };
    const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
    const matches = values.map((r, i) => i).filter((i) => String(values[i][col['Product Id']]).trim() === id);
    if (!matches.length) return { error: 'not found' };
    if (matches.length > 1) return { error: 'duplicate' };
    const at = matches[0];
    const current = productValues_((name) => (col[name] === undefined ? '' : values[at][col[name]]));
    current.id = id;
    if (fields.some((f) => expected[f] !== current[f])) return { error: 'conflict', product: current };

    const next = Object.assign({}, current);
    fields.forEach((f) => { next[f] = typeof changes[f] === 'string' ? changes[f].trim() : changes[f]; });
    // Cells you typed yourself and that are not being changed are not judged.
    const check = Object.assign({ regular: null, promo: null }, next);
    if (fields.indexOf('name') < 0) check.name = 'unchanged';
    if (fields.indexOf('availability') < 0) check.availability = '';
    if (fields.indexOf('stock') < 0) check.stock = null;
    if (fields.indexOf('regular') < 0 && fields.indexOf('promo') < 0) { check.regular = null; check.promo = null; }
    const wrong = validProduct_(check);
    if (wrong) return { error: 'invalid', field: wrong };

    const log = activityTab_();
    fields.forEach((f) => {
      if (next[f] === current[f]) return;
      const show = (v) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v === null ? '' : v);
      const write = typeof next[f] === 'string' ? text_(next[f]) : show(next[f]);
      sheet.getRange(at + 2, col[EDITABLE[f]] + 1).setValue(write);
      const kept = (v) => (typeof v === 'string' ? text_(v) : v);
      log.appendRow([new Date(), text_(by), id, EDITABLE[f], kept(show(current[f])), kept(show(next[f]))]);
    });
    return { ok: true, product: next };
  } finally {
    lock.releaseLock();
  }
}

/** For the admin Coupons screen. Only reads: it never creates the tab or changes cells. */
function adminCoupons_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName('Coupons');
  if (!sheet || sheet.getLastRow() < 2) return { ok: true, coupons: [] };
  const col = columns_(sheet);
  const coupons = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
    .map((r) => couponValues_((name) => (col[name] === undefined ? '' : r[col[name]])))
    .filter((c) => c.code);
  return { ok: true, coupons: coupons };
}

function couponValues_(cell) {
  return {
    code: String(cell('Code')).trim().toUpperCase(),
    type: String(cell('Type')).trim().toLowerCase(),
    value: Number(cell('Value')) || 0,
    minimum: Number(cell('Minimum order')) || 0,
    active: String(cell('Active')).trim().toLowerCase() === 'yes',
    expires: expiryText_(cell('Expires')),
  };
}

/** True for a real calendar date written as YYYY-MM-DD (so 2026-02-30 is refused). */
function realDate_(v) {
  if (typeof v !== 'string' || !DATE_ONLY.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/**
 * Adds a coupon (`expected` is null) or changes one. Codes are never deleted or renamed.
 * `expected` holds what the admin saw: if the row differs now, nothing is written.
 */
function saveCoupon_(code, expected, next, by) {
  const names = { type: 'Type', value: 'Value', minimum: 'Minimum order', active: 'Active', expires: 'Expires' };
  const whole = (v, min, max) => typeof v === 'number' && Math.floor(v) === v && v >= min && v <= max;
  if (typeof next !== 'object' || Object.keys(next).some((f) => !names.hasOwnProperty(f))) return { error: 'bad request' };
  // An older admin page sends no end date: that field is then left as it is.
  const fields = Object.keys(names).filter((f) => f !== 'expires' || next.expires !== undefined);
  if (typeof next.active !== 'boolean') return { error: 'invalid', field: 'active' };
  if (next.expires !== undefined && !(next.expires === '' || realDate_(next.expires))) return { error: 'invalid', field: 'expires' };
  // Switching a code off is always allowed, even if its other cells were typed wrongly by hand.
  const offOnly = !!expected && !next.active && fields.filter((f) => f !== 'active').every((f) => next[f] === expected[f]);
  if (!offOnly) {
    if (next.type !== 'percent' && next.type !== 'taka') return { error: 'invalid', field: 'type' };
    if (!whole(next.value, 1, next.type === 'percent' ? 100 : 1000000)) return { error: 'invalid', field: 'value' };
    if (!whole(next.minimum, 0, 10000000)) return { error: 'invalid', field: 'minimum' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = couponsTab_();
    const col = columns_(sheet);
    if (col['Code'] === undefined || fields.some((f) => col[names[f]] === undefined)) return { error: 'missing column' };
    const rows = sheet.getLastRow() - 1;
    const values = rows < 1 ? [] : sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
    const matches = values.map((r, i) => i).filter((i) => String(values[i][col['Code']]).trim().toUpperCase() === code);
    if (matches.length > 1) return { error: 'duplicate' };
    const read = (r) => couponValues_((name) => (col[name] === undefined ? '' : r[col[name]]));
    const current = matches.length ? read(values[matches[0]]) : null;
    const cellFor = (f, v) => (f === 'active' ? (v ? 'Yes' : 'No') : v);
    const log = activityTab_();
    const record = (field, from, to) => log.appendRow([new Date(), text_(by), text_(code), field, from, to]);

    if (!expected) {
      // New codes start with a letter, so a code can never be read as a formula or a number.
      if (!/^[A-Z][A-Z0-9_-]{1,29}$/.test(code)) return { error: 'invalid', field: 'code' };
      if (current) return { error: 'exists', coupon: current };
      const row = sheet.getLastRow() + 1;
      // Plain text, so a code such as DEC25 is not turned into a date.
      sheet.getRange(row, col['Code'] + 1).setNumberFormat('@').setValue(code);
      fields.forEach((f) => sheet.getRange(row, col[names[f]] + 1).setValue(cellFor(f, next[f])));
      record('Coupon created', '', next.type + ' ' + next.value + ', minimum ' + next.minimum + ', ' + (next.active ? 'on' : 'off') + (next.expires ? ', until ' + next.expires : ''));
    } else {
      if (!current) return { error: 'not found' };
      if (fields.some((f) => expected[f] !== current[f])) return { error: 'conflict', coupon: current };
      fields.forEach((f) => {
        if (next[f] === current[f]) return;
        sheet.getRange(matches[0] + 2, col[names[f]] + 1).setValue(cellFor(f, next[f]));
        const was = cellFor(f, current[f]);
        record('Coupon ' + names[f], typeof was === 'string' ? text_(was) : was, cellFor(f, next[f]));
      });
    }
    return { ok: true, coupon: Object.assign({ code: code }, next) };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Team access ----------
// Workers the owner added on the website's Team access page, and what each may open. Owners are not
// listed here: they are named only in the website's own settings, so this tab can never make one.

const TEAM_AREAS = ['orders', 'products', 'stock', 'website', 'export'];

function teamRows_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName('Team');
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues().map((r, i) => ({
    row: i + 2,
    email: String(r[0]).replace(/^'/, '').trim().toLowerCase(),
    name: String(r[1]).replace(/^'/, '').trim(),
    can: String(r[2]).split(',').map((a) => a.trim().toLowerCase()).filter((a) => TEAM_AREAS.indexOf(a) >= 0),
  })).filter((m) => m.email);
}

function adminTeam_() {
  return { ok: true, team: teamRows_().map((m) => ({ email: m.email, name: m.name, can: m.can })) };
}

/** `next` null removes the worker. */
function saveTeam_(email, next, by) {
  email = email.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return { error: 'invalid' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const book = SpreadsheetApp.getActive();
    let sheet = book.getSheetByName('Team');
    if (!sheet) {
      sheet = book.insertSheet('Team');
      sheet.getRange(1, 1, 1, 5).setValues([['Email', 'Name', 'Can open', 'Changed', 'Changed by']]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    const matches = teamRows_().filter((m) => m.email === email);
    const was = matches.length ? matches[0].can.join(', ') || 'nothing' : 'not on the team';
    let now = 'removed';
    if (next === null) {
      matches.slice().reverse().forEach((m) => sheet.deleteRow(m.row));
    } else {
      const can = TEAM_AREAS.filter((a) => Array.isArray(next.can) && next.can.indexOf(a) >= 0);
      const name = String(next.name || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
      if (!matches.length && teamRows_().length >= 30) return { error: 'full' };
      // A repeated line for the same person would be confusing, so only one is kept.
      matches.slice(1).reverse().forEach((m) => sheet.deleteRow(m.row));
      const row = matches.length ? matches[0].row : sheet.getLastRow() + 1;
      sheet.getRange(row, 1, 1, 5).setValues([[text_(email), text_(name), can.join(', '), new Date(), text_(by)]]);
      now = can.join(', ') || 'nothing';
    }
    activityTab_().appendRow([new Date(), text_(by), text_('Team: ' + email), 'Access', was, now]);
    return adminTeam_();
  } finally {
    lock.releaseLock();
  }
}

/** Who changed what in the admin dashboard, and when. */
function activityTab_() {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName('Activity');
  if (!sheet) {
    sheet = book.insertSheet('Activity');
    sheet.getRange(1, 1, 1, 6).setValues([['Date', 'Admin', 'Product Id', 'Field', 'Old value', 'New value']]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Adds one line to the Activity tab for a change made outside the sheet (website words, photos, settings). */
function log_(by, subject, field, oldValue, newValue) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const cut = (v) => text_(String(v).slice(0, 300));
    activityTab_().appendRow([new Date(), cut(by), cut(subject), cut(field), cut(oldValue), cut(newValue)]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** The 200 newest Activity lines for the admin Activity screen. Only reads. */
function adminActivity_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName('Activity');
  if (!sheet || sheet.getLastRow() < 2) return { ok: true, activity: [] };
  const first = Math.max(2, sheet.getLastRow() - 199);
  const when = (v) => { const d = Object.prototype.toString.call(v) === '[object Date]' ? v : new Date(String(v)); return isNaN(d.getTime()) ? '' : d.toISOString(); };
  const rows = sheet.getRange(first, 1, sheet.getLastRow() - first + 1, 6).getValues().map((r) => ({
    date: when(r[0]), admin: String(r[1]), subject: String(r[2]), field: String(r[3]), oldValue: String(r[4]), newValue: String(r[5]),
  }));
  return { ok: true, activity: rows.reverse() };
}

/** For the admin Orders screens, which need the customer's details. Only reads. */
function adminOrders_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(TAB);
  if (!sheet || sheet.getLastRow() < 2) return { ok: true, orders: [] };
  const col = columns_(sheet);
  const orders = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
    .map((r) => orderValues_((name) => (col[name] === undefined ? '' : r[col[name]])))
    .filter((o) => o.orderNo)
    .slice(-2000);
  return { ok: true, orders: orders };
}

function orderValues_(cell) {
  // A leading apostrophe only tells Sheets "this is text".
  const text = (name) => String(cell(name)).replace(/^'/, '').trim();
  const money = (name) => { const n = Number(cell(name)); return isFinite(n) ? n : 0; };
  const raw = cell('Date');
  const date = Object.prototype.toString.call(raw) === '[object Date]' ? raw : new Date(String(raw));
  return {
    orderNo: text('Order no'),
    date: isNaN(date.getTime()) ? '' : date.toISOString(),
    status: text('Status'),
    name: text('Name'),
    mobile: text('Mobile'),
    email: text('Email'),
    district: text('District'),
    area: text('Area / thana'),
    address: text('Address'),
    items: text('Items'),
    subtotal: money('Subtotal'),
    delivery: money('Delivery'),
    discount: money('Discount'),
    total: money('Total'),
    coupon: text('Coupon'),
    payment: text('Payment'),
    note: text('Customer note'),
    message: text('Message for customer'),
    lines: text('Lines'),
    stockReturned: /^yes$/i.test(text('Stock returned')),
    paymentFlag: text('Payment flag'),
    paymentChecked: /^yes$/i.test(text('Payment checked')),
  };
}

/**
 * Changes an order's status and customer message, and puts its stock back (or takes it again).
 * `expected` holds what the admin saw: if the sheet differs now, nothing is written.
 */
function updateOrder_(orderNo, expected, changes, stock, by) {
  const names = { status: 'Status', message: 'Message for customer', paymentChecked: 'Payment checked' };
  const fields = Object.keys(changes);
  if (!orderNo || ['', 'return', 'take'].indexOf(stock) < 0 || (!fields.length && !stock) || fields.some((f) => !names.hasOwnProperty(f))) return { error: 'bad request' };
  if (fields.indexOf('status') >= 0 && STATUSES.indexOf(changes.status) < 0) return { error: 'invalid', field: 'status' };
  if (fields.indexOf('message') >= 0 && (typeof changes.message !== 'string' || changes.message.length > 300)) return { error: 'invalid', field: 'message' };
  if (fields.indexOf('paymentChecked') >= 0 && typeof changes.paymentChecked !== 'boolean') return { error: 'invalid', field: 'paymentChecked' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = ordersTab_();
    const col = columns_(sheet);
    if (col['Order no'] === undefined || fields.some((f) => col[names[f]] === undefined)) return { error: 'missing column' };
    const rows = sheet.getLastRow() - 1;
    if (rows < 1) return { error: 'not found' };
    const values = sheet.getRange(2, 1, rows, sheet.getLastColumn()).getValues();
    const matches = values.map((r, i) => i).filter((i) => String(values[i][col['Order no']]).trim() === orderNo);
    if (!matches.length) return { error: 'not found' };
    if (matches.length > 1) return { error: 'duplicate' };
    const at = matches[0];
    const read = () => orderValues_((name) => (col[name] === undefined ? '' : values[at][col[name]]));
    const current = read();
    if (fields.some((f) => expected[f] !== current[f]) || (stock && (expected.status !== current.status || expected.stockReturned !== current.stockReturned))) {
      return { error: 'conflict', order: current };
    }
    const status = fields.indexOf('status') >= 0 ? changes.status : current.status;
    const closed = status === 'Cancelled' || status === 'Returned';
    const pieces = current.lines.split(',').map((part) => part.trim().match(/^(.+):(\d+)$/)).filter(Boolean)
      .map((m) => ({ id: m[1], quantity: Number(m[2]) }));
    if (stock === 'return' && (!closed || current.stockReturned || !pieces.length)) return { error: 'stock not allowed' };
    if (stock === 'take' && (closed || !current.stockReturned || !pieces.length)) return { error: 'stock not allowed' };

    const log = activityTab_();
    const record = (what, field, from, to) => log.appendRow([new Date(), text_(by), text_(what), field, typeof from === 'string' ? text_(from) : from, typeof to === 'string' ? text_(to) : to]);
    const write = (name, value) => {
      sheet.getRange(at + 2, col[name] + 1).setValue(value);
      values[at][col[name]] = value;
    };
    fields.forEach((f) => {
      if (f === 'paymentChecked') {
        // Staff tick this after seeing the bKash/Nagad money arrive. The Activity tab keeps who and when.
        if (changes.paymentChecked === current.paymentChecked) return;
        write(names[f], changes.paymentChecked ? 'Yes' : '');
        record(orderNo, 'Payment checked', current.paymentChecked ? 'Yes' : 'No', changes.paymentChecked ? 'Yes' : 'No');
        return;
      }
      const next = String(changes[f]).trim();
      if (next === current[f]) return;
      write(names[f], text_(next));
      record(orderNo, f === 'status' ? 'Order status' : 'Customer message', current[f], next);
    });
    const moved = [];
    const skipped = [];
    if (stock) {
      const products = productsTab_();
      const pc = columns_(products);
      const count = products.getLastRow() - 1;
      const ids = count < 1 ? [] : products.getRange(2, pc['Product Id'] + 1, count, 1).getValues().map((r) => String(r[0]).trim());
      pieces.forEach((piece) => {
        const i = ids.indexOf(piece.id);
        const cell = i < 0 ? null : products.getRange(i + 2, pc['In Stock'] + 1);
        const have = cell ? cell.getValues()[0][0] : '';
        // Removed products and blank (uncounted) stock are left alone.
        if (!cell || have === '' || isNaN(Number(have))) { skipped.push(piece.id); return; }
        const after = Number(have) + (stock === 'return' ? piece.quantity : -piece.quantity);
        cell.setValue(after);
        record(piece.id, 'In Stock (order ' + orderNo + ')', Number(have), after);
        moved.push({ id: piece.id, from: Number(have), to: after });
      });
      write('Stock returned', stock === 'return' ? 'Yes' : '');
    }
    return { ok: true, order: read(), moved: moved, skipped: skipped };
  } finally {
    lock.releaseLock();
  }
}

function ordersTab_() {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName(TAB);
  if (!sheet) {
    sheet = book.insertSheet(TAB, 0);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    // Mobile numbers keep their leading 0.
    sheet.getRange(2, HEADERS.indexOf('Mobile') + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
    sheet.getRange(2, HEADERS.indexOf('Date') + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('d mmm yyyy, h:mm am/pm');
    const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(true).build();
    sheet.getRange(2, HEADERS.indexOf('Status') + 1, sheet.getMaxRows() - 1, 1).setDataValidation(statusRule);
    sheet.setColumnWidth(HEADERS.indexOf('Items') + 1, 320);
    sheet.setColumnWidth(HEADERS.indexOf('Address') + 1, 240);
  }
  // Columns added by later versions go on the end, so your own layout is untouched.
  const have = columns_(sheet);
  ['Discount', 'Coupon', 'Account', 'Lines', 'Stock returned', 'Payment flag', 'Payment checked'].forEach((name) => {
    if (have[name] === undefined) sheet.getRange(1, sheet.getLastColumn() + 1).setValue(name).setFontWeight('bold');
  });
  return sheet;
}

function productsTab_() {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName(PRODUCTS_TAB);
  if (!sheet) {
    sheet = book.insertSheet(PRODUCTS_TAB, 1);
    const at = (name) => PRODUCT_HEADERS.indexOf(name) + 1;
    const below = (name) => sheet.getRange(2, at(name), sheet.getMaxRows() - 1, 1);
    sheet.getRange(1, 1, 1, PRODUCT_HEADERS.length).setValues([PRODUCT_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(2);
    sheet.getRange(1, at('Product Id')).setNote('Matches the piece on the website. Do not change it.');
    sheet.getRange(1, at('Regular Price')).setNote('Price in taka. Empty or 0 shows Stock Out.');
    sheet.getRange(1, at('Promo Price')).setNote('Sale price in taka. Must be lower than the Regular Price. Leave empty for no sale.');
    sheet.getRange(1, at('In Stock')).setNote('How many you have. Empty or 0 shows Stock Out. Under 5 shows Low Stock. Each order lowers it.');
    sheet.getRange(1, at('Show on website')).setNote('No hides the piece from the website.');
    sheet.getRange(1, at('Cost Price')).setNote('Private. Never shown on the website.');
    ['Regular Price', 'Promo Price', 'Cost Price'].forEach((name) => below(name).setNumberFormat('#,##0'));
    below('In Stock').setNumberFormat('0');
    below('Profit Margin %').setNumberFormat('0%');
    below('Availability').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(AVAILABILITY, true).setAllowInvalid(false).build());
    below('Show on website').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
    // Light colours mark what the website reads (gold) and what stays private (grey).
    ['Regular Price', 'Promo Price', 'In Stock', 'Availability', 'Show on website'].forEach((name) => sheet.getRange(1, at(name)).setBackground('#F3E9D2'));
    ['Cost Price', 'Profit Margin %', 'Notes'].forEach((name) => sheet.getRange(1, at(name)).setBackground('#E8E8E8'));
    sheet.setColumnWidth(at('Product Id'), 200);
    sheet.setColumnWidth(at('Product Name'), 240);
  }
  return sheet;
}

function marginFormula_(col, row) {
  const ref = (name) => SpreadsheetApp.getActive().getSheetByName(PRODUCTS_TAB).getRange(row, col[name] + 1).getA1Notation();
  const price = 'IF(N(' + ref('Promo Price') + ')>0,' + ref('Promo Price') + ',' + ref('Regular Price') + ')';
  return '=IF(AND(N(' + ref('Regular Price') + ')>0,N(' + ref('Cost Price') + ')>0),(' + price + '-' + ref('Cost Price') + ')/' + price + ',"")';
}

/** Finds columns by their heading, so moving or adding columns in the sheet is safe. */
function columns_(sheet) {
  const heads = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const col = {};
  heads.forEach((h, i) => { col[String(h).trim()] = i; });
  return col;
}

function positive_(value) {
  const n = Number(String(value).replace(/[^\d.]/g, ''));
  return value !== '' && isFinite(n) && n > 0 ? n : null;
}

function count_(value) {
  if (value === '' || value === null) return null;
  const n = Number(value);
  return isFinite(n) ? Math.floor(n) : null;
}

/** Stops text typed by a customer from being run as a spreadsheet formula. */
function text_(value) {
  const s = String(value == null ? '' : value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function mobile_(value) {
  const digits = String(value).replace(/\D/g, '').replace(/^(880|88)?0?(?=1[3-9]\d{8}$)/, '');
  return /^1[3-9]\d{8}$/.test(digits) ? digits : '';
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Weekly backup ----------

const BACKUP_NAME = 'Revasser order sheet backups';
const BACKUP_WEEKS = 8;

/**
 * Run once from the editor: choose installWeeklyBackup, press Run and allow the permission.
 * It sets the weekly copy for Sunday about 3 AM (Dhaka time) and makes the first copy now.
 * Running it again is safe: it keeps a single weekly timer.
 */
function installWeeklyBackup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'weeklyBackup')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).inTimezone('Asia/Dhaka').create();
  return weeklyBackup();
}

/**
 * Copies every tab of this sheet into one private file in your Google Drive
 * ("Revasser order sheet backups"), as tabs named with today's date.
 * The last 8 copies are kept; older ones are removed from the backup file only.
 * This sheet is not changed, apart from one line in Activity.
 */
function weeklyBackup() {
  const source = SpreadsheetApp.getActive();
  const backup = backupBook_(source);
  const day = Utilities.formatDate(new Date(), source.getSpreadsheetTimeZone() || 'Asia/Dhaka', 'yyyy-MM-dd');
  const dayOf = (sheet) => (String(sheet.getName()).match(/^(\d{4}-\d{2}-\d{2}) /) || [])[1] || '';

  // A second run on the same day replaces that day's copy.
  backup.getSheets().filter((s) => dayOf(s) === day).forEach((s) => backup.deleteSheet(s));

  let tabs = 0;
  source.getSheets().forEach((sheet) => {
    const lock = LockService.getScriptLock();
    lock.waitLock(60000);
    let copy;
    const results = [];
    try {
      copy = sheet.copyTo(backup);
      const range = sheet.getDataRange();
      // Formulas that point at another tab or file would break in the backup, so keep their results.
      const breaks = (f) => f.indexOf('!') >= 0 || /IMPORTRANGE|IMPORTDATA|IMPORTXML|IMPORTHTML|IMPORTFEED/i.test(f);
      const formulas = range.getFormulas();
      if (formulas.some((row) => row.some(breaks))) {
        const values = range.getValues();
        formulas.forEach((row, r) => row.forEach((f, c) => { if (breaks(f)) results.push([r + 1, c + 1, values[r][c]]); }));
      }
    } finally {
      lock.releaseLock();
    }
    results.forEach(([row, col, value]) => copy.getRange(row, col).setValue(value));
    copy.setName((day + ' ' + sheet.getName()).slice(0, 100));
    copy.protect().setDescription('Backup copy: do not edit').setWarningOnly(true);
    tabs++;
  });

  const days = backup.getSheets().map(dayOf).filter(Boolean)
    .filter((d, i, all) => all.indexOf(d) === i).sort().reverse();
  const keep = days.slice(0, BACKUP_WEEKS);
  backup.getSheets().filter((s) => dayOf(s) && keep.indexOf(dayOf(s)) < 0).forEach((s) => backup.deleteSheet(s));

  backup.getSheetByName('About').getRange(1, 1, 4, 1).setValues([
    ['Weekly copies of the Revasser order sheet, made by its script every Sunday about 3 AM (Dhaka time).'],
    ['Each copy is a set of tabs named with its date. The last ' + BACKUP_WEEKS + ' copies are kept; older ones are removed from this file only.'],
    ['To bring something back, copy the cells you need into the order sheet. Please do not edit or delete this file.'],
    ['Last copy: ' + day + ' (' + tabs + ' tabs). Copies kept: ' + keep.join(', ')],
  ]);
  log_('Weekly backup', BACKUP_NAME, 'Copy saved', '', day + ' · ' + tabs + ' tabs · ' + keep.length + ' copies kept');
  return { ok: true, day: day, tabs: tabs, kept: keep };
}

/** The backup file: made the first time, then found again by its id. Never this sheet itself. */
function backupBook_(source) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('BACKUP_BOOK_ID');
  if (id && id !== source.getId()) {
    try {
      const book = SpreadsheetApp.openById(id);
      if (book.getId() !== source.getId() && book.getSheetByName('About')) return book;
    } catch (e) {
      // Not reachable any more: a new backup file is made below.
    }
  }
  const book = SpreadsheetApp.create(BACKUP_NAME);
  book.setSpreadsheetTimeZone(source.getSpreadsheetTimeZone() || 'Asia/Dhaka');
  book.getSheets()[0].setName('About');
  props.setProperty('BACKUP_BOOK_ID', book.getId());
  return book;
}
