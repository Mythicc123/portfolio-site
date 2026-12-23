const root = document.documentElement
const toggle = document.querySelector('[data-theme-toggle]')
const device = matchMedia('(prefers-color-scheme: dark)')

function labelSwitch() {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : device.matches
  const next = dark ? 'light' : 'dark'
  toggle.dataset.next = next
  toggle.setAttribute('aria-label', 'Switch to ' + next + ' mode')
  toggle.querySelector('span').textContent = dark ? 'Light' : 'Dark'
}

toggle.addEventListener('click', () => {
  const theme = toggle.dataset.next
  root.dataset.theme = theme
  try { localStorage.setItem('theme', theme) } catch {}
  labelSwitch()
})
device.addEventListener('change', labelSwitch)
labelSwitch()
toggle.hidden = false
