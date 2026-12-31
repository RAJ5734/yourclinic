import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  data: {
    bpHistory: { type: Array, default: [] },
    sugarHistory: { type: Array, default: [] },
    medicines: { type: Array, default: [] },
    appointments: { type: Array, default: [] },
  }
});

const UserModel = mongoose.models.User || mongoose.model('User', userSchema);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const YOUTUBE_CHANNEL_ID = 'UCMsozPcxr6FY8Bt6KAph6Zw';
const YOUTUBE_HANDLE_URL = 'https://www.youtube.com/@drsudhirmd';
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const CACHE_TTL_MS = 15 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 30 * 1000;
const MAX_VIDEOS = 15;

const DB_FILE = path.resolve(__dirname, 'server_db.json');

interface ServerUser {
  password: string;
  data: {
    bpHistory: any[];
    sugarHistory: any[];
    medicines: any[];
    appointments: any[];
  };
}

function readServerDb(): Record<string, ServerUser> {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    }
  } catch {}
  return {};
}

function writeServerDb(db: Record<string, ServerUser>) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch {}
}

interface VideoEntry {
  id: string;
  title: string;
  description: string;
  publishedLabel: string;
  publishedAt: string | null;
  duration: string | null;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
  topic: 'diabetes' | 'thyroid' | 'general';
  topicLabel: string;
  language: string;
  badgeTone: 'primary' | 'secondary';
}

interface CacheState {
  videos: VideoEntry[];
  source: 'rss' | 'channel';
  fetchedAt: number;
}

let cache: CacheState | null = null;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function inferTopic(title: string, description: string): {
  topic: VideoEntry['topic'];
  topicLabel: string;
  badgeTone: 'primary' | 'secondary';
} {
  const text = `${title} ${description}`.toLowerCase();
  if (
    text.includes('thyroid') ||
    text.includes('tsh') ||
    text.includes('थायराइड') ||
    text.includes('थायरॉयड') ||
    text.includes('hypothyroid')
  ) {
    return { topic: 'thyroid', topicLabel: 'Thyroid', badgeTone: 'secondary' };
  }
  if (
    text.includes('diabet') ||
    text.includes('sugar') ||
    text.includes('insulin') ||
    text.includes('glycemic') ||
    text.includes('hba1c') ||
    text.includes('डायबिटीज') ||
    text.includes('शुगर') ||
    text.includes('मधुमेह')
  ) {
    return { topic: 'diabetes', topicLabel: 'Diabetes', badgeTone: 'primary' };
  }
  return { topic: 'general', topicLabel: 'Health Care', badgeTone: 'primary' };
}

function inferLanguage(title: string): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(title);
  const hasLatin = /[A-Za-z]{3,}/.test(title);
  if (hasDevanagari && hasLatin) return 'Hindi & English';
  if (hasDevanagari) return 'Hindi';
  return 'English';
}

function formatRelativeDate(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return 'Recent';
  const diffDays = Math.floor((Date.now() - parsed) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function buildVideoEntry(raw: {
  id: string;
  title: string;
  description?: string;
  publishedAt?: string | null;
  publishedLabel?: string;
  duration?: string | null;
}): VideoEntry | null {
  if (!VIDEO_ID_RE.test(raw.id)) return null;
  const title = raw.title.trim();
  if (!title) return null;

  const description = (raw.description || '').trim();
  const { topic, topicLabel, badgeTone } = inferTopic(title, description);

  return {
    id: raw.id,
    title,
    description:
      description || 'Health education video from Dr. Sudhir Kumar Yadav, MD (@drsudhirmd).',
    publishedAt: raw.publishedAt || null,
    publishedLabel:
      raw.publishedLabel || (raw.publishedAt ? formatRelativeDate(raw.publishedAt) : 'Recent'),
    duration: raw.duration || null,
    thumbnailUrl: `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${raw.id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${raw.id}?rel=0`,
    topic,
    topicLabel,
    language: inferLanguage(title),
    badgeTone,
  };
}

function parseYouTubeRss(xml: string): VideoEntry[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const results: VideoEntry[] = [];

  for (const entry of entries) {
    if (results.length >= MAX_VIDEOS) break;
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
    const pubMatch = entry.match(/<published>([^<]+)<\/published>/);
    const descMatch = entry.match(/<media:description>([\s\S]*?)<\/media:description>/);

    if (!idMatch || !titleMatch) continue;
    const rawDesc = descMatch ? decodeXmlEntities(descMatch[1]) : '';
    const trimmedDesc = rawDesc.length > 140 ? `${rawDesc.slice(0, 137).trimEnd()}...` : rawDesc;

    const item = buildVideoEntry({
      id: idMatch[1].trim(),
      title: decodeXmlEntities(titleMatch[1]),
      description: trimmedDesc,
      publishedAt: pubMatch ? pubMatch[1].trim() : null,
    });
    if (item) results.push(item);
  }

  return results;
}

function parseYouTubeChannelHtml(html: string): VideoEntry[] {
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!match) return [];

  let data: any;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const tabs: any[] = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const videosTab =
    tabs.find((t) => t?.tabRenderer?.selected) ||
    tabs.find((t) => t?.tabRenderer?.title === 'Videos') ||
    tabs.find((t) => t?.tabRenderer?.content?.richGridRenderer);
  const items: any[] = videosTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const results: VideoEntry[] = [];
  for (const item of items) {
    if (results.length >= MAX_VIDEOS) break;

    const lv = item?.richItemRenderer?.content?.lockupViewModel;
    if (lv && typeof lv.contentId === 'string') {
      const meta = lv.metadata?.lockupMetadataViewModel;
      const title = typeof meta?.title?.content === 'string' ? meta.title.content : '';
      const rows: any[] = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
      const metaTexts = rows
        .flatMap((r) => (Array.isArray(r?.metadataParts) ? r.metadataParts : []))
        .map((p) => (typeof p?.text?.content === 'string' ? p.text.content.trim() : ''))
        .filter(Boolean);
      const publishedLabel = metaTexts.find((t) => /ago|yesterday|today/i.test(t)) || 'Recent';
      const badges: any[] =
        lv.contentImage?.thumbnailViewModel?.overlays?.[0]?.thumbnailBottomOverlayViewModel
          ?.badges || [];
      const duration =
        typeof badges?.[0]?.thumbnailBadgeViewModel?.text === 'string'
          ? badges[0].thumbnailBadgeViewModel.text.trim()
          : null;

      const entry = buildVideoEntry({
        id: lv.contentId.trim(),
        title,
        publishedLabel,
        duration,
      });
      if (entry) results.push(entry);
      continue;
    }

    const vr = item?.richItemRenderer?.content?.videoRenderer;
    if (vr && typeof vr.videoId === 'string') {
      const title = Array.isArray(vr.title?.runs)
        ? vr.title.runs.map((r: any) => r?.text || '').join('')
        : '';
      const description = Array.isArray(vr.descriptionSnippet?.runs)
        ? vr.descriptionSnippet.runs.map((r: any) => r?.text || '').join('')
        : '';
      const duration =
        typeof vr.lengthText?.simpleText === 'string' ? vr.lengthText.simpleText.trim() : null;
      const publishedLabel =
        typeof vr.publishedTimeText?.simpleText === 'string'
          ? vr.publishedTimeText.simpleText.trim()
          : 'Recent';

      const entry = buildVideoEntry({
        id: vr.videoId.trim(),
        title,
        description,
        publishedLabel,
        duration,
      });
      if (entry) results.push(entry);
    }
  }

  return results;
}

async function fetchLatestVideos(): Promise<CacheState> {
  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`;
  try {
    const rssRes = await fetch(rssUrl, {
      headers: {
        'User-Agent': 'SSClinicCareApp/1.0',
        Accept: 'application/atom+xml, application/xml, text/xml',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const videos = parseYouTubeRss(xml);
      if (videos.length > 0) {
        return { videos, source: 'rss', fetchedAt: Date.now() };
      }
    }
  } catch {}

  const channelVideosUrl = `https://www.youtube.com/channel/${YOUTUBE_CHANNEL_ID}/videos`;
  const pageRes = await fetch(channelVideosUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!pageRes.ok) {
    throw new Error(`Upstream channel request failed with status ${pageRes.status}`);
  }

  const html = await pageRes.text();
  const videos = parseYouTubeChannelHtml(html);
  if (videos.length === 0) {
    throw new Error('No videos found in channel feed');
  }

  return { videos, source: 'channel', fetchedAt: Date.now() };
}

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { dbName: 'yourclinic' });
      console.log('Connected to MongoDB Atlas successfully.');
    } catch (err) {
      console.error('Failed to connect to MongoDB Atlas, falling back to local file DB:', err);
    }
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Server Authentication Endpoints
  app.post('/api/auth/signup', async (req, res) => {
    const { username, password } = req.body;
    const u = (username || '').trim();
    const p = (password || '').trim();
    if (!u || !p) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const existing = await UserModel.findOne({ username: u });
        if (existing) {
          res.status(409).json({ error: 'Username already exists. Please login.' });
          return;
        }
        await UserModel.create({
          username: u,
          password: p,
          data: { bpHistory: [], sugarHistory: [], medicines: [], appointments: [] }
        });
        res.json({ success: true, username: u });
        return;
      } catch (err) {
        console.error('Signup error:', err);
        res.status(500).json({ error: 'Signup failed.' });
        return;
      }
    }

    const db = readServerDb();
    if (db[u]) {
      res.status(409).json({ error: 'Username already exists. Please login.' });
      return;
    }
    db[u] = {
      password: p,
      data: { bpHistory: [], sugarHistory: [], medicines: [], appointments: [] }
    };
    writeServerDb(db);
    res.json({ success: true, username: u });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    const u = (username || '').trim();
    const p = (password || '').trim();
    if (!u || !p) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const user = await UserModel.findOne({ username: u });
        if (!user) {
          res.status(401).json({ error: 'Account not found. Please sign up first.' });
          return;
        }
        if (user.password !== p) {
          res.status(401).json({ error: 'Invalid username or password.' });
          return;
        }
        res.json({ success: true, username: u, data: user.data });
        return;
      } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Login failed.' });
        return;
      }
    }

    const db = readServerDb();
    const user = db[u];
    if (!user) {
      res.status(401).json({ error: 'Account not found. Please sign up first.' });
      return;
    }
    if (user.password !== p) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    res.json({ success: true, username: u, data: user.data });
  });

  app.get('/api/user/data', async (req, res) => {
    const username = String(req.query.username || '').trim();
    if (!username) {
      res.status(400).json({ error: 'Username is required.' });
      return;
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const user = await UserModel.findOne({ username });
        if (!user) {
          res.json({ bpHistory: [], sugarHistory: [], medicines: [], appointments: [] });
          return;
        }
        res.json(user.data);
        return;
      } catch {
        res.json({ bpHistory: [], sugarHistory: [], medicines: [], appointments: [] });
        return;
      }
    }

    const db = readServerDb();
    const user = db[username];
    if (!user) {
      res.json({ bpHistory: [], sugarHistory: [], medicines: [], appointments: [] });
      return;
    }
    res.json(user.data);
  });

  app.post('/api/user/data', async (req, res) => {
    const { username, data } = req.body;
    const u = (username || '').trim();
    if (!u || !data) {
      res.status(400).json({ error: 'Username and data are required.' });
      return;
    }

    if (mongoose.connection.readyState === 1) {
      try {
        let user = await UserModel.findOne({ username: u });
        if (!user) {
          user = await UserModel.create({
            username: u,
            password: 'default',
            data: { bpHistory: [], sugarHistory: [], medicines: [], appointments: [] }
          });
        }
        user.data = {
          bpHistory: data.bpHistory || user.data.bpHistory,
          sugarHistory: data.sugarHistory || user.data.sugarHistory,
          medicines: data.medicines || user.data.medicines,
          appointments: data.appointments || user.data.appointments,
        };
        await user.save();
        res.json({ success: true });
        return;
      } catch {
        res.status(500).json({ error: 'Failed to save user data.' });
        return;
      }
    }

    const db = readServerDb();
    if (!db[u]) {
      db[u] = {
        password: 'default',
        data: { bpHistory: [], sugarHistory: [], medicines: [], appointments: [] }
      };
    }
    db[u].data = {
      bpHistory: data.bpHistory || db[u].data.bpHistory,
      sugarHistory: data.sugarHistory || db[u].data.sugarHistory,
      medicines: data.medicines || db[u].data.medicines,
      appointments: data.appointments || db[u].data.appointments,
    };
    writeServerDb(db);
    res.json({ success: true });
  });

  app.get('/api/youtube-videos', async (req, res) => {
    const wantsRefresh = req.query.refresh === '1';
    const now = Date.now();
    const isFresh =
      cache &&
      now - cache.fetchedAt < (wantsRefresh ? MIN_REFRESH_INTERVAL_MS : CACHE_TTL_MS);

    if (isFresh && cache) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({
        channelId: YOUTUBE_CHANNEL_ID,
        channelHandle: '@drsudhirmd',
        channelUrl: YOUTUBE_HANDLE_URL,
        source: cache.source,
        updatedAt: new Date(cache.fetchedAt).toISOString(),
        videos: cache.videos,
      });
      return;
    }

    try {
      const next = await fetchLatestVideos();
      cache = next;
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({
        channelId: YOUTUBE_CHANNEL_ID,
        channelHandle: '@drsudhirmd',
        channelUrl: YOUTUBE_HANDLE_URL,
        source: next.source,
        updatedAt: new Date(next.fetchedAt).toISOString(),
        videos: next.videos,
      });
    } catch {
      if (cache) {
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.json({
          channelId: YOUTUBE_CHANNEL_ID,
          channelHandle: '@drsudhirmd',
          channelUrl: YOUTUBE_HANDLE_URL,
          source: cache.source,
          updatedAt: new Date(cache.fetchedAt).toISOString(),
          stale: true,
          videos: cache.videos,
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to load latest videos from @drsudhirmd right now.',
        channelId: YOUTUBE_CHANNEL_ID,
        channelHandle: '@drsudhirmd',
        channelUrl: YOUTUBE_HANDLE_URL,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SS Clinic Care server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
