(function () {
  "use strict";

  var COOKIE_KEY = "vishnevyy-cookie-ok";
  var ANTISPAM_ANSWER = "зеленоградск";
  var STATUS_OK = "Заявка принята, мы свяжемся с вами";
  var rentSubmitting = false;
  var feedbackSubmitting = false;

  var RENT_LABELS = {
    tip_arendy: "Тип заявки",
    brand_name: "Название бренда / компании",
    legal_entity: "Юридическое лицо",
    price_category: "Ценовая категория",
    product_category: "Категория товара",
    product_profile: "Профиль ассортимента",
    trademarks: "Торговые марки",
    stores_count: "Количество магазинов / аппаратов",
    malls_present: "Торговые центры присутствия",
    brand_role: "Роль бренда",
    target_audience: "Целевая аудитория",
    country_origin: "Страна происхождения бренда",
    market_years: "Лет на рынке",
    area_from: "Площадь от, м²",
    area_to: "Площадь до, м²",
    area_optimal: "Оптимальная площадь, м²",
    area_needed: "Нужная площадь, м²",
    req_power_kw: "Электричество, кВт",
    req_internet: "Интернет",
    req_service_time: "Время обслуживания",
    req_width: "Ширина, см",
    req_depth: "Глубина, см",
    req_height: "Высота, см",
    req_weight: "Вес, кг",
    req_temperature: "Температурный режим",
    req_water: "Водоснабжение",
    req_drain: "Канализация",
    req_place: "Желаемое место",
    req_branding: "Брендирование",
    req_other: "Другие требования",
    contact_name: "Контактное лицо",
    contact_position: "Должность",
    contact_phone: "Телефон",
    contact_email: "E-mail",
    contact_website: "Сайт",
    contact_address: "Фактический адрес",
  };

  var RENT_CHECKBOX_IDS = [
    "req_power_grounded",
    "req_power_dedicated",
    "req_cctv",
    "req_alarm",
    "req_guard",
    "req_anchor",
    "consent_info_optional",
  ];

  function normalizeCity(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/ё/g, "е");
  }

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function readControlValue(el) {
    if (!el || el.disabled) return null;
    if (el.type === "checkbox") return el.checked ? "да" : null;
    if (el.type === "file") return null;
    if (el.tagName === "SELECT") {
      var opt = el.options[el.selectedIndex];
      var t = opt ? String(opt.text || "").trim() : "";
      if (!t || el.value === "") return null;
      return t;
    }
    var v = String(el.value || "").trim();
    return v === "" ? null : v;
  }

  function isHoneypotFilled(id) {
    var hp = document.getElementById(id);
    return hp && String(hp.value || "").trim().length > 0;
  }

  function openModal(id) {
    var modal = document.getElementById(id);
    var overlay = qs(".arenda-overlay");
    if (!modal || !overlay) return;
    modal.classList.add("is-open");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var focusable = modal.querySelector("input, button, select, textarea");
    if (focusable) focusable.focus();
  }

  function closeAllModals() {
    qsa(".arenda-modal.is-open").forEach(function (m) {
      m.classList.remove("is-open");
      m.setAttribute("aria-hidden", "true");
    });
    var off = qs(".arenda-offcanvas.is-open");
    if (off) {
      off.classList.remove("is-open");
      off.setAttribute("aria-hidden", "true");
    }
    var overlay = qs(".arenda-overlay");
    if (overlay) {
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
  }

  function initCookie() {
    var banner = qs(".arenda-cookie");
    if (!banner) return;
    try {
      if (localStorage.getItem(COOKIE_KEY) === "1") {
        banner.classList.add("arenda-cookie--hidden");
        return;
      }
    } catch (e) {
      /* ignore */
    }
    var btn = qs(".arenda-cookie__btn", banner);
    if (btn) {
      btn.addEventListener("click", function () {
        try {
          localStorage.setItem(COOKIE_KEY, "1");
        } catch (err) {
          /* ignore */
        }
        banner.classList.add("arenda-cookie--hidden");
      });
    }
  }

  function initModalsAndMenu() {
    qsa("[data-open-modal]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openModal(el.getAttribute("data-open-modal"));
      });
    });

    qsa("[data-close-modal]").forEach(function (el) {
      el.addEventListener("click", function () {
        closeAllModals();
      });
    });

    var overlay = qs(".arenda-overlay");
    if (overlay) {
      overlay.addEventListener("click", closeAllModals);
    }

    var burger = qs("[data-offcanvas-open]");
    if (burger) {
      burger.addEventListener("click", function () {
        var panel = qs(".arenda-offcanvas");
        var overlayEl = qs(".arenda-overlay");
        if (panel && overlayEl) {
          panel.classList.add("is-open");
          panel.setAttribute("aria-hidden", "false");
          overlayEl.classList.add("is-open");
          overlayEl.setAttribute("aria-hidden", "false");
          document.body.style.overflow = "hidden";
        }
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeAllModals();
    });
  }

  function initScrollTop() {
    var btn = qs(".arenda-scroll-top");
    if (!btn) return;
    window.addEventListener(
      "scroll",
      function () {
        if (window.scrollY > 400) btn.classList.add("is-visible");
        else btn.classList.remove("is-visible");
      },
      { passive: true }
    );
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function parseTip() {
    var params = new URLSearchParams(window.location.search);
    return params.get("tip");
  }

  function setTipSubtitle(tip) {
    var el = qs("[data-tip-subtitle]");
    if (!el) return;
    var map = {
      pomeshcheniya: "Аренда торговых помещений",
      kioski: "Размещение киосков",
      vending: "Аренда под вендинговые аппараты и банкоматы",
    };
    if (tip && map[tip]) {
      el.textContent = map[tip];
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function applyVendingFields(form, tip) {
    var isVending = tip === "vending";

    var storesLabel = qs('label[for="stores_count"]', form);
    if (storesLabel) {
      storesLabel.textContent = isVending
        ? "Количество установленных банкоматов / вендинговых аппаратов"
        : "Количество открытых магазинов";
    }

    var rangeBlock = qs("#area-range-block", form);
    var neededBlock = qs("#area-needed-block", form);
    if (rangeBlock) rangeBlock.hidden = isVending;
    if (neededBlock) neededBlock.hidden = !isVending;
    ["#area_from", "#area_to"].forEach(function (sel) {
      var el = qs(sel, form);
      if (!el) return;
      el.disabled = isVending;
      el.required = !isVending;
    });
    var areaOpt = qs("#area_optimal", form);
    if (areaOpt) areaOpt.disabled = isVending;
    var areaNeeded = qs("#area_needed", form);
    if (areaNeeded) {
      areaNeeded.disabled = !isVending;
      areaNeeded.required = isVending;
    }

    var photoLabel = qs('label[for="photo_places"]', form);
    if (photoLabel) {
      photoLabel.textContent = isVending
        ? "Фото вендингового аппарата / банкомата"
        : "Фото действующих торговых мест";
    }
    var photoHint = qs("#photo-vending-hint", form);
    if (photoHint) photoHint.hidden = !isVending;

    var reqSection = qs("#vending-requirements", form);
    if (reqSection) {
      reqSection.hidden = !isVending;
      qsa("input, select, textarea", reqSection).forEach(function (el) {
        el.disabled = !isVending;
      });
    }
  }

  function setFormStatus(statusEl, message, isError) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.textContent = message;
    statusEl.classList.toggle("arenda-form-status--err", !!isError);
    statusEl.focus();
  }

  function buildRentMailBody(form) {
    var fs = window.VishnevoFormSubmit;
    var body = fs.baseExtras();
    var brandEl = qs("#brand_name", form);
    var brand = readControlValue(brandEl) || "без названия";
    body._subject = "Заявка на аренду: " + brand;
    body._honey = "";

    Object.keys(RENT_LABELS).forEach(function (id) {
      var el = document.getElementById(id);
      var val = readControlValue(el);
      if (val !== null) body[RENT_LABELS[id]] = val;
    });

    RENT_CHECKBOX_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      var val = readControlValue(el);
      if (val) {
        var label = qs('label[for="' + id + '"]', form);
        body[label ? label.textContent.trim() : id] = val;
      }
    });

    var pres = qs("#presentation_file", form);
    if (pres && pres.files && pres.files[0]) {
      body["Презентация"] = pres.files[0].name + " — файл не передан (только имя в заявке)";
    }
    var photos = qs("#photo_places", form);
    if (photos && photos.files && photos.files[0]) {
      body["Фото"] = photos.files[0].name + " — файл не передан (только имя в заявке)";
    }

    var src = fs.pageSourceFields();
    Object.keys(src).forEach(function (k) {
      body[k] = src[k];
    });
    return body;
  }

  function buildFeedbackMailBody(form) {
    var fs = window.VishnevoFormSubmit;
    var body = fs.baseExtras();
    var subj = readControlValue(qs("#feedback_subject", form)) || "вопрос";
    body._subject = "Обратная связь с сайта: " + subj;
    body._honey = "";
    body["Имя"] = readControlValue(qs("#feedback_name", form));
    body["Контакт"] = readControlValue(qs("#feedback_contact", form));
    var tenant = qs("#feedback_tenant", form);
    if (tenant) body["Магазин / служба ТЦ"] = readControlValue(tenant);
    body["Тема вопроса"] = readControlValue(qs("#feedback_subject", form));
    body["Сообщение"] = readControlValue(qs("#feedback_message", form));
    var src = fs.pageSourceFields();
    Object.keys(src).forEach(function (k) {
      body[k] = src[k];
    });
    return body;
  }

  function initRentForm() {
    var form = qs("#arenda-rent-form");
    if (!form) return;

    var tipSelect = qs("#tip_arendy", form);
    var tip = parseTip();
    var validTips = ["pomeshcheniya", "kioski", "vending"];
    if (tipSelect && tip && validTips.indexOf(tip) !== -1) {
      tipSelect.value = tip;
    }
    setTipSubtitle(tipSelect ? tipSelect.value : tip);
    applyVendingFields(form, tipSelect ? tipSelect.value : tip);

    if (tipSelect) {
      tipSelect.addEventListener("change", function () {
        setTipSubtitle(tipSelect.value);
        applyVendingFields(form, tipSelect.value);
      });
    }

    var consent = qs("#consent_pdn", form);

    if (consent) {
      consent.addEventListener("change", function () {
        if (consent.checked) clearConsentHighlight(consent, "form-consent-hint");
      });
    }

    qsa('input[type="file"]', form).forEach(function (input) {
      input.addEventListener("change", function () {
        var nameEl = qs("[data-file-name-for='" + input.id + "']", form);
        if (nameEl) {
          nameEl.textContent = input.files && input.files[0] ? input.files[0].name : "Файл не выбран";
        }
      });
    });

    qsa(".arenda-file-btn", form).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-file-target");
        var input = id ? document.getElementById(id) : null;
        if (input) input.click();
      });
    });

    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (rentSubmitting) return;

      var status = qs("#form-draft-status", form);
      qsa(".arenda-field.is-error", form).forEach(function (f) {
        f.classList.remove("is-error");
      });
      qsa(".arenda-field__error", form).forEach(function (err) {
        err.remove();
      });
      if (status) {
        status.hidden = true;
        status.classList.remove("arenda-form-status--err");
      }

      if (isHoneypotFilled("arenda_hp_website")) {
        setFormStatus(status, STATUS_OK, false);
        form.reset();
        applyVendingFields(form, tipSelect ? tipSelect.value : "");
        return;
      }

      if (consent && !consent.checked) {
        showConsentRequired(consent, "form-consent-hint");
        return;
      }
      clearConsentHighlight(consent, "form-consent-hint");

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var isVendingNow = tipSelect && tipSelect.value === "vending";
      var areaFrom = isVendingNow ? NaN : parseFloat(qs("#area_from", form).value, 10);
      var areaTo = parseFloat(qs("#area_to", form).value, 10);
      if (!isNaN(areaFrom) && !isNaN(areaTo) && areaFrom > areaTo) {
        showFieldError(qs("#area_to", form).closest(".arenda-field"), "Значение «от» не может быть больше значения «до».");
        return;
      }

      var cityField = qs("#antispam_city", form);
      if (cityField && normalizeCity(cityField.value) !== ANTISPAM_ANSWER) {
        showFieldError(
          cityField.closest(".arenda-field"),
          "Укажите город, в котором находится ТЦ «Вишневый»."
        );
        cityField.focus();
        return;
      }

      var presentation = qs("#presentation_file", form);
      if (presentation && presentation.files[0]) {
        var presErr = validateFile(presentation.files[0], 10 * 1024 * 1024, [
          "image/jpeg",
          "image/jpg",
          "image/png",
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ]);
        if (presErr) {
          showFieldError(presentation.closest(".arenda-field"), presErr);
          return;
        }
      }

      var photos = qs("#photo_places", form);
      if (photos && photos.files[0]) {
        var photoErr = validateFile(photos.files[0], 10 * 1024 * 1024, [
          "image/jpeg",
          "image/png",
          "image/webp",
          "application/pdf",
        ]);
        if (photoErr) {
          showFieldError(photos.closest(".arenda-field"), photoErr);
          return;
        }
      }

      var fs = window.VishnevoFormSubmit;
      if (!fs) {
        setFormStatus(status, "Ошибка конфигурации формы.", true);
        return;
      }

      rentSubmitting = true;
      fs.setButtonSubmitting(submitBtn, true);

      fs
        .submit(buildRentMailBody(form))
        .then(function (result) {
          rentSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);
          if (result.ok) {
            setFormStatus(status, STATUS_OK, false);
            form.reset();
            applyVendingFields(form, tipSelect ? tipSelect.value : "");
            return;
          }
          setFormStatus(status, fs.ERROR_MSG, true);
        })
        .catch(function () {
          rentSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);
          setFormStatus(status, fs.ERROR_MSG, true);
        });
    });
  }

  function validateFile(file, maxBytes, types) {
    if (file.size > maxBytes) {
      return "Файл слишком большой. Максимальный размер — 10 МБ.";
    }
    if (types.indexOf(file.type) === -1 && file.type) {
      return "Выберите файл в допустимом формате.";
    }
    return "";
  }

  function showFieldError(fieldWrap, message) {
    if (!fieldWrap) return;
    fieldWrap.classList.add("is-error");
    var err = document.createElement("p");
    err.className = "arenda-field__error";
    err.textContent = message;
    fieldWrap.appendChild(err);
  }

  var CONSENT_MSG = "Нужно согласие на обработку персональных данных";

  function showConsentRequired(consentInput, hintId, blockId) {
    var block =
      (blockId && document.getElementById(blockId)) ||
      (consentInput && consentInput.closest(".arenda-consent"));
    if (block) {
      block.classList.add("is-consent-missing");
      consentInput.focus();
    }
    var hint = hintId ? document.getElementById(hintId) : null;
    if (hint) {
      hint.textContent = CONSENT_MSG;
      hint.hidden = false;
    }
  }

  function clearConsentHighlight(consentInput, hintId, blockId) {
    var block =
      (blockId && document.getElementById(blockId)) ||
      (consentInput && consentInput.closest(".arenda-consent"));
    if (block) block.classList.remove("is-consent-missing");
    var hint = hintId ? document.getElementById(hintId) : null;
    if (hint) hint.hidden = true;
  }

  function initFeedbackModal() {
    var form = qs("#arenda-feedback-form");
    if (!form) return;
    var consent = qs("#feedback_consent", form);
    var submitBtn = form.querySelector('button[type="submit"]');
    if (consent) {
      consent.addEventListener("change", function () {
        if (consent.checked) clearConsentHighlight(consent, "feedback-consent-hint", "feedback-consent-block");
      });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (feedbackSubmitting) return;

      if (isHoneypotFilled("feedback_hp_website")) {
        closeAllModals();
        form.reset();
        return;
      }

      if (consent && !consent.checked) {
        showConsentRequired(consent, "feedback-consent-hint", "feedback-consent-block");
        return;
      }
      clearConsentHighlight(consent, "feedback-consent-hint", "feedback-consent-block");
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var fs = window.VishnevoFormSubmit;
      if (!fs) {
        window.alert("Ошибка конфигурации формы.");
        return;
      }

      feedbackSubmitting = true;
      fs.setButtonSubmitting(submitBtn, true);

      fs
        .submit(buildFeedbackMailBody(form))
        .then(function (result) {
          feedbackSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);
          if (result.ok) {
            form.reset();
            closeAllModals();
            window.alert(STATUS_OK);
            return;
          }
          window.alert(fs.ERROR_MSG);
        })
        .catch(function () {
          feedbackSubmitting = false;
          fs.setButtonSubmitting(submitBtn, false);
          window.alert(fs.ERROR_MSG);
        });
    });
  }

  function initSearchModal() {
    var form = qs("#arenda-search-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      window.alert("Поиск будет доступен после публикации каталога");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initCookie();
    initModalsAndMenu();
    initScrollTop();
    initRentForm();
    initFeedbackModal();
    initSearchModal();
  });
})();