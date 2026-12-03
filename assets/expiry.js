/* Ticket expiry calculator. Runs entirely in the browser; nothing is sent anywhere. */
(function () {
  var form = document.getElementById('expiry-form');
  if (!form) return;

  var SITE = 'https://designsingh.github.io/tradepath';
  var BOOK_AHEAD_DAYS = 60;   // suggested lead time to book a class
  var DUE_SOON_DAYS = 90;     // when to flag "expiring soon"

  var TICKETS = {
    wah: {
      name: 'Working at Heights', years: 3, category: 'Heights',
      dateLabel: 'Date you completed the training',
      renew: 'An approved refresher renews your training for another three years. Check that the provider and program are in Ontario’s approved registry.',
      expired: 'You cannot rely on expired training to use fall protection on an Ontario construction project. Ask an approved provider whether you can take the refresher or need the full course.'
    },
    firstaid: {
      name: 'First aid (Basic or Intermediate)', years: 3, category: 'First aid',
      dateLabel: 'Date of issue on your certificate',
      renew: 'Intermediate First Aid (formerly Standard) can be recertified once, before it expires, with any WSIB-approved provider.',
      expired: 'Recertification is only available before a certificate expires, so you will likely need the full course. Confirm with a WSIB-approved provider.'
    },
    whmis: {
      name: 'WHMIS', reviewYears: 1, category: 'WHMIS',
      dateLabel: 'Date of your last WHMIS training or review'
    },
    awareness: {
      name: 'Worker Health and Safety Awareness', category: null,
      dateLabel: 'Date you completed it'
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var select = $('ticket'), dateInput = $('done-date'), label = $('done-label'), out = $('expiry-result');

  function parseLocal(v) {               // "YYYY-MM-DD" -> local midnight (avoids UTC shifts)
    var p = v.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function addYears(d, n) {              // Feb 29 + n years -> Feb 28 when needed
    var r = new Date(d.getFullYear() + n, d.getMonth(), d.getDate());
    if (r.getMonth() !== d.getMonth()) r.setDate(0);
    return r;
  }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
  function fmt(d) { return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }); }
  function iso(d) { var m = d.getMonth() + 1, day = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function compareUrl(cat) { return '/tradepath/training/?category=' + encodeURIComponent(cat); }

  function updateLabel() { label.textContent = TICKETS[select.value].dateLabel; }
  var placeholder = out.innerHTML;
  select.addEventListener('change', function () { updateLabel(); out.innerHTML = placeholder; });
  updateLabel();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = TICKETS[select.value];
    if (!dateInput.value) return;
    var done = parseLocal(dateInput.value), now = today();
    if (done > now) {
      out.innerHTML = '<div class="xp-status xp-warn">That date is in the future. Enter the date you completed the course.</div>';
      return;
    }

    if (t.years) return renderExpiring(t, done, now);
    if (t.reviewYears) return renderReview(t, done, now);
    out.innerHTML =
      '<div class="xp-status xp-ok">Does not expire</div>' +
      '<p class="xp-big">No expiry date</p>' +
      '<p>Ontario does not set an expiry for Worker Health and Safety Awareness training. Keep your certificate; your employer must keep a record of it.</p>';
  });

  function renderExpiring(t, done, now) {
    var exp = addYears(done, t.years);
    var left = daysBetween(now, exp);
    var bookBy = addDays(exp, -BOOK_AHEAD_DAYS);
    var status, note;
    if (left < 0) {
      status = '<div class="xp-status xp-bad">Expired ' + plural(-left, 'day') + ' ago</div>';
      note = '<p>' + esc(t.expired) + '</p>';
    } else if (left <= DUE_SOON_DAYS) {
      status = '<div class="xp-status xp-warn">Expires in ' + plural(left, 'day') + '. Book now</div>';
      note = '<p>' + esc(t.renew) + '</p>';
    } else {
      status = '<div class="xp-status xp-ok">Valid for ' + plural(left, 'more day') + '</div>';
      note = '<p>We suggest booking a renewal by <b>' + fmt(bookBy) + '</b>, about two months before it expires, since classes can fill up.</p><p>' + esc(t.renew) + '</p>';
    }
    out.innerHTML =
      status +
      '<p class="xp-label">Your ' + esc(t.name) + ' ticket expires on</p>' +
      '<p class="xp-big">' + fmt(exp) + '</p>' + note +
      '<div class="xp-actions">' +
        '<a class="btn lime" href="' + compareUrl(t.category) + '">Compare ' + (left < 0 ? 'courses' : 'refresher courses') + '</a>' +
        (left >= 0 ? '<button type="button" class="btn out" id="xp-ics">Add reminder to my calendar</button>' : '') +
        '<button type="button" class="btn out" id="xp-save">Save to My credentials</button>' +
      '</div>' +
      '<small>Estimate based on a three-year validity. Check the exact date on your card or official record.</small>';

    var ics = $('xp-ics');
    if (ics) ics.addEventListener('click', function () { downloadIcs(t, exp, left > BOOK_AHEAD_DAYS ? bookBy : now); });
    $('xp-save').addEventListener('click', function () { saveToWallet(t.name, iso(exp), this); });
  }

  function renderReview(t, done, now) {
    var next = addYears(done, t.reviewYears), left = daysBetween(now, next);
    out.innerHTML =
      '<div class="xp-status ' + (left < 0 ? 'xp-warn' : 'xp-ok') + '">No fixed expiry</div>' +
      '<p class="xp-label">Next annual review due around</p>' +
      '<p class="xp-big">' + fmt(next) + '</p>' +
      '<p>Ontario Regulation 860 and section 42 of the Occupational Health and Safety Act do not set an expiry date for WHMIS training. Section 42 (3) requires your employer to review the training and your familiarity with it at least annually, and more often if there is a change in circumstances that may affect a worker’s health or safety.' +
      (left < 0 ? ' A year has passed, so ask your employer whether a review or refresher is due.' : '') + '</p>' +
      '<div class="xp-actions"><a class="btn lime" href="' + compareUrl(t.category) + '">Compare WHMIS courses</a><a class="btn out" href="/tradepath/guides/whmis-training/cost-renewal/">WHMIS cost and renewal</a></div>';
  }

  function downloadIcs(t, exp, when) {
    var d = function (x) { return iso(x).replace(/-/g, ''); };
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var url = SITE + compareUrl(t.category);
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tradepath//Ticket expiry//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + d(exp) + '-' + select.value + '@tradepath',
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + d(when),
      'DTEND;VALUE=DATE:' + d(addDays(when, 1)),
      'SUMMARY:Book your ' + t.name + ' renewal (expires ' + fmt(exp).replace(/,/g, '\\,') + ')',
      'DESCRIPTION:Your ' + t.name + ' ticket expires on ' + fmt(exp).replace(/,/g, '\\,') + '. Compare courses: ' + url,
      'URL:' + url,
      'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:Book your ' + t.name + ' renewal', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ];
    var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = t.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '') + '-renewal.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function saveToWallet(name, expiry, btn) {
    try {
      var key = 'tradepath-creds-v1';
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(list)) list = [];
      if (!list.some(function (c) { return c.name === name && c.expiry === expiry; })) list.push({ name: name, expiry: expiry });
      localStorage.setItem(key, JSON.stringify(list));
      btn.outerHTML = '<a class="btn out" href="/tradepath/wallet/">Saved ✓ View My credentials</a>';
    } catch (err) {
      btn.textContent = 'Could not save in this browser';
      btn.disabled = true;
    }
  }
})();
