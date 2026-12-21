(function (global) {
  "use strict";

  var API_URL = "https://api.web3forms.com/submit";

  function getConfig() {
    return global.VISHNEVO_FORM_CONFIG || {};
  }
  var FROM_NAME = "ТЦ Вишнево — сайт";

  var ERROR_MSG =
    "Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз или позвоните нам: 8 (4012) 00-00-00";

  var TIMEOUT_MSG =
    "Сервер долго не отвечает. Заявка сохранена на этом устройстве. Попробуйте ещё раз или позвоните: 8 (4012) 00-00-00";

  var NOT_CONFIGURED_MSG =
    "Приём заявок на сайте ещё не подключён. Позвоните нам: 8 (4012) 00-00-00 — мы запишем заявку по телефону.";

  function accessKey() {
    return String(getConfig().web3formsAccessKey || "").trim();
  }

  function timeoutMs() {
    var c = getConfig();
    return typeof c.timeoutMs === "number" && c.timeoutMs > 0 ? c.timeoutMs : 20000;
  }

  function toWeb3Payload(body, key) {
    var payload = {
      access_key: key,
      subject: body._subject || body.subject || "Заявка с сайта ТЦ Вишнево",
      from_name: body.from_name || FROM_NAME,
      botcheck: "",
    };
    Object.keys(body || {}).forEach(function (k) {
      if (k === "_subject" || k === "_honey" || k === "_captcha" || k === "_template" || k === "from_name") {
        return;
      }
      payload[k] = body[k];
    });
    return payload;
  }

  function parseResponse(res, text) {
    var data = null;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, status: res.status, text: text };
    }
    if (res.ok && data && data.success === true) {
      return { ok: true };
    }
    var msg =
      (data && data.message) ||
      (data && data.body && data.body.message) ||
      "";
    if (msg) {
      try {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("Web3Forms:", msg);
        }
      } catch (e2) {
        /* ignore */
      }
    }
    return { ok: false, status: res.status, serviceMessage: msg };
  }

  function submit(body) {
    var key = accessKey();
    if (!key) {
      return Promise.resolve({ ok: false, notConfigured: true });
    }

    var ms = timeoutMs();
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, ms);

    var payload = toWeb3Payload(body, key);

    return fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
      .then(function (res) {
        return res.text().then(function (text) {
          return parseResponse(res, text);
        });
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") {
          return { ok: false, timeout: true };
        }
        return { ok: false, network: true };
      })
      .finally(function () {
        clearTimeout(timer);
      });
  }

  function messageForResult(result) {
    if (!result || result.ok) return "";
    if (result.notConfigured) return NOT_CONFIGURED_MSG;
    if (result.timeout) return TIMEOUT_MSG;
    return ERROR_MSG;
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
    TIMEOUT_MSG: TIMEOUT_MSG,
    NOT_CONFIGURED_MSG: NOT_CONFIGURED_MSG,
    messageForResult: messageForResult,
    setButtonSubmitting: setButtonSubmitting,
    pageSourceFields: pageSourceFields,
    baseExtras: function () {
      return {};
    },
  };
})(typeof window !== "undefined" ? window : this);