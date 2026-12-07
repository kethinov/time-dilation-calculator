// the time dilation calculator, for the form in index.html, whose id is time_dilation_calculator
//
// it is its own file, and finds its form by id rather than taking the first one on the page, so that another page can use it too: copy the form out of index.html into the page and load this after it
//
// the math is kept apart from the page in pure functions, which are exported when this file is loaded as a module (require('time-dilation-calculator')), so it can be tested and used without the form
;(() => {
  const C = 299792458 // speed of light in meters per second
  const G = 9.80665 // standard gravity in meters per second squared
  const SECONDS_PER_DAY = 86400
  const KM_PER_AU = 149597870.7
  const KM_PER_LY = 9460730472580.8 // the IAU light year, measured in julian years of 365.25 days

  // days per unit, matching the values in the unit dropdown
  const daysPerUnit = {
    Hours: 1 / 24,
    Days: 1,
    Months: 30,
    Years: 365.25
  }

  // sinh(x) - x, without the cancellation that wipes it out when x is small
  function sinhMinusX(x) {
    if (Math.abs(x) >= 0.1) return Math.sinh(x) - x
    // taylor series: x^3/3! + x^5/5! + ..., which converges to full precision by the x^13 term for |x| < 0.1
    const x2 = x * x
    let term = (x * x2) / 6
    let sum = term
    for (let n = 5; n <= 13; n += 2) {
      term *= x2 / ((n - 1) * n)
      sum += term
    }
    return sum
  }

  // constant velocity: the ship coasts at beta (a fraction of light speed) for shipSeconds of proper time
  function constantVelocity(shipSeconds, beta) {
    // (1 - beta)(1 + beta) rather than 1 - beta^2, which loses precision as beta nears 1
    const root = Math.sqrt((1 - beta) * (1 + beta))
    const gamma = 1 / root
    // gamma - 1 rearranged so it survives when gamma is very close to 1
    const gammaMinusOne = (beta * beta) / (root * (1 + root))
    const speed = C * beta
    return {
      gamma,
      gammaMinusOne,
      beta,
      speedBelowLight: C * (1 - beta),
      earthSeconds: shipSeconds * gamma,
      extraSeconds: shipSeconds * gammaMinusOne,
      earthDistance: speed * shipSeconds * gamma, // meters, in the Earth frame
      shipDistance: speed * shipSeconds // meters, length contracted, as measured aboard
    }
  }

  // relativistic rocket: constant proper acceleration a felt aboard the ship. Over proper time tau, the Earth frame sees:
  //
  //   t = (c / a) * sinh(a * tau / c)
  //   d = (c^2 / a) * (cosh(a * tau / c) - 1)
  //   v / c = tanh(a * tau / c)
  //
  // a flip and burn is two mirrored halves of that burn, so run half the proper time and double the resulting time and distance
  //
  // gamma and speed are the peak values: at turnaround for a flip and burn, at journey's end otherwise
  function constantAcceleration(shipSeconds, gees, flip) {
    const a = gees * G
    const legs = flip ? 2 : 1
    const x = (a * shipSeconds) / legs / C // dimensionless rapidity of one leg
    const halfSinh = Math.sinh(x / 2)
    const gammaMinusOne = 2 * halfSinh * halfSinh // cosh(x) - 1, written so it survives when x is small
    return {
      gamma: 1 + gammaMinusOne,
      gammaMinusOne,
      beta: Math.tanh(x),
      speedBelowLight: (2 * C) / (Math.exp(2 * x) + 1), // c * (1 - tanh(x)), which stays accurate as tanh(x) nears 1
      earthSeconds: legs * (C / a) * Math.sinh(x),
      extraSeconds: legs * (C / a) * sinhMinusX(x),
      earthDistance: legs * ((C * C) / a) * gammaMinusOne // meters, in the Earth frame
    }
  }

  const calc = { C, G, KM_PER_AU, KM_PER_LY, daysPerUnit, constantVelocity, constantAcceleration }

  if (typeof module === 'object' && module.exports) module.exports = calc
  if (typeof document === 'undefined') return

  const form = document.getElementById('time_dilation_calculator')
  if (!form) return
  const profileSelect = form.querySelector('#mission_profile')
  const output = form.querySelector('output')

  // each field row is a div wrapping a dt/dd pair, so hiding the div hides the whole row
  function toggleFields() {
    const isVelocity = profileSelect.value === 'velocity'
    form.querySelectorAll('.velocityField').forEach((el) => el.classList.toggle('hiddenField', !isVelocity))
    form.querySelectorAll('.accelField').forEach((el) => el.classList.toggle('hiddenField', isVelocity))
  }

  const superscripts = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }

  // scientific notation, e.g. 5.556 × 10⁻¹³
  function sci(n) {
    const [mantissa, exponent] = n.toExponential(3).split('e')
    const digits = String(Number(exponent)).replace(/./g, (ch) => superscripts[ch])
    return `${Number(mantissa)} × 10${digits}`
  }

  // up to three decimal places, falling back to significant digits or scientific notation for values that would otherwise round to 0
  function fmt(n) {
    if (!isFinite(n)) return 'too large to display'
    if (n === 0) return '0'
    if (Math.abs(n) < 1e-6) return sci(n)
    if (Math.abs(n) < 1) return n.toLocaleString('en-US', { maximumSignificantDigits: 4 })
    return n.toLocaleString('en-US', { maximumFractionDigits: 3 })
  }

  // gamma close to 1 would just display as 1, so show it as 1 + its excess instead
  function fmtGamma(gamma, gammaMinusOne) {
    if (gammaMinusOne === 0) return '1'
    if (gammaMinusOne < 0.001) return `1 + ${sci(gammaMinusOne)}`
    return fmt(gamma)
  }

  // a duration in seconds, in whichever unit reads best
  function fmtDuration(seconds) {
    if (!isFinite(seconds)) return 'too long to display'
    const units = [
      ['years', daysPerUnit.Years * SECONDS_PER_DAY],
      ['days', SECONDS_PER_DAY],
      ['hours', 3600],
      ['minutes', 60],
      ['seconds', 1]
    ]
    const [name, size] = units.find(([, size]) => seconds >= size) || units[units.length - 1]
    return `${fmt(seconds / size)} ${name}`
  }

  // how far short of light speed the ship is, in m/s
  function fmtSpeedBelowLight(metersPerSecond) {
    if (metersPerSecond === 0) return 'too close to light speed to display how far below it'
    if (metersPerSecond >= 1000) return `${fmt(metersPerSecond / 1000)} km/second below light speed`
    return `${fmt(metersPerSecond)} m/second below light speed`
  }

  // percent of light speed, without rounding up to a misleading 100%
  function fmtPercent(beta) {
    const percent = beta * 100
    if (percent < 99.9995) return `${fmt(percent)}%`
    return 'over 99.999%'
  }

  // results are built with textContent rather than innerHTML, so nothing put into them can ever be read as markup
  function el(tag, text, children = []) {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    node.append(...children)
    return node
  }

  function show(...nodes) {
    output.replaceChildren(...nodes)
  }

  function showError(message) {
    show(el('p', null, [el('strong', message)]))
  }

  profileSelect.addEventListener('change', toggleFields)
  toggleFields()

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const profile = profileSelect.value
    const shipTime = parseFloat(form.querySelector('#spaceship_time').value)
    const timeUnit = form.querySelector('#spaceship_time_unit').value
    const secondsPerUnit = daysPerUnit[timeUnit] * SECONDS_PER_DAY
    const shipSeconds = shipTime * secondsPerUnit

    if (!isFinite(shipTime) || shipTime <= 0) return showError('Enter a travel time greater than zero.')

    let r
    let peak = ''
    if (profile === 'velocity') {
      const beta = parseFloat(form.querySelector('#spaceship_speed').value) / 100
      if (!isFinite(beta) || beta < 0 || beta >= 1) return showError('Enter a speed of at least 0% and less than 100% of light speed.')
      r = constantVelocity(shipSeconds, beta)
    } else {
      const gees = parseFloat(form.querySelector('#spaceship_accel').value)
      if (!isFinite(gees) || gees <= 0) return showError('Enter an acceleration greater than zero.')
      r = constantAcceleration(shipSeconds, gees, profile === 'flip')
      peak = profile === 'flip' ? ' at turnaround' : ' at journey’s end'
    }

    const kmPerSecond = (C * r.beta) / 1000
    const earthKm = r.earthDistance / 1000
    const nodes = [
      el('p', null, [el('strong', `${timeUnit} elapsed on Earth: ${fmt(r.earthSeconds / secondsPerUnit)}`)]),
      el('p', `Extra time passed on Earth: ${fmtDuration(r.extraSeconds)}`),
      el('p', `Time dilation factor (gamma)${peak}: ${fmtGamma(r.gamma, r.gammaMinusOne)}`)
    ]

    if (profile === 'velocity') {
      const kmPerDay = kmPerSecond * SECONDS_PER_DAY
      nodes.push(
        el('p', 'Spacecraft speed:'),
        el('ul', null, [
          el('li', `${fmtPercent(r.beta)} of light speed`),
          el('li', `${fmt(kmPerSecond)} km/second`),
          el('li', `${fmt(kmPerSecond * 3600)} km/hour`),
          el('li', `${fmt(kmPerDay)} km/day`),
          el('li', `${fmt(kmPerDay / KM_PER_AU)} AU/day (astronomical units per day)`)
        ]),
        el('p', `Distance traveled, measured from Earth: ${fmt(earthKm / KM_PER_AU)} AU (${fmt(earthKm / KM_PER_LY)} light years)`),
        el('p', `Distance traveled, measured aboard the spacecraft (length contracted): ${fmt(r.shipDistance / 1000 / KM_PER_AU)} AU`)
      )
    } else {
      nodes.push(
        // how far below light speed only says anything once the percentage itself stops showing the difference
        el('p', `Top speed${peak}: ${fmtPercent(r.beta)} of light speed (${fmt(kmPerSecond)} km/second${r.beta >= 0.99 ? `, ${fmtSpeedBelowLight(r.speedBelowLight)}` : ''})`),
        el('p', `Distance traveled, measured from Earth: ${fmt(earthKm / KM_PER_AU)} AU (${fmt(earthKm / KM_PER_LY)} light years)`),
        el('p', profile === 'flip' ? 'The spacecraft arrives at rest relative to its starting frame.' : 'The spacecraft is still under thrust on arrival and does not slow down.')
      )
    }
    show(...nodes)
  })
})()
