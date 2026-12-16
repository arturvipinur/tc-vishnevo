/* Характеристики помещения и калькулятор стоимости аренды.
   Данные: magaziny/harakteristiki.json (характеристики по id помещения), площадь — из karta/rooms.json.
   Используется на странице помещения (magazin/?id=ID, полный вид) и в карточке на карте (karta/?popup=ID, краткий вид).
   Ничего не отправляет на сервер: расчёт только в браузере. */
window.HK = (function () {
  'use strict';
  var data = null, loading = null;
  var UNK = 'уточняется';
  function load(base) {
    if (loading) return loading;
    loading = fetch(base + 'magaziny/harakteristiki.json')
      .then(function (r) { if (!r.ok) throw new Error('harakteristiki.json ' + r.status); return r.json(); })
      .then(function (j) { data = (j && j.rooms) || {}; return data; })
      .catch(function (e) { console.warn('Характеристики: файл не загрузился, показываем «уточняется»', e && e.message); data = {}; return data; });
    return loading;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function fmtNum(v, max) { return v.toLocaleString('ru-RU', { maximumFractionDigits: max == null ? 2 : max }); }
  function fmtMoney(v) { return v.toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' ₽'; }
  function has(v) { return !(v == null || v === '' || (Array.isArray(v) && !v.length)); }
  function size(v, unit) {
    if (!has(v)) return null;
    if (Array.isArray(v)) return v.map(function (x) { return num(x) ? fmtNum(x) : String(x); }).join('–') + (unit || '');
    return (num(v) ? fmtNum(v) : String(v)) + (unit || '');
  }
  function months(n) {
    var a = Math.abs(n) % 100, b = a % 10;
    var w = (a > 10 && a < 20) ? 'месяцев' : (b === 1 ? 'месяц' : (b >= 2 && b <= 4 ? 'месяца' : 'месяцев'));
    return fmtNum(n) + ' ' + w;
  }
  function specs(room) {
    var h = (data && data[room.id]) || {};
    var src = h.size_source;
    var sizeNote = src === 'plan' ? '≈ по плану' : null;
    if (h.size_note) sizeNote = (sizeNote ? sizeNote + ', ' : '') + h.size_note;
    var rows = [
      ['Площадь', room.area_m2 != null ? fmtNum(room.area_m2) + ' м²' : null],
      ['Ширина', size(h.width_m, ' м'), sizeNote],
      ['Длина', size(h.length_m, ' м'), sizeNote],
      ['Высота потолка', size(h.height_m, ' м')],
      ['Выделенная мощность', num(h.power_kw) ? fmtNum(h.power_kw) + ' кВт' : (has(h.power_kw) ? String(h.power_kw) : null)],
      ['Количество розеток', num(h.sockets) ? fmtNum(h.sockets, 0) : (has(h.sockets) ? String(h.sockets) : null)],
      ['Мокрая зона', h.wet_zone === true ? 'есть' : (h.wet_zone === false ? 'нет' : (typeof h.wet_zone === 'string' && h.wet_zone ? h.wet_zone : null))],
      ['Материал стен', has(h.walls) ? String(h.walls) : null],
      ['Арендные каникулы при заезде', num(h.holidays_months) ? (h.holidays_months === 0 ? 'без каникул' : months(h.holidays_months)) : (has(h.holidays_months) ? String(h.holidays_months) : null)]
    ];
    return { rows: rows, holidays: num(h.holidays_months) ? h.holidays_months : null };
  }
  function parseNum(s) {
    if (s == null) return null;
    s = String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    if (!s || !/^\d*\.?\d*$/.test(s) || s === '.') return null;
    var v = parseFloat(s);
    return isFinite(v) && v >= 0 ? v : null;
  }
  var uid = 0;
  function calculator(room, holidays, compact) {
    var id = 'hk-' + (++uid);
    var box = el('div', 'hk-calc' + (compact ? ' hk-calc--compact' : ''));
    box.appendChild(el('h3', 'hk-calc__title', 'Калькулятор стоимости аренды'));
    var form = el('div', 'hk-calc__form');
    function field(label, ph, fid, val) {
      var w = el('label', 'hk-field'); w.htmlFor = fid;
      w.appendChild(el('span', 'hk-field__label', label));
      var i = document.createElement('input');
      i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.id = fid; i.placeholder = ph;
      if (val != null) i.value = val;
      w.appendChild(i);
      return [w, i];
    }
    var f1 = field('Ставка, ₽ за м² в месяц', 'введите ставку', id + '-rate');
    var f2 = field('Срок аренды, мес. (необязательно)', 'например, 12', id + '-term');
    form.appendChild(f1[0]); form.appendChild(f2[0]);
    box.appendChild(form);
    box.appendChild(el('p', 'hk-calc__area', 'Площадь помещения: ' + (room.area_m2 != null ? fmtNum(room.area_m2) + ' м²' : UNK)));
    var res = el('dl', 'hk-calc__res'); res.setAttribute('aria-live', 'polite');
    var out = {};
    [['month', 'В месяц'], ['year', 'В год (12 месяцев)'], ['first', 'За первый год с учётом каникул'], ['term', 'За срок аренды']].forEach(function (p) {
      var d = el('div', 'hk-calc__row hk-calc__row--' + p[0]);
      d.appendChild(el('dt', null, p[1]));
      out[p[0]] = el('dd', null, '—'); d.appendChild(out[p[0]]); res.appendChild(d);
      out[p[0] + 'Row'] = d;
    });
    box.appendChild(res);
    var note = el('p', 'hk-calc__note');
    box.appendChild(note);
    function calc() {
      var rate = parseNum(f1[1].value), term = parseNum(f2[1].value);
      var area = room.area_m2;
      var ok = rate != null && rate > 0 && area != null;
      var m = ok ? rate * area : null;
      out.month.textContent = ok ? fmtMoney(m) : '—';
      out.year.textContent = ok ? fmtMoney(m * 12) : '—';
      var notes = [];
      if (holidays != null) {
        out.first.textContent = ok ? fmtMoney(m * Math.max(0, 12 - holidays)) : '—';
        notes.push(holidays === 0 ? 'Арендные каникулы: без каникул.' : 'Арендные каникулы при заезде: ' + months(holidays) + ' (первые месяцы без оплаты).');
      } else {
        out.first.textContent = ok ? fmtMoney(m * 12) : '—';
        notes.push('Арендные каникулы уточняются, поэтому сумма за первый год пока без каникул.');
      }
      var showTerm = term != null && term > 0;
      out.termRow.hidden = !showTerm;
      if (showTerm) {
        var paid = holidays != null ? Math.max(0, term - holidays) : term;
        out.term.textContent = ok ? fmtMoney(m * paid) : '—';
        if (holidays == null) notes.push('Сумма за срок тоже пока без каникул.');
      }
      notes.push('Расчёт предварительный, итоговые условия уточняйте у администрации ТЦ.');
      note.textContent = notes.join(' ');
    }
    f1[1].addEventListener('input', calc);
    f2[1].addEventListener('input', calc);
    calc();
    return box;
  }
  /* container — пустой элемент; opt: { base: '../', compact: true|false, rulesHref: '../pravila/' } */
  function render(container, room, opt) {
    opt = opt || {};
    return load(opt.base || '../').then(function () {
      var s = specs(room);
      container.innerHTML = '';
      container.classList.add('hk');
      if (opt.compact) container.classList.add('hk--compact');
      var left = el('div', 'hk__specs');
      left.appendChild(el('h3', 'hk__title', 'Характеристики помещения'));
      var dl = el('dl', 'hk-specs');
      s.rows.forEach(function (r) {
        var d = el('div', 'hk-specs__row');
        d.appendChild(el('dt', null, r[0]));
        var dd = el('dd', r[1] == null ? 'is-unknown' : null, r[1] == null ? UNK : r[1]);
        if (r[1] != null && r[2]) dd.appendChild(el('small', 'hk-specs__note', r[2]));
        d.appendChild(dd); dl.appendChild(d);
      });
      left.appendChild(dl);
      var rules = el('p', 'hk__rules');
      var a = el('a', null, 'Правила для арендаторов'); a.href = opt.rulesHref || ((opt.base || '../') + 'pravila/');
      rules.appendChild(a);
      var ask = el('button', 'hk-ask', 'Задать вопрос по помещению'); ask.type = 'button';
      var label = opt.roomLabel || (room.label || ('Помещение ' + room.number));
      ask.addEventListener('click', function () { openModal(room, label); });
      rules.appendChild(ask); left.appendChild(rules);
      container.appendChild(left);
      container.appendChild(calculator(room, s.holidays, opt.compact));
    });
  }

  /* ---------- «Задать вопрос по помещению» (демо: ничего не отправляет) ---------- */
  var TOPICS = [
    { id: 'power', name: 'Увеличение выделенной мощности', kw: true,
      hint: 'Укажите, сколько кВт нужно дополнительно и какое оборудование будет подключено. Увеличение мощности обычно согласуют с администрацией и технической службой ТЦ, иногда нужен проект электроснабжения. Сейчас выделено: ' },
    { id: 'ac', name: 'Установка или подключение кондиционера',
      hint: 'Установку кондиционера и место для наружного блока нужно заранее согласовать с администрацией ТЦ. Напишите тип и мощность кондиционера и где планируете его поставить.' },
    { id: 'build', name: 'Строительные и монтажные работы (днём или ночью)',
      hint: 'Строительные и монтажные работы в помещении арендатора обычно начинают после согласования с администрацией ТЦ: описание работ, сроки, подрядчик. Укажите, какие работы планируете и когда — днём или ночью. Разрешённое время работ в ТЦ: [уточняется].' },
    { id: 'noise', name: 'Шумные работы',
      hint: 'Шумные работы (перфоратор, отбойный молоток, резка, сверление) в торговых центрах обычно проводят в нерабочее время ТЦ, когда нет покупателей, и только по согласованию с администрацией. Разрешённое время шумных работ в ТЦ: [уточняется].' },
    { id: 'access', name: 'Допуск рабочих и подрядчиков, пропуска, завоз материалов',
      hint: 'Для допуска рабочих и подрядчиков в ТЦ обычно заранее подают список людей и машин, а материалы завозят в согласованное время через служебный вход. Укажите количество рабочих, дату и время завоза. Время завоза в ТЦ: [уточняется].' },
    { id: 'other', name: 'Другое',
      hint: 'Опишите вопрос своими словами. Если работы будут в помещении, укажите желаемые даты и время.' }
  ];
  var modal = null, lastFocus = null, currentRoom = null, currentLabel = '';
  function buildModal() {
    if (modal) return modal;
    modal = el('div', 'hk-modal'); modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'hk-q-title');
    var box = el('div', 'hk-modal__box');
    var close = el('button', 'hk-modal__close', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Закрыть'); close.onclick = closeModal;
    box.appendChild(close);
    var t = el('h2', 'hk-modal__title', 'Задать вопрос по помещению'); t.id = 'hk-q-title'; box.appendChild(t);
    box.appendChild(el('p', 'hk-modal__demo', 'Демонстрационная форма: отправка пока не подключена.'));
    var f = document.createElement('form'); f.className = 'hk-form'; f.noValidate = true;
    function field(label, input, req) {
      var w = el('label', 'hk-field'); var s = el('span', 'hk-field__label', label);
      if (req) { var r = el('span', 'hk-req', ' *'); r.setAttribute('aria-hidden', 'true'); s.appendChild(r); }
      w.appendChild(s); w.appendChild(input); return w;
    }
    function inp(type, name, attrs) { var i = document.createElement(type === 'textarea' ? 'textarea' : (type === 'select' ? 'select' : 'input')); if (type !== 'textarea' && type !== 'select') i.type = type; i.name = name; i.id = 'hk-q-' + name; if (attrs) Object.keys(attrs).forEach(function (k) { i.setAttribute(k, attrs[k]); }); return i; }
    var room = inp('text', 'room', { readonly: 'readonly' });
    f.appendChild(field('Помещение', room));
    var topic = inp('select', 'topic');
    topic.appendChild(new Option('Выберите тему', ''));
    TOPICS.forEach(function (x) { topic.appendChild(new Option(x.name, x.id)); });
    f.appendChild(field('Тема вопроса', topic, true));
    var hint = el('p', 'hk-hint'); hint.hidden = true; hint.id = 'hk-q-hint'; f.appendChild(hint);
    var kw = inp('text', 'kw', { inputmode: 'decimal', placeholder: 'например, 5' });
    var kwWrap = field('Нужно кВт (дополнительно)', kw); kwWrap.hidden = true; f.appendChild(kwWrap);
    var grid = el('div', 'hk-form__grid');
    var name = inp('text', 'name', { autocomplete: 'name' });
    var contact = inp('text', 'contact', { placeholder: 'телефон или почта' });
    grid.appendChild(field('Имя', name, true)); grid.appendChild(field('Телефон или почта', contact, true));
    f.appendChild(grid);
    var desc = inp('textarea', 'desc', { rows: '4' });
    f.appendChild(field('Описание', desc, true));
    var when = inp('text', 'when', { placeholder: 'например, 20–22 декабря, после 22:00' });
    f.appendChild(field('Желаемые даты и время работ', when));
    var hp = inp('text', 'company_site', { tabindex: '-1', autocomplete: 'off' }); var hpw = el('div', 'hk-hp'); hpw.appendChild(hp); f.appendChild(hpw);
    var st = el('p', 'hk-status'); st.hidden = true; st.setAttribute('role', 'status'); st.tabIndex = -1; f.appendChild(st);
    var act = el('div', 'hk-form__actions');
    var sub = el('button', 'hk-submit', 'Отправить вопрос'); sub.type = 'submit';
    var can = el('button', 'hk-cancel', 'Закрыть'); can.type = 'button'; can.onclick = closeModal;
    act.appendChild(sub); act.appendChild(can); f.appendChild(act);
    box.appendChild(f); modal.appendChild(box); document.body.appendChild(modal);

    function updHint() {
      var x = TOPICS.filter(function (q) { return q.id === topic.value; })[0];
      kwWrap.hidden = !(x && x.kw);
      if (!x) { hint.hidden = true; return; }
      var txt = x.hint;
      if (x.kw) {
        var h = (data && currentRoom && data[currentRoom.id]) || {};
        txt += (num(h.power_kw) ? fmtNum(h.power_kw) + ' кВт.' : 'уточняется.');
      }
      hint.textContent = txt; hint.hidden = false;
    }
    topic.addEventListener('change', updHint);
    f.addEventListener('input', function () { if (!st.hidden && st.classList.contains('is-error')) st.hidden = true; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var errs = [];
      if (!topic.value) errs.push('выберите тему вопроса');
      if (!name.value.trim()) errs.push('укажите имя');
      if (!contact.value.trim()) errs.push('укажите телефон или почту');
      if (!desc.value.trim()) errs.push('опишите вопрос');
      st.hidden = false;
      if (errs.length) { st.className = 'hk-status is-error'; st.textContent = 'Проверьте форму: ' + errs.join(', ') + '.'; st.focus(); return; }
      st.className = 'hk-status';
      st.textContent = 'Спасибо! Это демонстрационная форма: отправка ещё не подключена, вопрос не отправлен.';
      st.focus();
    });
    modal.addEventListener('mousedown', function (e) { if (e.target === modal) closeModal(); });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); closeModal(); return; }
      if (e.key !== 'Tab') return;
      var els = Array.prototype.filter.call(box.querySelectorAll('button,input,select,textarea,a[href]'), function (n) { return !n.disabled && n.offsetParent !== null && n.tabIndex !== -1; });
      if (!els.length) return;
      var first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    modal._f = f; modal._room = room; modal._topic = topic; modal._upd = updHint; modal._st = st;
    return modal;
  }
  function openModal(room, label) {
    var m = buildModal();
    currentRoom = room; currentLabel = label || '';
    lastFocus = document.activeElement;
    m._f.reset(); m._st.hidden = true;
    m._room.value = label || '';
    m._upd();
    m.hidden = false; document.documentElement.style.overflow = 'hidden';
    m._topic.focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true; document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  return { load: load, render: render, openQuestion: openModal };
})();
