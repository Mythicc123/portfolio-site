// The page is static, so the visitor's clock decides whether the checks are out of date.
const STALE_AFTER = 26 * 60 * 60 * 1000

for (const group of document.querySelectorAll('.checks')) {
  if (Date.now() - Date.parse(group.dataset.generatedAt) <= STALE_AFTER) continue
  group.setAttribute('data-stale', '')
  // "was passing at", but "didn’t finish at" is already in the past.
  for (const icon of group.querySelectorAll('li i')) icon.replaceWith(icon.closest('.unfinished') ? '' : 'was ')
  const warning = document.createElement('p')
  warning.className = 'stale'
  warning.textContent = 'These checks were collected more than 26 hours ago.'
  group.querySelector('header').after(warning)
}
