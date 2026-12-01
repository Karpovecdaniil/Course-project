/*
 * Данные каталога MODERN FASHION.
 *
 * Структура повторяет EAV-модель из главы 2: у каждого товара есть набор
 * характеристик (attributes), значения которых использует модуль Smart Fit
 * (тип фигуры, предпочтительная посадка, ростовка, доступные размеры).
 * У аксессуаров размерных характеристик нет, поэтому подбор размера к ним
 * не применяется.
 */

/* Допустимые значения характеристик (справочники) */
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const HEIGHT_CLASSES = ["158–164", "165–169", "170–176", "177–182", "183–188", "189+"];
const FIGURES = ["Песочные часы", "Прямоугольник", "Груша", "Перевёрнутый треугольник"];
const FITS = ["Slim Fit", "Regular Fit", "Oversize"];

/* Подписи фильтров-коллекций в верхнем меню */
const COLLECTION_LABELS = {
  new: "NEW YEAR COLLECTIONS 2026",
  mf: "MF x Olga Buzova"
};

/* Сколько товаров показывается в блоке «Рекомендовано для вас» до нажатия «Показать больше» */
const RECOMMENDED_COUNT = 6;

const PRODUCTS = [
  {
    id: "dress", brand: "Savage", name: "Вечернее платье с открытыми плечами",
    category: "Платья", price: 259, oldPrice: 379, tags: ["new"], image: "images/dress.webp",
    attributes: {
      fits: ["Slim Fit", "Regular Fit"],
      figures: ["Песочные часы", "Груша"],
      heights: ["165–169", "170–176", "177–182"],
      sizes: ["XS", "S", "M", "L"]
    }
  },
  {
    id: "suit", brand: "Bulmer", name: "Классический брючный костюм",
    category: "Костюмы", price: 399, tags: ["mf"], image: "images/suit.webp",
    attributes: {
      fits: ["Regular Fit", "Oversize"],
      figures: ["Прямоугольник", "Перевёрнутый треугольник"],
      heights: ["170–176", "177–182", "183–188"],
      sizes: ["S", "M", "L", "XL"]
    }
  },
  {
    id: "coat", brand: "Savage", name: "Шерстяное пальто с поясом",
    category: "Верхняя одежда", price: 599, oldPrice: 789, tags: ["new"], image: "images/coat.webp",
    attributes: {
      fits: ["Regular Fit", "Oversize"],
      figures: ["Песочные часы", "Прямоугольник"],
      heights: ["165–169", "170–176", "177–182"],
      sizes: ["S", "M", "L", "XL"]
    }
  },
  {
    id: "bag", brand: "Bulmer", name: "Кожаная сумка с золотой фурнитурой",
    category: "Аксессуары", price: 249, tags: ["mf"], image: "images/bag.webp",
    attributes: {}
  },
  {
    id: "midi", brand: "Savage", name: "Повседневное платье миди",
    category: "Платья", price: 179, oldPrice: 259, tags: ["new"], image: "images/midi.webp",
    attributes: {
      fits: ["Regular Fit"],
      figures: ["Песочные часы", "Прямоугольник", "Груша"],
      heights: ["158–164", "165–169", "170–176"],
      sizes: ["XS", "S", "M", "L", "XL"]
    }
  },
  {
    id: "blazer", brand: "Bulmer", name: "Приталенный блейзер",
    category: "Костюмы", price: 329, tags: ["mf"], image: "images/blazer.webp",
    attributes: {
      fits: ["Slim Fit", "Regular Fit"],
      figures: ["Песочные часы", "Перевёрнутый треугольник"],
      heights: ["165–169", "170–176", "177–182"],
      sizes: ["XS", "S", "M", "L"]
    }
  },
  {
    id: "belt", brand: "Bulmer", name: "Кожаный ремень с пряжкой",
    category: "Аксессуары", price: 79, tags: [], image: "images/belt.webp",
    attributes: {}
  },
  {
    id: "wallet", brand: "Bulmer", name: "Кожаный кошелёк компактный",
    category: "Аксессуары", price: 69, tags: [], image: "images/wallet.webp",
    attributes: {}
  }
];

/*
 * Таблица совместимости для блока «Составим образ»:
 * для каждого товара перечислены аксессуары, которые к нему подходят.
 */
const COMPATIBILITY = {
  dress: ["bag", "wallet"],
  suit: ["belt", "bag"],
  coat: ["bag", "belt"],
  midi: ["belt", "bag"],
  blazer: ["belt", "wallet"],
  bag: ["wallet", "belt"],
  belt: ["bag", "wallet"],
  wallet: ["bag", "belt"]
};

/* Аксессуары, которые предлагаются, если для корзины нет подходящих по таблице */
const POPULAR_ACCESSORIES = ["bag", "belt", "wallet"];

/* Промокоды: код → доля скидки */
const PROMO_CODES = { APP10: 0.1 };
