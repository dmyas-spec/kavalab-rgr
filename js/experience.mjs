import { hub } from "./experience-store.mjs";
import {
  recipeKey,
  shareRecipe,
  sharedRecipe,
  cartSummary,
  recommendations,
} from "./experience-core.mjs";
import {
  calculateDrink,
  BASES,
  MILKS,
  SYRUPS,
  TOPPINGS,
  ROASTS,
  ICE_LEVELS,
  FOAM_LEVELS,
  SWEETENERS,
} from "./drink-core.mjs";
const money = (n) =>
  new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 0,
  }).format(n);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const button = (text, cls, action, label) => {
  const b = el("button", cls, text);
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  b.addEventListener("click", action);
  return b;
};
const link = (text, href, cls = "text-link") => {
  const a = el("a", cls, text);
  a.href = href;
  return a;
};
let toastTimer;
function toast(text) {
  let box = document.querySelector("[data-toast]");
  if (!box) {
    box = el("div", "site-toast");
    box.dataset.toast = "";
    box.setAttribute("role", "status");
    document.body.append(box);
  }
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 4200);
}
function report(result, text) {
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  if (text) toast(text);
  return true;
}
export const isFavorite = (id) => hub.read().favorites.includes(id);
function entry(item) {
  return { title: item.title, recipe: item.recipe, image: item.image };
}
export function enhanceCard(article, item) {
  const actions = el("div", "card-tools");
  const favorite = button(
    "♡",
    "icon-action",
    () => report(hub.favorite(item.id)),
    `Обране: ${item.title}`,
  );
  favorite.dataset.favoriteId = item.id;
  const compare = button(
    "⇄",
    "icon-action",
    () => report(hub.compare(entry(item))),
    `Порівняти: ${item.title}`,
  );
  compare.dataset.compareKey = recipeKey(item.recipe);
  const add = button(
    "+ У кошик",
    "card-add",
    () => report(hub.add(entry(item)), "Напій додано в кошик."),
    `У кошик: ${item.title}`,
  );
  actions.append(favorite, compare, add);
  article.querySelector(".drink-card-body").append(actions);
  const state = hub.read();
  syncButton(favorite, state);
  syncButton(compare, state);
}
function syncButton(b, state) {
  const active = b.dataset.favoriteId
    ? state.favorites.includes(b.dataset.favoriteId)
    : state.compare.some((x) => x.key === b.dataset.compareKey);
  b.setAttribute("aria-pressed", String(active));
  if (b.dataset.favoriteId) b.textContent = active ? "♥" : "♡";
}
function syncGlobal() {
  const state = hub.read(),
    summary = cartSummary(state.cart);
  for (const b of document.querySelectorAll(
    "[data-favorite-id],[data-compare-key]",
  ))
    syncButton(b, state);
  for (const n of document.querySelectorAll("[data-cart-count]"))
    n.textContent = String(summary.quantity);
  for (const n of document.querySelectorAll("[data-cart-link]"))
    n.setAttribute("aria-label", `Напоїв у кошику: ${summary.quantity}`);
  for (const n of document.querySelectorAll("[data-favorite-count]"))
    n.textContent = String(state.favorites.length);
  for (const n of document.querySelectorAll("[data-compare-count]"))
    n.textContent = String(state.compare.length);
  let dock = document.querySelector("[data-compare-dock]");
  if (!dock) {
    dock = el("aside", "compare-dock");
    dock.dataset.compareDock = "";
    dock.setAttribute("aria-label", "Вибрані напої для порівняння");
    document.body.append(dock);
  }
  dock.hidden = !state.compare.length || !!document.querySelector("[data-hub]");
  dock.replaceChildren();
  if (state.compare.length) {
    dock.append(
      link(
        `Порівняти напої · ${state.compare.length}/2`,
        "my-coffee.html#compare",
        "",
      ),
      button(
        "×",
        "dock-close",
        () => report(hub.clearCompare()),
        "Очистити порівняння",
      ),
    );
  }
}
export function bindConstructor({ builder, getResult, loadRecipe, snapshot }) {
  const tools = el("div", "constructor-tools");
  const panel = el("div", "share-panel");
  panel.hidden = true;
  const label = el("label", "", "Посилання на твій рецепт");
  const input = el("input");
  input.type = "url";
  input.readOnly = true;
  input.setAttribute("aria-label", "Посилання на рецепт");
  label.append(input);
  const status = el("p", "field-hint");
  status.setAttribute("role", "status");
  const local = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
  const hint = el(
    "p",
    "field-hint",
    local
      ? "Це локальний сайт: посилання відкриється на цьому комп’ютері. Після публікації посилання працюватимуть і на інших пристроях."
      : "Посилання зберігає всі налаштування напою.",
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = "Посилання скопійовано.";
    } catch {
      input.focus();
      input.select();
      status.textContent =
        "Скопіюй виділене посилання: Ctrl+C або через меню телефона.";
    }
  }
  panel.append(
    label,
    button("Скопіювати посилання", "button secondary", copy),
    status,
    hint,
  );
  const validEntry = (photo = true) => {
    const result = getResult();
    if (!result?.ok) {
      toast(result?.message || "Перевір склад напою.");
      return null;
    }
    let image = "assets/drinks/latte.webp";
    if (photo) {
      try {
        image = snapshot() || image;
      } catch {}
    }
    return {
      title: "Моя формула · " + BASES[result.recipe.base].name,
      recipe: result.recipe,
      image,
    };
  };
  const add = button("+ У кошик", "button", () => {
    const value = validEntry();
    if (value) report(hub.add(value), "Власний напій додано в кошик.");
  });
  const compare = button("⇄ Порівняти", "button secondary", () => {
    const value = validEntry();
    if (value) report(hub.compare(value));
  });
  const share = button("↗ Поділитися", "button secondary", () => {
    const value = validEntry(false);
    if (!value) return;
    input.value = shareRecipe(value.recipe, location.href);
    panel.hidden = false;
    copy();
  });
  for (const b of [add, compare, share]) b.dataset.requiresRecipe = "";
  tools.append(add, compare, share);
  builder.querySelector(".builder-form").append(tools, panel);
  const shared = sharedRecipe(location.search);
  if (shared) {
    if (shared.ok) {
      loadRecipe(shared.recipe);
      toast("Рецепт із посилання відкрито.");
    } else toast(shared.message);
  }
}
function picture(value, cls = "") {
  const img = el("img", cls);
  img.src = value.image;
  img.alt = value.title;
  img.loading = "lazy";
  return img;
}
function empty(container, text) {
  const p = el("div", "hub-empty");
  p.append(el("p", "", text), link("Перейти до меню ↗", "menu.html"));
  container.append(p);
}
function renderComparison(state) {
  const box = document.querySelector("[data-comparison]");
  if (!box) return;
  box.replaceChildren();
  if (!state.compare.length) {
    empty(
      box,
      "Обери два напої в меню або додай власну формулу з конструктора.",
    );
    return;
  }
  const cards = el("div", "comparison-cups");
  for (const value of state.compare) {
    const r = calculateDrink(value.recipe),
      card = el("article", "comparison-card");
    card.append(
      picture(value),
      el("h3", "", value.title),
      el("b", "comparison-price", money(r.total)),
    );
    const actions = el("div", "hub-inline");
    actions.append(
      link("Налаштувати ↗", shareRecipe(r.recipe, location.href)),
      button("+ У кошик", "text-link", () =>
        report(hub.add(value), "Напій додано в кошик."),
      ),
      button(
        "Прибрати",
        "text-link",
        () => report(hub.removeCompare(value.key)),
        `Прибрати з порівняння: ${value.title}`,
      ),
    );
    card.append(actions);
    cards.append(card);
  }
  if (state.compare.length === 1) {
    const placeholder = el("div", "comparison-placeholder");
    placeholder.append(
      el("p", "", "Додай ще один напій"),
      link("Обрати в меню ↗", "menu.html"),
    );
    cards.append(placeholder);
  }
  box.append(cards);
  if (state.compare.length < 2) return;
  const a = state.compare.map((v) => calculateDrink(v.recipe));
  const rows = [
    ["Ціна", ...a.map((r) => money(r.total))],
    ["Об’єм", ...a.map((r) => r.volume + " мл")],
    [
      "Подача",
      ...a.map(
        (r) =>
          ({ hot: "Гарячий", warm: "Теплий", iced: "Холодний" })[
            r.recipe.temperature
          ],
      ),
    ],
    ["Основа", ...a.map((r) => BASES[r.recipe.base].name)],
    ["Порції основи", ...a.map((r) => r.recipe.shots)],
    ["Молоко", ...a.map((r) => MILKS[r.recipe.milk].name)],
    [
      "Сироп",
      ...a.map(
        (r) =>
          SYRUPS[r.recipe.syrup].name +
          (r.layers.syrup ? " · " + r.layers.syrup + " мл" : ""),
      ),
    ],
    ["Лід", ...a.map((r) => ICE_LEVELS[r.recipe.iceLevel].name)],
    [
      "Пінка",
      ...a.map((r) =>
        r.recipe.foam ? FOAM_LEVELS[r.recipe.foamThickness].name : "Без пінки",
      ),
    ],
    ["Топінг", ...a.map((r) => TOPPINGS[r.recipe.topping].name)],
    [
      "Підсолоджувач",
      ...a.map((r) =>
        r.recipe.sugar === "0"
          ? "Без"
          : SWEETENERS[r.recipe.sweetener].name +
            " · " +
            r.recipe.sugar +
            " порц.",
      ),
    ],
    [
      "Обсмаження",
      ...a.map((r) =>
        ["coffee", "decaf", "coldbrew"].includes(r.recipe.base)
          ? ROASTS[r.recipe.roast].name
          : "Не застосовується",
      ),
    ],
  ];
  const scroll = el("div", "comparison-scroll"),
    table = el("table", "comparison-table"),
    head = el("thead"),
    hr = el("tr");
  for (const t of ["Параметр", ...state.compare.map((x) => x.title)]) {
    const th = el("th", "", t);
    th.scope = "col";
    hr.append(th);
  }
  head.append(hr);
  const body = el("tbody");
  for (const row of rows) {
    const tr = el("tr", row[1] !== row[2] ? "different" : "");
    row.forEach((v, i) => {
      const td = el(i ? "td" : "th", "", v);
      if (!i) td.scope = "row";
      tr.append(td);
    });
    body.append(tr);
  }
  table.append(head, body);
  scroll.append(table);
  box.append(
    scroll,
    el(
      "p",
      "comparison-note",
      a[0].total === a[1].total
        ? "Ціна напоїв однакова."
        : "Різниця у вартості: " +
            money(Math.abs(a[0].total - a[1].total)) +
            ". Відмінності у складі виділено в таблиці.",
    ),
  );
}
function renderCart(state) {
  const box = document.querySelector("[data-cart-items]");
  if (!box) return;
  box.replaceChildren();
  const summary = cartSummary(state.cart);
  if (!summary.lines.length)
    empty(
      box,
      "У кошику поки немає напоїв. Додай їх із меню або конструктора.",
    );
  for (const [index, item] of summary.lines.entries()) {
    const row = el("article", "cart-row");
    row.append(picture(item, "cart-photo"));
    const info = el("div", "cart-info");
    info.append(
      link(item.title, shareRecipe(item.recipe, location.href), "cart-title"),
      el("p", "", calculateDrink(item.recipe).label),
      el("span", "", money(item.unit) + " / напій"),
    );
    row.append(info);
    const qty = el("div", "quantity-control"),
      input = el("input");
    input.type = "number";
    input.min = "1";
    input.max = "20";
    input.step = "1";
    input.value = String(item.quantity);
    input.id = "cart-qty-" + index;
    input.setAttribute("aria-label", "Кількість: " + item.title);
    input.addEventListener("change", () => {
      if (!/^[1-9]\d?$/.test(input.value) || Number(input.value) > 20) {
        toast("Кількість має бути цілим числом від 1 до 20.");
        input.value = String(item.quantity);
        return;
      }
      const result = hub.quantity(item.key, Number(input.value));
      if (!report(result)) input.value = String(item.quantity);
    });
    const minus = button(
      "−",
      "",
      () => report(hub.quantity(item.key, item.quantity - 1)),
      "Зменшити: " + item.title,
    );
    minus.id = "cart-minus-" + index;
    minus.disabled = item.quantity === 1;
    const plus = button(
      "+",
      "",
      () => report(hub.quantity(item.key, item.quantity + 1)),
      "Збільшити: " + item.title,
    );
    plus.id = "cart-plus-" + index;
    plus.disabled = item.quantity === 20;
    qty.append(minus, input, plus);
    row.append(
      qty,
      el("b", "cart-line-total", money(item.quantity * item.unit)),
      button(
        "×",
        "cart-remove",
        () => report(hub.quantity(item.key, 0), "Позицію прибрано."),
        "Прибрати з кошика: " + item.title,
      ),
    );
    box.append(row);
  }
  document.querySelector("[data-cart-total]").textContent = money(
    summary.total,
  );
  document.querySelector("[data-cart-quantity]").textContent = String(
    summary.quantity,
  );
  document.querySelector("[data-checkout]").disabled = !summary.quantity;
  document.querySelector("[data-clear-cart]").disabled = !summary.quantity;
  const receipt = document.querySelector("[data-receipt]");
  receipt.replaceChildren();
  receipt.hidden = !state.receipt;
  if (state.receipt) {
    const order = cartSummary(state.receipt.cart);
    receipt.append(
      el("p", "eyebrow", "ДЕМОЧЕК ЗБЕРЕЖЕНО"),
      el("h3", "", state.receipt.id),
      el("p", "", `Напоїв: ${order.quantity} · Разом: ${money(order.total)}`),
      el(
        "p",
        "field-hint",
        "Навчальне замовлення збережено тільки в цьому браузері. Кав’ярні нічого не надіслано, оплату не здійснено.",
      ),
      button("Повернути напої в кошик", "button secondary", () =>
        report(hub.restore(), "Напої повернуто в кошик."),
      ),
    );
  }
}
function reviewCart() {
  const state = hub.read(),
    summary = cartSummary(state.cart);
  if (!summary.quantity) return;
  let dialog = document.querySelector("[data-order-review]");
  if (!dialog) {
    dialog = el("dialog", "order-review");
    dialog.dataset.orderReview = "";
    document.body.append(dialog);
  }
  dialog.replaceChildren();
  const heading = el("h2", "", "Перевір демозамовлення");
  heading.id = "order-review-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  dialog.append(heading);
  const list = el("ul");
  for (const item of summary.lines)
    list.append(
      el(
        "li",
        "",
        `${item.title} × ${item.quantity} — ${money(item.unit * item.quantity)}`,
      ),
    );
  dialog.append(
    list,
    el("p", "order-total", "Разом: " + money(summary.total)),
    el(
      "p",
      "field-hint",
      "Це навчальний кошик: створюється тільки локальний демочек. Дані не надсилаються й оплата не стягується.",
    ),
  );
  const signature = JSON.stringify(state.cart);
  const actions = el("div", "hub-inline");
  actions.append(
    button("Назад", "button secondary", () => dialog.close()),
    button("Зберегти демочек", "button", () => {
      if (signature !== JSON.stringify(hub.read().cart)) {
        reviewCart();
        toast("Кошик змінився в іншій вкладці. Перевір оновлений підсумок.");
        return;
      }
      const result = hub.checkout();
      if (report(result, "Демочек збережено.")) {
        dialog.close();
        document
          .querySelector("[data-receipt]")
          .scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }),
  );
  dialog.append(actions);
  if (!dialog.open) dialog.showModal();
}
export function initExperience({ data, card }) {
  const renderHub = () => {
    const focus = document.activeElement?.id;
    const state = hub.read();
    syncGlobal();
    if (document.querySelector("[data-hub]")) {
      const favorites = document.querySelector("[data-favorites]");
      favorites.replaceChildren();
      if (data) {
        const items = data.filter((x) => state.favorites.includes(x.id));
        if (items.length) favorites.append(...items.map(card));
        else
          empty(
            favorites,
            "Збережи напої сердечком у меню — вони з’являться тут.",
          );
      } else
        favorites.append(
          el("p", "", "Не вдалося завантажити меню. Онови сторінку."),
        );
      renderComparison(state);
      renderCart(state);
      if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
    }
  };
  renderHub();
  document.addEventListener("kavalab:state", renderHub);
  document
    .querySelector("[data-checkout]")
    ?.addEventListener("click", reviewCart);
  document
    .querySelector("[data-clear-cart]")
    ?.addEventListener("click", () =>
      report(hub.clearCart(), "Кошик очищено."),
    );
  const quiz = document.querySelector("[data-finder]");
  if (quiz) {
    const results = document.querySelector("[data-recommendations]"),
      status = document.querySelector("[data-finder-status]");
    quiz.addEventListener("submit", (e) => {
      e.preventDefault();
      results.replaceChildren();
      if (!data) {
        status.textContent = "Меню недоступне. Спробуй оновити сторінку.";
        return;
      }
      const answer = Object.fromEntries(new FormData(quiz)),
        result = recommendations(data, answer);
      if (!result.ok) {
        status.textContent = result.message;
        return;
      }
      if (!result.matches.length) {
        status.textContent =
          "Точної комбінації в меню немає. Зміни бюджет або одну з умов — чи збери свій напій у конструкторі.";
        results.append(
          link(
            "Відкрити конструктор ↗",
            "constructor.html",
            "button secondary",
          ),
        );
        return;
      }
      status.textContent = `Знайдено варіантів: ${result.matches.length}. Температуру, основу, молоко й бюджет враховано точно; смак і міцність — за найближчою відповідністю.`;
      for (const match of result.matches) {
        const item = card(match.item),
          why = el(
            "p",
            "recommendation-reasons",
            (match.exact ? "Вдалий збіг: " : "Найближчий варіант: ") +
              match.reasons.join(" · "),
          );
        item.querySelector(".drink-card-body").prepend(why);
        results.append(item);
      }
      results.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    quiz.addEventListener("reset", () => {
      results.replaceChildren();
      status.textContent = "";
    });
  }
}
