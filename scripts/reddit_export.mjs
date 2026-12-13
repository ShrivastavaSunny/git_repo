const queries = ['urban company', 'urbanclap']

async function fetchReddit(query) {
  const redditClientId = process.env.REDDIT_CLIENT_ID
  const redditClientSecret = process.env.REDDIT_CLIENT_SECRET
  if (!redditClientId || !redditClientSecret) {
    throw new Error('Set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET from a permitted Reddit app.')
  }
  const auth = Buffer.from(`${redditClientId}:${redditClientSecret}`).toString('base64')
  const tokenResponse = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })
  if (!tokenResponse.ok) throw new Error(`Reddit auth failed (${tokenResponse.status})`)
  const token = await tokenResponse.json()
  const response = await fetch(`https://oauth.reddit.com/search?q=${encodeURIComponent(query)}&restrict_sr=false&limit=100`, {
    headers: { Authorization: `Bearer ${token.access_token}`, 'User-Agent': 'UrbanRepeatProject/1.0' },
  })
  if (!response.ok) throw new Error(`Reddit search failed (${response.status})`)
  const payload = await response.json()
  return (payload.data?.children || []).map((child) => ({
    id: child.data.id,
    source: 'reddit',
    title: child.data.title || '',
    text: child.data.selftext || '',
    url: child.data.url || null,
    city: null,
    rating: null,
  }))
}

const rows = []
for (const query of queries) rows.push(...await fetchReddit(query))
console.log(JSON.stringify(rows, null, 2))
