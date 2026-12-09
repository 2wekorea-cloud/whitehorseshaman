const NAVER_BLOG_RSS_URL = 'https://rss.blog.naver.com/general_whitehorse.xml';

function decodeXmlEntities(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractTagValue(block, tag) {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(regex);
  return match ? decodeXmlEntities(match[1]) : '';
}

function parseNaverRss(xml, limitCount = 5) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const posts = [];

  for (let i = 0; i < items.length && posts.length < limitCount; i++) {
    const itemXml = items[i];
    const title = extractTagValue(itemXml, 'title');
    const rawLink = extractTagValue(itemXml, 'link');
    const guid = extractTagValue(itemXml, 'guid');
    const pubDate = extractTagValue(itemXml, 'pubDate');
    const description = extractTagValue(itemXml, 'description');

    const url = (rawLink || guid).replace(/\?fromRss=true&trackingCode=rss$/i, '');
    const imgMatch = description.match(/<img[^>]+src=["']([^"']+)["']/i);
    const thumbnail = imgMatch ? imgMatch[1] : undefined;

    if (title && url) {
      posts.push({
        id: guid || `naver-rss-${i}`,
        title,
        url,
        pubDate,
        thumbnail,
      });
    }
  }

  return posts;
}

export async function handler(event) {
  const requestedLimit = Number(event.queryStringParameters?.limit) || 5;
  const safeLimit = Math.min(Math.max(requestedLimit, 1), 10);

  try {
    const response = await fetch(NAVER_BLOG_RSS_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BaekmajanggunBot/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });

    if (!response.ok) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ posts: [], error: `Upstream status ${response.status}` }),
      };
    }

    const xml = await response.text();
    const posts = parseNaverRss(xml, safeLimit);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
      body: JSON.stringify({ posts }),
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ posts: [], error: error instanceof Error ? error.message : 'Fetch error' }),
    };
  }
}
