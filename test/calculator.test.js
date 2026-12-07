const { test } = require('node:test')
const assert = require('node:assert/strict')
const { C, G, constantVelocity, constantAcceleration } = require('..')

const YEAR = 365.25 * 86400

// relative closeness, for values whose magnitude varies wildly
function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.abs(expected), `${actual} is not within ${tolerance} of ${expected}`)
}

test('constant velocity matches the lorentz factor', () => {
  const r = constantVelocity(100, 0.6) // gamma is exactly 1.25 at 0.6c
  close(r.gamma, 1.25)
  close(r.earthSeconds, 125)
  close(r.extraSeconds, 25)
  close(r.earthDistance, 0.6 * C * 125)
  close(r.shipDistance, 0.6 * C * 100)
})

test('constant velocity at rest dilates nothing', () => {
  const r = constantVelocity(100, 0)
  assert.equal(r.gamma, 1)
  assert.equal(r.extraSeconds, 0)
  assert.equal(r.earthDistance, 0)
})

test('constant velocity keeps the extra time at low speeds', () => {
  // at 0.1% of light speed, gamma - 1 ≈ beta² / 2, which plain floating point rounds to nearly nothing
  const beta = 0.001
  const r = constantVelocity(43 * 86400, beta)
  close(r.extraSeconds, 43 * 86400 * (beta * beta / 2 + 3 * beta ** 4 / 8), 1e-12)
  assert.ok(r.extraSeconds > 1.8 && r.extraSeconds < 1.9)
})

test('constant velocity stays accurate close to light speed', () => {
  const beta = 0.99999999999
  close(constantVelocity(1, beta).gamma, 1 / Math.sqrt((1 - beta) * (1 + beta)), 1e-15)
})

test('a year at 1 g matches the known relativistic rocket figures', () => {
  const r = constantAcceleration(YEAR, 1, false)
  const x = (G * YEAR) / C
  close(r.earthSeconds, (C / G) * Math.sinh(x))
  close(r.beta, Math.tanh(x))
  close(r.earthDistance, ((C * C) / G) * (Math.cosh(x) - 1))
  close(r.earthSeconds - YEAR, r.extraSeconds, 1e-9)
  // about 0.77c and 1.19 years on Earth after one shipboard year at 1 g
  assert.ok(r.beta > 0.77 && r.beta < 0.78)
  assert.ok(r.earthSeconds / YEAR > 1.18 && r.earthSeconds / YEAR < 1.2)
})

test('flip and burn is two mirrored halves of a burn', () => {
  const half = constantAcceleration(YEAR / 2, 1, false)
  const flip = constantAcceleration(YEAR, 1, true)
  close(flip.earthSeconds, 2 * half.earthSeconds)
  close(flip.earthDistance, 2 * half.earthDistance)
  close(flip.extraSeconds, 2 * half.extraSeconds)
  close(flip.gamma, half.gamma)
})

test('tiny accelerations still report a distance and extra time', () => {
  // 0.0001 g for an hour: cosh(x) - 1 computed naively gives 0
  const r = constantAcceleration(3600, 0.0001, false)
  const a = 0.0001 * G
  close(r.earthDistance, (a * 3600 * 3600) / 2, 1e-9) // newtonian limit, d = a t² / 2
  // extra time ≈ a² τ³ / (6 c²) in the low speed limit
  close(r.extraSeconds, (a * a * 3600 ** 3) / (6 * C * C), 1e-6)
  assert.ok(r.extraSeconds > 0)
})

test('long burns report how far below light speed the ship is', () => {
  const r = constantAcceleration(25 * YEAR, 1, false)
  assert.equal(r.beta, 1) // tanh rounds to exactly 1 in floating point by now
  assert.ok(r.speedBelowLight > 0)
  const x = (G * 25 * YEAR) / C
  close(r.speedBelowLight, 2 * C * Math.exp(-2 * x), 1e-6)
})

test('extra time series and direct formula agree where they meet', () => {
  // x = 0.1 is where sinhMinusX switches from the taylor series to sinh(x) - x
  const tau = (0.1 * C) / G
  const below = constantAcceleration(tau * (1 - 1e-9), 1, false).extraSeconds
  const above = constantAcceleration(tau * (1 + 1e-9), 1, false).extraSeconds
  close(below, above, 1e-7)
})
