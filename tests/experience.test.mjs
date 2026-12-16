import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calculateDrink } from "../js/drink-core.mjs";
import {
  recipeKey,
  shareRecipe,
  sharedRecipe,
  cleanCart,
  cartSummary,
  updateCart,
  recommendations,
} from "../js/experience-core.mjs";
const recipe = {
  base: "coffee",
  milk: "dairy",
  volume: "350",
  syrup: "none",
  temperature: "hot",
  shots: "1",
  sugar: "0",
  foam: true,
};
const item = { title: "Лате", recipe, image: "assets/drinks/latte.webp" };
test("Посилання відновлює всі 14 налаштувань", () => {
  const value = {
    ...recipe,
    volume: "550",
    temperature: "iced",
    iceLevel: "extra",
    milk: "almond",
    shots: "4",
    syrup: "hazelnut",
    syrupDose: "double",
    foamThickness: "thick",
    topping: "whipped",
    sweetener: "honey",
    sugar: "2",
    roast: "dark",
  };
  const url = shareRecipe(value, "https://example.com/menu.html?preset=old");
  assert.equal(new URL(url).pathname, "/constructor.html");
  assert.equal(new URL(url).searchParams.has("preset"), false);
  const decoded = sharedRecipe(new URL(url).search);
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.recipe, calculateDrink(value).recipe);
  assert.equal(decoded.total, 239);
});
test("Пошкоджені, завеликі та підмінені посилання не приймаються", () => {
  assert.equal(sharedRecipe("?preset=latte"), null);
  for (const search of [
    "?recipe=bad",
    "?recipe=" + encodeURIComponent("x".repeat(3000)),
    "?recipe=" +
      encodeURIComponent(JSON.stringify({ ...recipe, volume: "-100" })),
  ])
    assert.equal(sharedRecipe(search).ok, false);
});
test("Однакові рецепти об’єднуються; ціна повторно обчислюється", () => {
  const first = updateCart([], item, 1);
  const second = updateCart(
    first.cart,
    { ...item, title: "Власний напій", price: 1 },
    1,
  );
  assert.equal(second.cart.length, 1);
  assert.equal(second.cart[0].quantity, 2);
  assert.equal(cartSummary(second.cart).total, 170);
  assert.equal(recipeKey(recipe), recipeKey(calculateDrink(recipe).recipe));
});
test("Обмеження кількості й видалення не допускають від’ємної суми", () => {
  const full = updateCart([], item, 20);
  assert.equal(updateCart(full.cart, item, 1).ok, false);
  assert.equal(updateCart(full.cart, item, -21).ok, false);
  assert.equal(updateCart(full.cart, item, -20).cart.length, 0);
  assert.equal(updateCart([], item, 1.5).ok, false);
  const entries = ["250", "350", "450", "550"].map((volume) => ({
    ...item,
    recipe: { ...recipe, volume },
    quantity: 20,
  }));
  entries.push({
    ...item,
    recipe: { ...recipe, syrup: "vanilla" },
    quantity: 20,
  });
  assert.equal(cartSummary(entries).quantity, 100);
  assert.equal(
    updateCart(entries, { ...item, recipe: { ...recipe, syrup: "caramel" } }, 1)
      .ok,
    false,
  );
});
test("Некоректні локальні дані очищаються, сторонні URL фото не приймаються", () => {
  assert.deepEqual(
    cleanCart([null, { ...item, quantity: -1 }, { ...item, quantity: "2" }]),
    [],
  );
  const cart = cleanCart([
    { ...item, quantity: 2, image: "https://tracker.invalid/photo" },
  ]);
  assert.equal(cart[0].image, "assets/drinks/latte.webp");
  assert.equal(cartSummary(cart).total, 170);
});
test("Рекомендації дотримуються основи, температури, молока й бюджету", async () => {
  const menu = JSON.parse(
    await readFile(new URL("../data/menu.json", import.meta.url), "utf8"),
  );
  const answer = {
    temperature: "iced",
    base: "matcha",
    milk: "plant",
    sweetness: "none",
    strength: "soft",
    budget: "150",
  };
  const result = recommendations(menu, answer);
  assert.equal(result.ok, true);
  assert.ok(result.matches.length > 0 && result.matches.length <= 3);
  for (const { item, reasons } of result.matches) {
    assert.equal(item.recipe.base, "matcha");
    assert.equal(item.recipe.temperature, "iced");
    assert.ok(["oat", "almond", "coconut", "soy"].includes(item.recipe.milk));
    assert.ok(item.price <= 150);
    assert.ok(reasons.length >= 3);
  }
  const none = recommendations(menu, {
    ...answer,
    temperature: "hot",
    budget: "80",
  });
  assert.equal(none.matches.length, 0);
  assert.equal(
    recommendations(menu, { ...answer, budget: "invalid" }).ok,
    false,
  );
});
