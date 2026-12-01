/*
 * Интерфейс прототипа: каталог, корзина, оформление заказа.
 * Данные берутся из data.js, логика подбора размера — из smartfit.js.
 */
(() => {
  "use strict";

  /* ======================= Вспомогательные функции ======================= */

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  /* Экранирование значений, подставляемых в HTML-строки */
  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

  const moneyFormat = new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (value) => moneyFormat.format(value) + " BYN";

  const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '-icon"/></svg>';
  const byId = Object.fromEntries(PRODUCTS.map((product) => [product.id, product]));

  const MAX_QTY = 10;
  const STORAGE_KEY = "mf-smartfit-profile";
  /* Белорусский мобильный номер: +375 или 80, код оператора, 7 цифр */
  const PHONE_PATTERN = /^(?:\+375|80)[\s-]?\(?(?:25|29|33|44)\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/;

  /* ============================== Состояние ============================== */

  const defaultProfile = () => ({
    height: "170–176", figure: "Песочные часы", fit: "Regular Fit", smart: true,
    chest: 90, waist: 75, hips: 95
  });

  const state = {
    profile: defaultProfile(),
    page: "catalog",
    filter: "",            /* категория или коллекция из верхнего меню */
    onlyFavorites: false,
    showAll: false,        /* «Показать больше рекомендаций» */
    promoApplied: false
  };

  const basket = new Map();      /* id товара → { qty, size } */
  const favorites = new Set();

  const profileForm = $("#profile-form");
  const orderForm = $("#order-form");
  let toastTimer;

  /* ================= Профиль Smart Fit (форма и хранение) ================= */

  function readFormProfile() {
    const data = new FormData(profileForm);
    return {
      height: data.get("height"),
      figure: data.get("figure"),
      fit: data.get("fit"),
      smart: data.has("smart"),
      chest: Number(data.get("chest")),
      waist: Number(data.get("waist")),
      hips: Number(data.get("hips"))
    };
  }

  function applyProfileToForm(profile) {
    const form = profileForm.elements;
    form.height.value = profile.height;
    form.figure.value = profile.figure;
    form.fit.value = profile.fit;
    form.smart.checked = profile.smart;
    form.chest.value = profile.chest;
    form.waist.value = profile.waist;
    form.hips.value = profile.hips;
    syncOutputs();
  }

  /* Числа рядом с ползунками */
  function syncOutputs() {
    for (const output of profileForm.querySelectorAll("output")) {
      output.value = profileForm.elements[output.dataset.for].value;
    }
  }

  /* Блок «Ваш размер» с разбивкой по меркам */
  function updateSizeResult() {
    const zones = SmartFit.sizeByZones(readFormProfile());
    $("#size-result").innerHTML = "Ваш размер: <strong>" + zones.result + "</strong>" +
      "<span>грудь " + zones.chest + " · талия " + zones.waist + " · бёдра " + zones.hips + "</span>";
  }

  function loadProfile() {
    const profile = defaultProfile();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return profile;
      if (HEIGHT_CLASSES.includes(saved.height)) profile.height = saved.height;
      if (FIGURES.includes(saved.figure)) profile.figure = saved.figure;
      if (FITS.includes(saved.fit)) profile.fit = saved.fit;
      profile.smart = saved.smart !== false;
      for (const zone of ["chest", "waist", "hips"]) {
        const input = profileForm.elements[zone];
        const value = Number(saved[zone]);
        if (value >= Number(input.min) && value <= Number(input.max)) profile[zone] = value;
      }
    } catch (error) {
      /* хранилище недоступно или данные повреждены — остаёмся на значениях по умолчанию */
    }
    return profile;
  }

  function saveProfile() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.profile)); } catch (error) { /* не критично */ }
  }

  /* Применить профиль из формы: пересобрать каталог и корзину */
  function applyProfile() {
    state.profile = readFormProfile();
    updateSizeResult();
    renderCatalog();
    renderCart();
  }

  /* ============================== Уведомление ============================== */

  function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
  }

  /* ================================ Каталог ================================ */

  function visibleProducts() {
    const query = $("#search").value.trim().toLocaleLowerCase("ru");
    const browsing = Boolean(state.filter || query || state.onlyFavorites);

    let list = PRODUCTS.filter((product) =>
      (!state.filter || product.category === state.filter || product.tags.includes(state.filter)) &&
      (!state.onlyFavorites || favorites.has(product.id)) &&
      (!query || (product.brand + " " + product.name + " " + product.category).toLocaleLowerCase("ru").includes(query)));

    /* В блоке рекомендаций сначала показываются первые товары, остальные — по кнопке */
    if (!browsing && !state.showAll) list = list.slice(0, RECOMMENDED_COUNT);
    if (state.profile.smart) list = SmartFit.sortByMatch(list, state.profile);
    return { list, browsing };
  }

  function productCard(product) {
    const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
    const status = state.profile.smart ? SmartFit.fitStatus(product, state.profile) : null;
    const liked = favorites.has(product.id);

    return '<article class="product">' +
      '<div class="product__photo">' +
        '<img src="' + esc(product.image) + '" alt="' + esc(product.name) + '" width="376" height="504" loading="lazy">' +
        (discount ? '<span class="badge">−' + discount + '%</span>' : "") +
        '<button type="button" class="icon-btn heart" data-action="like" data-id="' + esc(product.id) + '"' +
          ' aria-label="Избранное: ' + esc(product.name) + '" aria-pressed="' + liked + '">' + icon("heart") + "</button>" +
      "</div>" +
      '<div class="product__body">' +
        '<span class="small muted">' + esc(product.brand) + "</span>" +
        "<h3>" + esc(product.name) + "</h3>" +
        '<div class="price"><strong>' + money(product.price) + "</strong>" +
          (product.oldPrice ? "<s>" + money(product.oldPrice) + "</s>" : "") + "</div>" +
        (status ? '<span class="fit fit--' + status.level + '">' + esc(status.text) + "</span>" : "") +
      "</div>" +
      '<button class="btn" type="button" data-action="add" data-id="' + esc(product.id) + '">Добавить в корзину</button>' +
    "</article>";
  }

  function renderCatalog() {
    const search = $("#search").value.trim();
    const { list, browsing } = visibleProducts();

    let title = "Рекомендовано для вас";
    let description = "Персональная подборка, составленная на основе ваших предпочтений и истории просмотров";
    if (state.onlyFavorites) { title = "Избранное"; description = "Сохранённые товары"; }
    else if (search) { title = "Результаты поиска"; description = "Товары по вашему запросу"; }
    else if (state.filter) { title = COLLECTION_LABELS[state.filter] || state.filter; description = "Товары выбранной категории"; }

    $("#catalog-title").textContent = title;
    $("#catalog-desc").textContent = description;
    $("#products").innerHTML = list.length ? list.map(productCard).join("") : '<p class="muted">Товары не найдены.</p>';
    $("#more-wrap").hidden = browsing || state.showAll;

    for (const button of $$('[data-action="filter"]')) {
      button.setAttribute("aria-pressed", String(button.dataset.value === state.filter));
    }
    $("#favorites").setAttribute("aria-pressed", String(state.onlyFavorites));
  }

  /* ================================ Корзина ================================ */

  function itemCount() {
    let total = 0;
    for (const line of basket.values()) total += line.qty;
    return total;
  }

  function addToBasket(id) {
    const existing = basket.get(id);
    if (existing) { existing.qty = Math.min(existing.qty + 1, MAX_QTY); return; }

    const product = byId[id];
    let size = "";
    if (product.attributes.sizes) {
      const wanted = state.profile.smart ? SmartFit.recommendedSize(state.profile) : "M";
      size = SmartFit.nearestAvailableSize(product, wanted);
    }
    basket.set(id, { qty: 1, size });
  }

  /* Аксессуары, подходящие к содержимому корзины (по таблице совместимости) */
  function crossSellIds() {
    const picks = [];
    const push = (id) => { if (!basket.has(id) && !picks.includes(id)) picks.push(id); };
    for (const id of basket.keys()) (COMPATIBILITY[id] || []).forEach(push);
    POPULAR_ACCESSORIES.forEach(push);
    return picks.slice(0, 3);
  }

  function cartLine([id, line]) {
    const product = byId[id];
    const status = state.profile.smart && line.size ? SmartFit.fitStatus(product, state.profile, line.size) : null;
    const sizeSelect = line.size
      ? '<label>Размер <select data-size-for="' + esc(id) + '" aria-label="Размер: ' + esc(product.name) + '">' +
          product.attributes.sizes.map((size) =>
            "<option" + (size === line.size ? " selected" : "") + ">" + size + "</option>").join("") +
        "</select></label>"
      : "";

    return '<article class="cart-line">' +
      '<img src="' + esc(product.image) + '" alt="' + esc(product.name) + '" width="376" height="504">' +
      "<div>" +
        "<h3>" + esc(product.name) + "</h3>" +
        '<p class="muted small">' + esc(product.brand) + "</p>" +
        (status ? '<span class="fit fit--' + status.level + '">' + esc(status.text) + "</span>" : "") +
        '<div class="cart-line__controls">' + sizeSelect +
          '<div class="qty">' +
            '<button class="btn" type="button" data-action="minus" data-id="' + esc(id) + '" aria-label="Уменьшить количество">−</button>' +
            "<span>" + line.qty + "</span>" +
            '<button class="btn" type="button" data-action="plus" data-id="' + esc(id) + '" aria-label="Увеличить количество"' +
              (line.qty >= MAX_QTY ? " disabled" : "") + ">+</button>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="cart-line__end">' +
        '<button class="remove" type="button" data-action="remove" data-id="' + esc(id) + '" aria-label="Удалить ' + esc(product.name) + '">×</button>' +
        "<strong>" + money(product.price * line.qty) + "</strong>" +
      "</div>" +
    "</article>";
  }

  function totalsHTML(subtotal, discount, withDelivery) {
    const row = (label, value, extra) => '<div class="row ' + (extra || "") + '"><span>' + label + "</span><span>" + value + "</span></div>";
    return row("Товары", money(subtotal)) +
      (discount ? row("Скидка APP10", "−" + money(discount)) : "") +
      (withDelivery ? row("Доставка", "Бесплатно") : "") +
      row("Итого", money(subtotal - discount), "row--total");
  }

  function renderCart() {
    const count = itemCount();
    const lines = Array.from(basket);

    $("#cart-count").textContent = count;
    $("#cart-count").hidden = !count;
    $("#item-count").textContent = count ? "(" + count + " шт.)" : "";
    $("#checkout-button").disabled = !count;

    $("#cart-items").innerHTML = count ? lines.map(cartLine).join("") : '<p class="muted">В корзине пока пусто.</p>';

    const cross = crossSellIds();
    $("#cross-section").hidden = !cross.length;
    $("#cross-items").innerHTML = cross.map((id) => {
      const product = byId[id];
      return '<article><img src="' + esc(product.image) + '" alt="' + esc(product.name) + '" width="376" height="504" loading="lazy">' +
        '<span class="small muted">' + esc(product.brand) + "</span><h3>" + esc(product.name) + "</h3>" +
        "<strong>" + money(product.price) + "</strong>" +
        '<button class="btn" type="button" data-action="cross" data-id="' + esc(id) + '">+ Добавить</button></article>';
    }).join("");

    /* Суммы считаются в копейках, чтобы избежать ошибок округления */
    const subtotalCents = lines.reduce((sum, [id, line]) => sum + Math.round(byId[id].price * 100) * line.qty, 0);
    const discountCents = state.promoApplied ? Math.round(subtotalCents * PROMO_CODES.APP10) : 0;
    const subtotal = subtotalCents / 100;
    const discount = discountCents / 100;

    $("#cart-totals").innerHTML = totalsHTML(subtotal, discount, false);
    $("#order-totals").innerHTML = totalsHTML(subtotal, discount, true);
    $("#order-items").innerHTML = lines.map(([id, line]) =>
      '<div class="order-row"><span>' + esc(byId[id].name) + " × " + line.qty + (line.size ? " · " + line.size : "") +
      "</span><strong>" + money(byId[id].price * line.qty) + "</strong></div>").join("");
  }

  /* После удаления или перерисовки возвращаем фокус в понятное место */
  function focusAfterCartChange(preferred) {
    const target = (preferred && $(preferred)) || $('[data-action="plus"]') || $("#cart-frame h1");
    if (target) target.focus({ preventScroll: true });
  }

  /* ============================== Навигация ============================== */

  function show(page, moveFocus = true) {
    if (page === "checkout" && !basket.size) page = "cart";
    const changed = state.page !== page;
    state.page = page;

    for (const frame of $$(".frame")) frame.hidden = frame.id !== page + "-frame";
    $("#navigation").hidden = page !== "catalog";

    if (page === "catalog") renderCatalog();
    renderCart();

    if (changed) {
      window.scrollTo(0, 0);
      if (moveFocus) $("#" + page + "-frame h1").focus({ preventScroll: true });
    }
  }

  function setFiltersOpen(open) {
    $("#filters-body").classList.toggle("is-open", open);
    $("#filters-toggle").setAttribute("aria-expanded", String(open));
  }

  /* ============================ Обработчики событий ============================ */

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const { action, id, page, value } = target.dataset;

    switch (action) {
      case "go":
        show(page);
        break;

      case "add":
        addToBasket(id);
        show("cart");
        break;

      case "cross":
        addToBasket(id);
        renderCart();
        focusAfterCartChange('[data-action="cross"]');
        notify("Товар добавлен в корзину");
        break;

      case "like":
        if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
        renderCatalog();
        $('[data-action="like"][data-id="' + id + '"]')?.focus();
        break;

      case "plus":
      case "minus":
      case "remove": {
        const line = basket.get(id);
        if (!line) break;
        if (action === "remove" || (action === "minus" && line.qty === 1)) basket.delete(id);
        else line.qty = Math.min(line.qty + (action === "plus" ? 1 : -1), MAX_QTY);
        renderCart();
        focusAfterCartChange(basket.has(id) ? '[data-action="' + action + '"][data-id="' + id + '"]' : null);
        break;
      }

      case "filter":
        state.filter = state.filter === value ? "" : value;
        state.onlyFavorites = false;
        $("#search").value = "";
        show("catalog", false);
        break;

      case "favorites":
        state.onlyFavorites = !state.onlyFavorites;
        state.filter = "";
        $("#search").value = "";
        show("catalog", false);
        break;

      case "more":
        state.showAll = true;
        renderCatalog();
        break;

      case "profile":
        show("catalog", false);
        setFiltersOpen(true);
        $("#smart-fit").scrollIntoView({ block: "start" });
        $("#height").focus({ preventScroll: true });
        break;

      case "filters-toggle":
        setFiltersOpen($("#filters-toggle").getAttribute("aria-expanded") !== "true");
        break;

      case "scan":
        notify("Поиск по фото в прототипе не реализован");
        break;
    }
  });

  $("#search").addEventListener("input", () => {
    state.filter = "";
    state.onlyFavorites = false;
    show("catalog", false);
  });

  /* Профиль Smart Fit */
  profileForm.addEventListener("input", (event) => {
    if (event.target.type === "range") syncOutputs();
    updateSizeResult();
  });
  profileForm.addEventListener("change", applyProfile);
  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applyProfile();
    saveProfile();
    notify("Профиль Smart Fit сохранён");
  });
  $("#reset").addEventListener("click", () => {
    applyProfileToForm(defaultProfile());
    state.filter = "";
    state.onlyFavorites = false;
    state.showAll = false;
    $("#search").value = "";
    applyProfile();
  });

  /* Смена размера в корзине */
  $("#cart-items").addEventListener("change", (event) => {
    const id = event.target.dataset.sizeFor;
    if (!id) return;
    basket.get(id).size = event.target.value;
    renderCart();
    $('[data-size-for="' + id + '"]')?.focus();
  });

  /* Промокод */
  $("#offer").addEventListener("click", () => $("#offer-dialog").showModal());
  $("#promo-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const code = new FormData(event.target).get("promo").trim().toUpperCase();
    state.promoApplied = code in PROMO_CODES;
    const status = $("#promo-status");
    status.textContent = state.promoApplied ? "Скидка 10% применена" : "Промокод не найден";
    status.classList.toggle("is-error", !state.promoApplied);
    renderCart();
  });

  /* Оформление заказа: телефон проверяется браузером по сообщению из setCustomValidity */
  const phoneInput = orderForm.elements.phone;
  const checkPhone = () => phoneInput.setCustomValidity(
    PHONE_PATTERN.test(phoneInput.value.trim()) ? "" : "Введите номер в формате +375 29 123-45-67");
  phoneInput.addEventListener("input", checkPhone);
  phoneInput.addEventListener("change", checkPhone);

  orderForm.addEventListener("submit", (event) => {
    event.preventDefault();
    checkPhone();
    if (!orderForm.reportValidity()) return;
    const data = new FormData(orderForm);
    $("#success-message").textContent = "Спасибо, " + data.get("name").trim() + "! Способ оплаты: " + data.get("payment") + ".";
    $("#success").showModal();
  });

  /* Окно «Заказ оформлен» закрывается и кнопкой, и клавишей Esc — сброс выполняем по событию close */
  $("#success").addEventListener("close", () => {
    basket.clear();
    state.promoApplied = false;
    $("#promo-form").reset();
    $("#promo-status").textContent = "";
    orderForm.reset();
    show("catalog");
  });

  /* ============================== Запуск ============================== */

  state.profile = loadProfile();
  applyProfileToForm(state.profile);
  updateSizeResult();
  show("catalog", false);
})();
