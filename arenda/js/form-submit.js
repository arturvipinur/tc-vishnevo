(function (global) {
  "use strict";

  var CONFIG = global.VISHNEVO_FORM_CONFIG || {};
  var ERROR_MSG =
    "Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз или позвоните нам: 8 (4012) 00-00-00";

  function endpointUrl() {
    var id = CONFIG.formsubmitEndpointId || "";
    return "https://formsubmit.co/ajax/" + encodeURIComponent(id).replace(/%40/g, "@");
  }

  function looksLikeActivation(text, data) {
    var blob = (text || "") + JSON.stringify(data || {});
    return /activat|confirm your email|подтверд|not activated|check your inbox/i.test(blob);
  }

  function isSuccessFlag(value) {
    if (value === true) return true;
    if (typeof value === "string" && value.toLowerCase() === "true") return true;
    return false;
  }

  function parseResponse(res, text) {
    var data = null;
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = null;
    }
    if (looksLikeActivation(text, data)) {
      return { ok: false, activationPending: true };
    }
    if (res.ok && data && isSuccessFlag(data.success)) {
      return { ok: true, activationPending: false };
    }
    return { ok: false, status: res.status, text: text, activationPending: false };
  }

  function submit(body) {
    return fetch(endpointUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    })
      .then(function (res) {
        return res.text().then(function (text) {
          return parseResponse(res, text);
        });
      })
      .catch(function () {
        return { ok: false, network: true };
      });
  }

  function setButtonSubmitting(btn, submitting, idleText) {
    if (!btn) return;
    if (submitting) {
      if (!btn.dataset.idleText) btn.dataset.idleText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Отправляем…";
    } else {
      btn.disabled = false;
      btn.textContent = idleText || btn.dataset.idleText || btn.textContent;
    }
  }

  function pageSourceFields() {
    var out = {
      "Страница-источник": global.location.href,
    };
    if (global.document.referrer) {
      out.Referrer = global.document.referrer;
    }
    return out;
  }

  global.VishnevoFormSubmit = {
    submit: submit,
    ERROR_MSG: ERROR_MSG,
    setButtonSubmitting: setButtonSubmitting,
    pageSourceFields: pageSourceFields,
    baseExtras: function () {
      return {
        _captcha: "false",
        _template: "table",
      };
    },
  };
})(typeof window !== "undefined" ? window : this);