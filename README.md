# Light Brightness Temp Feature

[![hacs][hacs-badge]][hacs-url]

A tile card feature that puts a light's brightness and color temperature in one row.

It works like the native [`light-color` feature][light-color] does for hue and saturation: the control you are using is a full-width slider, the other folds into a small square next to it, and a tap on that square swaps them. One row on the tile instead of two.

## Installation

**Settings → Marketplace** → **Add from link** → `https://github.com/Gessink/light-brightness-temp-feature`, category **Dashboard**. Install and reload your browser. The Marketplace registers the resource itself. On Home Assistant 2026.10 or older the same works through HACS → three-dot menu → **Custom repositories**.

Manually: copy `dist/light-brightness-temp-feature.js` to `<config>/www/` and add `/local/light-brightness-temp-feature.js` as a JavaScript module under **Settings → Dashboards → Resources**.

## Usage

```yaml
type: tile
entity: light.living_room
features_position: bottom
features:
  - type: custom:light-brightness-temp
```

In the visual editor it is listed under the tile's features as **Light brightness and color temperature**, for any light that can be dimmed.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `controls` | string | `brightness_color_temp` | `brightness_color_temp` for both, `brightness` or `color_temp` for one slider. |

## How it behaves

- **Brightness** is the same slider as the native `light-brightness` feature: 1 to 100 %, filled in the tile's color. Folded, the square shows how far it is filled, under a brightness icon.
- **Color temperature** is the same slider as the native `light-color-temp` feature: the light's own Kelvin range, warm to cool. Folded, the square shows a slice of the gradient centred on where the light is, the way the native hue square does, under a thermometer icon.
- The row starts on brightness. Your choice holds until the dashboard reloads.
- **A light without color temperature**, a plain dimmer, gets the brightness slider on its own at full width.
- **A light showing a color** rather than white has no handle on the color temperature slider. Picking a temperature switches it back to white.
- **A light that is off** shows a faded row. Moving either slider turns it on.
- **A light that cannot be dimmed** is not offered the feature, and an existing one shows nothing.
- **Light groups** work as long as Home Assistant reports a brightness and temperature for the group. When the members differ, the group may not report a temperature, and the slider shows no handle.

## Notes

- The sliders and buttons are Home Assistant's own (`ha-control-slider`, `ha-control-button`), so they look and respond like the native features, keyboard and screen readers included.
- Changes are sent when you let go of the slider, with `light.turn_on` and `brightness_pct` or `color_temp_kelvin`.
- The color temperature gradient is calculated the same way as in the frontend.

## License

MIT

[light-color]: https://www.home-assistant.io/dashboards/features/
[hacs-badge]: https://img.shields.io/badge/HACS-Custom-41BDF5.svg
[hacs-url]: https://github.com/hacs/integration
