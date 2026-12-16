// Canvas illustration: actual ingredient volumes drive filling, streams and mixing.
import { BASES, MILKS, SYRUPS, TOPPINGS } from "./drink-core.mjs";
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const ease = (t) => t * t * (3 - 2 * t);
const rgba = (hex, a = 1) => {
  const h = hex.replace("#", "");
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
};
const blend = (a, b, t) => {
  t = clamp(t);
  return (
    "#" +
    [0, 2, 4]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i + 1, i + 3), 16) * (1 - t) +
            parseInt(b.slice(i + 1, i + 3), 16) * t,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
const body = new Path2D(
  "M164 150 C171 285 184 482 194 590 Q300 635 406 590 C416 482 429 285 436 150 Z",
);
const bubbles = Array.from({ length: 150 }, (_, i) => ({
  x: (((Math.sin(i * 127.1 + 31) * 43758.54) % 1) + 1) % 1,
  y: (((Math.sin(i * 43.7 + 17) * 24634.63) % 1) + 1) % 1,
  r: 1 + (i % 5) * 0.6,
}));
export class CupRenderer {
  constructor(canvas, status, replay, pause) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.status = status;
    this.replay = replay;
    this.pause = pause;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.running = false;
    this.frame = 0;
    this.elapsed = 0;
    this.last = 0;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = 600 * scale;
    canvas.height = 760 * scale;
    this.ctx.scale(scale, scale);
    replay.addEventListener("click", () => this.play());
    pause.addEventListener("click", () => this.toggle());
    this.onVisibility = () => {
      cancelAnimationFrame(this.frame);
      this.last = 0;
      if (!document.hidden && this.running) this.tick(performance.now());
    };
    document.addEventListener("visibilitychange", this.onVisibility);
  }
  setRecipe(result) {
    this.replay.disabled = false;
    const key = JSON.stringify(result.recipe);
    if (this.recipeKey === key) return;
    this.recipeKey = key;
    this.result = result;
    this.stages = [];
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.running = false;
    this.pause.disabled = true;
    this.stageName("Готуємо інгредієнти…");
    this.draw(0);
    this.timer = setTimeout(() => this.play(), 180);
  }
  invalidate(message) {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.running = false;
    this.pause.disabled = true;
    this.replay.disabled = true;
    this.stageName(message);
    this.recipeKey = null;
  }
  snapshot() {
    if (!this.result) return null;
    if (!this.stages?.length) this.makeStages();
    const text = this.status.textContent;
    this.draw(this.duration);
    const out = document.createElement("canvas");
    out.width = 240;
    out.height = 300;
    out.getContext("2d").drawImage(this.canvas, 0, 0, 240, 300);
    const image = out.toDataURL("image/webp", 0.76);
    this.draw(this.elapsed || 0);
    this.stageName(text);
    return image;
  }
  stageName(text) {
    if (this.status.textContent !== text) this.status.textContent = text;
  }
  makeStages() {
    const { layers: l, recipe: r } = this.result;
    const s = [];
    let start = 0;
    const add = (key, name, volume, duration, color) => {
      if (!volume && key !== "topping") return;
      s.push({
        key,
        name,
        volume,
        duration,
        color,
        start,
        end: start + duration,
      });
      start += duration;
    };
    add(
      "base",
      "Наливаємо: " + BASES[r.base].name,
      l.base,
      1300,
      BASES[r.base].color,
    );
    add("milk", "Додаємо молоко", l.milk, 1750, MILKS[r.milk].color);
    add(
      "syrup",
      "Тонкою цівкою додаємо сироп",
      l.syrup,
      950,
      SYRUPS[r.syrup].color,
    );
    add("ice", "Додаємо кубики льоду", l.ice, 850, "#e7eff0");
    add("foam", "Викладаємо молочну пінку", l.foam, 950, "#fff1d7");
    if (r.topping && r.topping !== "none")
      add(
        "topping",
        "Додаємо: " + TOPPINGS[r.topping].name,
        l.topping,
        900,
        TOPPINGS[r.topping].color,
      );
    if (Number(r.sugar)) add("sugar", "Додаємо цукор", 0.01, 600, "#fff9e9");
    this.stages = s;
    this.duration = start + 1200;
  }
  play() {
    if (!this.result) return;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.makeStages();
    this.elapsed = 0;
    this.last = 0;
    if (this.reduced.matches) {
      this.elapsed = this.duration;
      this.running = false;
      this.draw(this.elapsed);
      this.stageName("Напій готовий. Рух вимкнено в налаштуваннях пристрою.");
      this.pause.disabled = true;
      return;
    }
    this.running = true;
    this.pause.disabled = false;
    this.pause.textContent = "Пауза";
    this.replay.textContent = "↻ Приготувати ще раз";
    this.tick(performance.now());
  }
  toggle() {
    if (!this.result || this.elapsed >= this.duration) return;
    this.running = !this.running;
    if (this.running) {
      this.last = 0;
      this.pause.textContent = "Пауза";
      this.tick(performance.now());
    } else {
      cancelAnimationFrame(this.frame);
      this.pause.textContent = "Продовжити";
    }
  }
  tick(now) {
    if (!this.running) return;
    if (this.last) this.elapsed += Math.min(now - this.last, 60);
    this.last = now;
    this.draw(this.elapsed);
    if (this.elapsed < this.duration)
      this.frame = requestAnimationFrame((t) => this.tick(t));
    else {
      this.running = false;
      this.pause.disabled = true;
      this.stageName("Готово. Твоя кавова формула.");
    }
  }
  state(time) {
    const values = {
      base: 0,
      milk: 0,
      syrup: 0,
      foam: 0,
      ice: 0,
      topping: 0,
      sugar: 0,
    };
    let active = null;
    for (const s of this.stages || []) {
      const p = clamp((time - s.start) / s.duration);
      values[s.key] = s.volume * (s.key === "ice" ? p : ease(p));
      if (time >= s.start && time < s.end) active = { ...s, p };
    }
    return { values, active };
  }
  draw(time) {
    const c = this.ctx;
    c.clearRect(0, 0, 600, 760);
    if (!this.result) return;
    const { values: v, active } = this.state(time);
    const raw = this.result.recipe;
    if (active) this.stageName(active.name + "…");
    // Studio lighting and a stone countertop, independent of the site's theme.
    const bg = c.createLinearGradient(0, 0, 600, 760);
    bg.addColorStop(0, "#e9e3d9");
    bg.addColorStop(0.55, "#d6cec1");
    bg.addColorStop(1, "#f0e9df");
    c.fillStyle = bg;
    c.fillRect(0, 0, 600, 760);
    const light = c.createRadialGradient(180, 210, 10, 300, 330, 460);
    light.addColorStop(0, "#fffdf5aa");
    light.addColorStop(1, "#fff0");
    c.fillStyle = light;
    c.fillRect(0, 0, 600, 760);
    c.save();
    c.filter = "blur(14px)";
    this.ellipse(316, 637, 150, 19, "#4a342839");
    c.restore();
    // Porcelain saucer and its raised edge.
    const plate = c.createLinearGradient(0, 611, 0, 675);
    plate.addColorStop(0, "#fffdf7");
    plate.addColorStop(0.65, "#e6ded2");
    plate.addColorStop(0.88, "#c2b8a8");
    plate.addColorStop(1, "#f9f5ec");
    c.save();
    c.translate(0, -20);
    this.ellipse(300, 643, 191, 36, plate, "#f8f6ef", 1);
    this.ellipse(300, 636, 188, 29, "#f6f1e8", "#fffaf1", 2);
    this.ellipse(300, 636, 132, 19, "#ddd4c58a", "#cbc0af", 1);
    c.restore();
    // Back of empty glass; warm reflections show through it.
    const glass = c.createLinearGradient(164, 0, 436, 0);
    glass.addColorStop(0, "#ffffff50");
    glass.addColorStop(0.12, "#fff8");
    glass.addColorStop(0.23, "#ffffff04");
    glass.addColorStop(0.7, "#ffffff02");
    glass.addColorStop(0.88, "#f8f8ef42");
    glass.addColorStop(1, "#fff9");
    c.fillStyle = glass;
    c.fill(body);
    this.ellipse(300, 150, 136, 22, "#eae9dc28", "#fff8", 2);
    const total = v.base + v.milk + v.syrup + v.foam + v.ice + v.topping;
    const y = 600 - (400 * total) / 550;
    const radius = 137 - (y - 150) * 0.07;
    const milkRatio = v.milk / Math.max(1, v.base + v.milk);
    let coffee = BASES[raw.base].color;
    // Espresso is deliberately darker than the ingredient swatch; matcha keeps its hue.
    if (raw.base === "coffee" || raw.base === "decaf")
      coffee = blend(coffee, "#140a04", 0.42);
    const mixed = blend(
      coffee,
      MILKS[raw.milk].color,
      Math.pow(milkRatio, 0.7) * 0.88,
    );
    const finalColor = v.syrup
      ? blend(mixed, SYRUPS[raw.syrup].color, 0.1 * clamp(v.syrup / 15))
      : mixed;
    c.save();
    c.clip(body);
    if (total > 0.05) {
      const liquid = c.createLinearGradient(170, 0, 430, 0);
      liquid.addColorStop(0, blend(finalColor, "#180b03", 0.48));
      liquid.addColorStop(0.18, blend(finalColor, "#160900", 0.15));
      liquid.addColorStop(0.45, blend(finalColor, "#ffe5bb", 0.14));
      liquid.addColorStop(0.78, finalColor);
      liquid.addColorStop(1, blend(finalColor, "#150800", 0.36));
      c.fillStyle = liquid;
      c.fillRect(150, y, 300, 640 - y);
      const depth = c.createLinearGradient(0, y, 0, 620);
      depth.addColorStop(0, "#fff0");
      depth.addColorStop(1, "#24100448");
      c.fillStyle = depth;
      c.fillRect(150, y, 300, 640 - y);
      // Rising milky ribbons bend through the coffee while milk enters.
      if (v.milk > 0) {
        const milkStage = this.stages?.find((s) => s.key === "milk");
        const since = time - (milkStage?.start || 0);
        const settle = clamp(
          1 - Math.max(0, time - (milkStage?.end || 0)) / 1900,
        );
        c.save();
        c.globalAlpha = 0.45 * settle;
        for (let i = 0; i < 5; i++) {
          const depth = 35 + i * 34;
          const wave = Math.sin(since * 0.002 + i) * 18;
          c.beginPath();
          c.moveTo(280 + i * 2, y);
          c.bezierCurveTo(
            263 - wave,
            y + 30,
            245 - i * 14,
            y + depth,
            290 + wave,
            y + depth + 24,
          );
          c.bezierCurveTo(
            360 + i * 8,
            y + depth + 40,
            340 + wave,
            y + depth + 75,
            263 - i * 11,
            y + depth + 69,
          );
          c.bezierCurveTo(
            322,
            y + depth + 82,
            377,
            y + depth + 37,
            315,
            y + depth + 16,
          );
          c.bezierCurveTo(272 - i * 6, y + depth - 6, 278, y + 22, 289, y);
          c.closePath();
          c.fillStyle = rgba(MILKS[raw.milk].color, 0.25 + (i % 3) * 0.13);
          c.fill();
        }
        c.restore();
      }
      if (v.syrup > 0) {
        const sy = c.createLinearGradient(0, 560, 0, 620);
        sy.addColorStop(0, rgba(SYRUPS[raw.syrup].color, 0));
        sy.addColorStop(1, rgba(SYRUPS[raw.syrup].color, 0.85));
        c.fillStyle = sy;
        c.fillRect(185, 560, 235, 65);
      }
      const surface = blend(
        finalColor,
        "#d89b53",
        raw.base === "matcha" ? 0.03 : 0.15,
      );
      this.ellipse(
        300,
        y,
        radius,
        17,
        surface,
        blend(surface, "#fff4d4", 0.25),
        1,
      );
      if (!v.foam) {
        c.save();
        c.globalAlpha = 0.65;
        for (const b of bubbles.slice(0, 65)) {
          const x = 300 + (b.x * 2 - 1) * radius * 0.92;
          const ey = y + (b.y * 2 - 1) * 10;
          if (((x - 300) / radius) ** 2 + ((ey - y) / 15) ** 2 < 0.9)
            this.ellipse(
              x,
              ey,
              b.r * 0.65,
              b.r * 0.3,
              blend(surface, "#ffe4b5", 0.6),
            );
        }
        c.restore();
      }
      // Ripples at the point of impact.
      if (active && ["base", "milk", "syrup"].includes(active.key)) {
        c.save();
        c.strokeStyle = active.key === "milk" ? "#fff2d8a0" : "#d7a36c85";
        c.lineWidth = 1.3;
        for (let i = 0; i < 3; i++) {
          const p = (time * 0.0018 + i / 3) % 1;
          c.globalAlpha = 1 - p;
          this.ellipse(
            302,
            y + 2,
            8 + p * 60,
            2 + p * 8,
            null,
            c.strokeStyle,
            1,
          );
        }
        c.restore();
      }
      if (v.ice > 0)
        this.ice(c, y, clamp(v.ice / this.result.layers.ice), time);
      if (v.foam > 0) {
        const thick = (400 * v.foam) / 450;
        const foam = c.createLinearGradient(0, y, 0, y + thick + 7);
        foam.addColorStop(0, "#fff8e8");
        foam.addColorStop(0.5, "#ecdbc0");
        foam.addColorStop(1, "#d1b28c");
        c.fillStyle = foam;
        c.fillRect(155, y, 290, thick);
        this.ellipse(300, y + thick, radius, 13, "#e5cfad");
        c.fillStyle = foam;
        c.fillRect(155, y, 290, thick);
        this.ellipse(300, y, radius, 17, "#f4e6ce", "#fff5e0", 1);
        c.save();
        for (const b of bubbles) {
          const x = 300 + (b.x * 2 - 1) * radius * 0.96;
          const by = y + (b.y * 2 - 1) * 15;
          if (((x - 300) / radius) ** 2 + ((by - y) / 16) ** 2 < 0.92) {
            this.ellipse(x, by, b.r, b.r * 0.55, "#d4bb9680", "#fff9e970", 0.7);
          }
        }
        c.restore();
      }
      const toppingStage = this.stages?.find((s) => s.key === "topping");
      if (toppingStage && time > toppingStage.start) {
        const progress = clamp(
          (time - toppingStage.start) / toppingStage.duration,
        );
        const top = TOPPINGS[raw.topping];
        for (const b of bubbles.slice(0, Math.floor(progress * 60))) {
          const x = 300 + (b.x * 2 - 1) * radius * 0.8,
            ey = y + (b.y * 2 - 1) * 12;
          this.ellipse(
            x,
            ey,
            raw.topping === "marshmallow"
              ? 5
              : raw.topping === "whipped"
                ? 8
                : 1.8,
            raw.topping === "marshmallow"
              ? 3
              : raw.topping === "whipped"
                ? 5
                : 1,
            top.color,
          );
        }
      }
      if (active?.key === "sugar") {
        for (let i = 0; i < 24; i++) {
          const py = (time * 0.35 + i * 17) % Math.max(20, y);
          const x = 296 + Math.sin(i * 77) * 22;
          c.fillStyle = "#fff9e9cc";
          c.fillRect(x, py, 2, 3);
        }
      }
    }
    c.restore();
    // Ingredient stream is drawn behind the front rim, and ends at the liquid surface.
    if (active && ["base", "milk", "syrup", "foam"].includes(active.key)) {
      const flow = Math.sin(Math.PI * active.p);
      const width =
        (active.key === "syrup" ? 4 : active.key === "foam" ? 16 : 12) *
        Math.min(1, flow * 4);
      const tx =
        active.key === "syrup" ? 333 : active.key === "milk" ? 283 : 306;
      const bend = Math.sin(time * 0.006) * 2;
      c.save();
      const stream = c.createLinearGradient(tx - width, 0, tx + width, 0);
      stream.addColorStop(0, blend(active.color, "#1b110b", 0.2));
      stream.addColorStop(0.32, blend(active.color, "#fff3da", 0.38));
      stream.addColorStop(0.8, active.color);
      stream.addColorStop(1, blend(active.color, "#130a02", 0.2));
      c.fillStyle = stream;
      c.beginPath();
      c.moveTo(tx - width * 0.45, 0);
      c.bezierCurveTo(
        tx - width * 0.7,
        60,
        tx + bend - width * 0.4,
        y - 40,
        tx - width * 0.35,
        y + 2,
      );
      c.quadraticCurveTo(tx, y + 12, tx + width * 0.5, y + 2);
      c.bezierCurveTo(
        tx + bend + width * 0.4,
        y - 40,
        tx + width * 0.6,
        65,
        tx + width * 0.45,
        0,
      );
      c.closePath();
      c.fill();
      c.strokeStyle = rgba("#fff4dc", 0.4);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(tx - width * 0.13, 0);
      c.lineTo(tx - width * 0.13 + bend, y - 6);
      c.stroke();
      for (let i = 0; i < 5; i++) {
        const f = (time * 0.0015 + i * 0.19) % 1;
        const angle = i * 1.8;
        this.ellipse(
          tx + Math.cos(angle) * f * 32,
          y - Math.sin(f * Math.PI) * 20,
          1.5,
          2.4,
          rgba(active.color, 0.7 * (1 - f)),
        );
      }
      c.restore();
    }
    // Thick glass foot and front-face refraction, specular softboxes.
    c.save();
    c.clip(body);
    const front = c.createLinearGradient(164, 0, 436, 0);
    front.addColorStop(0, "#ffffff90");
    front.addColorStop(0.035, "#ffffff05");
    front.addColorStop(0.09, "#ffffff60");
    front.addColorStop(0.15, "#ffffff0b");
    front.addColorStop(0.23, "#ffffff00");
    front.addColorStop(0.78, "#ffffff00");
    front.addColorStop(0.91, "#ffffff48");
    front.addColorStop(0.97, "#ffffff08");
    front.addColorStop(1, "#ffffffb0");
    c.fillStyle = front;
    c.fillRect(160, 150, 280, 480);
    c.strokeStyle = "#fffc";
    c.lineWidth = 4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(178, 178);
    c.bezierCurveTo(180, 260, 188, 400, 197, 508);
    c.stroke();
    c.strokeStyle = "#fff6";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(188, 198);
    c.lineTo(212, 563);
    c.stroke();
    const foot = c.createLinearGradient(0, 583, 0, 620);
    foot.addColorStop(0, "#fff0");
    foot.addColorStop(0.55, "#ffffff80");
    foot.addColorStop(0.7, "#aaa89b70");
    foot.addColorStop(1, "#fff8");
    c.fillStyle = foot;
    c.fillRect(188, 583, 225, 40);
    c.restore();
    c.strokeStyle = "#fff9";
    c.lineWidth = 2;
    c.stroke(body);
    c.strokeStyle = "#786b5745";
    c.lineWidth = 0.7;
    c.stroke(body);
    this.ellipse(300, 150, 137, 22, null, "#fffdf3dd", 3);
    this.ellipse(300, 150, 132, 18, null, "#a5988155", 1.3);
    c.beginPath();
    c.ellipse(300, 151, 136, 22, 0, 0, Math.PI);
    c.strokeStyle = "#fffef8";
    c.lineWidth = 3.2;
    c.stroke();
    // Steam fades in only after a hot drink has some volume.
    if (raw.temperature === "hot" && total > 30) {
      c.save();
      c.filter = "blur(3px)";
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        const x = 259 + i * 39;
        const phase = Math.sin(time * 0.0014 + i) * 7;
        c.moveTo(x, 124);
        c.bezierCurveTo(x - 22 + phase, 99, x + 18 + phase, 70, x - 3, 37);
        c.strokeStyle = "#fff9";
        c.lineWidth = 5 - i;
        c.stroke();
      }
      c.restore();
    }
  }
  ellipse(x, y, rx, ry, fill, stroke, width = 1) {
    const c = this.ctx;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  ice(c, y, p, time) {
    for (let i = 0; i < 4; i++) {
      const appear = clamp(p * 4 - i);
      if (!appear) continue;
      const x = 245 + (i % 2) * 75;
      const cy = y + 15 + Math.floor(i / 2) * 53 - (1 - ease(appear)) * 100;
      const size = 45;
      c.save();
      c.translate(x, cy);
      c.rotate((i % 2 ? 1 : -1) * 0.18 + Math.sin(time * 0.001 + i) * 0.035);
      c.globalAlpha = appear;
      const g = c.createLinearGradient(-23, -23, 23, 23);
      g.addColorStop(0, "#fff9");
      g.addColorStop(0.3, "#e7f3f342");
      g.addColorStop(0.6, "#ffffff0b");
      g.addColorStop(1, "#e9f4f29c");
      c.fillStyle = g;
      c.strokeStyle = "#fff9";
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(-size / 2, -size / 2, size, size, 9);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-17, -6);
      c.lineTo(-10, -17);
      c.lineTo(12, -16);
      c.strokeStyle = "#fff9";
      c.stroke();
      c.beginPath();
      c.moveTo(-10, 11);
      c.lineTo(2, -3);
      c.lineTo(13, 6);
      c.strokeStyle = "#ffffff55";
      c.lineWidth = 0.8;
      c.stroke();
      c.restore();
    }
  }
}
