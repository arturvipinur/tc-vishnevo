(function () {
  "use strict";

  var STORAGE_KEY = "vishnevo-prosmotr-zayavki";
  var ANTISPAM_ANSWER = "зеленоградск";
  var STATUS_OK = "Заявка принята, мы свяжемся с вами";

  var roomsByToken = {};
  var parsedFromUrl = [];
  var isSubmitting = false;

  function $(id) {
    return document.getElementById(id);
  }

  function normalizeCity(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/ё/g, "е");
  }

  function indexRooms(rooms) {
    roomsByToken = {};
    rooms.forEach(function (r) {
      if (r.clickable === false) return;
      var num = String(r.number);
      var id = String(r.id);
      roomsByToken[num] = r;
      roomsByToken[id] = r;
      if (r.floor === "p") roomsByToken[id.toLowerCase()] = r;
    });
  }

  function roomLine(r, token) {
    if (!r) {
      return { html: "Помещение <strong>" + escapeHtml(token) + "</strong> <em>(нет в списке помещений)</em>", known: false };
    }
    var label = r.tenant ? escapeHtml(r.tenant) : "Помещение " + escapeHtml(String(r.number));
    var area = r.area_m2 != null ? ", " + escapeHtml(String(r.area_m2)) + " м²" : "";
    var num = r.floor === "p" ? escapeHtml(r.id) : "№ " + escapeHtml(String(r.number));
    return { html: num + " — " + label + area, known: true };
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function parsePomParam() {
    var raw = new URLSearchParams(window.location.search).get("pom");
    if (!raw || !String(raw).trim()) return [];
    return String(raw)
      .split(",")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
  }

  function renderRoomsList() {
    var block = $("ps-rooms");
    var list = $("ps-rooms-list");
    var manual = $("ps-room-manual-wrap");
    if (!block || !list) return;

    parsedFromUrl = parsePomParam();
    list.innerHTML = "";
    if (parsedFromUrl.length) {
      block.hidden = false;
      if (manual) manual.hidden = true;
      parsedFromUrl.forEach(function (token) {
        var li = document.createElement("li");
        var info = roomLine(roomsByToken[token] || roomsByToken[token.toLowerCase()], token);
        li.innerHTML = info.html;
        list.appendChild(li);
      });
    } else {
      block.hidden = true;
      if (manual) manual.hidden = false;
    }
  }

  function showFieldError(fieldWrap, message) {
    if (!fieldWrap) return;
    fieldWrap.classList.add("is-error");
    var old = fieldWrap.querySelector(".ps-field__err");
    if (old) old.remove();
    var p = document.createElement("p");
    p.className = "ps-field__err";
    p.textContent = message;
    fieldWrap.appendChild(p);
  }

  function clearErrors(form) {
    form.querySelectorAll(".ps-field.is-error").forEach(function (f) {
      f.classList.remove("is-error");
    });
    form.querySelectorAll(".ps-field__err").forEach(function (e) {
      e.remove();
    });
  }

  function collectRoomsForSubmit() {
    var items = [];
    if (parsedFromUrl.length) {
      parsedFromUrl.forEach(function (token) {
        var r = roomsByToken[token] || roomsByToken[token.toLowerCase()];
        items.push({
          token: token,
          number: r ? (r.floor === "p" ? r.id : r.number) : token,
          tenant: r && r.tenant ? r.tenant : null,
          area_m2: r && r.area_m2 != null ? r.area_m2 : null,
          known: !!r,
        });
      });
    } else {
      var manual = $("ps_room_manual");
      var v = manual && manual.value.trim();
      if (v) {
        var r2 = roomsByToken[v] || roomsByToken[v.toLowerCase()];
        items.push({
          token: v,
          number: r2 ? (r2.floor === "p" ? r2.id : r2.number) : v,
          tenant: r2 && r2.tenant ? r2.tenant : null,
          area_m2: r2 && r2.area_m2 != null ? r2.area_m2 : null,
          known: !!r2,
        });
      }
    }
    return items;
  }

  function buildSubject(rooms) {
    if (!rooms.length) return "Заявка на просмотр: помещение не указано";
    var nums = rooms.map(function (r) {
      return String(r.number);
    });
    if (nums.length === 1) return "Заявка на просмотр: пом. " + nums[0];
    return "Заявка на просмотр: пом. " + nums.join(", ");
  }

  function formatRoomsForMail(rooms) {
    if (!rooms.length) return "не указано";
    return rooms
      .map(function (r) {
        var part = "пом. " + r.number;
        if (r.area_m2 != null) part += ", " + r.area_m2 + " м²";
        if (r.tenant) part += " — " + r.tenant;
        if (!r.known) part += " (нет в каталоге)";
        return part;
      })
      .join("; ");
  }

  function saveToStorage(record) {
    try {
      var arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(arr)) arr = [];
      arr.push(record);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    } catch (e) {
      /* ignore */
    }
  }

  function showStatus(message, isError) {
    var status = $("ps-status");
    if (!status) return;
    status.hidden = false;
    status.textContent = message;
    status.classList.toggle("ps-status--err", !!isError);
    status.focus();
  }

  function hideStatus() {
    var status = $("ps-status");
    if (status) {
      status.hidden = true;
      status.classList.remove("ps-status--err");
    }
  }

  function showSuccess(form, save) {
    showStatus(STATUS_OK, false);
    if (save) saveToStorage(save);
    form.reset();
    renderRoomsList();
  }

  function buildMailBody(payload) {
    var fs = window.VishnevoFormSubmit;
    var body = fs.baseExtras();
    body._subject = buildSubject(payload.pomeshcheniya);
    body._honey = "";
    body["Помещения"] = formatRoomsForMail(payload.pomeshcheniya);
    body["Имя"] = payload.name;
    body["Телефон"] = payload.phone;
    body["Удобная дата и время"] = payload.when || "—";
    body["Комментарий"] = payload.comment || "—";
    var src = fs.pageSourceFields();
    Object.keys(src).forEach(function (k) {
      body[k] = src[k];
    });
    return body;
  }

  function initForm() {
    var form = $("ps-form");
    if (!form) return;

    var consent = $("ps_consent");
    var consentHint = $("ps-consent-hint");
    var consentWrap = consent && consent.closest(".ps-consent");
    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      clearErrors(form);
      hideStatus();
      if (consentHint) consentHint.hidden = true;
      if (consentWrap) consentWrap.classList.remove("is-missing");

      var hp = $("ps_hp_website");
      var isBot = hp && String(hp.value || "").trim().length > 0;

      if (consent && !consent.checked) {
        if (consentWrap) consentWrap.classList.add("is-missing");
        if (consentHint) consentHint.hidden = false;
        if (consent) consent.focus();
        return;
      }

      var nameEl = $("ps_name");
      if (nameEl && !nameEl.value.trim()) {
        showFieldError(nameEl.closest(".ps-field"), "Укажите имя");
        nameEl.focus();
        return;
      }

      var phoneEl = $("ps_phone");
      if (phoneEl && !phoneEl.value.trim()) {
        showFieldError(phoneEl.closest(".ps-field"), "Укажите телефон");
        phoneEl.focus();
        return;
      }

      var cityEl = $("ps_antispam_city");
      if (!isBot && cityEl && normalizeCity(cityEl.value) !== ANTISPAM_ANSWER) {
        showFieldError(cityEl.closest(".ps-field"), "Укажите город, в котором находится ТЦ «Вишневый».");
        cityEl.focus();
        return;
      }

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      if (isBot) {
        showSuccess(form, null);
        return;
      }

      var payload = {
        pomeshcheniya: collectRoomsForSubmit(),
        name: nameEl.value.trim(),
        phone: phoneEl.value.trim(),
        when: ($("ps_when") && $("ps_when").value.trim()) || "",
        comment: ($("ps_comment") && $("ps_comment").value.trim()) || "",
        sentAt: new Date().toISOString(),
      };

      var fs = window.VishnevoFormSubmit;
      if (!fs) {
        showStatus(fs ? fs.ERROR_MSG : "Ошибка конфигурации формы.", true);
        return;
      }

      isSubmitting = true;
      fs.setButtonSubmitting(submitBtn, true);

      fs
        .submit(buildMailBody(payload))
        .then(function (result) {
          isSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);

          if (result.ok) {
            payload.sent = true;
            showSuccess(form, payload);
            return;
          }

          payload.sent = false;
          if (result.activationPending) payload.activationPending = true;
          saveToStorage(payload);
          showStatus(fs.ERROR_MSG, true);
        })
        .catch(function () {
          isSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);
          payload.sent = false;
          saveToStorage(payload);
          showStatus(fs.ERROR_MSG, true);
        });
    });
  }

  function loadRooms() {
    return fetch("../../karta/rooms.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        indexRooms(data.rooms || []);
        renderRoomsList();
      })
      .catch(function () {
        renderRoomsList();
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initForm();
    loadRooms();
  });
})();