const roots = [
  process.env.PRODUCTION_URL,
  'https://dist-pink-one-67.vercel.app',
]

const urls = [...new Set([
  ...roots.filter(Boolean).map((url) => url.replace(/\/$/, '')),
])]

const paths = [
  '/',
  '/evidence.html',
  '/deck.html',
  '/NL_UrbanCompany_RepeatBooking.pdf',
]

const failures = []
for (const base of urls) {
  for (const pathName of paths) {
    const url = new URL(pathName, `${base}/`).toString()
    try {
      const response = await fetch(url, { method: 'HEAD', redirect: 'follow' })
      if (!response.ok) failures.push(`${url} -> ${response.status}`)
    } catch (error) {
      failures.push(`${url} -> ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`Verified ${urls.length * paths.length} public link checks`)
