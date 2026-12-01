/*
 * Модуль Smart Fit: подбор размера и оценка соответствия товара профилю.
 * Не зависит от интерфейса: принимает данные, возвращает результат.
 *
 * profile = { height, figure, fit, chest, waist, hips }
 */
const SmartFit = (() => {
  /*
   * Таблица размеров: верхняя граница обхвата (см) для каждого размера.
   * Размер выбирается отдельно по груди, талии и бёдрам; итоговым считается
   * самый большой из трёх (так делают в магазинах, чтобы вещь не жала).
   */
  const CHART = [
    { size: "XS",  chest: 82,       waist: 64,       hips: 90 },
    { size: "S",   chest: 88,       waist: 70,       hips: 96 },
    { size: "M",   chest: 94,       waist: 76,       hips: 102 },
    { size: "L",   chest: 100,      waist: 82,       hips: 108 },
    { size: "XL",  chest: 106,      waist: 90,       hips: 114 },
    { size: "XXL", chest: Infinity, waist: Infinity, hips: Infinity }
  ];

  /* Индекс размера по одной мерке: первый размер, чья граница не меньше значения */
  function zoneIndex(zone, value) {
    const index = CHART.findIndex((row) => value <= row[zone]);
    return index === -1 ? CHART.length - 1 : index;
  }

  /* Размер по каждой мерке и итоговый рекомендуемый размер */
  function sizeByZones(profile) {
    const chest = zoneIndex("chest", profile.chest);
    const waist = zoneIndex("waist", profile.waist);
    const hips = zoneIndex("hips", profile.hips);
    let result = Math.max(chest, waist, hips);
    /* Свободная посадка (Oversize) — берём на размер больше */
    if (profile.fit === "Oversize") result = Math.min(result + 1, CHART.length - 1);
    return {
      chest: CHART[chest].size,
      waist: CHART[waist].size,
      hips: CHART[hips].size,
      result: CHART[result].size
    };
  }

  function recommendedSize(profile) {
    return sizeByZones(profile).result;
  }

  /* Размер из числа доступных, ближайший к желаемому (для добавления в корзину) */
  function nearestAvailableSize(product, wantedSize) {
    const available = product.attributes.sizes || [];
    if (!available.length || available.includes(wantedSize)) return wantedSize;
    const order = CHART.map((row) => row.size);
    const target = order.indexOf(wantedSize);
    return available.reduce((best, size) =>
      Math.abs(order.indexOf(size) - target) < Math.abs(order.indexOf(best) - target) ? size : best);
  }

  /*
   * Smart Fit Indicator: состояние товара для профиля.
   * level: "ok" — всё подходит, "warn" — есть проблема, "info" — подсказка.
   * Для аксессуаров (нет размеров) возвращает null.
   */
  function fitStatus(product, profile, chosenSize) {
    const attrs = product.attributes;
    if (!attrs.sizes) return null;
    const recommended = recommendedSize(profile);
    const size = chosenSize || recommended;
    if (!attrs.sizes.includes(size)) {
      return { level: "warn", text: "Размера " + size + " нет в наличии" };
    }
    if (!attrs.heights.includes(profile.height)) {
      return { level: "warn", text: "Нет ростовки " + profile.height + " см" };
    }
    if (size !== recommended) {
      return { level: "info", text: "По профилю рекомендуем размер " + recommended };
    }
    return { level: "ok", text: "Подходит: размер " + size + ", рост " + profile.height + " см" };
  }

  /*
   * Степень соответствия профилю: доля выполненных критериев из применимых
   * (фигура, посадка, ростовка, наличие размера). Аксессуарам — нейтральные 0.5.
   */
  function matchScore(product, profile) {
    const attrs = product.attributes;
    if (!attrs.sizes) return 0.5;
    const checks = [
      attrs.figures.includes(profile.figure),
      attrs.fits.includes(profile.fit),
      attrs.heights.includes(profile.height),
      attrs.sizes.includes(recommendedSize(profile))
    ];
    return checks.filter(Boolean).length / checks.length;
  }

  /* Сортировка по соответствию профилю; при равенстве порядок каталога сохраняется */
  function sortByMatch(products, profile) {
    return products
      .map((product, index) => ({ product, index, score: matchScore(product, profile) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((item) => item.product);
  }

  return { sizeByZones, recommendedSize, nearestAvailableSize, fitStatus, matchScore, sortByMatch };
})();
