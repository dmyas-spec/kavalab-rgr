import {
  cleanEntry,
  cleanCart,
  cartSummary,
  updateCart,
} from "./experience-core.mjs";
const KEY = "kavalab-hub-v1";
function read() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  return {
    favorites: Array.isArray(raw?.favorites)
      ? [
          ...new Set(
            raw.favorites.filter(
              (x) => typeof x === "string" && /^[a-z0-9-]{1,60}$/.test(x),
            ),
          ),
        ].slice(0, 80)
      : [],
    compare: Array.isArray(raw?.compare)
      ? raw.compare
          .map(cleanEntry)
          .filter(Boolean)
          .filter((x, i, a) => a.findIndex((y) => x.key === y.key) === i)
          .slice(0, 2)
      : [],
    cart: cleanCart(raw?.cart),
    receipt:
      raw?.receipt && typeof raw.receipt.id === "string"
        ? {
            id: raw.receipt.id.slice(0, 40),
            date:
              typeof raw.receipt.date === "string"
                ? raw.receipt.date.slice(0, 40)
                : "",
            cart: cleanCart(raw.receipt.cart),
          }
        : null,
  };
}
function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    document.dispatchEvent(new CustomEvent("kavalab:state"));
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        "Браузер не дозволив зберегти дані. Перевір доступ до локального сховища.",
    };
  }
}
export const hub = {
  read,
  favorite(id) {
    const state = read();
    state.favorites = state.favorites.includes(id)
      ? state.favorites.filter((x) => x !== id)
      : [...state.favorites, id];
    return save(state);
  },
  compare(entry) {
    const state = read(),
      item = cleanEntry(entry);
    if (!item) return { ok: false, message: "Перевір склад напою." };
    if (state.compare.some((x) => x.key === item.key)) {
      state.compare = state.compare.filter((x) => x.key !== item.key);
      return save(state);
    }
    if (state.compare.length >= 2)
      return {
        ok: false,
        message:
          "У порівнянні вже два напої. Прибери один у розділі «Моя кава», щоб додати інший.",
      };
    state.compare.push(item);
    return save(state);
  },
  removeCompare(key) {
    const state = read();
    state.compare = state.compare.filter((x) => x.key !== key);
    return save(state);
  },
  clearCompare() {
    const state = read();
    state.compare = [];
    return save(state);
  },
  add(entry) {
    const state = read(),
      result = updateCart(state.cart, entry, 1);
    if (!result.ok) return result;
    state.cart = result.cart;
    return save(state);
  },
  quantity(key, quantity) {
    const state = read(),
      entry = state.cart.find((x) => x.key === key);
    if (!entry) return { ok: false, message: "Позицію вже видалено." };
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20)
      return { ok: false, message: "Кількість: ціле число від 1 до 20." };
    const result = updateCart(state.cart, entry, quantity - entry.quantity);
    if (!result.ok) return result;
    state.cart = result.cart;
    return save(state);
  },
  clearCart() {
    const state = read();
    state.cart = [];
    return save(state);
  },
  checkout() {
    const state = read();
    if (!state.cart.length)
      return { ok: false, message: "Спочатку додай напої в кошик." };
    state.receipt = {
      id: "KL-" + Date.now().toString(36).toUpperCase(),
      date: new Date().toISOString(),
      cart: state.cart,
    };
    state.cart = [];
    return save(state);
  },
  restore() {
    const state = read();
    if (!state.receipt) return { ok: false, message: "Демочек не знайдено." };
    let cart = state.cart;
    for (const entry of state.receipt.cart) {
      const result = updateCart(cart, entry, entry.quantity);
      if (!result.ok) return result;
      cart = result.cart;
    }
    state.cart = cart;
    return save(state);
  },
};
window.addEventListener("storage", (e) => {
  if (e.key === KEY || e.key === null)
    document.dispatchEvent(new CustomEvent("kavalab:state"));
});
