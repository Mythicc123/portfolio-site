// SITE_URL is the launch switch. Without it the build stays private; with it the build must be ready.
export const CV_FILE = 'public/meeko-estores-cv.pdf'

export function checkLaunch({ siteUrl, cvExists, sample }) {
  if (!siteUrl) return
  if (!cvExists) throw new Error(`SITE_URL is set but ${CV_FILE} is missing. Add the CV, or unset SITE_URL.`)
  if (sample) throw new Error('SITE_URL is set but the status data is a sample. Run "npm run status", or unset SITE_URL.')
}
