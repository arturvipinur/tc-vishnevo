const VACANCIES_FALLBACK = {
  "meta": {
    "updatedAt": "2025-12-15",
    "source": "черновик, примеры помечены isExample",
    "tcName": "ТЦ «Вишневый»"
  },
  "employers": [
    {
      "id": "tc",
      "name": "ТЦ «Вишневый»",
      "type": "tc",
      "tenantRef": null
    },
    {
      "id": "tenant-clothing",
      "name": "[пример] Магазин одежды",
      "type": "tenant",
      "tenantRef": null
    },
    {
      "id": "tenant-grocery",
      "name": "[пример] Магазин продуктов",
      "type": "tenant",
      "tenantRef": null
    },
    {
      "id": "tenant-foodcourt",
      "name": "[пример] Точка на фудкорте",
      "type": "tenant",
      "tenantRef": null
    },
    {
      "id": "tenant-household",
      "name": "[пример] Магазин хозтоваров",
      "type": "tenant",
      "tenantRef": null
    }
  ],
  "vacancies": [
    {
      "id": "example-tc-admin-01",
      "title": "[пример] Администратор торгового центра",
      "employer": "ТЦ «Вишневый»",
      "employerType": "tc",
      "employerId": "tc",
      "employmentType": "full",
      "schedule": "5_2",
      "description": "Условная вакансия для вёрстки: работа в управлении ТЦ «Вишневый» в Зеленоградске.",
      "duties": [
        "Встречать посетителей и отвечать на типовые вопросы о режиме работы и расположении магазинов",
        "Принимать обращения арендаторов и передавать ответственным сотрудникам",
        "Контролировать порядок в местах общего пользования по регламенту ТЦ",
        "Вести простую отчётность по заданию руководителя"
      ],
      "requirements": [
        "Опыт работы с людьми приветствуется",
        "Грамотная устная и письменная речь на русском языке",
        "Уверенное пользование ПК и офисными программами",
        "Ответственность и спокойное общение в напряжённых ситуациях"
      ],
      "conditions": [
        "Оформление по трудовому законодательству — [нужно уточнить: у владельца ТЦ]",
        "Работа на территории ТЦ по адресу г. Зеленоградск, ул. Волонтёров, 2а"
      ],
      "scheduleNote": "Пятидневка; точные часы смен — [нужно уточнить: у владельца ТЦ]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-10",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример] должность условная; зарплата и контакт — у владельца ТЦ"
    },
    {
      "id": "example-tc-cleaner-01",
      "title": "[пример] Уборщик / техник по содержанию помещений",
      "employer": "ТЦ «Вишневый»",
      "employerType": "tc",
      "employerId": "tc",
      "employmentType": "shift",
      "schedule": "2_2",
      "description": "Пример вакансии на обслуживание чистоты и мелкий текущий ремонт в зонах общего пользования.",
      "duties": [
        "Уборка мест общего пользования по графику смен",
        "Пополнение расходных материалов в санузлах и зонах уборки",
        "Сообщать о поломках и неисправностям ответственному сотруднику",
        "Соблюдать правила охраны труда и техники безопасности на объекте"
      ],
      "requirements": [
        "Опыт уборки производственных или торговых площадей приветствуется",
        "Аккуратность и дисциплина",
        "Готовность к физической нагрузке",
        "Наличие допуска к работам — по перечню, который даст работодатель"
      ],
      "conditions": [
        "Спецодежда и инвентарь — [нужно уточнить: у владельца ТЦ]"
      ],
      "scheduleNote": "Сменный график 2/2; время смен — [нужно уточнить]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-08",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример]"
    },
    {
      "id": "example-tenant-sales-01",
      "title": "[пример] Продавец-консультант",
      "employer": "[пример] Магазин одежды",
      "employerType": "tenant",
      "employerId": "tenant-clothing",
      "employmentType": "full",
      "schedule": "on_site",
      "description": "Работа в салоне одежды арендатора на территории ТЦ. Название магазина условное.",
      "duties": [
        "Консультировать покупателей по ассортименту и размерам",
        "Оформлять продажи на кассе магазина",
        "Поддерживать порядок в торговом зале и на витрине",
        "Участвовать в инвентаризациях по графику магазина"
      ],
      "requirements": [
        "Опыт розничных продаж желателен",
        "Внимательность к деталям и аккуратность в работе с товаром",
        "Доброжелательное общение с покупателями",
        "Готовность работать по графику торговой точки на территории ТЦ"
      ],
      "conditions": [
        "Обучение стандартам магазина после выхода на работу"
      ],
      "scheduleNote": "По графику магазина на территории ТЦ; часы точки — [нужно уточнить: у арендатора]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-12",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример] черновик арендатора без реального бренда"
    },
    {
      "id": "example-tenant-cashier-01",
      "title": "[пример] Кассир",
      "employer": "[пример] Магазин продуктов",
      "employerType": "tenant",
      "employerId": "tenant-grocery",
      "employmentType": "shift",
      "schedule": "2_2",
      "description": "Пример вакансии на кассу в продуктовом магазине арендатора.",
      "duties": [
        "Обслуживать покупателей на кассе",
        "Принимать оплату наличными и безналичными способами по правилам магазина",
        "Выдавать чеки и соблюдать кассовую дисциплину",
        "Сообщать старшему смены о нештатных ситуациях"
      ],
      "requirements": [
        "Опыт работы кассиром приветствуется",
        "Аккуратность в расчётах и ответственное отношение к денежным средствам",
        "Стрессоустойчивость в часы пиковой загрузки",
        "Готовность к сменному графику"
      ],
      "conditions": null,
      "scheduleNote": "Смены 2/2; детали — [нужно уточнить: у арендатора]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-11",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример]"
    },
    {
      "id": "example-tenant-cook-01",
      "title": "[пример] Повар (фудкорт)",
      "employer": "[пример] Точка на фудкорте",
      "employerType": "tenant",
      "employerId": "tenant-foodcourt",
      "employmentType": "full",
      "schedule": "on_site",
      "description": "Условная вакансия на кухне точки общепита в фудкорте ТЦ.",
      "duties": [
        "Готовить блюда по меню и технологическим картам точки",
        "Контролировать свежесть продуктов и сроки хранения",
        "Соблюдать санитарные нормы и правила пожарной безопасности",
        "Поддерживать чистоту рабочей зоны и оборудования"
      ],
      "requirements": [
        "Опыт работы поваром или на раздаче в общепите",
        "Санитарная книжка или готовность оформить в срок — [нужно уточнить: у арендатора]",
        "Аккуратность и скорость работы в смену",
        "Готовность к стоячей работе и жаре у оборудования"
      ],
      "conditions": [
        "Питание на смене — [нужно уточнить: у арендатора]"
      ],
      "scheduleNote": "По графику точки на фудкорте; режим фудкорта ТЦ — [нужно уточнить: у владельца]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-14",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример]"
    },
    {
      "id": "example-tenant-warehouse-01",
      "title": "[пример] Кладовщик",
      "employer": "[пример] Магазин хозтоваров",
      "employerType": "tenant",
      "employerId": "tenant-household",
      "employmentType": "full",
      "schedule": "5_2",
      "description": "Пример вакансии на склад и приёмку товара в магазине арендатора.",
      "duties": [
        "Принимать товар по накладным и сверять количество",
        "Размещать товар на складе и в торговом зале по схеме магазина",
        "Готовить заказы для передачи в зал",
        "Участвовать в инвентаризациях"
      ],
      "requirements": [
        "Опыт складской или приёмочной работы приветствуется",
        "Внимательность к маркировке и срокам годности",
        "Готовность поднимать коробки весом по нормам, которые сообщит работодатель",
        "Базовые навыки работы со сканером или учётной системой — желательно"
      ],
      "conditions": null,
      "scheduleNote": "Пятидневка; время работы склада — [нужно уточнить: у арендатора]",
      "salary": "[нужно уточнить]",
      "contact": {
        "person": null,
        "phone": null,
        "email": null,
        "instruction": "[нужно уточнить]"
      },
      "postedAt": "2025-12-09",
      "expiresAt": null,
      "status": "active",
      "isExample": true,
      "notes": "[пример]"
    }
  ]
};

/* ТЦ «Вишневый» — раздел «Вакансии», черновик. Без отправки данных на сервер. */

const EMPLOYMENT_LABELS = {
  full: "Полная занятость",
  part: "Частичная занятость",
  shift: "Сменная работа",
  temporary: "Временная / сезонная",
  intern: "Стажировка",
  gph: "Гражданско-правовой договор (подряд)",
};

const SCHEDULE_LABELS = {
  "5_2": "Пятидневка (5/2)",
  "2_2": "2/2",
  flex: "Гибкий график",
  evening: "Вечерние смены",
  weekends: "По выходным",
  on_site: "По графику точки на территории ТЦ",
};

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_EXT = [".pdf", ".doc", ".docx"];

const state = {
  all: [],
  filtered: [],
  selectedId: null,
  filters: { employer: "", employmentType: "", schedule: "", q: "" },
};

const els = {};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  cacheElements();
  setupFiltersUi();
  const data = await loadVacanciesData();
  state.all = getActiveVacancies(data.vacancies || []);
  populateEmployerFilter();
  readFiltersFromUrl();
  bindFilterEvents();
  bindDrawer();
  bindGlobalKeys();
  renderAll();
  handleDeepLink();
}

function cacheElements() {
  els.list = document.getElementById("vacancy-list");
  els.count = document.getElementById("list-count");
  els.empty = document.getElementById("empty-state");
  els.reset = document.getElementById("filters-reset");
  els.emptyReset = document.getElementById("empty-reset");
  els.filterEmployer = document.getElementById("filter-employer");
  els.filterEmployment = document.getElementById("filter-employment");
  els.filterSchedule = document.getElementById("filter-schedule");
  els.filterSearch = document.getElementById("filter-search");
  els.detailPlaceholder = document.getElementById("detail-placeholder");
  els.detailDesktop = document.getElementById("detail-desktop");
  els.detailMobile = document.getElementById("detail-mobile");
  els.drawer = document.getElementById("detail-drawer");
  els.drawerBackdrop = document.getElementById("drawer-backdrop");
  els.drawerClose = document.getElementById("drawer-close");
  els.filtersPanel = document.getElementById("filters-panel");
  els.filtersToggle = document.getElementById("filters-toggle");
  els.template = document.getElementById("detail-template");
}

async function loadVacanciesData() {
  try {
    const res = await fetch("vacancies.json", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } catch (e) {
    console.warn("vacancies.json через fetch недоступен, используем резерв в app.js", e);
    return VACANCIES_FALLBACK;
  }
}

function getActiveVacancies(vacancies) {
  const today = new Date().toISOString().slice(0, 10);
  return vacancies.filter((v) => {
    if (v.status !== "active") return false;
    if (v.expiresAt && v.expiresAt < today) return false;
    return true;
  });
}

function populateEmployerFilter() {
  const employers = new Map();
  state.all.forEach((v) => {
    const key = v.employerId || v.employer;
    if (!employers.has(key)) employers.set(key, v.employer);
  });
  const sorted = [...employers.entries()].sort((a, b) => a[1].localeCompare(b[1], "ru"));
  sorted.forEach(([id, name]) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = name;
    els.filterEmployer.appendChild(opt);
  });
}

function setupFiltersUi() {
  const mq = window.matchMedia("(min-width: 768px)");
  const sync = () => {
    if (mq.matches) {
      els.filtersPanel.classList.add("is-open");
      els.filtersToggle.setAttribute("aria-expanded", "true");
    }
  };
  sync();
  mq.addEventListener("change", sync);
  els.filtersToggle.addEventListener("click", () => {
    const open = els.filtersPanel.classList.toggle("is-open");
    els.filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

function bindFilterEvents() {
  [els.filterEmployer, els.filterEmployment, els.filterSchedule].forEach((el) => {
    el.addEventListener("change", () => {
      state.filters.employer = els.filterEmployer.value;
      state.filters.employmentType = els.filterEmployment.value;
      state.filters.schedule = els.filterSchedule.value;
      syncUrl();
      renderAll();
    });
  });
  els.filterSearch.addEventListener("input", () => {
    state.filters.q = els.filterSearch.value.trim();
    syncUrl();
    renderAll();
  });
  els.reset.addEventListener("click", resetFilters);
  els.emptyReset.addEventListener("click", resetFilters);
}

function resetFilters() {
  state.filters = { employer: "", employmentType: "", schedule: "", q: "" };
  els.filterEmployer.value = "";
  els.filterEmployment.value = "";
  els.filterSchedule.value = "";
  els.filterSearch.value = "";
  syncUrl();
  renderAll();
}

function readFiltersFromUrl() {
  const p = new URLSearchParams(window.location.search);
  state.filters.employer = p.get("employer") || "";
  state.filters.employmentType = p.get("employmentType") || "";
  state.filters.schedule = p.get("schedule") || "";
  state.filters.q = p.get("q") || "";
  els.filterEmployer.value = state.filters.employer;
  els.filterEmployment.value = state.filters.employmentType;
  els.filterSchedule.value = state.filters.schedule;
  els.filterSearch.value = state.filters.q;
}

function syncUrl() {
  const p = new URLSearchParams();
  Object.entries(state.filters).forEach(([k, v]) => {
    if (v) p.set(k, v);
  });
  if (state.selectedId) p.set("id", state.selectedId);
  const qs = p.toString();
  const url = qs ? "?" + qs : window.location.pathname;
  window.history.replaceState(null, "", url);
}

function applyFilters() {
  const q = state.filters.q.toLowerCase();
  return state.all
    .filter((v) => matchEmployerFilter(v))
    .filter((v) => !state.filters.employmentType || v.employmentType === state.filters.employmentType)
    .filter((v) => !state.filters.schedule || v.schedule === state.filters.schedule)
    .filter((v) => {
      if (!q) return true;
      return searchBlob(v).includes(q);
    })
    .sort((a, b) => (b.postedAt || "").localeCompare(a.postedAt || ""));
}

function matchEmployerFilter(v) {
  const f = state.filters.employer;
  if (!f) return true;
  if (f === "__tc__") return v.employerType === "tc";
  if (f === "__tenant_all__") return v.employerType === "tenant";
  return (v.employerId || v.employer) === f;
}

function searchBlob(v) {
  const parts = [
    v.title,
    v.employer,
    v.description || "",
    ...(v.duties || []),
    ...(v.requirements || []),
    ...(v.conditions || []),
  ];
  return parts.join(" ").toLowerCase();
}

function renderAll() {
  state.filtered = applyFilters();
  const total = state.all.length;
  const shown = state.filtered.length;
  els.count.textContent = "Показано: " + shown + " из " + total;

  const hasActiveFilters =
    state.filters.employer || state.filters.employmentType || state.filters.schedule || state.filters.q;
  els.reset.hidden = !hasActiveFilters;

  els.list.innerHTML = "";
  els.empty.hidden = shown > 0;
  els.list.hidden = shown === 0;

  state.filtered.forEach((v) => {
    els.list.appendChild(createListCard(v));
  });

  if (state.selectedId && !state.filtered.find((x) => x.id === state.selectedId)) {
    state.selectedId = null;
  }
  updateDetailPanels();
}

function createListCard(v) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "vacancy-card" + (state.selectedId === v.id ? " is-selected" : "");
  btn.id = "vacancy-" + v.id;
  btn.setAttribute("aria-pressed", state.selectedId === v.id ? "true" : "false");

  const salary = formatSalary(v.salary);
  const date = formatDate(v.postedAt);

  btn.innerHTML =
    '<h3 class="vacancy-card__title">' +
    escapeHtml(v.title) +
    "</h3>" +
    '<p class="vacancy-card__meta">' +
    escapeHtml(v.employer) +
    "</p>" +
    '<div class="vacancy-card__row">' +
    badgesHtml(v) +
    "<span>" +
    escapeHtml(EMPLOYMENT_LABELS[v.employmentType] || v.employmentType) +
    " · " +
    escapeHtml(SCHEDULE_LABELS[v.schedule] || v.schedule) +
    "</span>" +
    "</div>" +
    '<p class="vacancy-card__meta">' +
    escapeHtml(salary) +
    " · Опубликовано: " +
    escapeHtml(date) +
    "</p>";

  btn.addEventListener("click", () => selectVacancy(v.id));
  return btn;
}

function badgesHtml(v) {
  let html = "";
  if (v.isExample) html += '<span class="badge badge--example">[пример]</span>';
  html +=
    v.employerType === "tc"
      ? '<span class="badge badge--tc">ТЦ</span>'
      : '<span class="badge badge--tenant">Арендатор</span>';
  return html;
}

function selectVacancy(id) {
  state.selectedId = id;
  syncUrl();
  renderAll();
  openDetailForViewport();
}

function openDetailForViewport() {
  if (!state.selectedId) return;
  if (window.matchMedia("(max-width: 1023px)").matches) {
    openDrawer();
  }
}

function updateDetailPanels() {
  if (!state.selectedId) {
    els.detailPlaceholder.hidden = false;
    els.detailDesktop.hidden = true;
    els.detailDesktop.innerHTML = "";
    return;
  }
  const v = state.all.find((x) => x.id === state.selectedId);
  if (!v) {
    els.detailPlaceholder.hidden = false;
    els.detailPlaceholder.textContent =
      "Эта вакансия недоступна или снята с публикации. Выберите другую из списка.";
    els.detailDesktop.hidden = true;
    return;
  }
  els.detailPlaceholder.hidden = true;
  const node = buildDetailNode(v);
  els.detailDesktop.innerHTML = "";
  els.detailDesktop.appendChild(node);
  els.detailDesktop.hidden = false;
  els.detailMobile.innerHTML = "";
  const mobileNode = node.cloneNode(true);
  suffixIds(mobileNode, "-m");
  els.detailMobile.appendChild(mobileNode);
  wireDetailForm(els.detailDesktop, "");
  wireDetailForm(els.detailMobile, "-m");
}

function suffixIds(root, suffix) {
  root.querySelectorAll("[id]").forEach((el) => {
    el.id = el.id + suffix;
  });
  root.querySelectorAll("label[for]").forEach((lab) => {
    lab.setAttribute("for", lab.getAttribute("for") + suffix);
  });
}

function buildDetailNode(v) {
  const frag = els.template.content.cloneNode(true);
  const root = frag.querySelector(".vacancy-detail");
  root.querySelector("h2").textContent = v.title;
  root.querySelector(".detail-badges").innerHTML = badgesHtml(v);
  root.querySelector(".detail-description").textContent = v.description || "";

  const meta = root.querySelector(".detail-meta");
  meta.innerHTML = buildMetaHtml(v);

  fillList(root.querySelector(".detail-duties ul"), v.duties);
  fillList(root.querySelector(".detail-requirements ul"), v.requirements);
  const condBlock = root.querySelector(".detail-conditions");
  if (v.conditions && v.conditions.length) {
    fillList(condBlock.querySelector("ul"), v.conditions);
    condBlock.hidden = false;
  }

  const subtitle = root.querySelector(".apply-form__subtitle");
  subtitle.textContent = 'Вакансия: «' + v.title + "», " + v.employer;

  root.dataset.vacancyId = v.id;
  return root;
}

function buildMetaHtml(v) {
  const salary = formatSalary(v.salary);
  const sched = SCHEDULE_LABELS[v.schedule] || v.schedule;
  const schedNote = v.scheduleNote ? " — " + v.scheduleNote : "";
  let contact = "";
  const c = v.contact || {};
  if (c.person) contact += "<dd>" + escapeHtml(c.person) + "</dd>";
  if (c.phone) {
    const tel = c.phone.replace(/[^\d+]/g, "");
    contact += '<dd><a href="tel:' + escapeHtml(tel) + '">' + escapeHtml(c.phone) + "</a></dd>";
  }
  if (c.email) {
    contact += '<dd><a href="mailto:' + escapeHtml(c.email) + '">' + escapeHtml(c.email) + "</a></dd>";
  }
  if (c.instruction) contact += "<dd>" + escapeHtml(c.instruction) + "</dd>";
  if (!contact) contact = "<dd>[нужно уточнить]</dd>";

  return (
    "<dt>Зарплата</dt><dd>" +
    escapeHtml(salary) +
    "</dd>" +
    "<dt>График</dt><dd>" +
    escapeHtml(sched + schedNote) +
    "</dd>" +
    "<dt>Работодатель</dt><dd>" +
    escapeHtml(v.employer) +
    "</dd>" +
    "<dt>Контакт работодателя</dt>" +
    contact
  );
}

function fillList(ul, items) {
  ul.innerHTML = "";
  (items || []).forEach((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    ul.appendChild(li);
  });
}

function wireDetailForm(container, idSuffix) {
  const form = container.querySelector(".apply-form");
  if (!form || form.dataset.wired) return;
  form.dataset.wired = "1";
  const success = container.querySelector(".apply-success");
  const submitBtn = form.querySelector('[type="submit"]');
  const fields = {
    name: form.querySelector("#apply-name" + idSuffix),
    phone: form.querySelector("#apply-phone" + idSuffix),
    message: form.querySelector("#apply-message" + idSuffix),
    resume: form.querySelector("#apply-resume" + idSuffix),
    consent: form.querySelector("#apply-consent" + idSuffix),
  };
  const errs = {
    name: form.querySelector("#err-name" + idSuffix),
    phone: form.querySelector("#err-phone" + idSuffix),
    message: form.querySelector("#err-message" + idSuffix),
    resume: form.querySelector("#err-resume" + idSuffix),
    consent: form.querySelector("#err-consent" + idSuffix),
  };

  const updateSubmitState = () => {
    submitBtn.disabled = !fields.consent.checked;
  };
  fields.consent.addEventListener("change", updateSubmitState);
  updateSubmitState();

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!validateForm(fields, errs)) return;
    form.classList.add("is-hidden");
    success.hidden = false;
  });

  form.querySelectorAll("input, textarea").forEach((el) => {
    el.addEventListener("blur", () => validateForm(fields, errs, true));
  });
  fields.resume.addEventListener("change", () => validateForm(fields, errs, true));

  const back = success.querySelector(".apply-back");
  back.addEventListener("click", () => {
    closeDrawer();
    state.selectedId = null;
    syncUrl();
    renderAll();
  });
}

function validateForm(fields, errs, soft) {
  let ok = true;
  const setErr = (key, msg) => {
    errs[key].textContent = msg || "";
    fields[key].closest(".field").classList.toggle("field--error", !!msg);
    if (msg) ok = false;
  };

  const name = (fields.name.value || "").trim();
  if (!name) setErr("name", soft ? "" : "Укажите имя");
  else if (name.length < 2) setErr("name", "Имя слишком короткое");
  else if (/^\d+$/.test(name)) setErr("name", "В имени не должны быть одни цифры");
  else setErr("name", "");

  let digits = (fields.phone.value || "").replace(/\D/g, "");
  if (digits.startsWith("8") && digits.length === 11) digits = "7" + digits.slice(1);
  if (!digits) setErr("phone", soft ? "" : "Укажите телефон");
  else if (digits.length < 11 || !digits.startsWith("7")) {
    setErr("phone", "Введите номер в формате +7 и не меньше 10 цифр");
  } else setErr("phone", "");

  const msg = (fields.message.value || "").trim();
  if (!msg) setErr("message", soft ? "" : "Напишите короткое сообщение");
  else if (msg.length < 10) setErr("message", "Сообщение слишком короткое (минимум 10 символов)");
  else if (msg.length > 2000) setErr("message", "Сообщение не длиннее 2000 символов");
  else setErr("message", "");

  const file = fields.resume.files[0];
  if (file) {
    const ext = "." + file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_RESUME_EXT.includes(ext)) setErr("resume", "Загрузите PDF или DOC/DOCX");
    else if (file.size > MAX_RESUME_BYTES) setErr("resume", "Файл не больше 5 МБ");
    else setErr("resume", "");
  } else setErr("resume", "");

  if (!fields.consent.checked) setErr("consent", soft ? "" : "Нужно согласие на обработку персональных данных");
  else setErr("consent", "");

  return ok;
}

function bindDrawer() {
  els.drawerBackdrop.addEventListener("click", closeDrawer);
  els.drawerClose.addEventListener("click", closeDrawer);
}

function openDrawer() {
  els.drawer.hidden = false;
  els.drawer.classList.add("is-open");
  document.body.style.overflow = "hidden";
  els.drawerClose.focus();
}

function closeDrawer() {
  els.drawer.classList.remove("is-open");
  document.body.style.overflow = "";
  setTimeout(() => {
    if (!els.drawer.classList.contains("is-open")) els.drawer.hidden = true;
  }, 260);
}

function bindGlobalKeys() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });
}

function handleDeepLink() {
  const p = new URLSearchParams(window.location.search);
  let id = p.get("id");
  if (!id && window.location.hash.startsWith("#vacancy-")) {
    id = window.location.hash.replace("#vacancy-", "");
  }
  if (!id) return;
  const v = state.all.find((x) => x.id === id);
  if (v) selectVacancy(id);
  else {
    els.detailPlaceholder.hidden = false;
    els.detailPlaceholder.textContent =
      "Эта вакансия недоступна или снята с публикации. Выберите другую из списка.";
  }
}

function formatSalary(s) {
  if (!s || s === "[нужно уточнить]") return "Зарплата не указана";
  return s;
}

function formatDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return d + "." + m + "." + y;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
