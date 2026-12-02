/* Wallet add-ons: ticket presets, status, calendar reminders, delete-all. Browser only; nothing is sent anywhere. */
(function () {
  var list = document.getElementById('credential-list');
  if (!list) return;

  var KEY = 'tradepath-creds-v1';
  var SITE = 'https://designsingh.github.io/tradepath';
  var PRESETS = {
    wah: { name: 'Working at Heights', years: 3 },
    firstaid: { name: 'First aid', years: 3 },
    other: { name: '', years: 0 }
  };

  var $ = function (id) { return document.getElementById(id); };
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function parseLocal(v) { var p = String(v).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addYears(d, n) { var r = new Date(d.getFullYear() + n, d.getMonth(), d.getDate()); if (r.getMonth() !== d.getMonth()) r.setDate(0); return r; }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function iso(d) { var m = d.getMonth() + 1, x = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (x < 10 ? '0' : '') + x; }
  function fmt(d) { return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }); }
  function valid(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)); }
  function category(name) {
    if (/height/i.test(name)) return 'Heights';
    if (/first aid|cpr/i.test(name)) return 'First aid';
    if (/whmis/i.test(name)) return 'WHMIS';
    return null;
  }

  /* ---- Form: preset picker fills name and expiry ---- */
  var type = $('credtype'), course = $('coursedate'), wrap = $('coursedate-wrap'), nameIn = $('credname'), expIn = $('credexpiry');
  function applyPreset() {
    var p = PRESETS[type.value];
    wrap.hidden = !p.years;
    if (p.years) { nameIn.value = p.name; fillExpiry(); }
    else if (nameIn.value === PRESETS.wah.name || nameIn.value === PRESETS.firstaid.name) nameIn.value = '';
  }
  function fillExpiry() {
    var p = PRESETS[type.value];
    if (p.years && valid(course.value)) expIn.value = iso(addYears(parseLocal(course.value), p.years));
  }
  if (type && course && wrap && nameIn && expIn) {
    type.addEventListener('change', applyPreset);
    course.addEventListener('change', fillExpiry);
    course.addEventListener('input', fillExpiry);
    // app.js resets the form after saving; restore the preset defaults afterwards.
    $('credential-form').addEventListener('reset', function () { setTimeout(applyPreset, 0); });
    applyPreset();
  }

  /* ---- Saved list: status, compare link, calendar reminder ---- */
  function decorate() {
    var items = load(), now = today();
    list.querySelectorAll('.delete-credential').forEach(function (btn) {
      if (btn.dataset.plus) return;
      btn.dataset.plus = '1';
      var c = items[Number(btn.dataset.i)];
      if (!c || !valid(c.expiry)) return;
      var exp = parseLocal(c.expiry), left = Math.round((exp - now) / 86400000);
      var cat = category(c.name || '');
      var box = document.createElement('span');
      box.className = 'wp-tools';
      var status = left < 0 ? '<span class="wp-tag wp-bad">Expired</span>'
        : left <= 90 ? '<span class="wp-tag wp-warn">' + left + ' day' + (left === 1 ? '' : 's') + ' left</span>'
        : '<span class="wp-tag wp-ok">' + left + ' days left</span>';
      box.innerHTML = status +
        (left >= 0 ? '<button type="button" class="link wp-ics">Add to calendar</button>' : '') +
        (cat ? '<a class="link" href="/tradepath/training/?category=' + encodeURIComponent(cat) + '">Compare ' + (left < 0 ? 'courses' : 'refresher prices') + '</a>' : '');
      btn.parentNode.insertBefore(box, btn);
      var ics = box.querySelector('.wp-ics');
      if (ics) ics.addEventListener('click', function () { downloadIcs(c.name || 'Credential', exp, cat); });
    });
    var clear = $('cred-clear');
    if (clear) clear.hidden = !items.length;
  }

  function downloadIcs(name, exp, cat) {
    var now = today();
    var url = cat ? SITE + '/tradepath/training/?category=' + encodeURIComponent(cat) : SITE + '/tradepath/tools/ticket-expiry/';
    var esc = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, function (m) { return '\\' + m; }).replace(/\r?\n/g, ' '); };
    var d = function (x) { return iso(x).replace(/-/g, ''); };
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var events = [
      { when: addDays(exp, -90), title: 'Book your ' + name + ' renewal (expires ' + fmt(exp) + ')' },
      { when: addDays(exp, -30), title: 'Last call: ' + name + ' expires ' + fmt(exp) },
      { when: exp, title: name + ' expires today' }
    ].filter(function (e) { return e.when >= now; });
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tradepath//Wallet reminders//EN', 'CALSCALE:GREGORIAN'];
    events.forEach(function (e, i) {
      lines.push('BEGIN:VEVENT', 'UID:' + d(exp) + '-' + i + '-' + name.replace(/[^a-z0-9]+/gi, '').toLowerCase() + '@tradepath',
        'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d(e.when), 'DTEND;VALUE=DATE:' + d(addDays(e.when, 1)),
        'SUMMARY:' + esc(e.title), 'DESCRIPTION:' + esc('Self-entered reminder from Tradepath. Check the exact date on your card. ' + url),
        'URL:' + url, 'BEGIN:VALARM', 'TRIGGER:PT9H', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.title), 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'credential') + '-reminders.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---- Delete all ---- */
  var clearBtn = $('cred-clear');
  if (clearBtn) clearBtn.addEventListener('click', function () {
    if (!confirm('Delete all saved tickets from this browser? This cannot be undone.')) return;
    try { localStorage.removeItem(KEY); } catch (e) {}
    list.innerHTML = '<p class="muted">No credentials saved yet.</p>';
    clearBtn.hidden = true;
  });

  new MutationObserver(decorate).observe(list, { childList: true });
  decorate();
})();
