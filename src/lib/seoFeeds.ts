import { BlogPost, Notice } from '../types';

export const DEFAULT_SITE_URL = 'https://whitehorseshaman.netlify.app';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_SITE_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function generateSitemapXml(rawBaseUrl: string): string {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  const today = new Date().toISOString().split('T')[0];

  const urls = [
    {
      loc: `${baseUrl}/`,
      lastmod: today,
      changefreq: 'daily',
      priority: '1.0',
    },
    {
      loc: `${baseUrl}/#consultation`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.9',
    },
  ];

  const entries = urls
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export function generateRssXml(
  rawBaseUrl: string,
  options?: {
    blogPosts?: BlogPost[];
    notices?: Notice[];
  }
): string {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  const nowUtc = new Date().toUTCString();
  const blogPosts = options?.blogPosts ?? [];
  const notices = options?.notices ?? [];

  const items: {
    title: string;
    link: string;
    description: string;
    pubDate: string;
    guid: string;
  }[] = [
    {
      title: '서대문 천지신당 국민무당 백마장군 – 신점·사업운·재물운·궁합 상담 안내',
      link: `${baseUrl}/`,
      description:
        '서울 서대문구 남가좌동 가재울로10길 23-4에 위치한 서대문 천지신당 백마장군입니다. 신점, 사업운, 재물운, 궁합 및 애정운 등 운세 상담을 안내합니다. (예약 문의: 010-5597-8312)',
      pubDate: nowUtc,
      guid: `${baseUrl}/#home`,
    },
    {
      title: '상담 분야 안내 – 신점/영점, 사업/재물운, 궁합/애정운, 가택/조상',
      link: `${baseUrl}/#consultation`,
      description:
        '100% 예약제로 운영되는 서대문 천지신당 백마장군의 핵심 상담 분야와 예약 안내(오전 9시 ~ 오후 9시)를 확인하세요.',
      pubDate: nowUtc,
      guid: `${baseUrl}/#consultation`,
    },
  ];

  notices.forEach((notice, index) => {
    const date = notice.createdAt?.toDate ? notice.createdAt.toDate() : new Date();
    const id = notice.id || `notice-${index + 1}`;
    items.push({
      title: `[공지사항] ${notice.content.slice(0, 60)}${notice.content.length > 60 ? '...' : ''}`,
      link: `${baseUrl}/?notice=${encodeURIComponent(id)}`,
      description: notice.content,
      pubDate: date.toUTCString(),
      guid: `${baseUrl}/?notice=${encodeURIComponent(id)}`,
    });
  });

  blogPosts.forEach((post, index) => {
    const date = post.createdAt?.toDate ? post.createdAt.toDate() : new Date();
    const id = post.id || `post-${index + 1}`;
    items.push({
      title: post.title,
      link: `${baseUrl}/?post=${encodeURIComponent(id)}`,
      description: `${post.title} - 관련 원문: ${post.url}`,
      pubDate: date.toUTCString(),
      guid: `${baseUrl}/?post=${encodeURIComponent(id)}`,
    });
  });

  const itemXml = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>
    </item>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>서대문 천지신당 백마장군</title>
    <link>${escapeXml(`${baseUrl}/`)}</link>
    <description>서울 서대문구 남가좌동에서 신점, 사업운, 재물운, 궁합 등 운세 상담을 안내하는 국민무당 백마장군 공식 홈페이지입니다.</description>
    <language>ko</language>
    <pubDate>${escapeXml(nowUtc)}</pubDate>
    <lastBuildDate>${escapeXml(nowUtc)}</lastBuildDate>
${itemXml}
  </channel>
</rss>
`;
}

export function downloadXmlFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
