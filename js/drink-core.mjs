import {
  BASES,
  MILKS,
  SYRUPS,
  TOPPINGS,
  VOLUMES,
  ROASTS,
  ICE_LEVELS,
  SYRUP_DOSES,
  FOAM_LEVELS,
  SWEETENERS,
} from "./drink-options.mjs";
export {
  BASES,
  MILKS,
  SYRUPS,
  TOPPINGS,
  VOLUMES,
  ROASTS,
  ICE_LEVELS,
  SYRUP_DOSES,
  FOAM_LEVELS,
  SWEETENERS,
} from "./drink-options.mjs";
export function calculateDrink(raw) {
  const fail = (field, message) => ({ ok: false, field, message });
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return fail("base", "Оберіть основу напою.");
  // Defaults migrate recipes saved before the extended constructor was introduced.
  const r = {
    ...raw,
    roast: raw.roast ?? "medium",
    iceLevel:
      raw.iceLevel ?? (raw.temperature === "iced" ? "standard" : "none"),
    syrupDose: raw.syrupDose ?? "normal",
    foamThickness: raw.foamThickness ?? "normal",
    topping: raw.topping ?? "none",
    sweetener: raw.sweetener ?? "sugar",
  };
  for (const [key, map] of Object.entries({
    base: BASES,
    milk: MILKS,
    syrup: SYRUPS,
    volume: VOLUMES,
    roast: ROASTS,
    iceLevel: ICE_LEVELS,
    syrupDose: SYRUP_DOSES,
    foamThickness: FOAM_LEVELS,
    topping: TOPPINGS,
    sweetener: SWEETENERS,
  }))
    if (typeof r[key] !== "string" || !Object.hasOwn(map, r[key]))
      return fail(key, "Оберіть значення зі списку.");
  if (!["warm", "hot", "iced"].includes(r.temperature))
    return fail("temperature", "Оберіть теплий, гарячий або холодний напій.");
  if (typeof r.shots !== "string" || !["1", "2", "3", "4"].includes(r.shots))
    return fail("shots", "Оберіть від 1 до 4 порцій основи.");
  if (
    typeof r.sugar !== "string" ||
    !["0", "1", "2", "3", "4"].includes(r.sugar)
  )
    return fail("sugar", "Оберіть від 0 до 4 порцій підсолоджувача.");
  if (typeof r.foam !== "boolean")
    return fail("foam", "Перевірте налаштування пінки.");
  if (r.foam && r.milk === "none")
    return fail("foam", "Для молочної пінки спочатку оберіть молоко.");
  if (r.temperature !== "iced" && r.iceLevel !== "none")
    return fail("iceLevel", "Лід можна додати тільки до холодного напою.");
  if (r.base === "coldbrew" && r.temperature !== "iced")
    return fail("temperature", "Колд-брю подаємо холодним.");
  const volume = Number(r.volume),
    shots = Number(r.shots);
  const ice = Math.round(volume * ICE_LEVELS[r.iceLevel].ratio),
    syrup = r.syrup === "none" ? 0 : SYRUP_DOSES[r.syrupDose].volume;
  const foam = r.foam ? FOAM_LEVELS[r.foamThickness].volume : 0,
    topping = TOPPINGS[r.topping].volume;
  const liquid = volume - ice - syrup - foam - topping;
  if (liquid <= 0 || (r.milk !== "none" && liquid < shots * 35))
    return fail(
      "volume",
      "Для стількох добавок і порцій основи обери більший стакан або зменш їх кількість.",
    );
  const base = r.milk === "none" ? liquid : shots * 35,
    milk = r.milk === "none" ? 0 : liquid - base;
  const lines = [
    { name: BASES[r.base].name, value: BASES[r.base].price },
    { name: `Об’єм ${volume} мл`, value: VOLUMES[r.volume].price },
    { name: MILKS[r.milk].name, value: MILKS[r.milk].price },
    {
      name: SYRUPS[r.syrup].name + (syrup ? ` · ${syrup} мл` : ""),
      value: Math.round(
        SYRUPS[r.syrup].price * SYRUP_DOSES[r.syrupDose].multiplier,
      ),
    },
    { name: "Додаткові порції основи", value: (shots - 1) * 15 },
    { name: "Лід · " + ICE_LEVELS[r.iceLevel].name, value: ice ? 5 : 0 },
    {
      name: "Пінка · " + FOAM_LEVELS[r.foamThickness].name,
      value: r.foam ? FOAM_LEVELS[r.foamThickness].price : 0,
    },
    { name: TOPPINGS[r.topping].name, value: TOPPINGS[r.topping].price },
    {
      name: `${SWEETENERS[r.sweetener].name} · ${r.sugar} порц.`,
      value: SWEETENERS[r.sweetener].price * Number(r.sugar),
    },
  ];
  const recipe = {
    base: r.base,
    milk: r.milk,
    volume: r.volume,
    syrup: r.syrup,
    temperature: r.temperature,
    shots: r.shots,
    sugar: r.sugar,
    foam: r.foam,
    roast: r.roast,
    iceLevel: r.iceLevel,
    syrupDose: r.syrup === "none" ? "normal" : r.syrupDose,
    foamThickness: r.foam ? r.foamThickness : "normal",
    topping: r.topping,
    sweetener: Number(r.sugar) ? r.sweetener : "sugar",
  };
  const extras = [
    r.syrup !== "none" ? SYRUPS[r.syrup].name : null,
    r.topping !== "none" ? TOPPINGS[r.topping].name : null,
  ].filter(Boolean);
  return {
    ok: true,
    total: lines.reduce((sum, line) => sum + line.value, 0),
    lines,
    volume,
    layers: { base, milk, syrup, foam, ice, topping },
    label: `${BASES[r.base].name} · ${volume} мл · ${MILKS[r.milk].name}${extras.length ? " · " + extras.join(" · ") : ""}`,
    recipe,
  };
}

export function validateContact(raw) {
  const errors = {};
  const name = String(raw.name ?? "").trim(),
    email = String(raw.email ?? "").trim(),
    phone = String(raw.phone ?? "").replace(/[\s()-]/g, ""),
    message = String(raw.message ?? "").trim();
  if (name.length < 2 || name.length > 60)
    errors.name = "Ім’я: від 2 до 60 символів.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    errors.email = "Введіть коректну електронну адресу.";
  if (phone && !/^\+380\d{9}$/.test(phone))
    errors.phone = "Формат телефону: +380 та 9 цифр.";
  if (message.length < 10 || message.length > 1000)
    errors.message = "Повідомлення: від 10 до 1000 символів.";
  if (raw.consent !== true)
    errors.consent = "Підтвердьте збереження демозвернення у цьому браузері.";
  return {
    ok: !Object.keys(errors).length,
    errors,
    data: { name, email, phone, message },
  };
}
