(function() {
    const originalPlaylist = [
        { id: 1372721552, name: '又是一天', artist: 'Shanghai Qiutian' },
        { id: 1811964999, name: '我等你们在崇明海边', artist: 'Shanghai Qiutian' },
        { id: 1811964998, name: 'Always a Place', artist: 'Shanghai Qiutian' },
        { id: 2086033930, name: '妳是我見過紫砂最多次的女生', artist: 'snovv' }
    ];
    let playlist = [...originalPlaylist];
    let currentIndex = 0;
    
    // Play Modes: 0: Loop All, 1: Loop One, 2: Random
    let playMode = 0;
    
    // Sidebar DOM
    const sidebar = document.getElementById('main-sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle');
    let isPinned = false;
    
    // Player DOM - Expanded
    const coverFull = document.getElementById('ap-cover');
    const titleEl = document.getElementById('ap-title');
    const artistEl = document.getElementById('ap-artist');
    const progressWrap = document.getElementById('ap-progress-wrap');
    const progressBar = document.getElementById('ap-progress');
    const timeCurrentEl = document.getElementById('ap-time-current');
    const timeDurationEl = document.getElementById('ap-time-duration');
    
    // Player Controls
    const btnPlay = document.getElementById('ap-play-btn');
    const btnPrev = document.getElementById('ap-prev-btn');
    const btnNext = document.getElementById('ap-next-btn');
    const btnRewind = document.getElementById('ap-rewind-btn');
    const btnForward = document.getElementById('ap-forward-btn');
    const btnMode = document.getElementById('ap-mode-btn');
    
    // Lyrics DOM
    const lyricsList = document.getElementById('ap-lyrics-list');
    const lyricsBox = document.getElementById('ap-lyrics-box');
    let parsedLyrics = []; // Array of { time: seconds, text: string }
    let isUserScrolling = false;
    let scrollTimeout;
    
    if (lyricsBox) {
        lyricsBox.addEventListener('wheel', handleUserScroll, { passive: true });
        lyricsBox.addEventListener('touchmove', handleUserScroll, { passive: true });
    }
    
    function handleUserScroll() {
        isUserScrolling = true;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            isUserScrolling = false;
        }, 3000);
    }
    
    // Playlist DOM
    const btnLyrics = document.getElementById('ap-lyrics-btn');
    const btnPlaylist = document.getElementById('ap-playlist-btn');
    const playlistBox = document.getElementById('ap-playlist-box');
    const playlistList = document.getElementById('ap-playlist-list');
    let showingList = false;
    
    // Player DOM - Collapsed
    const coverSmall = document.getElementById('ap-cover-small');
    const btnPlaySmall = document.getElementById('ap-play-btn-small');
    const progressWrapSmall = document.getElementById('ap-progress-wrap-small');
    const progressSmall = document.getElementById('ap-progress-small');
    
    // Audio
    const audio = document.getElementById('ap-audio');
    let isPlaying = false;

    function formatTime(seconds) {
        if (isNaN(seconds) || seconds < 0) return '00:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }

    // --- Sidebar Hover & Pin Logic ---
    function setSidebarState(expand) {
        if (!sidebar) return;
        if (expand) {
            sidebar.classList.remove('collapsed');
            sidebar.classList.add('expanded');
        } else {
            sidebar.classList.remove('expanded');
            sidebar.classList.add('collapsed');
        }
    }

    function initSidebarState() {
        if (!sidebar) return;
        const savedPin = localStorage.getItem('sidebar-pinned');
        if (savedPin === 'true') {
            isPinned = true;
            sidebar.classList.add('pinned');
            setSidebarState(true);
        } else {
            isPinned = false;
            sidebar.classList.remove('pinned');
            setSidebarState(false);
        }
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            isPinned = !isPinned;
            localStorage.setItem('sidebar-pinned', isPinned ? 'true' : 'false');
            if (isPinned) {
                sidebar.classList.add('pinned');
                setSidebarState(true);
            } else {
                sidebar.classList.remove('pinned');
            }
        });
    }

    if (sidebar) {
        sidebar.addEventListener('mouseenter', () => {
            if (!isPinned) {
                setSidebarState(true);
            }
        });

        sidebar.addEventListener('mouseleave', () => {
            if (!isPinned) {
                setSidebarState(false);
            }
        });
    }

    // --- Mobile Sidebar Logic ---
    const mobileBtn = document.getElementById('mobile-hamburger-btn');
    const mobileOverlay = document.getElementById('sidebar-mobile-overlay');

    if (mobileBtn && mobileOverlay && sidebar) {
        mobileBtn.addEventListener('click', () => {
            sidebar.classList.add('mobile-open');
            mobileOverlay.classList.add('active');
            mobileBtn.style.transform = 'scale(0)';
            setTimeout(() => mobileBtn.style.display = 'none', 200);
        });

        mobileOverlay.addEventListener('click', () => {
            sidebar.classList.remove('mobile-open');
            mobileOverlay.classList.remove('active');
            mobileBtn.style.display = 'flex';
            setTimeout(() => mobileBtn.style.transform = 'scale(1)', 10);
        });
    }

    // --- Audio API & Logic ---
    const API_BASE = 'https://netease-cloud-music-api-theta-three.vercel.app';

    async function loadSong(index) {
        if (!audio) return;
        if (index >= playlist.length) index = 0;
        if (index < 0) index = playlist.length - 1;
        const songData = playlist[index];
        const id = songData.id;
        currentIndex = index;

        // Instant optimistic UI update from local metadata
        if (titleEl) titleEl.textContent = songData.name;
        if (artistEl) artistEl.textContent = songData.artist;
        if (timeCurrentEl) timeCurrentEl.textContent = '00:00';
        if (timeDurationEl) timeDurationEl.textContent = '--:--';
        
        parsedLyrics = [];
        if (lyricsList) lyricsList.innerHTML = '<li class="lyric-line active">歌词同步中...</li>';
        if (lyricsBox) lyricsBox.scrollTo(0, 0);

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6000);

            const [detailRes, urlRes, lrcRes] = await Promise.allSettled([
                fetch(`${API_BASE}/song/detail?ids=${id}`, { signal: controller.signal }),
                fetch(`${API_BASE}/song/url?id=${id}`, { signal: controller.signal }),
                fetch(`${API_BASE}/lyric?id=${id}`, { signal: controller.signal })
            ]);
            clearTimeout(timeoutId);
            
            // Handle Lyrics
            if (lrcRes.status === 'fulfilled') {
                const lrcData = await lrcRes.value.json().catch(() => null);
                if (lrcData && lrcData.lrc && lrcData.lrc.lyric) {
                    parseLyrics(lrcData.lrc.lyric);
                } else {
                    parsedLyrics = [{time: 0, text: '纯音乐或暂无歌词'}];
                    renderLyrics();
                }
            } else {
                parsedLyrics = [{time: 0, text: '纯音乐或暂无歌词'}];
                renderLyrics();
            }

            // Handle Detail
            if (detailRes.status === 'fulfilled') {
                const detailData = await detailRes.value.json().catch(() => null);
                if (detailData && detailData.songs && detailData.songs.length > 0) {
                    const song = detailData.songs[0];
                    if (titleEl) titleEl.textContent = song.name;
                    if (artistEl) artistEl.textContent = song.ar.map(a => a.name).join(', ');
                    if (song.al && song.al.picUrl) {
                        const coverUrl = song.al.picUrl + '?param=120y120';
                        if (coverFull) coverFull.src = coverUrl;
                        if (coverSmall) coverSmall.src = coverUrl;
                    }
                }
            }

            // Handle Audio URL with fallback
            let audioUrl = null;
            if (urlRes.status === 'fulfilled') {
                const urlData = await urlRes.value.json().catch(() => null);
                if (urlData && urlData.data && urlData.data.length > 0 && urlData.data[0].url) {
                    audioUrl = urlData.data[0].url;
                }
            }

            // Fallback to static direct outer stream
            if (!audioUrl) {
                audioUrl = `https://music.163.com/song/media/outer/url?id=${id}.mp3`;
            }

            audio.src = audioUrl;
            if (isPlaying) {
                audio.play().catch(() => {
                    isPlaying = false;
                    updatePlayIcon();
                });
            }
            preloadNextSong();

        } catch (e) {
            console.warn('Music API request notice, using stream fallback:', e);
            audio.src = `https://music.163.com/song/media/outer/url?id=${id}.mp3`;
            if (isPlaying) {
                audio.play().catch(() => {});
            }
        }
        renderPlaylist();
    }
    
    function preloadNextSong() {
        let nextIndex = (currentIndex + 1) % playlist.length;
        const nextId = playlist[nextIndex].id;
        try {
            fetch(`${API_BASE}/song/detail?ids=${nextId}`).catch(() => {});
            fetch(`${API_BASE}/song/url?id=${nextId}`).catch(() => {});
        } catch (_) {}
    }

    // --- Lyrics Parsing ---
    function parseLyrics(lrcString) {
        const lines = lrcString.split('\n');
        parsedLyrics = [];
        const timeExp = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const match = timeExp.exec(line);
            if (match) {
                const min = parseInt(match[1]);
                const sec = parseInt(match[2]);
                const ms = parseInt(match[3]);
                const time = min * 60 + sec + (ms / (match[3].length === 2 ? 100 : 1000));
                const text = line.replace(timeExp, '').trim();
                if (text) {
                    parsedLyrics.push({ time, text });
                }
            }
        }
        if (parsedLyrics.length === 0) {
            parsedLyrics = [{time: 0, text: '纯音乐，请欣赏'}];
        }
        renderLyrics();
    }

    function renderLyrics() {
        if (!lyricsList) return;
        lyricsList.innerHTML = '';
        parsedLyrics.forEach((line) => {
            const li = document.createElement('li');
            li.className = 'lyric-line';
            li.textContent = line.text;
            li.dataset.time = line.time;
            li.onclick = () => {
                if (audio) {
                    audio.currentTime = line.time;
                    if (!isPlaying) audio.play();
                }
            };
            lyricsList.appendChild(li);
        });
    }

    function updateLyrics() {
        if (!parsedLyrics.length || !audio || !lyricsBox || !lyricsList) return;
        const currentTime = audio.currentTime;
        let activeIndex = 0;
        
        for (let i = 0; i < parsedLyrics.length; i++) {
            if (currentTime >= parsedLyrics[i].time) {
                activeIndex = i;
            } else {
                break;
            }
        }

        const lines = lyricsList.querySelectorAll('.lyric-line');
        lines.forEach(l => l.classList.remove('active'));
        if (lines[activeIndex]) {
            lines[activeIndex].classList.add('active');
            
            if (!isUserScrolling) {
                const activeLine = lines[activeIndex];
                const offset = activeLine.offsetTop - (lyricsBox.clientHeight / 2) + (activeLine.clientHeight / 2);
                lyricsBox.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
            }
        }
    }

    // --- Playlist Rendering ---
    function renderPlaylist() {
        if (!playlistList) return;
        playlistList.innerHTML = '';
        playlist.forEach((song, i) => {
            const li = document.createElement('li');
            li.className = 'playlist-item' + (i === currentIndex ? ' active' : '');
            li.textContent = `${i + 1}. ${song.name} - ${song.artist}`;
            li.onclick = () => {
                loadSong(i).then(() => audio && audio.play());
            };
            playlistList.appendChild(li);
        });
    }

    function showLyrics() {
        showingList = false;
        if (lyricsBox) lyricsBox.classList.remove('hidden');
        if (playlistBox) playlistBox.classList.add('hidden');
        if (btnLyrics) btnLyrics.style.color = 'var(--theme-blue)';
        if (btnPlaylist) btnPlaylist.style.color = '';
    }

    function showPlaylist() {
        showingList = true;
        if (lyricsBox) lyricsBox.classList.add('hidden');
        if (playlistBox) playlistBox.classList.remove('hidden');
        if (btnPlaylist) btnPlaylist.style.color = 'var(--theme-blue)';
        if (btnLyrics) btnLyrics.style.color = '';
    }

    // --- Play Controls ---
    function togglePlay() {
        if (!audio) return;
        if (isPlaying) {
            audio.pause();
        } else {
            if (!audio.getAttribute('src')) {
                loadSong(currentIndex).then(() => audio.play());
            } else {
                audio.play().catch(() => {});
            }
        }
    }

    function nextSong() {
        currentIndex = (currentIndex + 1) % playlist.length;
        loadSong(currentIndex);
        isPlaying = true;
    }

    function prevSong() {
        currentIndex = (currentIndex - 1 + playlist.length) % playlist.length;
        loadSong(currentIndex);
        isPlaying = true;
    }

    function updatePlayIcon() {
        const pauseIcon = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`;
        const playIcon = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
        const icon = isPlaying ? pauseIcon : playIcon;
        if (btnPlay) btnPlay.innerHTML = icon;
        if (btnPlaySmall) btnPlaySmall.innerHTML = icon;

        if (coverFull) {
            if (isPlaying) coverFull.classList.add('playing');
            else coverFull.classList.remove('playing');
        }
        if (coverSmall) {
            if (isPlaying) coverSmall.classList.add('playing');
            else coverSmall.classList.remove('playing');
        }
    }

    function shuffleArray(array) {
        let newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    }

    function toggleMode() {
        if (!btnMode) return;
        const currentSongId = playlist[currentIndex].id;
        playMode = (playMode + 1) % 3;
        
        if (playMode === 2) {
            playlist = shuffleArray(originalPlaylist);
        } else {
            playlist = [...originalPlaylist];
        }
        
        currentIndex = playlist.findIndex(s => s.id === currentSongId);
        if (currentIndex === -1) currentIndex = 0;
        renderPlaylist();
        
        // Icons: 0: Loop All, 1: Loop One, 2: Random
        const modeIcons = [
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`,
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path><text x="12" y="15" font-size="8" text-anchor="middle" fill="currentColor" stroke="none">1</text></svg>`,
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`
        ];
        btnMode.innerHTML = modeIcons[playMode];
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
            if (timeDurationEl && audio.duration) {
                timeDurationEl.textContent = formatTime(audio.duration);
            }
        });

        audio.addEventListener('timeupdate', () => {
            if (!audio.duration) return;
            const p = (audio.currentTime / audio.duration) * 100 || 0;
            if (progressBar) progressBar.style.width = p + '%';
            if (progressSmall) progressSmall.style.width = p + '%';
            if (timeCurrentEl) timeCurrentEl.textContent = formatTime(audio.currentTime);
            if (timeDurationEl && (!timeDurationEl.textContent || timeDurationEl.textContent === '--:--')) {
                timeDurationEl.textContent = formatTime(audio.duration);
            }
            updateLyrics();
        });

        audio.addEventListener('ended', () => {
            if (playMode === 1) {
                audio.currentTime = 0;
                audio.play();
            } else {
                nextSong();
            }
        });
    }

    function seekAudio(e) {
        if (!audio || !audio.duration) return;
        const rect = this.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        audio.currentTime = Math.max(0, Math.min(percent * audio.duration, audio.duration));
    }
    
    if (progressWrap) progressWrap.addEventListener('click', seekAudio);
    if (progressWrapSmall) progressWrapSmall.addEventListener('click', seekAudio);

    // Control Listeners
    const coverBtn = document.getElementById('player-cover-btn');
    if (coverBtn) coverBtn.addEventListener('click', nextSong);
    const coverSmallBtn = document.querySelector('.player-cover-container.small');
    if (coverSmallBtn) coverSmallBtn.addEventListener('click', nextSong);

    if (btnPlay) btnPlay.addEventListener('click', togglePlay);
    if (btnPlaySmall) btnPlaySmall.addEventListener('click', togglePlay);
    if (btnPrev) btnPrev.addEventListener('click', prevSong);
    if (btnNext) btnNext.addEventListener('click', nextSong);
    
    if (btnRewind) {
        btnRewind.addEventListener('click', () => {
            if (audio) audio.currentTime = Math.max(0, audio.currentTime - 10);
        });
    }
    if (btnForward) {
        btnForward.addEventListener('click', () => {
            if (audio) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
        });
    }
    if (btnMode) btnMode.addEventListener('click', toggleMode);
    if (btnLyrics) btnLyrics.addEventListener('click', showLyrics);
    if (btnPlaylist) btnPlaylist.addEventListener('click', showPlaylist);

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
        if (e.code === 'Space') {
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
    loadSong(currentIndex);
})();
