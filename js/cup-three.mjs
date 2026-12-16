import * as T from "./vendor/three.module.min.js";
import { CupRenderer as Timeline } from "./cup-fallback.mjs?v=20261216-hub4";
import { BASES, MILKS, SYRUPS, TOPPINGS, ROASTS } from "./drink-core.mjs";
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => {
  n = clamp(n);
  return n * n * (3 - 2 * n);
};
const noiseGLSL = `
uniform float brewTime, milkAmount, settling, fillHeight, syrupAmount;
uniform vec3 coffeeColor, milkColor, syrupColor;
varying vec3 vBrewPosition;
float hash31(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float clouds(vec3 p){return vn(p)*.55+vn(p*2.03+4.)*.28+vn(p*4.01)*.12+vn(p*8.02)*.05;}
vec3 drinkColor(){
 vec3 p=vBrewPosition;float h=clamp((p.y-.36)/max(fillHeight,.01),0.,1.);
 vec3 q=vec3(p.x*3.2,p.y*3.-brewTime*.22,p.z*3.2);
 q.x+=sin(p.y*5.-brewTime*.9)*.7;q.z+=cos(p.y*3.+brewTime*.6)*.6;
 float n=clouds(q+vec3(clouds(q*1.5),clouds(q+8.),clouds(q-5.))*1.6);
 float plume=exp(-pow(length(p.xz-vec2(-.25+sin(p.y*6.-brewTime)*.22,.08+cos(p.y*4.+brewTime)*.17)),2.)/(.035+milkAmount*.13));
 float threshold=1.-milkAmount*.86;
 float milk=smoothstep(threshold-.12,threshold+.16,n*.72+h*.33+plume*.29);
 vec3 c=mix(mix(coffeeColor,milkColor,milk*.93),mix(coffeeColor,milkColor,pow(milkAmount,.85)*.54),settling);
 c=mix(c,syrupColor,syrupAmount*exp(-h*11.)*.75);
 return c*(.92+.08*clouds(p*70.));
}`;

export class CupRenderer {
  constructor(canvas, status, replay, pause) {
    this.canvas = canvas;
    this.status = status;
    this.replay = replay;
    this.pause = pause;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.elapsed = 0;
    this.running = false;
    this.last = 0;
    this.yaw = 0.35;
    this.pitch = 0.27;
    try {
      this.renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      const copy = canvas.cloneNode(true);
      canvas.replaceWith(copy);
      copy.dataset.renderer = "canvas-fallback";
      const label = copy.closest(".cup-studio")?.querySelector(".studio-label");
      if (label) label.textContent = "Візуалізація · сумісний режим";
      return new Timeline(copy, status, replay, pause);
    }
    canvas.dataset.renderer = "webgl-3d";
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Інтерактивний 3D-стакан. Перетягніть або натискайте стрілки, щоб повернути.",
    );
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#d7ccbb");
    this.scene.fog = new T.Fog("#d7ccbb", 15, 36);
    this.camera = new T.PerspectiveCamera(34, 600 / 760, 0.05, 80);
    this.scene.add(new T.HemisphereLight("#fff5e2", "#6b4e35", 0.9));
    const sun = new T.DirectionalLight("#fff4df", 2.5);
    sun.position.set(-3, 7, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -5;
    sun.shadow.camera.right = 5;
    sun.shadow.camera.top = 7;
    sun.shadow.camera.bottom = -5;
    sun.shadow.normalBias = 0.025;
    sun.shadow.bias = -0.0002;
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const rim = new T.DirectionalLight("#ffffff", 2);
    rim.position.set(4, 5, -4);
    this.scene.add(rim);
    this.environment();
    this.buildScene();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    replay.addEventListener("click", () => this.play());
    pause.addEventListener("click", () => this.toggle());
    canvas.addEventListener("pointerdown", (e) => {
      this.drag = true;
      this.px = e.clientX;
      this.py = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add("dragging");
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.drag) return;
      this.yaw -= (e.clientX - this.px) * 0.009;
      this.pitch = Math.max(
        0.08,
        Math.min(0.6, this.pitch + (e.clientY - this.py) * 0.004),
      );
      this.px = e.clientX;
      this.py = e.clientY;
      this.cameraPosition();
      if (!this.running) this.render();
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      canvas.addEventListener(name, () => {
        this.drag = false;
        canvas.classList.remove("dragging");
      });
    canvas.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
        return;
      e.preventDefault();
      this.yaw +=
        e.key === "ArrowLeft" ? -0.15 : e.key === "ArrowRight" ? 0.15 : 0;
      this.pitch = Math.max(
        0.08,
        Math.min(
          0.6,
          this.pitch +
            (e.key === "ArrowUp" ? 0.06 : e.key === "ArrowDown" ? -0.06 : 0),
        ),
      );
      this.cameraPosition();
      if (!this.running) this.render();
    });
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(this.frame);
      this.last = 0;
      if (!document.hidden && this.running) this.tick(performance.now());
    });
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.frame);
      this.running = false;
      this.stageName("3D-сцену призупинено. Онови сторінку, щоб відновити.");
    });
  }
  environment() {
    const env = new T.Scene();
    env.background = new T.Color("#51463a");
    const panel = (x, y, z, w, h, b) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
          color: new T.Color(b, b * 0.98, b * 0.93),
          side: T.DoubleSide,
        }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 2, 0);
      env.add(m);
    };
    panel(-3, 3, 2, 2, 7, 6);
    panel(4, 4, 1, 1.1, 8, 4);
    panel(0, 7, 0, 5, 4, 3);
    panel(1, 3, -5, 3, 5, 2);
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(env, 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();
    env.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  buildScene() {
    const floor = new T.Mesh(
      new T.PlaneGeometry(200, 200),
      new T.MeshStandardMaterial({ color: "#c7bba8", roughness: 0.84 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    const porcelain = new T.MeshPhysicalMaterial({
      color: "#f7efe1",
      roughness: 0.2,
      clearcoat: 0.7,
    });
    const profilePlate = [
      [0, 0.06],
      [0.6, 0.06],
      [1.25, 0.07],
      [1.6, 0.11],
      [1.77, 0.17],
      [1.8, 0.21],
      [1.78, 0.24],
      [1.62, 0.2],
      [1.3, 0.14],
      [0.9, 0.12],
      [0, 0.12],
    ];
    const plate = new T.Mesh(
      new T.LatheGeometry(
        profilePlate.map((p) => new T.Vector2(...p)),
        96,
      ),
      porcelain,
    );
    plate.receiveShadow = true;
    plate.castShadow = true;
    this.scene.add(plate);
    const glass = new T.MeshPhysicalMaterial({
      color: "#ffffff",
      transmission: 1,
      thickness: 0.055,
      ior: 1.46,
      roughness: 0.045,
      clearcoat: 1,
      clearcoatRoughness: 0.025,
      envMapIntensity: 1.05,
      attenuationColor: new T.Color("#eff6ee"),
      attenuationDistance: 4,
    });
    const profile = [
      [0, 0.14],
      [0.78, 0.14],
      [0.89, 0.17],
      [0.93, 0.27],
      [1.14, 3.35],
      [1.14, 3.38],
      [1.125, 3.4],
      [1.095, 3.38],
      [1.09, 3.34],
      [0.87, 0.38],
      [0.84, 0.32],
      [0, 0.32],
    ];
    this.glass = new T.Mesh(
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        96,
      ),
      glass,
    );
    this.glass.renderOrder = 5;
    this.scene.add(this.glass);
    const lip = new T.Mesh(new T.TorusGeometry(1.117, 0.022, 12, 96), glass);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 3.38;
    this.scene.add(lip);
    this.uniforms = {
      brewTime: { value: 0 },
      milkAmount: { value: 0 },
      settling: { value: 0 },
      fillHeight: { value: 0.01 },
      syrupAmount: { value: 0 },
      coffeeColor: { value: new T.Color("#321606") },
      milkColor: { value: new T.Color("#f4e8d2") },
      syrupColor: { value: new T.Color("#995325") },
    };
    const mat = new T.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.24,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.32,
    });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vBrewPosition;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvBrewPosition=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + noiseGLSL)
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb=drinkColor();",
        );
    };
    const geometry = new T.CylinderGeometry(1, 1, 1, 72, 16, true);
    this.liquid = new T.Mesh(geometry, mat);
    this.original = geometry.attributes.position.array.slice();
    this.scene.add(this.liquid);
    this.surface = new T.Mesh(new T.CircleGeometry(1, 72), mat);
    this.surface.rotation.x = -Math.PI / 2;
    this.scene.add(this.surface);
    const texture = this.makeFoamTexture();
    this.foam = new T.Mesh(
      new T.CylinderGeometry(1, 1, 1, 72),
      new T.MeshPhysicalMaterial({
        color: "#f4e5ca",
        roughness: 0.64,
        clearcoat: 0.15,
        bumpMap: texture,
        bumpScale: 0.026,
        map: texture,
      }),
    );
    this.scene.add(this.foam);
    this.stream = new T.Mesh(
      new T.CylinderGeometry(0.037, 0.045, 1, 20, 8),
      new T.MeshPhysicalMaterial({
        color: "#33180b",
        roughness: 0.16,
        clearcoat: 1,
      }),
    );
    this.scene.add(this.stream);
    this.drops = Array.from({ length: 9 }, () => {
      const m = new T.Mesh(
        new T.SphereGeometry(0.02, 8, 8),
        this.stream.material,
      );
      m.visible = false;
      this.scene.add(m);
      return m;
    });
    this.ice = Array.from({ length: 5 }, () => {
      const ice = new T.Mesh(
        this.roundedCube(),
        new T.MeshPhysicalMaterial({
          color: "#edf9f8",
          transmission: 0.85,
          thickness: 0.24,
          roughness: 0.16,
          ior: 1.31,
          clearcoat: 1,
          attenuationColor: new T.Color("#cde5df"),
          attenuationDistance: 2,
        }),
      );
      ice.scale.setScalar(0.34);
      ice.visible = false;
      this.scene.add(ice);
      return ice;
    });
    this.whipped = new T.Mesh(
      new T.LatheGeometry(
        [
          [0, 0],
          [0.45, 0],
          [0.55, 0.08],
          [0.38, 0.14],
          [0.46, 0.22],
          [0.28, 0.29],
          [0.34, 0.36],
          [0.16, 0.43],
          [0.21, 0.5],
          [0.07, 0.56],
          [0, 0.64],
        ].map((p) => new T.Vector2(...p)),
        64,
      ),
      new T.MeshPhysicalMaterial({
        color: "#fff1d8",
        roughness: 0.55,
        clearcoat: 0.1,
      }),
    );
    this.whipped.visible = false;
    this.scene.add(this.whipped);
    this.sprinkles = new T.InstancedMesh(
      this.roundedCube(),
      new T.MeshStandardMaterial({ color: "#513021", roughness: 0.85 }),
      48,
    );
    this.sprinkles.visible = false;
    this.scene.add(this.sprinkles);
    this.sugarGrains = new T.InstancedMesh(
      new T.BoxGeometry(0.025, 0.025, 0.025),
      new T.MeshStandardMaterial({ color: "#fff5de", roughness: 0.75 }),
      24,
    );
    this.sugarGrains.visible = false;
    this.scene.add(this.sugarGrains);
    this.instanceDummy = new T.Object3D();
    this.ripples = Array.from({ length: 3 }, () => {
      const m = new T.Mesh(
        new T.TorusGeometry(1, 0.006, 6, 64),
        new T.MeshBasicMaterial({
          color: "#e8d4aa",
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
        }),
      );
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      return m;
    });
  }
  roundedCube() {
    const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(p, i),
        inside = v.clone().clampScalar(-0.34, 0.34);
      v.sub(inside).normalize().multiplyScalar(0.16).add(inside);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  makeFoamTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#fff2db";
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1500; i++) {
      const px = ((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1) * 512,
        py = ((((Math.sin(i * 78.233) * 18331.33) % 1) + 1) % 1) * 512,
        r = 1 + (i % 7) * 0.6;
      x.beginPath();
      x.arc(px, py, r, 0, Math.PI * 2);
      x.fillStyle = "#c3a57d55";
      x.fill();
      x.strokeStyle = "#fffaecaa";
      x.lineWidth = 0.8;
      x.stroke();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  resize() {
    const w = this.canvas.clientWidth || 500,
      h = this.canvas.clientHeight || 630;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cameraPosition();
    this.render();
  }
  cameraPosition() {
    const r = 8.7;
    this.camera.position.set(
      Math.sin(this.yaw) * r,
      1.9 + Math.sin(this.pitch) * r,
      Math.cos(this.yaw) * r,
    );
    this.camera.lookAt(0, 1.85, 0);
  }
  snapshot() {
    return Timeline.prototype.snapshot.call(this);
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }
  // Share only the animation timeline with the non-WebGL fallback.
  stageName(t) {
    return Timeline.prototype.stageName.call(this, t);
  }
  setRecipe(r) {
    return Timeline.prototype.setRecipe.call(this, r);
  }
  makeStages() {
    Timeline.prototype.makeStages.call(this);
    for (const s of this.stages) {
      s.start *= 1.4;
      s.end *= 1.4;
      s.duration *= 1.4;
    }
    this.duration *= 1.4;
  }
  play() {
    return Timeline.prototype.play.call(this);
  }
  toggle() {
    return Timeline.prototype.toggle.call(this);
  }
  tick(t) {
    if (!this.running) return;
    if (this.last) this.elapsed += Math.min(t - this.last, 500);
    this.last = t;
    this.draw(this.elapsed);
    if (this.elapsed < this.duration)
      this.frame = requestAnimationFrame((now) => this.tick(now));
    else {
      this.running = false;
      this.pause.disabled = true;
      this.stageName("Готово. Твоя кавова формула.");
    }
  }
  state(t) {
    return Timeline.prototype.state.call(this, t);
  }
  invalidate(message) {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.running = false;
    this.pause.disabled = true;
    this.replay.disabled = true;
    this.stream.visible = false;
    for (const drop of this.drops) drop.visible = false;
    this.sugarGrains.visible = false;
    this.stageName(message);
    this.render();
    this.recipeKey = null;
  }
  height(volume) {
    let lo = 0,
      hi = 2.76;
    const v = (h) =>
      0.86 * 0.86 * h + 0.86 * 0.075 * h * h + (0.075 * 0.075 * h * h * h) / 3;
    const target = v(hi) * clamp(volume / 550);
    for (let i = 0; i < 14; i++) {
      const m = (hi + lo) / 2;
      if (v(m) < target) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }
  draw(time) {
    if (!this.result) return;
    const r = this.result.recipe;
    const { values: v, active } = this.state(time);
    if (active) this.stageName(active.name + "…");
    const total = v.base + v.milk + v.syrup + v.foam + v.ice + v.topping,
      h = this.height(total),
      top = 0.36 + h,
      bodyH = Math.max(0.001, this.height(total - v.foam - v.topping)),
      foamH = this.height(total - v.topping) - bodyH,
      foamTop = 0.36 + bodyH + foamH;
    const p = this.liquid.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const origY = this.original[i * 3 + 1],
        y = 0.36 + (origY + 0.5) * bodyH,
        rad = 0.86 + 0.075 * (y - 0.36);
      p.setXYZ(
        i,
        this.original[i * 3] * rad,
        y,
        this.original[i * 3 + 2] * rad,
      );
    }
    p.needsUpdate = true;
    this.liquid.visible = total > 0.05;
    const radius = 0.86 + 0.075 * (top - 0.36);
    this.surface.position.y = 0.36 + bodyH + 0.002;
    this.surface.scale.setScalar(radius);
    this.surface.visible = total > 0.05;
    this.foam.visible = v.foam > 0.05;
    this.foam.position.y = 0.36 + bodyH + foamH / 2;
    this.foam.scale.set(radius, Math.max(0.001, foamH), radius);
    this.uniforms.brewTime.value = time * 0.001;
    this.uniforms.fillHeight.value = bodyH;
    this.uniforms.milkAmount.value = v.milk / Math.max(1, v.base + v.milk);
    const milkStage = this.stages?.find((s) => s.key === "milk");
    this.uniforms.settling.value = milkStage
      ? smooth((time - milkStage.end) / 2500)
      : 1;
    this.uniforms.coffeeColor.value
      .set(BASES[r.base].color)
      .multiplyScalar(
        ["coffee", "decaf", "coldbrew"].includes(r.base)
          ? 0.43 / (ROASTS[r.roast]?.strength || 1)
          : 0.7,
      );
    this.uniforms.milkColor.value.set(MILKS[r.milk].color);
    this.uniforms.syrupColor.value.set(SYRUPS[r.syrup].color);
    this.uniforms.syrupAmount.value = clamp(v.syrup / 15);
    const liquidSweet =
      active?.key === "sugar" && ["honey", "maple"].includes(r.sweetener);
    const pouring =
      active &&
      (["base", "milk", "syrup", "foam"].includes(active.key) || liquidSweet);
    this.stream.visible = !!pouring;
    if (pouring) {
      const x =
          active.key === "milk" ? -0.25 : active.key === "syrup" ? 0.32 : 0.12,
        width = active.key === "syrup" ? 0.5 : 1,
        flow = Math.min(1, Math.sin(active.p * Math.PI) * 5);
      this.stream.scale.set(width * flow, 4.8 - top, width * flow);
      this.stream.position.set(x, (4.8 + top) / 2, 0.1);
      this.stream.material.color.set(
        liquidSweet
          ? r.sweetener === "honey"
            ? "#ce932c"
            : "#945320"
          : active.color,
      );
    }
    this.drops.forEach((drop, i) => {
      drop.visible = !!pouring;
      if (!pouring) return;
      const q = (time * 0.0018 + i * 0.11) % 1;
      drop.position.set(
        this.stream.position.x + Math.cos(i * 2.4) * q * 0.27,
        top + Math.sin(q * Math.PI) * 0.14,
        0.1 + Math.sin(i * 2.4) * q * 0.27,
      );
      drop.scale.setScalar((1 - q) * 1.2);
    });
    const toppingStage = this.stages?.find((s) => s.key === "topping");
    const tp = toppingStage
      ? clamp((time - toppingStage.start) / toppingStage.duration)
      : 0;
    const topping = TOPPINGS[r.topping] || TOPPINGS.none;
    this.whipped.visible = r.topping === "whipped" && tp > 0;
    this.whipped.position.set(0, foamTop, 0);
    this.whipped.scale.setScalar(smooth(tp));
    this.sprinkles.visible =
      r.topping !== "none" && r.topping !== "whipped" && tp > 0;
    this.sprinkles.material.color.set(topping.color);
    if (this.sprinkles.visible) {
      const pieces =
        r.topping === "marshmallow" ? 9 : r.topping === "cookie" ? 20 : 48;
      this.sprinkles.count = pieces;
      for (let i = 0; i < pieces; i++) {
        const angle = i * 2.39996,
          rad = Math.sqrt((i + 0.5) / pieces) * radius * 0.78;
        const progress = clamp(tp * 2 - i / pieces);
        const size =
          r.topping === "marshmallow"
            ? 0.19
            : r.topping === "cookie"
              ? 0.065
              : r.topping === "chocolate"
                ? 0.045
                : r.topping === "coconut"
                  ? 0.03
                  : 0.015;
        this.instanceDummy.position.set(
          Math.cos(angle) * rad,
          foamTop + size / 2 + (1 - smooth(progress)) * 1.25,
          Math.sin(angle) * rad,
        );
        this.instanceDummy.rotation.set(i * 0.78, i * 1.13, i * 0.24);
        this.instanceDummy.scale.set(
          size * progress,
          size * progress * (r.topping === "coconut" ? 0.25 : 1),
          size * progress,
        );
        this.instanceDummy.updateMatrix();
        this.sprinkles.setMatrixAt(i, this.instanceDummy.matrix);
      }
      this.sprinkles.instanceMatrix.needsUpdate = true;
    }
    this.sugarGrains.visible = active?.key === "sugar" && !liquidSweet;
    if (this.sugarGrains.visible) {
      for (let i = 0; i < 24; i++) {
        const phase = (time * 0.0014 + i * 0.113) % 1;
        this.instanceDummy.position.set(
          Math.sin(i * 3.1) * 0.13,
          top + (4.4 - top) * (1 - phase),
          0.1 + Math.cos(i * 7) * 0.12,
        );
        this.instanceDummy.rotation.set(i, i * 2, time * 0.002);
        this.instanceDummy.scale.setScalar(1);
        this.instanceDummy.updateMatrix();
        this.sugarGrains.setMatrixAt(i, this.instanceDummy.matrix);
      }
      this.sugarGrains.instanceMatrix.needsUpdate = true;
    }
    this.ice.forEach((ice, i) => {
      const iceCount =
        r.iceLevel === "light" ? 2 : r.iceLevel === "extra" ? 5 : 4;
      const progress = clamp(
        (v.ice / Math.max(1, this.result.layers.ice)) * iceCount - i,
      );
      ice.visible = i < iceCount && progress > 0;
      ice.position.set(
        Math.sin(i * 2.4) * 0.52,
        top - 0.12 - (i % 2) * 0.36 + (1 - smooth(progress)) * 1.35,
        Math.cos(i * 2.4) * 0.45,
      );
      ice.rotation.set(
        i * 0.4 + Math.sin(time * 0.001) * 0.05,
        i * 0.8,
        i * 0.5,
      );
    });
    this.ripples.forEach((ring, i) => {
      ring.visible = !!pouring;
      const phase = (time * 0.001 + i / 3) % 1;
      ring.position.set(this.stream.position.x, top + 0.006, 0.1);
      ring.scale.setScalar(0.08 + phase * 0.57);
      ring.material.opacity = (1 - phase) * 0.24;
    });
    this.render();
  }
}
