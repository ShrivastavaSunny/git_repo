import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const previewUrl = process.env.DECK_EXPORT_URL || 'http://127.0.0.1:4173'
const response = await page.goto(new URL('deck.html', `${previewUrl}/`).href, { waitUntil: 'networkidle' })
if (!response?.ok()) throw new Error(`Deck preview request failed: ${response?.status() ?? 'no response'}`)
await page.pdf({
  path: 'public/NL_UrbanCompany_RepeatBooking.pdf',
  printBackground: true,
  preferCSSPageSize: true,
  width: '1280px',
  height: '720px',
  margin: { top: '0', right: '0', bottom: '0', left: '0' },
})
await browser.close()
console.log('Exported public/NL_UrbanCompany_RepeatBooking.pdf')
