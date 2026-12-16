import { calculateDrink } from "./drink-core.mjs";
export const RECIPE_FIELDS = [
  "base",
  "milk",
  "volume",
  "syrup",
  "temperature",
  "shots",
  "sugar",
  "foam",
  "roast",
  "iceLevel",
  "syrupDose",
  "foamThickness",
  "topping",
  "sweetener",
];
export function recipeKey(recipe) {
  const r = calculateDrink(recipe);
  return r.ok ? JSON.stringify(r.recipe) : null;
}
export function shareRecipe(recipe, base) {
  const r = calculateDrink(recipe);
  if (!r.ok) throw Error(r.message);
  const url = new URL("constructor.html", base);
  url.searchParams.set("recipe", JSON.stringify(r.recipe));
  return url.href;
}
export function sharedRecipe(search) {
  const params = new URLSearchParams(search);
  if (!params.has("recipe")) return null;
  const text = params.get("recipe");
  if (text.length > 2048)
    return { ok: false, message: "Посилання на рецепт надто довге." };
  try {
    const r = calculateDrink(JSON.parse(text));
    return r.ok
      ? r
      : { ok: false, message: "У посиланні є некоректні параметри напою." };
  } catch {
    return { ok: false, message: "Не вдалося прочитати рецепт із посилання." };
  }
}
const titleOf = (x) =>
  typeof x === "string" ? x.trim().slice(0, 90) : "Моя кавова формула";
const validImage = (x) =>
  typeof x === "string" &&
  (/^assets\/drinks\/[a-z]+\.webp$/.test(x) ||
    (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 100000));
export function cleanEntry(raw) {
  const r = calculateDrink(raw?.recipe);
  if (!r.ok) return null;
  return {
    key: recipeKey(r.recipe),
    title: titleOf(raw.title) || "Моя кавова формула",
    recipe: r.recipe,
    image: validImage(raw.image) ? raw.image : "assets/drinks/latte.webp",
  };
}
export function cleanCart(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  let count = 0;
  for (const item of raw.slice(0, 20)) {
    const entry = cleanEntry(item),
      qty = item?.quantity;
    if (!entry || !Number.isInteger(qty) || qty < 1 || qty > 20) continue;
    const old = result.find((x) => x.key === entry.key);
    const quantity = Math.min(qty, 100 - count, old ? 20 - old.quantity : 20);
    if (quantity <= 0) continue;
    if (old) old.quantity += quantity;
    else result.push({ ...entry, quantity });
    count += quantity;
  }
  return result;
}
export function cartSummary(cart) {
  const lines = cleanCart(cart).map((item) => ({
    ...item,
    unit: calculateDrink(item.recipe).total,
  }));
  return {
    lines,
    quantity: lines.reduce((a, x) => a + x.quantity, 0),
    total: lines.reduce((a, x) => a + x.quantity * x.unit, 0),
  };
}
export function updateCart(raw, entry, delta) {
  const cart = cleanCart(raw),
    item = cleanEntry(entry);
  if (!item || !Number.isInteger(delta))
    return { ok: false, message: "Некоректний рецепт або кількість." };
  const found = cart.find((x) => x.key === item.key),
    qty = (found?.quantity || 0) + delta;
  if (qty < 0 || qty > 20)
    return {
      ok: false,
      message: "В одній позиції може бути від 1 до 20 напоїв.",
    };
  if (qty === 0)
    return { ok: true, cart: cart.filter((x) => x.key !== item.key) };
  if (!found && cart.length >= 20)
    return { ok: false, message: "У кошику може бути до 20 різних рецептів." };
  if (cartSummary(cart).quantity + delta > 100)
    return { ok: false, message: "У демозамовленні може бути до 100 напоїв." };
  if (found) found.quantity = qty;
  else cart.push({ ...item, quantity: qty });
  return { ok: true, cart };
}
const PLANTS = ["oat", "almond", "coconut", "soy"];
export const QUIZ_OPTIONS = {
  temperature: ["any", "hot", "iced"],
  base: ["any", "coffee", "matcha", "cocoa", "chai"],
  milk: ["any", "classic", "plant", "none"],
  sweetness: ["any", "none", "light", "sweet"],
  strength: ["any", "soft", "balanced", "strong"],
  budget: ["any", "80", "100", "150", "200"],
};
export function recommendations(menu, answers) {
  for (const [key, allowed] of Object.entries(QUIZ_OPTIONS))
    if (!allowed.includes(answers?.[key]))
      return { ok: false, message: "Перевір відповіді у формі підбору." };
  const candidates = [];
  for (const item of menu) {
    const r = calculateDrink(item.recipe);
    if (!r.ok) continue;
    const p = r.recipe;
    const coffee = ["coffee", "decaf", "coldbrew"].includes(p.base);
    if (
      answers.temperature !== "any" &&
      (answers.temperature === "iced") !== (p.temperature === "iced")
    )
      continue;
    if (
      answers.base !== "any" &&
      (answers.base === "coffee" ? !coffee : p.base !== answers.base)
    )
      continue;
    if (answers.milk === "plant" && !PLANTS.includes(p.milk)) continue;
    if (answers.milk === "none" && p.milk !== "none") continue;
    if (
      answers.milk === "classic" &&
      !["dairy", "lactosefree", "cream"].includes(p.milk)
    )
      continue;
    if (answers.budget !== "any" && r.total > Number(answers.budget)) continue;
    const sweetness =
      p.syrup === "none" && p.sugar === "0"
        ? "none"
        : p.syrupDose === "light" ||
            (p.syrup === "none" && Number(p.sugar) <= 1)
          ? "light"
          : "sweet";
    const ratio = r.layers.base / Math.max(1, r.layers.base + r.layers.milk);
    const strength =
      p.milk === "none" || Number(p.shots) >= 2
        ? "strong"
        : ratio < 0.22
          ? "soft"
          : "balanced";
    const score =
      (answers.sweetness === "any"
        ? 1
        : answers.sweetness === sweetness
          ? 6
          : 0) +
      (answers.strength === "any" ? 1 : answers.strength === strength ? 5 : 0);
    const reasons = [
      p.temperature === "iced"
        ? "холодна подача"
        : p.temperature === "warm"
          ? "тепла подача"
          : "гаряча подача",
      p.milk === "none"
        ? "без молока"
        : PLANTS.includes(p.milk)
          ? "рослинне молоко"
          : "молочний напій",
      sweetness === "none"
        ? "без доданих підсолоджувачів"
        : sweetness === "light"
          ? "легка солодкість"
          : "солодкий акцент",
      strength === "strong"
        ? "насичений характер"
        : strength === "soft"
          ? "м’який характер"
          : "збалансований характер",
    ];
    candidates.push({
      item,
      score,
      reasons,
      exact:
        (answers.sweetness === "any" || answers.sweetness === sweetness) &&
        (answers.strength === "any" || answers.strength === strength),
    });
  }
  return {
    ok: true,
    matches: candidates
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.item.price - b.item.price ||
          a.item.id.localeCompare(b.item.id),
      )
      .slice(0, 3),
  };
}
