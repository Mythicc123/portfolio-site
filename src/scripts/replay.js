const card = document.querySelector('#brewq')
const drill = card.querySelector('.drill')
const dialog = drill.querySelector('dialog')
const player = drill.querySelector('.replay')
const button = player.querySelector('button')
const clock = player.querySelector('.clock')
const report = player.querySelector('[aria-live]')
const steps = [...player.querySelectorAll('.measure')].map(el => el.dataset)

let step = 0
let timer
let started
let remaining = 0
let paused = false

// A manual pause and a hidden tab are independent reasons to hold the clock.
function schedule() {
  if (timer !== undefined) {
    clearTimeout(timer)
    timer = undefined
    remaining = Math.max(0, remaining - (performance.now() - started))
  }
  const hold = paused || document.hidden
  card.toggleAttribute('data-hold', hold)
  if (!hold && steps[step - 1]?.duration > 0) {
    started = performance.now()
    timer = setTimeout(() => {
      timer = undefined
      show(step + 1)
    }, remaining)
  }
}

function show(next) {
  clearTimeout(timer)
  timer = undefined
  step = next
  paused = false
  const row = steps[step - 1]
  const boxes = row?.boxes.split(' ') || []
  const routes = row?.routes.split(' ') || []
  if (step) card.dataset.step = step
  else delete card.dataset.step
  card.toggleAttribute('data-fix', step >= 6)
  card.toggleAttribute('data-mixed', step >= 3 && step <= 7)
  card.querySelectorAll('[data-box]').forEach(box => {
    box.classList.toggle('current', boxes.includes(box.dataset.box))
  })
  card.querySelectorAll('[data-route]').forEach(wire => {
    const order = routes.indexOf(wire.dataset.route)
    wire.classList.toggle('moving', order >= 0)
    wire.style.animationDelay = Math.max(0, order) * 320 + 'ms'
  })
  clock.hidden = !row
  clock.querySelector('time').textContent = row?.time || ''
  report.textContent = row?.line || ''
  remaining = Number(row?.duration || 0)
  if (!step) button.textContent = 'Break it'
  else if (remaining) button.textContent = 'Pause'
  else button.textContent = step === 5 ? 'Roll it back' : 'Play it again'
  schedule()
}

button.addEventListener('click', event => {
  if (event.detail > 1) return
  if (!step || step === steps.length) show(1)
  else if (step === 5) show(6)
  else {
    paused = !paused
    button.textContent = paused ? 'Resume' : 'Pause'
    schedule()
  }
})

drill.querySelector('.compact-start button').addEventListener('click', () => {
  dialog.prepend(player)
  dialog.showModal()
  show(1)
})
dialog.addEventListener('close', () => {
  show(0)
  dialog.before(player)
})
document.addEventListener('visibilitychange', schedule)
drill.hidden = false
