import {
  enhanceCard,
  initExperience,
  bindConstructor,
  isFavorite,
} from "./experience.mjs?v=20261216-hub4";
import {
  calculateDrink,
  validateContact,
  BASES,
  MILKS,
  SYRUPS,
} from "./drink-core.mjs";
const money = (n) =>
  new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 0,
  }).format(n);
const safeRead = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const notify = (text) => {
  const d = document.querySelector("#notice");
  d.querySelector("[data-notice]").textContent = text;
  d.showModal();
};
document
  .querySelector("[data-close]")
  .addEventListener("click", () => document.querySelector("#notice").close());
const themeButton = document.querySelector("[data-theme]");
function themeLabel() {
  themeButton.setAttribute(
    "aria-label",
    document.documentElement.classList.contains("dark")
      ? "Увімкнути світлу тему"
      : "Увімкнути темну тему",
  );
}
themeLabel();
themeButton.addEventListener("click", () => {
  document.documentElement.classList.toggle("dark");
  themeLabel();
  try {
    localStorage.setItem(
      "kavalab-theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light",
    );
  } catch {}
});
const navButton = document.querySelector("[data-nav]");
navButton.addEventListener("click", () => {
  const open = document
    .querySelector(".site-header nav")
    .classList.toggle("open");
  navButton.setAttribute("aria-expanded", String(open));
  navButton.setAttribute("aria-label", open ? "Закрити меню" : "Відкрити меню");
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.querySelector(".site-header nav").classList.remove("open");
    navButton.setAttribute("aria-expanded", "false");
  }
});
async function menuData() {
  const response = await fetch("data/menu.json?v=20261216-hub4", {
    cache: "no-store",
  });
  if (!response.ok) throw Error("Меню тимчасово недоступне.");
  const data = await response.json();
  if (!Array.isArray(data)) throw Error("Некоректний формат меню.");
  return data;
}
function card(item) {
  const article = document.createElement("article");
  article.className = "drink-card";
  const art = document.createElement("div");
  art.className = "drink-card-art";
  art.setAttribute("aria-hidden", "true");
  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent =
    {
      other: "без кави",
      cold: "холодні напої",
      milk: "молочна кава",
      coffee: "кавова класика",
      signature: "авторські",
      seasonal: "сезонні",
    }[item.category] || "каваlab";
  const photo = document.createElement("img");
  photo.className = "drink-photo";
  const knownPhotos = [
    "espresso",
    "americano",
    "cappuccino",
    "caramel",
    "cocoa",
    "iced",
    "icedmatcha",
    "latte",
    "matcha",
  ];
  const photoKey = knownPhotos.includes(item.id)
    ? item.id
    : item.recipe.base === "matcha"
      ? item.recipe.temperature === "iced"
        ? "icedmatcha"
        : "matcha"
      : item.recipe.base === "cocoa"
        ? "cocoa"
        : item.recipe.milk === "none"
          ? item.recipe.base === "decaf"
            ? "espresso"
            : "americano"
          : item.recipe.temperature === "iced"
            ? "iced"
            : item.recipe.syrup?.includes("caramel")
              ? "caramel"
              : "latte";
  photo.src =
    item.image || "assets/drinks/" + encodeURIComponent(photoKey) + ".webp";
  photo.alt = "";
  photo.width = 960;
  photo.height = 720;
  photo.loading = "lazy";
  photo.decoding = "async";
  let photoRetry = false;
  photo.addEventListener("error", () => {
    if (!photoRetry) {
      photoRetry = true;
      photo.src =
        "assets/drinks/" +
        encodeURIComponent(photoKey) +
        ".webp?v=20261216-hub4";
      return;
    }
    photo.hidden = true;
    art.classList.add("photo-error");
    tag.textContent = "Фото тимчасово недоступне";
  });
  photo.addEventListener("load", () => {
    photo.hidden = false;
    art.classList.remove("photo-error");
  });
  art.append(photo, tag);
  const body = document.createElement("div");
  body.className = "drink-card-body";
  const h = document.createElement("h3");
  h.textContent = item.title;
  const p = document.createElement("p");
  p.textContent = item.description;
  const bottom = document.createElement("div");
  bottom.className = "card-bottom";
  const price = document.createElement("b");
  price.textContent = money(item.price);
  const link = document.createElement("a");
  link.href = "constructor.html?preset=" + encodeURIComponent(item.id);
  link.textContent = "Налаштувати ↗";
  link.setAttribute("aria-label", "Налаштувати: " + item.title);
  bottom.append(price, link);
  const meta = document.createElement("span");
  meta.className = "drink-meta";
  meta.textContent =
    item.recipe.volume +
    " мл · " +
    (item.recipe.temperature === "iced"
      ? "холодний"
      : item.recipe.temperature === "warm"
        ? "теплий"
        : "гарячий");
  body.append(h, meta, p, bottom);
  article.append(art, body);
  enhanceCard(article, item);
  return article;
}
const menu = document.querySelector("[data-menu]"),
  featured = document.querySelector("[data-featured]");
let data;
if (
  menu ||
  featured ||
  document.querySelector("[data-builder],[data-hub],[data-finder]")
) {
  try {
    data = await menuData();
    if (featured)
      featured.replaceChildren(
        ...data
          .filter((d) => ["cappuccino", "latte", "matcha"].includes(d.id))
          .map(card),
      );
    if (menu) {
      const search = document.querySelector("[data-search]"),
        category = document.querySelector("[data-category]"),
        sort = document.querySelector("[data-sort]");
      const render = () => {
        const active = document.activeElement,
          focusFavorite = active?.dataset.favoriteId,
          focusCompare = active?.dataset.compareKey;
        let filtered = data.filter(
          (d) =>
            (!document.querySelector("[data-fav-only]")?.checked ||
              isFavorite(d.id)) &&
            (category.value === "all" || d.category === category.value) &&
            (d.title + " " + d.description)
              .toLocaleLowerCase("uk")
              .includes(search.value.trim().toLocaleLowerCase("uk")),
        );
        if (sort.value !== "default")
          filtered.sort((a, b) =>
            sort.value === "price-asc" ? a.price - b.price : b.price - a.price,
          );
        menu.replaceChildren(...filtered.map(card));
        if (!filtered.length) {
          const p = document.createElement("p");
          p.textContent =
            "Нічого не знайшли. Спробуй іншу назву або категорію.";
          menu.append(p);
        }
        document.querySelector("[data-count]").textContent =
          `Знайдено ${filtered.length} із ${data.length} напоїв`;
        if (focusFavorite || focusCompare) {
          const next = [...menu.querySelectorAll("button")].find(
            (b) =>
              (focusFavorite && b.dataset.favoriteId === focusFavorite) ||
              (focusCompare && b.dataset.compareKey === focusCompare),
          );
          next?.focus({ preventScroll: true });
        }
      };
      for (const el of [
        search,
        category,
        sort,
        document.querySelector("[data-fav-only]"),
      ].filter(Boolean))
        el.addEventListener("input", render);
      document.addEventListener("kavalab:state", render);
      render();
    }
  } catch (error) {
    for (const el of [menu, featured].filter(Boolean)) {
      el.replaceChildren();
      const p = document.createElement("p");
      p.textContent = "Не вдалося завантажити меню. Спробуй оновити сторінку.";
      el.append(p);
    }
  }
}
initExperience({ data, card });
const builder = document.querySelector("[data-builder]");
if (builder) {
  const { CupRenderer } = await import("./cup-three.mjs?v=20261216-hub4");
  const cupView = new CupRenderer(
    builder.querySelector("canvas"),
    builder.querySelector("[data-brew-status]"),
    builder.querySelector("[data-replay]"),
    builder.querySelector("[data-pause]"),
  );
  const form = builder.querySelector("form"),
    fields = form.elements,
    output = builder.querySelector("[data-price]"),
    error = builder.querySelector("[data-builder-error]");
  let last,
    previousTemperature = null;
  const read = () =>
    Object.fromEntries(
      [
        "base",
        "milk",
        "syrup",
        "volume",
        "temperature",
        "shots",
        "sugar",
        "roast",
        "iceLevel",
        "syrupDose",
        "foamThickness",
        "topping",
        "sweetener",
      ]
        .map((k) => [k, fields[k].value])
        .concat([["foam", fields.foam.checked]]),
    );
  function update() {
    const coldBrew = fields.base.value === "coldbrew";
    for (const option of fields.temperature.options)
      option.disabled = coldBrew && option.value !== "iced";
    if (coldBrew) fields.temperature.value = "iced";
    const isIced = fields.temperature.value === "iced";
    fields.iceLevel.disabled = !isIced;
    if (!isIced) fields.iceLevel.value = "none";
    else if (previousTemperature && previousTemperature !== "iced")
      fields.iceLevel.value = "standard";
    previousTemperature = fields.temperature.value;
    fields.roast.disabled = !["coffee", "decaf", "coldbrew"].includes(
      fields.base.value,
    );
    if (fields.roast.disabled) fields.roast.value = "medium";
    if (fields.milk.value === "none") {
      fields.foam.checked = false;
      fields.foam.disabled = true;
    } else fields.foam.disabled = false;
    fields.foamThickness.disabled = !fields.foam.checked;
    fields.syrupDose.disabled = fields.syrup.value === "none";
    if (fields.syrupDose.disabled) fields.syrupDose.value = "normal";
    fields.sweetener.disabled = fields.sugar.value === "0";
    const raw = read(),
      r = calculateDrink(raw);
    last = r;
    error.textContent = r.ok ? "" : r.message;
    form.querySelector("[type=submit]").disabled = !r.ok;
    for (const b of builder.querySelectorAll("[data-requires-recipe]"))
      b.disabled = !r.ok;
    output.textContent = r.ok ? money(r.total) : "—";
    if (!r.ok) {
      cupView.invalidate?.(r.message);
      return;
    }
    cupView.setRecipe(r);
    builder.querySelector("[data-volume-label]").textContent = r.volume + " мл";
    builder.querySelector("[data-recipe-label]").textContent = r.label;
    const lines = builder.querySelector("[data-price-lines]");
    lines.replaceChildren(
      ...r.lines
        .filter((l) => l.value)
        .map((l) => {
          const row = document.createElement("div"),
            dt = document.createElement("dt"),
            dd = document.createElement("dd");
          dt.textContent = l.name;
          dd.textContent = money(l.value);
          row.append(dt, dd);
          return row;
        }),
    );
    builder.querySelector("[data-composition]").textContent =
      `Основа/вода: ${r.layers.base} мл · молоко: ${r.layers.milk} мл · сироп: ${r.layers.syrup} мл · пінка: ${r.layers.foam} мл · лід: ${r.layers.ice} мл. топінг: ${r.layers.topping} мл · підсолоджувач: ${raw.sugar} порц.`;
  }
  function load(recipe) {
    const normalized = calculateDrink(recipe);
    if (!normalized.ok) return;
    recipe = normalized.recipe;
    previousTemperature = null;
    for (const [k, v] of Object.entries(recipe)) {
      if (!fields[k]) continue;
      if (k === "foam") fields[k].checked = v === true;
      else fields[k].value = String(v);
    }
    update();
  }
  function saved() {
    const container = document.querySelector("[data-saved]"),
      all = safeRead("kavalab-recipes", []);
    container.replaceChildren();
    for (const record of (Array.isArray(all) ? all : []).slice(0, 12)) {
      const r = calculateDrink(record?.recipe);
      if (!r.ok) continue;
      const article = document.createElement("article");
      article.className = "saved-card";
      const h = document.createElement("h3");
      h.textContent = BASES[record.recipe.base].name + " · " + r.volume + " мл";
      const p = document.createElement("p");
      p.textContent = r.label + " — " + money(r.total);
      const use = document.createElement("button");
      use.className = "button secondary";
      use.textContent = "Відкрити рецепт";
      use.addEventListener("click", () => {
        load(record.recipe);
        builder.scrollIntoView({ behavior: "smooth" });
        fields.volume.focus();
      });
      const remove = document.createElement("button");
      remove.className = "text-link";
      remove.textContent = "Прибрати";
      remove.addEventListener("click", () => {
        try {
          localStorage.setItem(
            "kavalab-recipes",
            JSON.stringify(all.filter((x) => x?.id !== record.id)),
          );
          saved();
        } catch {
          notify("Браузер не дозволяє змінити локальні дані.");
        }
      });
      article.append(h, p, use, remove);
      container.append(article);
    }
    if (!container.children.length) {
      const p = document.createElement("p");
      p.textContent = "Тут з’являться твої кавові формули.";
      container.append(p);
    }
  }
  form.addEventListener("input", () => {
    builder.querySelector("[data-save-status]").textContent = "";
    update();
  });
  form.addEventListener("change", update);
  form.addEventListener("reset", () => setTimeout(update, 0));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    update();
    if (!last.ok) return;
    try {
      const old = safeRead("kavalab-recipes", []),
        recipes = Array.isArray(old) ? old : [];
      if (
        recipes.some(
          (r) => JSON.stringify(r?.recipe) === JSON.stringify(last.recipe),
        )
      ) {
        builder.querySelector("[data-save-status]").textContent =
          "Цей рецепт уже збережено.";
        return;
      }
      localStorage.setItem(
        "kavalab-recipes",
        JSON.stringify(
          [{ id: crypto.randomUUID(), recipe: last.recipe }, ...recipes].slice(
            0,
            12,
          ),
        ),
      );
      saved();
      builder.querySelector("[data-save-status]").textContent =
        "Рецепт збережено в цьому браузері.";
    } catch {
      builder.querySelector("[data-save-status]").textContent =
        "Не вдалося зберегти: локальне сховище недоступне.";
    }
  });
  const preset = new URLSearchParams(location.search).get("preset"),
    item = data?.find((d) => d.id === preset);
  if (item) load(item.recipe);
  else update();
  saved();
  bindConstructor({
    builder,
    getResult: () => {
      update();
      return last;
    },
    loadRecipe: load,
    snapshot: () => cupView.snapshot(),
  });
}
const contact = document.querySelector("[data-contact]");
if (contact) {
  contact.addEventListener("submit", (event) => {
    event.preventDefault();
    const e = contact.elements,
      r = validateContact({
        name: e.name.value,
        email: e.email.value,
        phone: e.phone.value,
        message: e.message.value,
        consent: e.consent.checked,
      });
    for (const key of ["name", "email", "phone", "message", "consent"]) {
      document.querySelector("#err-" + key).textContent = r.errors[key] || "";
      e[key].setAttribute("aria-invalid", String(!!r.errors[key]));
    }
    if (!r.ok) {
      e[Object.keys(r.errors)[0]].focus();
      return;
    }
    try {
      localStorage.setItem("kavalab-demo-contact", JSON.stringify(r.data));
      contact.querySelector("[data-contact-status]").textContent =
        "Демозвернення збережено локально. Воно не надсилалося кав’ярні.";
      notify("Демозвернення збережено тільки у цьому браузері.");
      contact.reset();
    } catch {
      contact.querySelector("[data-contact-status]").textContent =
        "Не вдалося зберегти: браузер обмежує локальне сховище.";
    }
  });
}
if (
  document.querySelector(".notes-swiper") &&
  typeof window.Swiper === "function"
)
  new window.Swiper(".notes-swiper", {
    slidesPerView: 1,
    spaceBetween: 20,
    navigation: { prevEl: "[data-prev]", nextEl: "[data-next]" },
    breakpoints: { 760: { slidesPerView: 2 }, 1100: { slidesPerView: 3 } },
    a11y: {
      prevSlideMessage: "Попередня нотатка",
      nextSlideMessage: "Наступна нотатка",
    },
  });
else if (document.querySelector(".notes-swiper"))
  document.querySelector(".slider-buttons").hidden = true;
