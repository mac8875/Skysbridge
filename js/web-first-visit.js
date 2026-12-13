(() => {
  const host = window.location.hostname.toLowerCase();
  const isNative = Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    ['android', 'ios'].includes(window.Capacitor?.getPlatform?.()) ||
    ['localhost', '127.0.0.1'].includes(host) ||
    ['capacitor:', 'ionic:'].includes(window.location.protocol) ||
    window.navigator.userAgent.toLowerCase().includes('capacitor')
  );
  if (isNative) return;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  function hasSignedInSession() {
    try {
      for (let index = 0; index < window.localStorage.length; index += 1) {
        const key = window.localStorage.key(index);
        if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
        const stored = JSON.parse(window.localStorage.getItem(key) || 'null');
        const session = stored?.currentSession || stored;
        const user = session?.user;
        if (user?.id && !user.is_anonymous) return true;
      }
    } catch (_) {
      // If browser storage is unavailable, show the guest intro and let the visitor skip it.
    }
    return false;
  }

  // A guest intro is shown once per tab session, not once forever.
  const introSeenKey = 'skysbridge-web-intro-seen-session-v2';
  let seenInPage = false;
  function entryIsProtected() {
    const p = new URLSearchParams(window.location.search);
    return p.has('auth') || p.has('memorial') || p.has('code') || /(?:access_token|error_description|type=recovery)=/.test(window.location.hash);
  }
  function alreadySeen() {
    try { return seenInPage || window.sessionStorage.getItem(introSeenKey) === '1'; }
    catch (_) { return seenInPage; }
  }
  function markSeen() {
    seenInPage = true;
    try { window.sessionStorage.setItem(introSeenKey, '1'); } catch (_) {}
  }

  const start = () => {
    if (!document.body || document.querySelector('.web-first-visit')) return;
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const introCopy = {
      en: { skip: 'Skip', sound: 'Enable sound', mute: 'Mute sound', label: 'Opening Skysbridge' },
      de: { skip: 'Überspringen', sound: 'Ton einschalten', mute: 'Ton ausschalten', label: 'Skysbridge wird geöffnet' },
      es: { skip: 'Saltar', sound: 'Activar sonido', mute: 'Desactivar sonido', label: 'Abriendo Skysbridge' },
      fr: { skip: 'Passer', sound: 'Activer le son', mute: 'Couper le son', label: 'Ouverture de Skysbridge' },
      pt: { skip: 'Pular', sound: 'Ativar o som', mute: 'Desativar o som', label: 'Abrindo Skysbridge' }
    };
    const t = Object.prototype.hasOwnProperty.call(introCopy, lang) ? introCopy[lang] : introCopy.en;
    const skipLabel = t.skip;
    const soundLabel = t.sound;
    const muteLabel = t.mute;
    const introLabel = t.label;
    const intro = document.createElement('div');
    intro.className = 'web-first-visit';
    intro.setAttribute('role', 'region');
    intro.setAttribute('aria-label', introLabel);
    intro.innerHTML =
      '<div class="web-first-visit__backdrop" aria-hidden="true"></div>' +
      '<div class="web-first-visit__content">' +
      '<div class="web-first-visit__frame">' +
      '<video class="web-first-visit__video" autoplay playsinline preload="auto" aria-hidden="true"></video>' +
      '</div>' +
      '<div class="web-first-visit__controls">' +
      '<button class="web-first-visit__sound" type="button"></button>' +
      '<button class="web-first-visit__skip" type="button"></button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(intro);
    // A language redirect must not consume the session's intro before it is mounted.
    markSeen();

    const video = intro.querySelector('video');
    const skip = intro.querySelector('.web-first-visit__skip');
    const sound = intro.querySelector('.web-first-visit__sound');
    let playbackBlocked = false;
    skip.textContent = skipLabel;
    const setSoundIcon = (muted, blocked = false) => {
      sound.innerHTML = muted
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm11.5 3 5 5m0-5-5 5"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm11.5-1a6 6 0 0 1 0 8m2.5-11a10 10 0 0 1 0 14"/></svg>';
      const label = muted || blocked ? soundLabel : muteLabel;
      sound.setAttribute('aria-label', label);
      sound.setAttribute('title', label);
      sound.setAttribute('aria-pressed', String(!muted));
    };
    video.muted = true;
    video.defaultMuted = true;
    video.poster = 'assets/skysbridge-first-visit-guest-poster.jpg';
    video.src = 'assets/skysbridge-first-visit-guest.mp4?v=2';
    video.playbackRate = 0.85;
    if ('preservesPitch' in video) video.preservesPitch = true;
    if ('webkitPreservesPitch' in video) video.webkitPreservesPitch = true;
    const fadeOutSeconds = 1.8;
    let fadeAnimationFrame = null;
    const fadeAudioSmoothly = () => {
      if (video.paused || video.ended) {
        fadeAnimationFrame = null;
        return;
      }
      if (Number.isFinite(video.duration) && video.duration > 0) {
        const mediaFadeDuration = fadeOutSeconds * video.playbackRate;
        const remaining = video.duration - video.currentTime;
        if (remaining <= mediaFadeDuration) {
          const progress = Math.max(0, remaining / mediaFadeDuration);
          video.volume = Math.sin(progress * Math.PI / 2);
        }
      }
      fadeAnimationFrame = window.requestAnimationFrame(fadeAudioSmoothly);
    };
    video.addEventListener('playing', () => {
      if (fadeAnimationFrame === null) {
        fadeAnimationFrame = window.requestAnimationFrame(fadeAudioSmoothly);
      }
    });

    let closing = false;
    const close = () => {
      if (closing || !intro.isConnected) return;
      closing = true;
      video.pause();
      if (fadeAnimationFrame !== null) window.cancelAnimationFrame(fadeAnimationFrame);
      intro.classList.add('is-leaving');
      document.documentElement.classList.add('web-first-visit-done');
      window.setTimeout(() => {
        intro.remove();
        document.documentElement.classList.remove('web-first-visit-pending');
      }, 700);
    };

    skip.addEventListener('click', close, { once: true });
    sound.addEventListener('click', async () => {
      if (playbackBlocked) {
        try {
          video.muted = false;
          await video.play();
          playbackBlocked = false;
          setSoundIcon(false);
        } catch (_) {
          video.muted = false;
          setSoundIcon(false, true);
        }
        return;
      }
      try {
        video.muted = !video.muted;
        if (!video.muted) await video.play();
        setSoundIcon(video.muted);
      } catch (_) {
        video.muted = true;
        setSoundIcon(true);
      }
    });
    video.addEventListener('ended', () => window.setTimeout(close, 1000), { once: true });
    video.addEventListener('error', close, { once: true });
    const escapeIntro = event => {
      if (event.key === 'Escape' && intro.isConnected) {
        close();
        document.removeEventListener('keydown', escapeIntro);
      }
    };
    document.addEventListener('keydown', escapeIntro);
    window.setTimeout(() => document.removeEventListener('keydown', escapeIntro), 11000);
    window.setTimeout(close, 10000);
    window.setTimeout(() => {
      if (!intro.isConnected) return;
      const playback = video.play();
      if (playback && typeof playback.catch === 'function') playback.catch(async () => {
        // Browsers commonly block autoplay with sound; muted playback can still start immediately.
        video.muted = true;
        playbackBlocked = false;
        setSoundIcon(true);
        try {
          await video.play();
        } catch (_) {
          playbackBlocked = true;
          setSoundIcon(false, true);
        }
      });
      setSoundIcon(video.muted);
    }, 800);
  };

  function launch(force = false) {
    if (entryIsProtected() || document.querySelector('.web-first-visit')) return;
    if (!force && (hasSignedInSession() || alreadySeen())) return;
    if (document.documentElement.classList.contains('web-first-visit-pending')) return;
    document.documentElement.classList.remove('web-first-visit-done');
    document.documentElement.classList.add('web-first-visit-pending');
    // Fail open if a script or DOM initialization error prevents mounting.
    window.setTimeout(() => {
      if (!document.querySelector('.web-first-visit')) {
        document.documentElement.classList.remove('web-first-visit-pending');
      }
    }, 15000);
    // site-language.js has already requested navigation to the localized page.
    // Keep this transient document covered without counting the intro as seen.
    if (!force && ['/', '/index.html'].includes(window.location.pathname) &&
        !window.location.search && !window.location.hash &&
        ['de', 'es', 'fr', 'pt'].includes(window.SkysbridgeLanguage?.preferred?.())) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  }
  // The app dispatches this only after a successful explicit sign-out.
  window.addEventListener('skysbridge:guest-signed-out', () => launch(true));
  launch();

})();
