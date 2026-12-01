/**
 * Sidebar & Persistent Music Player Controller
 * Features: race-free song loading, in-memory metadata/LRC cache, multi-timestamp LRC parser,
 * diffed lyric highlighting, audio stream fallback, fullscreen blurred-cover lyrics overlay,
 * clean mobile drawer state & full ARIA sync.
 */
(function () {
  const originalPlaylist = [
    { id: 1372721552, name: '又是一天', artist: 'Shanghai Qiutian' },
    { id: 1811964999, name: '我等你们在崇明海边', artist: 'Shanghai Qiutian' },
    { id: 1811964998, name: 'Always a Place', artist: 'Shanghai Qiutian' },
    { id: 2086033930, name: '妳是我見過紫砂最多次的女生', artist: 'snovv' },
    { id: 384668, name: '性的地狱', artist: '透明杂志' },
    { id: 2147126863, name: '泡泡', artist: 'VOOID' }
  ];

  const DEFAULT_COVER_SVG =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect width="120" height="120" fill="#151925"/>' +
        '<circle cx="60" cy="60" r="46" fill="none" stroke="#4a9eda" stroke-opacity="0.32" stroke-width="2"/>' +
        '<circle cx="60" cy="60" r="14" fill="#4a9eda" fill-opacity="0.22"/>' +
        '<path d="M56 44v26.5a7.5 7.5 0 1 1-4-6.6V40l22-5v24.5a7.5 7.5 0 1 1-4-6.6V41.5L56 44z" fill="#79c0ff"/>' +
      '</svg>'
    );

  let playlist = [...originalPlaylist];
  let currentIndex = 0;
  let playMode = 0; // 0: Loop All, 1: Loop One, 2: Random

  const sidebar = document.getElementById('main-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const mobileBtn = document.getElementById('mobile-hamburger-btn');
  const mobileOverlay = document.getElementById('sidebar-mobile-overlay');
  let isPinned = false;

  // Sidebar player DOM
  const coverFull = document.getElementById('ap-cover');
  const coverSmall = document.getElementById('ap-cover-small');
  const titleEl = document.getElementById('ap-title');
  const eqEl = document.getElementById('ap-eq');
  const artistEl = document.getElementById('ap-artist');
  const progressWrap = document.getElementById('ap-progress-wrap');
  const progressBar = document.getElementById('ap-progress');
  const progressWrapSmall = document.getElementById('ap-progress-wrap-small');
  const progressSmall = document.getElementById('ap-progress-small');
  const timeCurrentEl = document.getElementById('ap-time-current');
  const timeDurationEl = document.getElementById('ap-time-duration');

  const btnPlay = document.getElementById('ap-play-btn');
  const btnPlaySmall = document.getElementById('ap-play-btn-small');
  const btnPrev = document.getElementById('ap-prev-btn');
  const btnNext = document.getElementById('ap-next-btn');
  const btnRewind = document.getElementById('ap-rewind-btn');
  const btnForward = document.getElementById('ap-forward-btn');
  const btnMode = document.getElementById('ap-mode-btn');
  const btnLyrics = document.getElementById('ap-lyrics-btn');
  const btnPlaylist = document.getElementById('ap-playlist-btn');
  const btnExpandLyrics = document.getElementById('ap-lyrics-expand-btn');

  const lyricsList = document.getElementById('ap-lyrics-list');
  const lyricsBox = document.getElementById('ap-lyrics-box');
  const playlistBox = document.getElementById('ap-playlist-box');
  const playlistList = document.getElementById('ap-playlist-list');
  const audio = document.getElementById('ap-audio');

  // Fullscreen lyrics player DOM
  const fsOverlay = document.getElementById('fs-player-overlay');
  const fsBgCover = document.getElementById('fs-bg-cover');
  const fsCover = document.getElementById('fs-cover');
  const fsTitleEl = document.getElementById('fs-title');
  const fsArtistEl = document.getElementById('fs-artist');
  const fsEqEl = document.getElementById('fs-eq');
  const fsLyricsBox = document.getElementById('fs-lyrics-box');
  const fsLyricsList = document.getElementById('fs-lyrics-list');
  const fsPlaylistPopover = document.getElementById('fs-playlist-popover');
  const fsPlaylistList = document.getElementById('fs-playlist-list');
  const fsProgressWrap = document.getElementById('fs-progress-wrap');
  const fsProgressBar = document.getElementById('fs-progress');
  const fsTimeCurrentEl = document.getElementById('fs-time-current');
  const fsTimeDurationEl = document.getElementById('fs-time-duration');

  const btnFsClose = document.getElementById('fs-close-btn');
  const btnFsCollapse = document.getElementById('fs-collapse-btn');
  const btnFsMode = document.getElementById('fs-mode-btn');
  const btnFsPrev = document.getElementById('fs-prev-btn');
  const btnFsRewind = document.getElementById('fs-rewind-btn');
  const btnFsPlay = document.getElementById('fs-play-btn');
  const btnFsForward = document.getElementById('fs-forward-btn');
  const btnFsNext = document.getElementById('fs-next-btn');
  const btnFsPlaylist = document.getElementById('fs-playlist-btn');

  let parsedLyrics = [];
  let lyricLineEls = [];
  let fsLyricLineEls = [];
  let lastActiveLyricIndex = -1;
  let isUserScrolling = false;
  let scrollTimeout = null;
  let isFsUserScrolling = false;
  let fsScrollTimeout = null;
  let isPlaying = false;
  let isFullscreenOpen = false;
  let isSeekingFs = false;

  // Request deduplication & cache
  const API_BASE = 'https://netease-cloud-music-api-theta-three.vercel.app';
  const songCache = new Map();
  let loadToken = 0;
  let activeController = null;
  let fallbackAttemptedForId = null;

  function safeStorageGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeStorageSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function bindCoverFallback(imgEl) {
    if (!imgEl) return;
    imgEl.addEventListener('error', () => {
      if (imgEl.src !== DEFAULT_COVER_SVG) imgEl.src = DEFAULT_COVER_SVG;
    });
  }

  function setCover(smallUrl, largeUrl) {
    const smallSrc = smallUrl || DEFAULT_COVER_SVG;
    const largeSrc = largeUrl || smallSrc;
    if (coverFull) coverFull.src = smallSrc;
    if (coverSmall) coverSmall.src = smallSrc;
    if (fsCover) fsCover.src = largeSrc;
    if (fsBgCover) fsBgCover.src = largeSrc;
  }

  bindCoverFallback(coverFull);
  bindCoverFallback(coverSmall);
  bindCoverFallback(fsCover);
  bindCoverFallback(fsBgCover);
  setCover(DEFAULT_COVER_SVG, DEFAULT_COVER_SVG);

  // --- Sidebar Hover, Pin & Mobile Drawer ---
  function setSidebarState(expand) {
    if (!sidebar) return;
    sidebar.classList.toggle('expanded', expand);
    sidebar.classList.toggle('collapsed', !expand);
  }

  function initSidebarState() {
    if (!sidebar) return;
    isPinned = safeStorageGet('sidebar-pinned') === 'true';
    sidebar.classList.toggle('pinned', isPinned);
    setSidebarState(isPinned);
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', isPinned ? 'true' : 'false');
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      isPinned = !isPinned;
      safeStorageSet('sidebar-pinned', isPinned ? 'true' : 'false');
      sidebar.classList.toggle('pinned', isPinned);
      toggleBtn.setAttribute('aria-pressed', isPinned ? 'true' : 'false');
      if (isPinned) setSidebarState(true);
    });
  }

  if (sidebar) {
    sidebar.addEventListener('mouseenter', () => {
      if (!isPinned) setSidebarState(true);
    });
    sidebar.addEventListener('mouseleave', () => {
      if (!isPinned) setSidebarState(false);
    });
  }

  function setMobileDrawer(open) {
    if (!sidebar || !mobileOverlay || !mobileBtn) return;
    sidebar.classList.toggle('mobile-open', open);
    mobileOverlay.classList.toggle('active', open);
    mobileBtn.classList.toggle('is-hidden', open);
    mobileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (mobileBtn && mobileOverlay && sidebar) {
    mobileBtn.addEventListener('click', () => setMobileDrawer(true));
    mobileOverlay.addEventListener('click', () => setMobileDrawer(false));

    sidebar.querySelectorAll('.sidebar-nav a').forEach((link) => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 820) setMobileDrawer(false);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && sidebar.classList.contains('mobile-open')) {
        setMobileDrawer(false);
      }
    });
  }

  // --- Fullscreen Player Open / Close ---
  function centerActiveLyric(container, el, smooth) {
    if (!container || !el) return;
    const offset = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, offset), behavior: smooth ? 'smooth' : 'auto' });
  }

  function setFsPlaylistOpen(open) {
    if (!fsPlaylistPopover || !btnFsPlaylist) return;
    fsPlaylistPopover.classList.toggle('hidden', !open);
    btnFsPlaylist.classList.toggle('is-active', open);
    btnFsPlaylist.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function openFullscreenPlayer() {
    if (!fsOverlay) return;
    isFullscreenOpen = true;
    isFsUserScrolling = false;
    setFsPlaylistOpen(false);
    fsOverlay.classList.add('is-open');
    fsOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('fs-player-active');
    if (window.innerWidth <= 820 && sidebar && sidebar.classList.contains('mobile-open')) {
      setMobileDrawer(false);
    }
    requestAnimationFrame(() => {
      const idx = Math.max(0, lastActiveLyricIndex);
      if (fsLyricLineEls[idx]) {
        centerActiveLyric(fsLyricsBox, fsLyricLineEls[idx], false);
      }
    });
  }

  function closeFullscreenPlayer() {
    if (!fsOverlay || !isFullscreenOpen) return;
    isFullscreenOpen = false;
    setFsPlaylistOpen(false);
    fsOverlay.classList.remove('is-open');
    fsOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('fs-player-active');
  }

  // --- Lyrics Scroll Handling ---
  function handleUserScroll() {
    isUserScrolling = true;
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      isUserScrolling = false;
    }, 3000);
  }

  function handleFsUserScroll() {
    isFsUserScrolling = true;
    clearTimeout(fsScrollTimeout);
    fsScrollTimeout = setTimeout(() => {
      isFsUserScrolling = false;
    }, 3500);
  }

  if (lyricsBox) {
    lyricsBox.addEventListener('wheel', handleUserScroll, { passive: true });
    lyricsBox.addEventListener('touchmove', handleUserScroll, { passive: true });
  }
  if (fsLyricsBox) {
    fsLyricsBox.addEventListener('wheel', handleFsUserScroll, { passive: true });
    fsLyricsBox.addEventListener('touchmove', handleFsUserScroll, { passive: true });
  }

  // --- API Fetching with In-Memory Cache ---
  async function fetchSongPayload(id, signal) {
    if (songCache.has(id)) {
      return songCache.get(id);
    }

    const [detailRes, urlRes, lrcRes] = await Promise.allSettled([
      fetch(`${API_BASE}/song/detail?ids=${id}`, { signal }),
      fetch(`${API_BASE}/song/url?id=${id}`, { signal }),
      fetch(`${API_BASE}/lyric?id=${id}`, { signal })
    ]);

    const payload = {
      name: null,
      artist: null,
      coverUrl: null,
      coverLargeUrl: null,
      audioUrl: null,
      lyricText: null
    };

    if (detailRes.status === 'fulfilled' && detailRes.value.ok) {
      const detailData = await detailRes.value.json().catch(() => null);
      if (detailData && detailData.songs && detailData.songs.length > 0) {
        const song = detailData.songs[0];
        payload.name = song.name || null;
        if (Array.isArray(song.ar) && song.ar.length > 0) {
          payload.artist = song.ar.map((a) => a.name).join(', ');
        }
        if (song.al && song.al.picUrl) {
          const cleanPic = song.al.picUrl.replace(/^http:\/\//i, 'https://');
          payload.coverUrl = cleanPic + '?param=120y120';
          payload.coverLargeUrl = cleanPic + '?param=500y500';
        }
      }
    }

    if (urlRes.status === 'fulfilled' && urlRes.value.ok) {
      const urlData = await urlRes.value.json().catch(() => null);
      if (urlData && urlData.data && urlData.data.length > 0 && urlData.data[0].url) {
        payload.audioUrl = urlData.data[0].url.replace(/^http:\/\//i, 'https://');
      }
    }

    if (lrcRes.status === 'fulfilled' && lrcRes.value.ok) {
      const lrcData = await lrcRes.value.json().catch(() => null);
      if (lrcData && lrcData.lrc && lrcData.lrc.lyric) {
        payload.lyricText = lrcData.lrc.lyric;
      }
    }

    if (payload.name || payload.audioUrl || payload.lyricText) {
      songCache.set(id, payload);
    }
    return payload;
  }

  function getDirectStreamUrl(id) {
    return `https://music.163.com/song/media/outer/url?id=${id}.mp3`;
  }

  function preloadNextSong() {
    const nextIndex = (currentIndex + 1) % playlist.length;
    const nextId = playlist[nextIndex].id;
    if (songCache.has(nextId)) return;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    fetchSongPayload(nextId, ctrl.signal)
      .catch(() => {})
      .finally(() => clearTimeout(timer));
  }

  function syncTrackMetaUI(name, artist) {
    if (titleEl) titleEl.textContent = name;
    if (artistEl) artistEl.textContent = artist;
    if (fsTitleEl) fsTitleEl.textContent = name;
    if (fsArtistEl) fsArtistEl.textContent = artist;
  }

  function syncProgressUI(pct, currentStr, durationStr) {
    const widthStr = pct.toFixed(2) + '%';
    const ariaVal = String(Math.round(pct));
    if (progressBar) progressBar.style.width = widthStr;
    if (progressSmall) progressSmall.style.width = widthStr;
    if (fsProgressBar) fsProgressBar.style.width = widthStr;
    if (progressWrap) progressWrap.setAttribute('aria-valuenow', ariaVal);
    if (fsProgressWrap) fsProgressWrap.setAttribute('aria-valuenow', ariaVal);
    if (currentStr !== undefined) {
      if (timeCurrentEl) timeCurrentEl.textContent = currentStr;
      if (fsTimeCurrentEl) fsTimeCurrentEl.textContent = currentStr;
    }
    if (durationStr !== undefined) {
      if (timeDurationEl) timeDurationEl.textContent = durationStr;
      if (fsTimeDurationEl) fsTimeDurationEl.textContent = durationStr;
    }
  }

  async function loadSong(index, autoPlay) {
    if (!audio) return;
    if (index >= playlist.length) index = 0;
    if (index < 0) index = playlist.length - 1;

    const myToken = ++loadToken;
    if (activeController) {
      activeController.abort();
    }
    activeController = new AbortController();
    const timeoutId = setTimeout(() => activeController.abort(), 6000);

    currentIndex = index;
    const songData = playlist[index];
    const id = songData.id;
    fallbackAttemptedForId = null;

    // Instant optimistic UI update
    syncTrackMetaUI(songData.name, songData.artist);
    syncProgressUI(0, '00:00', '--:--');

    parsedLyrics = [];
    lyricLineEls = [];
    fsLyricLineEls = [];
    lastActiveLyricIndex = -1;
    if (lyricsList) lyricsList.innerHTML = '<li class="lyric-line active">歌词加载中...</li>';
    if (fsLyricsList) fsLyricsList.innerHTML = '<li class="fs-lyric-line active">歌词加载中...</li>';
    if (lyricsBox) lyricsBox.scrollTo(0, 0);
    if (fsLyricsBox) fsLyricsBox.scrollTo(0, 0);
    renderPlaylist();

    let payload = null;
    try {
      payload = await fetchSongPayload(id, activeController.signal);
    } catch (_) {
      // Fall back silently to local metadata & direct stream
    } finally {
      clearTimeout(timeoutId);
    }

    if (myToken !== loadToken) return;

    if (payload) {
      syncTrackMetaUI(payload.name || songData.name, payload.artist || songData.artist);
      setCover(payload.coverUrl || DEFAULT_COVER_SVG, payload.coverLargeUrl || payload.coverUrl || DEFAULT_COVER_SVG);
      if (payload.lyricText) {
        parseLyrics(payload.lyricText);
      } else {
        setStaticLyric('纯音乐或暂无歌词');
      }
    } else {
      setCover(DEFAULT_COVER_SVG, DEFAULT_COVER_SVG);
      setStaticLyric('纯音乐或暂无歌词');
    }

    const audioUrl = (payload && payload.audioUrl) || getDirectStreamUrl(id);
    audio.src = audioUrl;

    if (autoPlay) {
      try {
        await audio.play();
      } catch (_) {
        isPlaying = false;
        updatePlayIcon();
      }
    }

    preloadNextSong();
  }

  function setStaticLyric(message) {
    parsedLyrics = [{ time: 0, text: message }];
    renderLyrics();
  }

  // --- Multi-Timestamp LRC Parser ---
  function parseLyrics(lrcString) {
    const lines = lrcString.split(/\r?\n/);
    const result = [];
    const timeTagGlobal = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const text = raw.replace(timeTagGlobal, '').trim();
      if (!text) continue;

      timeTagGlobal.lastIndex = 0;
      let match;
      while ((match = timeTagGlobal.exec(raw)) !== null) {
        const min = parseInt(match[1], 10);
        const sec = parseInt(match[2], 10);
        const fracRaw = match[3] || '0';
        const frac = parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
        result.push({ time: min * 60 + sec + frac, text });
      }
    }

    result.sort((a, b) => a.time - b.time);
    parsedLyrics = result.length > 0 ? result : [{ time: 0, text: '纯音乐，请欣赏' }];
    renderLyrics();
  }

  function seekToLyricTime(time) {
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = Math.min(time, audio.duration);
    }
    if (!isPlaying) {
      audio.play().catch(() => {});
    }
  }

  function renderLyricsToTarget(listEl, className, storeEls) {
    if (!listEl) return;
    listEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    parsedLyrics.forEach((line, idx) => {
      const li = document.createElement('li');
      li.className = idx === 0 ? `${className} active` : className;
      li.textContent = line.text;
      li.addEventListener('click', () => seekToLyricTime(line.time));
      storeEls.push(li);
      frag.appendChild(li);
    });
    listEl.appendChild(frag);
  }

  function renderLyrics() {
    lyricLineEls = [];
    fsLyricLineEls = [];
    lastActiveLyricIndex = -1;
    renderLyricsToTarget(lyricsList, 'lyric-line', lyricLineEls);
    renderLyricsToTarget(fsLyricsList, 'fs-lyric-line', fsLyricLineEls);
    lastActiveLyricIndex = 0;
  }

  function updateLyrics() {
    if (!parsedLyrics.length || !audio || (!lyricLineEls.length && !fsLyricLineEls.length)) return;
    const currentTime = audio.currentTime;
    let activeIndex = 0;

    for (let i = 0; i < parsedLyrics.length; i++) {
      if (currentTime >= parsedLyrics[i].time) {
        activeIndex = i;
      } else {
        break;
      }
    }

    if (activeIndex === lastActiveLyricIndex) return;

    if (lastActiveLyricIndex >= 0) {
      if (lyricLineEls[lastActiveLyricIndex]) lyricLineEls[lastActiveLyricIndex].classList.remove('active');
      if (fsLyricLineEls[lastActiveLyricIndex]) fsLyricLineEls[lastActiveLyricIndex].classList.remove('active');
    }

    const activeEl = lyricLineEls[activeIndex];
    if (activeEl) {
      activeEl.classList.add('active');
      if (!isUserScrolling) {
        centerActiveLyric(lyricsBox, activeEl, true);
      }
    }

    const activeFsEl = fsLyricLineEls[activeIndex];
    if (activeFsEl) {
      activeFsEl.classList.add('active');
      if (isFullscreenOpen && !isFsUserScrolling) {
        centerActiveLyric(fsLyricsBox, activeFsEl, true);
      }
    }

    lastActiveLyricIndex = activeIndex;
  }

  // --- Playlist Rendering (Sidebar + Fullscreen) ---
  function renderPlaylistToTarget(listEl, className) {
    if (!listEl) return;
    listEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    playlist.forEach((song, i) => {
      const li = document.createElement('li');
      li.className = className + (i === currentIndex ? ' active' : '');
      li.textContent = `${i + 1}. ${song.name} - ${song.artist}`;
      li.addEventListener('click', () => {
        loadSong(i, true);
      });
      frag.appendChild(li);
    });
    listEl.appendChild(frag);
  }

  function renderPlaylist() {
    renderPlaylistToTarget(playlistList, 'playlist-item');
    renderPlaylistToTarget(fsPlaylistList, 'fs-playlist-item');
  }

  function showLyrics() {
    if (lyricsBox) lyricsBox.classList.remove('hidden');
    if (playlistBox) playlistBox.classList.add('hidden');
    if (btnExpandLyrics) btnExpandLyrics.classList.remove('hidden');
    if (btnLyrics) {
      btnLyrics.classList.add('is-active');
      btnLyrics.setAttribute('aria-pressed', 'true');
    }
    if (btnPlaylist) {
      btnPlaylist.classList.remove('is-active');
      btnPlaylist.setAttribute('aria-pressed', 'false');
    }
  }

  function showPlaylist() {
    if (lyricsBox) lyricsBox.classList.add('hidden');
    if (playlistBox) playlistBox.classList.remove('hidden');
    if (btnExpandLyrics) btnExpandLyrics.classList.add('hidden');
    if (btnPlaylist) {
      btnPlaylist.classList.add('is-active');
      btnPlaylist.setAttribute('aria-pressed', 'true');
    }
    if (btnLyrics) {
      btnLyrics.classList.remove('is-active');
      btnLyrics.setAttribute('aria-pressed', 'false');
    }
  }

  // --- Playback Controls ---
  function togglePlay() {
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else if (!audio.getAttribute('src')) {
      loadSong(currentIndex, true);
    } else {
      audio.play().catch(() => {});
    }
  }

  function nextSong() {
    const nextIdx = (currentIndex + 1) % playlist.length;
    loadSong(nextIdx, true);
  }

  function prevSong() {
    const prevIdx = (currentIndex - 1 + playlist.length) % playlist.length;
    loadSong(prevIdx, true);
  }

  function rewindTen() {
    if (audio) audio.currentTime = Math.max(0, audio.currentTime - 10);
  }

  function forwardTen() {
    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
    }
  }

  function updatePlayIcon() {
    const pauseIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
    const playIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    const icon = isPlaying ? pauseIcon : playIcon;
    const label = isPlaying ? '暂停播放' : '开始播放';

    [btnPlay, btnPlaySmall, btnFsPlay].forEach((btn) => {
      if (btn) {
        btn.innerHTML = icon;
        btn.setAttribute('aria-label', label);
      }
    });
    if (coverFull) coverFull.classList.toggle('playing', isPlaying);
    if (coverSmall) coverSmall.classList.toggle('playing', isPlaying);
    if (eqEl) eqEl.classList.toggle('playing', isPlaying);
    if (fsEqEl) fsEqEl.classList.toggle('playing', isPlaying);
  }

  function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function toggleMode() {
    const currentSongId = playlist[currentIndex].id;
    playMode = (playMode + 1) % 3;

    playlist = playMode === 2 ? shuffleArray(originalPlaylist) : [...originalPlaylist];
    currentIndex = Math.max(0, playlist.findIndex((s) => s.id === currentSongId));
    renderPlaylist();

    const modeLabels = ['播放模式：列表循环', '播放模式：单曲循环', '播放模式：随机播放'];
    const modeIcons = [
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path><text x="12" y="15" font-size="8" text-anchor="middle" fill="currentColor" stroke="none">1</text></svg>',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>'
    ];
    [btnMode, btnFsMode].forEach((btn) => {
      if (btn) {
        btn.innerHTML = modeIcons[playMode];
        btn.setAttribute('title', modeLabels[playMode]);
        btn.setAttribute('aria-label', modeLabels[playMode]);
      }
    });
  }

  if (audio) {
    audio.addEventListener('play', () => {
      isPlaying = true;
      updatePlayIcon();
    });

    audio.addEventListener('pause', () => {
      isPlaying = false;
      updatePlayIcon();
    });

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration)) {
        const durStr = formatTime(audio.duration);
        if (timeDurationEl) timeDurationEl.textContent = durStr;
        if (fsTimeDurationEl) fsTimeDurationEl.textContent = durStr;
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (isSeekingFs || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const pct = Math.min(100, Math.max(0, (audio.currentTime / audio.duration) * 100));
      const curStr = formatTime(audio.currentTime);
      const durStr = formatTime(audio.duration);
      syncProgressUI(pct, curStr, durStr);
      updateLyrics();
    });

    audio.addEventListener('ended', () => {
      if (playMode === 1) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        nextSong();
      }
    });

    audio.addEventListener('error', () => {
      const song = playlist[currentIndex];
      if (!song) return;
      const fallbackUrl = getDirectStreamUrl(song.id);
      if (fallbackAttemptedForId !== song.id && audio.src !== fallbackUrl) {
        fallbackAttemptedForId = song.id;
        audio.src = fallbackUrl;
        if (isPlaying) audio.play().catch(() => {});
      } else {
        isPlaying = false;
        updatePlayIcon();
        setStaticLyric('音频源暂不可用，可点击切歌');
      }
    });
  }

  function seekAudioFromClientX(el, clientX) {
    if (!audio || !el || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = percent * audio.duration;
    syncProgressUI(percent * 100, formatTime(audio.currentTime));
  }

  function seekAudio(e) {
    seekAudioFromClientX(this, e.clientX);
  }

  if (progressWrap) progressWrap.addEventListener('click', seekAudio);
  if (progressWrapSmall) progressWrapSmall.addEventListener('click', seekAudio);

  // Fullscreen progress bar supports both click and drag scrubbing
  if (fsProgressWrap) {
    fsProgressWrap.addEventListener('pointerdown', (e) => {
      isSeekingFs = true;
      fsProgressWrap.setPointerCapture(e.pointerId);
      seekAudioFromClientX(fsProgressWrap, e.clientX);
    });
    fsProgressWrap.addEventListener('pointermove', (e) => {
      if (!isSeekingFs) return;
      seekAudioFromClientX(fsProgressWrap, e.clientX);
    });
    const endFsSeek = (e) => {
      if (!isSeekingFs) return;
      isSeekingFs = false;
      seekAudioFromClientX(fsProgressWrap, e.clientX);
    };
    fsProgressWrap.addEventListener('pointerup', endFsSeek);
    fsProgressWrap.addEventListener('pointercancel', endFsSeek);
    fsProgressWrap.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        rewindTen();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        forwardTen();
      }
    });
  }

  const coverBtn = document.getElementById('player-cover-btn');
  if (coverBtn) coverBtn.addEventListener('click', nextSong);
  const coverSmallBtn = document.getElementById('player-cover-btn-small');
  if (coverSmallBtn) coverSmallBtn.addEventListener('click', nextSong);

  if (btnPlay) btnPlay.addEventListener('click', togglePlay);
  if (btnPlaySmall) btnPlaySmall.addEventListener('click', togglePlay);
  if (btnPrev) btnPrev.addEventListener('click', prevSong);
  if (btnNext) btnNext.addEventListener('click', nextSong);
  if (btnRewind) btnRewind.addEventListener('click', rewindTen);
  if (btnForward) btnForward.addEventListener('click', forwardTen);
  if (btnMode) btnMode.addEventListener('click', toggleMode);
  if (btnLyrics) btnLyrics.addEventListener('click', showLyrics);
  if (btnPlaylist) btnPlaylist.addEventListener('click', showPlaylist);
  if (btnExpandLyrics) btnExpandLyrics.addEventListener('click', openFullscreenPlayer);

  // Fullscreen controls bindings
  if (btnFsClose) btnFsClose.addEventListener('click', closeFullscreenPlayer);
  if (btnFsCollapse) btnFsCollapse.addEventListener('click', closeFullscreenPlayer);
  if (btnFsPlay) btnFsPlay.addEventListener('click', togglePlay);
  if (btnFsPrev) btnFsPrev.addEventListener('click', prevSong);
  if (btnFsNext) btnFsNext.addEventListener('click', nextSong);
  if (btnFsRewind) btnFsRewind.addEventListener('click', rewindTen);
  if (btnFsForward) btnFsForward.addEventListener('click', forwardTen);
  if (btnFsMode) btnFsMode.addEventListener('click', toggleMode);
  if (btnFsPlaylist && fsPlaylistPopover) {
    btnFsPlaylist.addEventListener('click', (e) => {
      e.stopPropagation();
      setFsPlaylistOpen(fsPlaylistPopover.classList.contains('hidden'));
    });
    fsOverlay.addEventListener('click', (e) => {
      if (
        !fsPlaylistPopover.classList.contains('hidden') &&
        !fsPlaylistPopover.contains(e.target) &&
        !btnFsPlaylist.contains(e.target)
      ) {
        setFsPlaylistOpen(false);
      }
    });
  }

  // Global Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (document.documentElement.classList.contains('intro-pending')) return;
    if (e.code === 'Escape' && isFullscreenOpen) {
      e.preventDefault();
      closeFullscreenPlayer();
      return;
    }
    const active = document.activeElement;
    if (
      active &&
      (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(active.tagName) || active.isContentEditable)
    ) {
      return;
    }

    if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowRight' && e.shiftKey) {
      e.preventDefault();
      nextSong();
    } else if (e.code === 'ArrowLeft' && e.shiftKey) {
      e.preventDefault();
      prevSong();
    }
  });

  // Init
  initSidebarState();
  showLyrics();
  loadSong(currentIndex, false);
})();
