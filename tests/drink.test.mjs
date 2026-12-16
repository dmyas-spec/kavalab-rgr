import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  calculateDrink,
  validateContact,
  BASES,
  MILKS,
  SYRUPS,
  TOPPINGS,
} from "../js/drink-core.mjs";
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
test("Ціна складається з основи, об’єму, молока та пінки", () => {
  const r = calculateDrink(recipe);
  assert.equal(r.ok, true);
  assert.equal(r.total, 85);
  assert.equal(
    calculateDrink({
      ...recipe,
      milk: "oat",
      syrup: "caramel",
      shots: "2",
      temperature: "iced",
    }).total,
    127,
  );
});
test("Комбінації зберігають об’єм стакана й невід’ємні шари", () => {
  for (const base of Object.keys(BASES))
    for (const milk of Object.keys(MILKS))
      for (const syrup of Object.keys(SYRUPS))
        for (const volume of ["250", "350", "450"])
          for (const temperature of ["hot", "iced"])
            for (const shots of ["1", "2", "3"]) {
              if (base === "coldbrew" && temperature !== "iced") continue;
              const r = calculateDrink({
                ...recipe,
                base,
                milk,
                syrup,
                volume,
                temperature,
                shots,
                foam: milk !== "none",
              });
              assert.equal(r.ok, true);
              assert.equal(
                Object.values(r.layers).reduce((a, b) => a + b, 0),
                Number(volume),
              );
              assert.ok(Object.values(r.layers).every((n) => n >= 0));
              assert.ok(Number.isInteger(r.total) && r.total > 0);
            }
});
test("Каталог і конструктор показують однакові ціни", async () => {
  const menu = JSON.parse(
    await readFile(new URL("../data/menu.json", import.meta.url), "utf8"),
  );
  assert.equal(menu.length, 42);
  assert.equal(new Set(menu.map((i) => i.id)).size, menu.length);
  for (const item of menu) {
    const result = calculateDrink(item.recipe);
    assert.equal(result.ok, true, item.id);
    assert.equal(result.total, item.price, item.id);
    assert.ok(
      (await readFile(new URL("../" + item.image, import.meta.url))).length > 0,
    );
  }
});
test("Некоректні параметри не спричиняють розрахунок", () => {
  for (const raw of [
    null,
    {},
    { ...recipe, base: "__proto__" },
    { ...recipe, volume: "-100" },
    { ...recipe, shots: "5" },
    { ...recipe, sugar: "NaN" },
    { ...recipe, milk: "none", foam: true },
    { ...recipe, iceLevel: "extra" },
    { ...recipe, syrupDose: "unlimited" },
    { ...recipe, topping: "__proto__" },
  ])
    assert.equal(calculateDrink(raw).ok, false);
});
test("Максі з усіма добавками: точна ціна та витіснений об’єм", () => {
  const r = calculateDrink({
    ...recipe,
    volume: "550",
    shots: "4",
    milk: "almond",
    syrup: "hazelnut",
    syrupDose: "double",
    temperature: "iced",
    iceLevel: "extra",
    foamThickness: "thick",
    topping: "whipped",
    sweetener: "honey",
    sugar: "2",
  });
  assert.equal(r.ok, true);
  assert.equal(r.total, 239);
  assert.deepEqual(r.layers, {
    base: 140,
    milk: 102,
    syrup: 30,
    foam: 50,
    ice: 193,
    topping: 35,
  });
});
test("Переповнений міні-стакан не можна зберегти", () => {
  const r = calculateDrink({
    ...recipe,
    volume: "200",
    shots: "4",
    syrup: "caramel",
    syrupDose: "double",
    temperature: "iced",
    iceLevel: "extra",
    foamThickness: "thick",
    topping: "whipped",
  });
  assert.equal(r.ok, false);
  assert.equal(r.field, "volume");
});
test("Старі рецепти отримують безпечні типові значення", () => {
  const r = calculateDrink(recipe);
  assert.equal(r.ok, true);
  assert.equal(r.recipe.topping, "none");
  assert.equal(r.recipe.roast, "medium");
  assert.equal(r.recipe.iceLevel, "none");
  assert.equal(r.total, 85);
  assert.equal(
    calculateDrink({ ...recipe, temperature: "iced", iceLevel: "none" }).layers
      .ice,
    0,
  );
  assert.equal(calculateDrink({ ...recipe, base: "coldbrew" }).ok, false);
});
test("Кожен топінг враховано у ціні та загальному об’ємі", () => {
  for (const [topping, opt] of Object.entries(TOPPINGS)) {
    const r = calculateDrink({ ...recipe, topping });
    assert.equal(r.ok, true);
    assert.equal(r.total, 85 + opt.price);
    assert.equal(r.layers.topping, opt.volume);
    assert.equal(
      Object.values(r.layers).reduce((a, b) => a + b, 0),
      350,
    );
  }
});
test("Контактна форма перевіряє пошту, телефон і згоду", () => {
  const valid = {
    name: "Дмитро",
    email: "student@example.com",
    phone: "+380 (67) 123-45-67",
    message: "Хочу дізнатися більше про каву.",
    consent: true,
  };
  assert.equal(validateContact(valid).ok, true);
  assert.equal(validateContact(valid).data.phone, "+380671234567");
  assert.equal(validateContact({ ...valid, phone: "" }).ok, true);
  const bad = validateContact({
    ...valid,
    name: "A",
    email: "no-mail",
    phone: "123",
    message: "x",
    consent: false,
  });
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.errors), [
    "name",
    "email",
    "phone",
    "message",
    "consent",
  ]);
});
