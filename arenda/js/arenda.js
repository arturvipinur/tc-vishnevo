(function () {
  "use strict";

  var COOKIE_KEY = "vishnevyy-cookie-ok";
  var ANTISPAM_ANSWER = "зеленоградск";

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

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = qs("#form-draft-status", form);
      qsa(".arenda-field.is-error", form).forEach(function (f) {
        f.classList.remove("is-error");
      });
      qsa(".arenda-field__error", form).forEach(function (err) {
        err.remove();
      });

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

      if (status) {
        status.hidden = false;
        status.textContent = "Спасибо! Это демо-версия: заявка никуда не отправлена.";
        status.focus();
      } else {
        window.alert("Спасибо! Это демо-версия: заявка никуда не отправлена.");
      }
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
    if (consent) {
      consent.addEventListener("change", function () {
        if (consent.checked) clearConsentHighlight(consent, "feedback-consent-hint", "feedback-consent-block");
      });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (consent && !consent.checked) {
        showConsentRequired(consent, "feedback-consent-hint", "feedback-consent-block");
        return;
      }
      clearConsentHighlight(consent, "feedback-consent-hint", "feedback-consent-block");
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      window.alert("Спасибо! Это демо-версия: заявка никуда не отправлена.");
      closeAllModals();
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