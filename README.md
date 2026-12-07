# Time dilation calculator

Calculate how much extra time passes on Earth if you fly a spaceship at relativistic speeds.

Use the calculator [here](https://kethinov.github.io/time-dilation-calculator/).

## Mission profiles

- **Constant velocity** — the spacecraft travels the whole way at a fixed fraction of light speed. Earth time is the shipboard time multiplied by the Lorentz factor, γ = 1/√(1−β²).
- **Constant acceleration, burning the whole way** — the spacecraft holds a steady thrust (measured in Earth gravities) for the entire trip and is still accelerating when it arrives.
- **Constant acceleration, flip and burn** — the spacecraft accelerates for the first half of the trip, flips over, and decelerates for the second half, arriving at rest.

Both acceleration profiles use the relativistic rocket equations, where `a` is the proper acceleration felt aboard and `τ` is the proper time elapsed aboard:

```
t = (c / a) · sinh(a·τ / c)
d = (c² / a) · (cosh(a·τ / c) − 1)
v = c · tanh(a·τ / c)
```

Time entered is always time as measured aboard the spacecraft. Distances are reported in the Earth frame; the constant-velocity mode also reports the length-contracted distance measured aboard the ship.

Along with the total, the calculator reports the extra time that passes on Earth on its own, in whatever unit reads best, so that even small differences at low speeds show up instead of rounding away. Months are counted as 30 days and years as 365.25 days, the same julian year a light year is defined by.

## Using it on another page

Copy the form out of `index.html` into your page and load `calculator.js` after it. The script finds the form by its id, `time_dilation_calculator`.

## Using the math directly

The calculations are exported when `calculator.js` is loaded as a module. The package isn't published to npm, so install it from GitHub with `npm install github:kethinov/time-dilation-calculator`:

```js
const { constantVelocity, constantAcceleration } = require('time-dilation-calculator')

// 43 days aboard at 37% of light speed
constantVelocity(43 * 86400, 0.37) // { gamma, earthSeconds, extraSeconds, earthDistance, shipDistance, ... }

// a year aboard at 1 g, flip and burn
constantAcceleration(365.25 * 86400, 1, true) // { gamma, beta, earthSeconds, extraSeconds, earthDistance, speedBelowLight, ... }
```

Times are in seconds and distances in meters. Run the tests with `npm test`.

## License

All original code in this module is licensed under the [Creative Commons Attribution 4.0 International License](http://creativecommons.org/licenses/by/4.0/). Commercial and noncommercial use is permitted with attribution.
