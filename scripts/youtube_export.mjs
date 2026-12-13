if (!process.env.YOUTUBE_API_KEY) {
  throw new Error('Set YOUTUBE_API_KEY in the environment.')
}
const videoId = process.argv[2]
if (!videoId) throw new Error('Usage: YOUTUBE_API_KEY=... node scripts/youtube_export.mjs <videoId>')

const url = new URL('https://www.googleapis.com/youtube/v3/commentThreads')
url.searchParams.set('part', 'snippet')
url.searchParams.set('videoId', videoId)
url.searchParams.set('maxResults', '100')
url.searchParams.set('key', process.env.YOUTUBE_API_KEY)
const response = await fetch(url)
if (!response.ok) throw new Error(`YouTube comments failed (${response.status})`)
const payload = await response.json()
const rows = (payload.items || []).map((item) => {
  const comment = item.snippet.topLevelComment.snippet
  return {
    id: item.id,
    source: 'youtube',
    text: comment.textOriginal,
    rating: null,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  }
})
console.log(JSON.stringify(rows, null, 2))
