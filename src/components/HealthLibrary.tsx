import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildWhatsAppUrl, CLINIC_INFO, HEALTH_VIDEOS } from '../data/clinicData';
import type { HealthVideo, VideoTopic } from '../types/clinic';
import { ClinicImage } from './ClinicImage';

const TOPIC_CHIPS: { value: VideoTopic; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'diabetes', label: 'Diabetes' },
  { value: 'thyroid', label: 'Thyroid' },
  { value: 'general', label: 'Health Care' },
];

const SAFE_YT_ID = /^[a-zA-Z0-9_-]{11}$/;

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function HealthLibrary() {
  const [videos, setVideos] = useState<HealthVideo[]>(HEALTH_VIDEOS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [liveSynced, setLiveSynced] = useState(false);
  const [syncError, setSyncError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<VideoTopic>('all');
  const [selectedVideo, setSelectedVideo] = useState<HealthVideo | null>(null);

  const loadVideos = useCallback(async (forceRefresh = false, signal?: AbortSignal) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setSyncError('');

    try {
      // 1. Try YouTube Data API v3 if VITE_YOUTUBE_API_KEY is provided (supports up to 50+ videos)
      const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;
      if (apiKey) {
        const uploadsPlaylistId = CLINIC_INFO.youtubeChannelId.replace(/^UC/, 'UU');
        const apiUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&key=${apiKey}`;
        const apiRes = await fetch(apiUrl, { signal });
        if (apiRes.ok) {
          const apiData = await apiRes.json();
          if (signal?.aborted) return;
          if (Array.isArray(apiData.items) && apiData.items.length > 0) {
            const mappedApi: HealthVideo[] = apiData.items
              .map((item: any) => {
                const snippet = item.snippet;
                const videoId = snippet?.resourceId?.videoId;
                if (!videoId || !SAFE_YT_ID.test(videoId)) return null;

                const title = snippet.title || '';
                const description = snippet.description || '';
                const text = `${title} ${description}`.toLowerCase();

                let topic: VideoTopic = 'general';
                let topicLabel = 'Health Care';
                let badgeTone: 'primary' | 'secondary' = 'primary';

                if (text.includes('thyroid') || text.includes('tsh')) {
                  topic = 'thyroid';
                  topicLabel = 'Thyroid';
                  badgeTone = 'secondary';
                } else if (text.includes('diabet') || text.includes('sugar') || text.includes('insulin')) {
                  topic = 'diabetes';
                  topicLabel = 'Diabetes';
                  badgeTone = 'primary';
                }

                return {
                  id: videoId,
                  title,
                  description: description || 'Health guide from Dr. Sudhir Kumar Yadav, MD.',
                  topic,
                  topicLabel,
                  duration: null,
                  language: 'Hindi & English',
                  publishedLabel: 'Recent',
                  thumbnailUrl:
                    snippet.thumbnails?.high?.url ||
                    snippet.thumbnails?.medium?.url ||
                    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                  thumbnailAlt: `${title} — ${CLINIC_INFO.doctorShort}`,
                  watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
                  embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
                  badgeTone,
                };
              })
              .filter((v): v is HealthVideo => v !== null);

            if (mappedApi.length > 0) {
              setVideos(mappedApi);
              setLiveSynced(true);
              if (forceRefresh) {
                setSyncError('Successfully loaded 50+ videos via YouTube API!');
              }
              return;
            }
          }
        }
      }

      // 2. Fallback: fetch from YouTube RSS feed (latest 15 videos)
      const rssProxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${CLINIC_INFO.youtubeChannelId}`
      )}`;
      const rssRes = await fetch(rssProxyUrl, { signal });
      if (rssRes.ok) {
        const rssData = await rssRes.json();
        if (signal?.aborted) return;
        if (Array.isArray(rssData.items) && rssData.items.length > 0) {
          const mappedRss: HealthVideo[] = rssData.items
            .map((item: any) => {
              let videoId = '';
              const guid = item.guid || item.link || '';
              const matchId = guid.match(/([a-zA-Z0-9_-]{11})$/);
              if (matchId) {
                videoId = matchId[1];
              } else {
                const urlMatch = item.link?.match(/v=([a-zA-Z0-9_-]{11})/);
                if (urlMatch) videoId = urlMatch[1];
              }

              const title = item.title || '';
              const description = (item.description || '').replace(/<[^>]*>/g, '').trim();
              const text = `${title} ${description}`.toLowerCase();

              let topic: VideoTopic = 'general';
              let topicLabel = 'Health Care';
              let badgeTone: 'primary' | 'secondary' = 'primary';

              if (text.includes('thyroid') || text.includes('tsh')) {
                topic = 'thyroid';
                topicLabel = 'Thyroid';
                badgeTone = 'secondary';
              } else if (text.includes('diabet') || text.includes('sugar') || text.includes('insulin')) {
                topic = 'diabetes';
                topicLabel = 'Diabetes';
                badgeTone = 'primary';
              }

              return {
                id: videoId || '',
                title,
                description: description || 'Health guide from Dr. Sudhir Kumar Yadav, MD.',
                topic,
                topicLabel,
                duration: null,
                language: 'Hindi & English',
                publishedLabel: 'Recent',
                thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                thumbnailAlt: `${title} — ${CLINIC_INFO.doctorShort}`,
                watchUrl: item.link || `https://www.youtube.com/watch?v=${videoId}`,
                embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
                badgeTone,
              };
            })
            .filter((v: HealthVideo) => SAFE_YT_ID.test(v.id));

          if (mappedRss.length > 0) {
            setVideos(mappedRss);
            setLiveSynced(true);
            if (forceRefresh) {
              setSyncError('Successfully synced latest videos from YouTube!');
            }
            return;
          }
        }
      }

      // 3. Final fallback to local curated videos
      setVideos(HEALTH_VIDEOS);
      setLiveSynced(false);
      if (forceRefresh) {
        setSyncError('Using curated guides (offline/cached).');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setVideos(HEALTH_VIDEOS);
      setLiveSynced(false);
      setSyncError('');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadVideos(false, controller.signal);
    return () => controller.abort();
  }, [loadVideos]);

  useEffect(() => {
    if (!selectedVideo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedVideo(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedVideo]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((video) => {
      const matchesTopic = activeTopic === 'all' || video.topic === activeTopic;
      const matchesQuery =
        !q ||
        video.title.toLowerCase().includes(q) ||
        video.description.toLowerCase().includes(q) ||
        video.topicLabel.toLowerCase().includes(q) ||
        video.language.toLowerCase().includes(q);
      return matchesTopic && matchesQuery;
    });
  }, [activeTopic, searchQuery, videos]);

  const visibleChips = useMemo(() => {
    return TOPIC_CHIPS.filter(
      (chip) =>
        chip.value === 'all' ||
        videos.some((video) => video.topic === chip.value) ||
        activeTopic === chip.value,
    );
  }, [activeTopic, videos]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* YouTube Channel Sync Banner */}
      <article className="bg-surface-container-lowest rounded-xl p-gutter-md lg:p-gutter-lg border border-outline-variant/40 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="w-11 h-11 rounded-md bg-error-container text-on-error-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              smart_display
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-title text-title-md text-on-surface truncate">
              Dr. Sudhir MD on YouTube
            </p>
            <p className="font-body text-label-sm text-on-surface-variant truncate">
              {CLINIC_INFO.youtubeHandle} •{' '}
              {loading
                ? 'Checking latest uploads...'
                : liveSynced
                  ? `Showing all ${videos.length} videos from YouTube channel`
                  : 'Curated official guides (Offline / Local)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => void loadVideos(true)}
            disabled={loading || refreshing}
            aria-label="Refresh YouTube videos"
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 rounded-md bg-surface-container-low text-primary hover:bg-surface-container font-label text-label-sm transition-colors duration-state-change disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
          </button>

          <a
            href={CLINIC_INFO.youtubeSubscribeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-gutter-md rounded-md bg-error text-on-error font-label text-label-sm hover:opacity-95 transition-opacity duration-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              play_arrow
            </span>
            <span>Subscribe</span>
          </a>
        </div>
      </article>

      {syncError && (
        <p role="status" className="font-body text-label-sm text-on-surface-variant">
          {syncError}
        </p>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center gap-gutter-md">
        <label className="flex-1 flex flex-col gap-gutter-xs">
          <span className="sr-only">Search health videos</span>
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-on-surface-variant text-[20px] absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search diabetes, dengue, thyroid..."
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>
        </label>

        {/* Topic Filter Chips */}
        <div
          className="flex flex-wrap items-center gap-gutter-sm shrink-0"
          role="group"
          aria-label="Filter videos by topic"
        >
          {visibleChips.map((chip) => {
            const active = activeTopic === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTopic(chip.value)}
                className={`min-h-[40px] px-gutter-md rounded-full font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <section
          aria-label="Loading latest videos"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg"
        >
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="bg-surface-container-lowest rounded-xl overflow-hidden border border-outline-variant/40 animate-pulse"
            >
              <div className="w-full h-44 bg-surface-container" />
              <div className="p-gutter-lg flex flex-col gap-3">
                <div className="h-4 w-24 rounded bg-surface-container" />
                <div className="h-5 w-full rounded bg-surface-container" />
                <div className="h-4 w-3/4 rounded bg-surface-container" />
                <div className="h-12 w-full rounded-md bg-surface-container mt-1" />
              </div>
            </div>
          ))}
        </section>
      ) : filteredVideos.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-xl p-gutter-xl border border-outline-variant/40 text-center flex flex-col items-center gap-gutter-md">
          <span className="material-symbols-outlined text-outline text-[36px]" aria-hidden="true">
            search_off
          </span>
          <div>
            <p className="font-headline text-title-lg text-on-surface">No guides found</p>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Try another keyword or clear the active topic filter.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveTopic('all');
            }}
            className="min-h-[44px] px-gutter-lg rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors duration-state-change"
          >
            Show All Guides
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {filteredVideos.map((video) => (
            <div
              key={video.id}
              onClick={() => setSelectedVideo(video)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedVideo(video);
                }
              }}
              className="h-full bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm border border-outline-variant/40 flex flex-col cursor-pointer hover:border-primary transition-colors duration-state-change group text-left"
            >
              <div className="relative block w-full text-left overflow-hidden">
                <ClinicImage
                  src={video.thumbnailUrl}
                  alt={video.thumbnailAlt}
                  fallbackIcon="play_lesson"
                  fallbackLabel={video.topicLabel}
                  className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {video.duration && (
                  <span className="absolute bottom-2 right-2 px-gutter-sm py-gutter-xs rounded-sm bg-inverse-surface text-inverse-on-surface font-mono text-label-sm tabular-nums">
                    {video.duration}
                  </span>
                )}
              </div>

              <div className="p-gutter-lg flex flex-col flex-1 justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span
                      className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                        video.badgeTone === 'secondary'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container text-primary'
                      }`}
                    >
                      {video.topicLabel}
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant whitespace-nowrap truncate">
                      {video.publishedLabel ? `${video.publishedLabel} • ` : ''}
                      {video.language}
                    </span>
                  </div>
                  <h2 className="font-headline text-title-lg text-on-surface text-balance line-clamp-2 group-hover:text-primary transition-colors">
                    {video.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty line-clamp-2">
                    {video.description}
                  </p>
                </div>

                <div
                  className="mt-2 inline-flex items-center justify-center gap-gutter-xs min-h-[48px] px-gutter-md rounded-md bg-secondary text-on-secondary font-label text-label-lg group-hover:opacity-95 transition-opacity"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    play_circle
                  </span>
                  <span>Watch Video</span>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Embedded YouTube Player Modal */}
      {selectedVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          onClick={() => setSelectedVideo(null)}
          className="fixed inset-0 z-50 bg-inverse-surface/75 flex items-center justify-center p-page-margin"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[600px] max-h-[92vh] overflow-y-auto bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <p className="font-label text-label-sm text-secondary tabular-nums">
                {selectedVideo.duration ? `${selectedVideo.duration} • ` : ''}
                {selectedVideo.topicLabel}
                {selectedVideo.publishedLabel ? ` • ${selectedVideo.publishedLabel}` : ''}
              </p>
              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                aria-label="Close video"
                className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface inline-flex items-center justify-center hover:bg-surface-container transition-colors duration-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {selectedVideo.embedUrl && isSafeHttpsUrl(selectedVideo.embedUrl) ? (
              <div className="w-full aspect-video rounded-lg overflow-hidden bg-inverse-surface">
                <iframe
                  src={selectedVideo.embedUrl}
                  title={selectedVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-primary flex flex-col items-center justify-center gap-gutter-sm text-on-primary">
                <ClinicImage
                  src={selectedVideo.thumbnailUrl}
                  alt={selectedVideo.thumbnailAlt}
                  fallbackIcon="play_lesson"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              </div>
            )}

            <h3 id="video-modal-title" className="font-headline text-title-lg text-on-surface text-balance">
              {selectedVideo.title}
            </h3>

            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {selectedVideo.description}
            </p>

            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              {selectedVideo.watchUrl && isSafeHttpsUrl(selectedVideo.watchUrl) && (
                <a
                  href={selectedVideo.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-md rounded-md bg-error text-on-error font-label text-label-md hover:opacity-95 transition-opacity duration-state-change whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    open_in_new
                  </span>
                  <span>Watch on YouTube Data API</span>
                </a>
              )}
              <a
                href={buildWhatsAppUrl(
                  `Namaste SS Clinic, I have a question after watching Dr. Sudhir Yadav's video: "${selectedVideo.title}".`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-md rounded-md bg-surface-container-low text-whatsapp border border-whatsapp/30 font-label text-label-md hover:bg-whatsapp-container/40 transition-colors duration-state-change whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chat
                </span>
                <span>Ask on WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => setSelectedVideo(null)}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Done Watching
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
