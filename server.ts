import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NAVER_BLOG_RSS_URL = 'https://rss.blog.naver.com/general_whitehorse.xml';
const CACHE_TTL_MS = 5 * 60 * 1000;

interface ParsedBlogPost {
  id: string;
  title: string;
  url: string;
  pubDate: string;
  thumbnail?: string;
}

let cachedPosts: ParsedBlogPost[] = [];
let cacheTimestamp = 0;

function decodeXmlEntities(text: string): string {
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

function extractTagValue(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(regex);
  return match ? decodeXmlEntities(match[1]) : '';
}

function parseNaverRss(xml: string, limitCount = 5): ParsedBlogPost[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const posts: ParsedBlogPost[] = [];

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

async function getLatestBlogPosts(limitCount = 5): Promise<ParsedBlogPost[]> {
  const now = Date.now();
  if (cachedPosts.length > 0 && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedPosts.slice(0, limitCount);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(NAVER_BLOG_RSS_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BaekmajanggunBot/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Naver RSS responded with ${response.status}`);
    }

    const xml = await response.text();
    const parsed = parseNaverRss(xml, 10);
    if (parsed.length > 0) {
      cachedPosts = parsed;
      cacheTimestamp = now;
    }
    return cachedPosts.slice(0, limitCount);
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/blog-posts', async (req, res) => {
    const requestedLimit = Number(req.query.limit) || 5;
    const safeLimit = Math.min(Math.max(requestedLimit, 1), 10);

    try {
      const posts = await getLatestBlogPosts(safeLimit);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({ posts });
    } catch (error) {
      console.error('Failed to fetch Naver blog RSS:', error);
      res.status(502).json({ posts: [], error: 'Failed to fetch blog RSS' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
