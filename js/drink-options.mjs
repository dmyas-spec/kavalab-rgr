export const BASES = Object.freeze({
  coffee: { name: "Еспресо", price: 45, color: "#59321f" },
  decaf: { name: "Декаф", price: 55, color: "#69452d" },
  matcha: { name: "Матча", price: 55, color: "#729345" },
  cocoa: { name: "Какао", price: 40, color: "#68402d" },
  coldbrew: { name: "Колд-брю", price: 60, color: "#3e261b" },
  chai: { name: "Чай масала", price: 50, color: "#9b633b" },
});
export const MILKS = Object.freeze({
  none: { name: "Без молока", price: 0, color: "#e7c6a0" },
  dairy: { name: "Класичне 3,2%", price: 15, color: "#f6e7cf" },
  lactosefree: { name: "Безлактозне", price: 20, color: "#f5e7d0" },
  oat: { name: "Вівсяне", price: 25, color: "#e6d3b4" },
  almond: { name: "Мигдалеве", price: 30, color: "#e9d9c4" },
  coconut: { name: "Кокосове", price: 30, color: "#f3eee0" },
  soy: { name: "Соєве", price: 25, color: "#e9ddc7" },
  cream: { name: "Вершки 10%", price: 30, color: "#fff1d7" },
});
export const SYRUPS = Object.freeze({
  none: { name: "Без сиропу", price: 0, color: "#ffffff" },
  vanilla: { name: "Ваніль", price: 10, color: "#dbb875" },
  caramel: { name: "Карамель", price: 12, color: "#b77332" },
  saltedcaramel: { name: "Солона карамель", price: 15, color: "#a56631" },
  chocolate: { name: "Шоколад", price: 15, color: "#4f241a" },
  raspberry: { name: "Малина", price: 15, color: "#b14658" },
  hazelnut: { name: "Лісовий горіх", price: 15, color: "#ac7944" },
  coconut: { name: "Кокос", price: 12, color: "#f1e9d9" },
  maple: { name: "Кленовий", price: 18, color: "#98602d" },
  lavender: { name: "Лаванда", price: 18, color: "#aa94bd" },
  mint: { name: "М’ята", price: 12, color: "#8aad85" },
  pumpkin: { name: "Гарбуз і спеції", price: 18, color: "#bd722e" },
  orange: { name: "Апельсин", price: 15, color: "#ce852f" },
});
export const TOPPINGS = Object.freeze({
  none: { name: "Без топінгу", price: 0, volume: 0, color: "#ffffff" },
  cinnamon: { name: "Кориця", price: 5, volume: 0, color: "#98582e" },
  cocoa: { name: "Какао-пудра", price: 5, volume: 0, color: "#533023" },
  chocolate: {
    name: "Шоколадна крихта",
    price: 12,
    volume: 0,
    color: "#3b2117",
  },
  coconut: { name: "Кокосова стружка", price: 10, volume: 0, color: "#fff3db" },
  cookie: { name: "Крихта печива", price: 15, volume: 10, color: "#b68a53" },
  whipped: { name: "Збиті вершки", price: 20, volume: 35, color: "#fff4de" },
  marshmallow: { name: "Маршмелоу", price: 18, volume: 20, color: "#ffe8e2" },
});
export const VOLUMES = Object.freeze({
  200: { name: "Міні · 200 мл", price: 0 },
  250: { name: "Малий · 250 мл", price: 0 },
  350: { name: "Середній · 350 мл", price: 15 },
  450: { name: "Великий · 450 мл", price: 25 },
  550: { name: "Максі · 550 мл", price: 35 },
});
export const ROASTS = Object.freeze({
  light: { name: "Світле", strength: 0.8 },
  medium: { name: "Середнє", strength: 1 },
  dark: { name: "Темне", strength: 1.22 },
});
export const ICE_LEVELS = Object.freeze({
  none: { name: "Без льоду", ratio: 0 },
  light: { name: "Трохи · 15%", ratio: 0.15 },
  standard: { name: "Звичайно · 25%", ratio: 0.25 },
  extra: { name: "Багато · 35%", ratio: 0.35 },
});
export const SYRUP_DOSES = Object.freeze({
  light: { name: "Трохи · 8 мл", volume: 8, multiplier: 0.6 },
  normal: { name: "Звичайно · 15 мл", volume: 15, multiplier: 1 },
  double: { name: "Подвійна · 30 мл", volume: 30, multiplier: 2 },
});
export const FOAM_LEVELS = Object.freeze({
  thin: { name: "Тонка · 15 мл", volume: 15, price: 5 },
  normal: { name: "Звичайна · 30 мл", volume: 30, price: 10 },
  thick: { name: "Густа · 50 мл", volume: 50, price: 15 },
});
export const SWEETENERS = Object.freeze({
  sugar: { name: "Цукор", price: 0 },
  honey: { name: "Мед", price: 7 },
  stevia: { name: "Стевія", price: 3 },
  maple: { name: "Кленовий сироп", price: 8 },
});
