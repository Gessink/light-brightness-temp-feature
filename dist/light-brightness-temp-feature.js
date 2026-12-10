/*
 * Light Brightness Temp Feature
 * -----------------------------
 * A tile card feature that puts brightness and color temperature in one row,
 * the way the native `light-color` feature does hue and saturation: the axis
 * in use is a full slider, the other folds into a square preview button, and a
 * tap on that button swaps them.
 *
 * features:
 *   - type: custom:light-brightness-temp
 *     controls: brightness_color_temp   # or: brightness | color_temp
 *
 * https://github.com/Gessink/light-brightness-temp-feature
 */

const VERSION = "0.2.0";
const TAG = "light-brightness-temp";
const EDITOR_TAG = `${TAG}-editor`;

const CONTROLS = ["brightness_color_temp", "brightness", "color_temp"];
const DEFAULT_CONTROLS = "brightness_color_temp";

// Same defaults the frontend falls back to when a light does not report its
// range (src/common/color/convert-light-color.ts).
const DEFAULT_MIN_KELVIN = 2700;
const DEFAULT_MAX_KELVIN = 6500;

// Every color mode except onoff implies brightness (src/data/light.ts).
const BRIGHTNESS_MODES = ["brightness", "color_temp", "hs", "xy", "rgb", "rgbw", "rgbww", "white"];

const UNAVAILABLE = "unavailable";

// Shown in the folded square, so it says which control it unfolds:
// mdi:brightness-6 and mdi:thermometer.
const ICONS = {
  brightness:
    "M12,18V6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,15.31L23.31,12L20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31Z",
  color_temp: "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",
};

function iconSvg(path) {
  return `<svg class="preview-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`;
}

/* ------------------------------------------------------------------ *
 * Light helpers
 * ------------------------------------------------------------------ */

function colorModes(stateObj) {
  return stateObj.attributes.supported_color_modes || [];
}

function supportsBrightness(stateObj) {
  return colorModes(stateObj).some((mode) => BRIGHTNESS_MODES.includes(mode));
}

function supportsColorTemp(stateObj) {
  return colorModes(stateObj).includes("color_temp");
}

function isLight(stateObj) {
  return !!stateObj && stateObj.entity_id.split(".")[0] === "light";
}

function isSupportedState(stateObj) {
  return isLight(stateObj) && supportsBrightness(stateObj);
}

/* ------------------------------------------------------------------ *
 * Color temperature gradient
 *
 * A copy of temperature2rgb and generateColorTemperatureGradient from the
 * frontend, so this gradient matches the one on the native light-color-temp
 * feature exactly.
 * ------------------------------------------------------------------ */

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function temperature2rgb(kelvin) {
  const t = kelvin / 100;
  const red = t <= 66 ? 255 : clamp(329.698727446 * (t - 60) ** -0.1332047592, 0, 255);
  const green =
    t <= 66
      ? clamp(99.4708025861 * Math.log(t) - 161.1195681661, 0, 255)
      : clamp(288.1221695283 * (t - 60) ** -0.0755148492, 0, 255);
  let blue;
  if (t >= 66) blue = 255;
  else if (t <= 19) blue = 0;
  else blue = clamp(138.5177312231 * Math.log(t - 10) - 305.0447927307, 0, 255);
  return [Math.round(red), Math.round(green), Math.round(blue)];
}

function rgb2hex(rgb) {
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const gradientCache = new Map();

function temperatureGradient(min, max) {
  const key = `${min}-${max}`;
  if (!gradientCache.has(key)) {
    const count = 10;
    const stops = [];
    for (let i = 0; i <= count; i++) {
      const kelvin = min + ((max - min) / count) * i;
      stops.push(`${rgb2hex(temperature2rgb(kelvin))} ${(i / count) * 100}%`);
    }
    gradientCache.set(key, stops.join(", "));
  }
  return gradientCache.get(key);
}

/* ------------------------------------------------------------------ *
 * The feature
 * ------------------------------------------------------------------ */

const STYLE = `
  :host {
    display: block;
  }
  .container {
    display: flex;
    align-items: stretch;
    gap: var(--feature-button-spacing, 12px);
    height: var(--feature-height, 42px);
  }
  .axis {
    position: relative;
    min-width: 0;
    flex: 0 0 var(--feature-height, 42px);
    transition: flex var(--ha-animation-duration-normal, 250ms) ease-in-out;
  }
  .axis.expanded {
    flex: 1 1 0;
  }
  .axis.expanded ha-control-button,
  .axis:not(.expanded) ha-control-slider {
    display: none;
  }
  ha-control-slider {
    --control-slider-color: var(--feature-color);
    --control-slider-background: var(--feature-color);
    --control-slider-background-opacity: 0.2;
    --control-slider-thickness: var(--feature-height, 42px);
    --control-slider-border-radius: var(--feature-border-radius, 12px);
  }
  .color-temp ha-control-slider {
    --control-slider-background: linear-gradient(to right, var(--gradient));
    --control-slider-background-opacity: var(--gradient-opacity, 1);
    --control-slider-inset-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .color-temp ha-control-slider:dir(rtl) {
    --control-slider-background: linear-gradient(to left, var(--gradient));
  }
  ha-control-button {
    width: 100%;
    height: 100%;
    --control-button-padding: 0;
    --control-button-border-radius: var(--feature-border-radius, 12px);
    --control-button-focus-color: var(--feature-color);
  }
  .preview {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
  }
  /* Brightness preview: the slider in miniature, a track and its fill. */
  .brightness .preview::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--feature-color);
    opacity: 0.2;
  }
  .brightness .preview-fill {
    position: absolute;
    inset: 0 auto 0 0;
    width: calc(var(--fill, 0) * 100%);
    background: var(--feature-color);
  }
  .brightness .preview-fill:dir(rtl) {
    inset: 0 0 0 auto;
  }
  /*
   * Color temperature preview: like the native hue preview, a window onto a
   * wider track that is shifted so the light's temperature sits in the middle,
   * under the icon. Past either end of the range the end color continues.
   * Without a temperature (off, or showing a color) the whole range is shown.
   */
  .color-temp .preview {
    background: linear-gradient(to right, var(--warm) 50%, var(--cool) 50%);
    opacity: var(--gradient-opacity, 1);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .color-temp .preview:dir(rtl) {
    transform: scaleX(-1);
  }
  .color-temp .preview-track {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 600%;
    left: calc(50% - var(--mark, 0.5) * 600%);
    background: linear-gradient(to right, var(--gradient));
  }
  .color-temp .preview:not(.marked) .preview-track {
    width: 100%;
    left: 0;
  }
  .preview-icon {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 20px;
    height: 20px;
    margin: -10px 0 0 -10px;
    fill: var(--primary-text-color);
  }
  /* The gradient is the same light colors in every theme, so a fixed dark
     icon reads on it in light and dark mode alike. */
  .color-temp .preview-icon {
    fill: rgba(0, 0, 0, 0.6);
  }
  .inactive .color-temp {
    filter: saturate(0.5);
    --gradient-opacity: 0.4;
  }
  ha-control-button[disabled] .preview {
    opacity: 0.2;
  }
`;

class LightBrightnessTempFeature extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._context = null;
    this._stateObj = null;      // only from older frontends that pass stateObj
    this._expanded = "brightness";
    this._axes = null;          // axes currently built, e.g. ["brightness", "color_temp"]
    this._els = {};             // per axis: { axis, slider, button, preview }
    this._container = null;
    this._waiting = false;
  }

  static getStubConfig() {
    return { type: `custom:${TAG}` };
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    if (config.controls !== undefined && !CONTROLS.includes(config.controls)) {
      throw new Error(`controls must be one of: ${CONTROLS.join(", ")}`);
    }
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  get hass() {
    return this._hass;
  }

  set context(context) {
    this._context = context;
    this._render();
  }

  get context() {
    return this._context;
  }

  // Older frontends hand a custom feature the state object directly.
  set stateObj(stateObj) {
    this._stateObj = stateObj;
    this._render();
  }

  // The tile card passes its color, but it already reaches us as the inherited
  // --feature-color, so there is nothing to do with it here.
  set color(_color) {}

  set position(_position) {}

  _currentState() {
    const entityId = this._context && this._context.entity_id;
    if (entityId && this._hass) return this._hass.states[entityId];
    return this._stateObj;
  }

  _wantedAxes(stateObj) {
    const controls = (this._config && this._config.controls) || DEFAULT_CONTROLS;
    const axes = [];
    if (controls !== "color_temp") axes.push("brightness");
    if (controls !== "brightness" && supportsColorTemp(stateObj)) axes.push("color_temp");
    return axes;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const stateObj = this._currentState();
    const axes = stateObj && isSupportedState(stateObj) ? this._wantedAxes(stateObj) : [];

    // The sliders are Home Assistant's own. The frontend defines them as soon
    // as any card with features is created, which is always before this
    // element exists, but wait for them rather than render a broken row.
    if (axes.length && !(customElements.get("ha-control-slider") && customElements.get("ha-control-button"))) {
      if (!this._waiting) {
        this._waiting = true;
        Promise.all([
          customElements.whenDefined("ha-control-slider"),
          customElements.whenDefined("ha-control-button"),
        ]).then(() => {
          this._waiting = false;
          this._render();
        });
      }
      return;
    }

    if (!this._axes || axes.join() !== this._axes.join()) this._build(axes);
    if (!axes.length) return;
    if (!axes.includes(this._expanded)) this._expanded = axes[0];
    this._update(stateObj);
  }

  _build(axes) {
    const root = this.shadowRoot;
    root.innerHTML = "";
    this._axes = axes;
    this._els = {};
    this._container = null;
    // A feature that renders nothing must not take up a row.
    this.style.display = axes.length ? "" : "none";
    if (!axes.length) return;

    const style = document.createElement("style");
    style.textContent = STYLE;
    root.appendChild(style);

    const container = document.createElement("div");
    container.className = "container";
    root.appendChild(container);
    this._container = container;

    for (const name of axes) {
      const axis = document.createElement("div");
      axis.className = `axis ${name === "brightness" ? "brightness" : "color-temp"}`;

      const slider = document.createElement("ha-control-slider");
      slider.addEventListener("value-changed", (ev) => this._valueChanged(name, ev));
      // Keep the drag to ourselves, like the native features do, so the card
      // underneath never treats it as a tap.
      slider.addEventListener("slider-moved", (ev) => ev.stopPropagation());

      const button = document.createElement("ha-control-button");
      const preview = document.createElement("div");
      preview.className = "preview";
      const inner = document.createElement("div");
      inner.className = name === "brightness" ? "preview-fill" : "preview-track";
      preview.appendChild(inner);
      preview.insertAdjacentHTML("beforeend", iconSvg(ICONS[name]));
      button.appendChild(preview);
      button.addEventListener("click", (ev) => {
        ev.stopPropagation();
        // detail is 0 for a click made with Enter or Space.
        this._expand(name, ev.detail === 0);
      });

      axis.append(slider, button);
      container.appendChild(axis);
      this._els[name] = { axis, slider, button, preview };
    }
  }

  _localize(key, fallback) {
    const text = this._hass.localize ? this._hass.localize(key) : "";
    return text || fallback;
  }

  _update(stateObj) {
    const disabled = stateObj.state === UNAVAILABLE;
    const active = stateObj.state === "on";
    const single = this._axes.length === 1;
    this._container.classList.toggle("inactive", !disabled && !active);

    for (const name of this._axes) {
      const { axis, slider, button, preview } = this._els[name];
      axis.classList.toggle("expanded", single || this._expanded === name);
      button.disabled = disabled;
      slider.disabled = disabled;
      slider.locale = this._hass.locale;

      if (name === "brightness") {
        const brightness = stateObj.attributes.brightness;
        const value = brightness != null ? Math.max(Math.round((brightness * 100) / 255), 1) : undefined;
        const label = this._localize("ui.card.light.brightness", "Brightness");
        setProps(slider, {
          min: 1,
          max: 100,
          mode: "start",
          unit: "%",
          label,
          showHandle: active,
          value,
        });
        button.label = label;
        preview.style.setProperty("--fill", value != null && active ? value / 100 : 0);
      } else {
        const min = stateObj.attributes.min_color_temp_kelvin || DEFAULT_MIN_KELVIN;
        const max = stateObj.attributes.max_color_temp_kelvin || DEFAULT_MAX_KELVIN;
        // Null while the light is off or showing a color rather than white.
        const kelvin = stateObj.attributes.color_temp_kelvin;
        const value = kelvin != null ? clamp(kelvin, min, max) : undefined;
        const label = this._localize("ui.card.light.color_temperature", "Color temperature");
        axis.style.setProperty("--gradient", temperatureGradient(min, max));
        axis.style.setProperty("--warm", rgb2hex(temperature2rgb(min)));
        axis.style.setProperty("--cool", rgb2hex(temperature2rgb(max)));
        setProps(slider, {
          min,
          max,
          mode: "cursor",
          unit: "K",
          label,
          showHandle: value != null,
          value,
        });
        button.label = label;
        preview.classList.toggle("marked", value != null);
        if (value != null) preview.style.setProperty("--mark", (value - min) / (max - min || 1));
      }
    }
  }

  _expand(name, fromKeyboard) {
    if (this._expanded === name) return;
    this._expanded = name;
    this._render();
    // Hand the focus on only to a keyboard user, who would otherwise lose it
    // with the square that just folded away. After a tap or click the slider
    // would get the browser's focus ring, a heavy border for nothing.
    const slider = this._els[name] && this._els[name].slider;
    if (fromKeyboard && slider) requestAnimationFrame(() => slider.focus());
  }

  _valueChanged(name, ev) {
    ev.stopPropagation();
    const stateObj = this._currentState();
    const value = ev.detail && ev.detail.value;
    if (!stateObj || value == null) return;
    const data = { entity_id: stateObj.entity_id };
    if (name === "brightness") data.brightness_pct = value;
    else data.color_temp_kelvin = value;
    this._hass.callService("light", "turn_on", data);
  }
}

// Only touch a property when it changed, as Lit would: ha-control-slider
// re-renders on every assignment, also while it is being dragged.
function setProps(el, props) {
  for (const [key, value] of Object.entries(props)) {
    if (el[key] !== value) el[key] = value;
  }
}

customElements.define(TAG, LightBrightnessTempFeature);

/* ------------------------------------------------------------------ *
 * Editor
 * ------------------------------------------------------------------ */

const EDITOR_SCHEMA = [
  {
    name: "controls",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "brightness_color_temp", label: "Brightness and color temperature" },
          { value: "brightness", label: "Brightness only" },
          { value: "color_temp", label: "Color temperature only" },
        ],
      },
    },
  },
];

const EDITOR_LABELS = {
  controls: "Controls",
};

class LightBrightnessTempFeatureEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._form = null;
  }

  setConfig(config) {
    this._config = Object.assign({}, config);
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  // Passed by the features editor; not needed to pick the controls.
  set context(_context) {}

  _render() {
    if (!this._form) {
      const form = document.createElement("ha-form");
      form.schema = EDITOR_SCHEMA;
      form.computeLabel = (s) => EDITOR_LABELS[s.name] || s.name;
      form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const next = { type: this._config.type || `custom:${TAG}` };
        const controls = ev.detail.value.controls;
        if (controls && controls !== DEFAULT_CONTROLS) next.controls = controls;
        this._config = next;
        this.dispatchEvent(
          new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true })
        );
      });
      this._form = form;
      this.shadowRoot.appendChild(form);
    }
    this._form.hass = this._hass;
    this._form.data = { controls: this._config.controls || DEFAULT_CONTROLS };
  }
}

customElements.define(EDITOR_TAG, LightBrightnessTempFeatureEditor);

/* ------------------------------------------------------------------ *
 * Registration
 * ------------------------------------------------------------------ */

window.customCardFeatures = window.customCardFeatures || [];
window.customCardFeatures.push({
  type: TAG,
  name: "Light brightness and color temperature",
  configurable: true,
  isSupported: (hass, context) => {
    const entityId = context && context.entity_id;
    return isSupportedState(entityId ? hass.states[entityId] : undefined);
  },
});

console.info(
  `%c LIGHT-BRIGHTNESS-TEMP %c v${VERSION} `,
  "color:#fff;background:#ff9800;font-weight:700",
  "color:#ff9800;background:#fff;font-weight:700"
);
