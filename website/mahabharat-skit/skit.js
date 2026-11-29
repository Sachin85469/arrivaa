(function () {
  'use strict';

  var START_MS = Date.parse('2026-11-29T15:45:00+05:30');
  var END_MS = Date.parse('2026-11-29T16:30:00+05:30');
  var CONFIG_URL = '/mahabharat-skit/live-config.json';

  var root = document.getElementById('skit-root');
  var badge = document.getElementById('skit-status-badge');
  if (!root) return;

  var clockOffsetMs = 0;
  var clockSynced = false;
  var currentState = 'loading';
  var hlsInstance = null;
  var liveConfig = null;
  var tickTimer = null;
  var syncTimer = null;
  var watermarkTimer = null;
  var controlsHideTimer = null;
  var blackoutTimer = null;
  var configPolling = false;
  var videoEl = null;
  var playerShell = null;
  var blackoutEl = null;
  var isPseudoFullscreen = false;
  var fsTransitioning = false;
  var sessionTag = createSessionTag();

  function createSessionTag() {
    try {
      var arr = new Uint8Array(4);
      window.crypto.getRandomValues(arr);
      var hex = '';
      for (var i = 0; i < arr.length; i++) {
        hex += arr[i].toString(16).padStart(2, '0').toUpperCase();
      }
      return 'SID-' + hex;
    } catch (e) {
      return 'SID-' + String(Date.now()).slice(-6);
    }
  }

  function getNow() {
    return Date.now() + clockOffsetMs;
  }

  function formatDuration(ms) {
    var totalSec = Math.max(0, Math.floor(ms / 1000));
    var hrs = Math.floor(totalSec / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    var mm = String(mins).padStart(2, '0');
    var ss = String(secs).padStart(2, '0');
    if (hrs > 0) {
      return String(hrs).padStart(2, '0') + ':' + mm + ':' + ss;
    }
    return mm + ':' + ss;
  }

  function formatPlayerTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '00:00';
    var total = Math.floor(seconds);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function setBadge(text, mode) {
    if (!badge) return;
    badge.textContent = text;
    badge.className = 'status-label ' + (mode || 'status-testing');
  }

  function syncServerTime() {
    var url = '/mahabharat-skit/?_ts=' + Date.now();
    return fetch(url, { method: 'HEAD', cache: 'no-store' })
      .then(function (res) {
        var dateHeader = res.headers.get('date');
        if (!dateHeader) {
          throw new Error('Missing server time header');
        }
        var parsed = Date.parse(dateHeader);
        if (!isFinite(parsed)) {
          throw new Error('Invalid server time header');
        }
        clockOffsetMs = parsed - Date.now();
        clockSynced = true;
        return parsed;
      });
  }

  function renderLockedBefore(remainingMs) {
    currentState = 'before';
    setBadge('Scheduled · Opens 3:45 PM IST', 'status-testing');
    root.innerHTML = '';

    var card = document.createElement('div');
    card.className = 'sand-panel skit-state-card';

    var kicker = document.createElement('p');
    kicker.className = 'skit-state-kicker';
    kicker.textContent = 'Screening Locked Until 3:45 PM IST';

    var heading = document.createElement('h2');
    heading.textContent = 'Broadcast opens soon';

    var timerEl = document.createElement('div');
    timerEl.className = 'skit-countdown';
    timerEl.id = 'skit-countdown-value';
    timerEl.setAttribute('aria-live', 'off');
    timerEl.textContent = formatDuration(remainingMs);

    var desc = document.createElement('p');
    desc.textContent = 'This screening will unlock automatically at 3:45 PM IST today (November 29, 2026) and close permanently at 4:30 PM IST. Keep this tab open or return during the window.';

    card.appendChild(kicker);
    card.appendChild(heading);
    card.appendChild(timerEl);
    card.appendChild(desc);
    root.appendChild(card);
  }

  function renderEnded(reasonTitle, reasonText) {
    teardownPlayer();
    currentState = 'ended';
    setBadge('Screening Closed', 'status-development');
    root.innerHTML = '';

    var card = document.createElement('div');
    card.className = 'sand-panel skit-state-card';

    var kicker = document.createElement('p');
    kicker.className = 'skit-state-kicker';
    kicker.textContent = 'Access Window Closed';

    var heading = document.createElement('h2');
    heading.textContent = reasonTitle || 'Screening has ended';

    var desc = document.createElement('p');
    desc.textContent = reasonText || 'The Mahabharat Skit screening window (November 29, 2026, 3:45 PM – 4:30 PM IST) has closed. Playback and streaming access are now disabled.';

    card.appendChild(kicker);
    card.appendChild(heading);
    card.appendChild(desc);
    root.appendChild(card);
  }

  function renderTimeError() {
    teardownPlayer();
    currentState = 'error';
    setBadge('Verification Required', 'status-development');
    root.innerHTML = '';

    var card = document.createElement('div');
    card.className = 'sand-panel skit-state-card';

    var kicker = document.createElement('p');
    kicker.className = 'skit-state-kicker';
    kicker.textContent = 'Time Verification Failed';

    var heading = document.createElement('h2');
    heading.textContent = 'Unable to verify official time';

    var desc = document.createElement('p');
    desc.textContent = 'Please ensure you have an active internet connection and reload this page to verify the official screening schedule.';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary skit-retry-btn';
    btn.textContent = 'Retry verification';
    btn.addEventListener('click', function () {
      boot();
    });

    card.appendChild(kicker);
    card.appendChild(heading);
    card.appendChild(desc);
    card.appendChild(btn);
    root.appendChild(card);
  }

  function renderPreparingStream() {
    currentState = 'preparing';
    setBadge('Live Window · Connecting', 'status-live');
    root.innerHTML = '';

    var card = document.createElement('div');
    card.className = 'sand-panel skit-state-card';

    var kicker = document.createElement('p');
    kicker.className = 'skit-state-kicker';
    kicker.textContent = '3:45 PM – 4:30 PM IST Window Active';

    var heading = document.createElement('h2');
    heading.textContent = 'Connecting to protected stream\u2026';

    var desc = document.createElement('p');
    desc.textContent = 'Your screening is starting momentarily. Please keep this page open.';

    card.appendChild(kicker);
    card.appendChild(heading);
    card.appendChild(desc);
    root.appendChild(card);
  }

  function exitAllFullscreen() {
    if (isPseudoFullscreen && playerShell) {
      playerShell.classList.remove('is-pseudo-fullscreen');
      document.body.classList.remove('skit-fs-lock');
      isPseudoFullscreen = false;
    }
    if (document.fullscreenElement) {
      try {
        document.exitFullscreen().catch(function () {});
      } catch (e) {}
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      try {
        document.webkitExitFullscreen();
      } catch (e) {}
    }
    if (window.screen && window.screen.orientation && window.screen.orientation.unlock) {
      try {
        window.screen.orientation.unlock();
      } catch (e) {}
    }
  }

  function teardownPlayer() {
    if (watermarkTimer) {
      clearInterval(watermarkTimer);
      watermarkTimer = null;
    }
    if (controlsHideTimer) {
      clearTimeout(controlsHideTimer);
      controlsHideTimer = null;
    }
    if (blackoutTimer) {
      clearTimeout(blackoutTimer);
      blackoutTimer = null;
    }
    exitAllFullscreen();
    if (hlsInstance) {
      try {
        hlsInstance.destroy();
      } catch (e) {}
      hlsInstance = null;
    }
    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (e) {}
      videoEl = null;
    }
    if (liveConfig && Array.isArray(liveConfig.mask)) {
      for (var i = 0; i < liveConfig.mask.length; i++) {
        liveConfig.mask[i] = 0;
      }
    }
    liveConfig = null;
    playerShell = null;
    blackoutEl = null;
  }

  function createMaskedKeyLoader(maskBytes) {
    var BaseLoader = window.Hls.DefaultConfig.loader;
    return class MaskedKeyLoader extends BaseLoader {
      load(context, config, callbacks) {
        if (context && context.type === 'key') {
          var origOnSuccess = callbacks.onSuccess;
          var wrappedCallbacks = Object.assign({}, callbacks, {
            onSuccess: function (response, stats, ctx, networkDetails) {
              if (response && response.data instanceof ArrayBuffer && response.data.byteLength >= 16) {
                var src = new Uint8Array(response.data);
                var out = new Uint8Array(16);
                for (var i = 0; i < 16; i++) {
                  out[i] = src[i] ^ maskBytes[i];
                }
                response.data = out.buffer;
              }
              origOnSuccess(response, stats, ctx, networkDetails);
            }
          });
          super.load(context, config, wrappedCallbacks);
          return;
        }
        super.load(context, config, callbacks);
      }
    };
  }

  function activateBlackout(reason, autoClearMs) {
    if (currentState !== 'live' || !playerShell || !blackoutEl) return;
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
    playerShell.classList.add('is-blackout');
    var msgEl = blackoutEl.querySelector('.skit-blackout-msg');
    if (msgEl) {
      msgEl.textContent = reason || 'Protected view paused while window is inactive.';
    }
    if (blackoutTimer) {
      clearTimeout(blackoutTimer);
      blackoutTimer = null;
    }
    if (autoClearMs) {
      blackoutTimer = setTimeout(function () {
        if (!document.hidden && document.hasFocus && document.hasFocus()) {
          clearBlackout(false);
        }
      }, autoClearMs);
    }
  }

  function clearBlackout(autoResume) {
    if (!playerShell || !blackoutEl) return;
    playerShell.classList.remove('is-blackout');
    if (autoResume && videoEl && videoEl.paused && getNow() < END_MS) {
      videoEl.play().catch(function () {});
    }
  }

  function buildPlayerUI(config) {
    if (!window.Hls || !window.Hls.isSupported()) {
      renderEnded(
        'Browser playback unsupported',
        'Please open this screening in a modern browser (Chrome, Edge, Firefox, or Safari on iOS 17.1+) that supports protected MediaSource streaming.'
      );
      return;
    }

    currentState = 'live';
    liveConfig = config;
    setBadge('Live Now · Ends 4:30 PM IST', 'status-live');
    root.innerHTML = '';

    var bar = document.createElement('div');
    bar.className = 'skit-live-bar';
    var barLabel = document.createElement('span');
    barLabel.textContent = 'Private Broadcast Active';
    var barRemaining = document.createElement('span');
    barRemaining.id = 'skit-remaining-window';
    barRemaining.textContent = 'Closes in ' + formatDuration(END_MS - getNow());
    bar.appendChild(barLabel);
    bar.appendChild(barRemaining);

    playerShell = document.createElement('div');
    playerShell.className = 'skit-player-shell';
    playerShell.setAttribute('tabindex', '0');
    playerShell.setAttribute('aria-label', 'Mahabharat Skit protected video player');

    var videoStage = document.createElement('div');
    videoStage.className = 'skit-video-stage';

    videoEl = document.createElement('video');
    videoEl.className = 'skit-video';
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.setAttribute('disablePictureInPicture', '');
    videoEl.setAttribute('disableRemotePlayback', '');
    videoEl.setAttribute('x-webkit-airplay', 'deny');
    videoEl.setAttribute('controlsList', 'nodownload noplaybackrate noremoteplayback');
    videoEl.preload = 'metadata';

    var shield = document.createElement('div');
    shield.className = 'skit-shield';
    shield.setAttribute('aria-hidden', 'true');

    var centerPlayBtn = document.createElement('button');
    centerPlayBtn.type = 'button';
    centerPlayBtn.className = 'skit-center-play';
    centerPlayBtn.setAttribute('aria-label', 'Play Mahabharat Skit');
    centerPlayBtn.innerHTML =
      '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';

    var watermark = document.createElement('div');
    watermark.className = 'skit-watermark wm-pos-0';
    watermark.setAttribute('aria-hidden', 'true');
    watermark.textContent = 'ARRIVA \u00B7 ' + sessionTag + ' \u00B7 29 NOV 2026 \u00B7 NO RECORDING';

    var centerWatermark = document.createElement('div');
    centerWatermark.className = 'skit-center-watermark cwm-pos-0';
    centerWatermark.setAttribute('aria-hidden', 'true');
    centerWatermark.textContent = 'ARRIVA \u00B7 ' + sessionTag + ' \u00B7 15:45\u201316:30 IST';

    blackoutEl = document.createElement('div');
    blackoutEl.className = 'skit-blackout';
    blackoutEl.innerHTML =
      '<div class="skit-blackout-inner">' +
      '<p class="skit-blackout-title">Protected Screening Paused</p>' +
      '<p class="skit-blackout-msg">Screen capture protection active while window is inactive.</p>' +
      '<button type="button" class="btn btn-primary skit-blackout-btn">Resume Playback</button>' +
      '</div>';

    var resumeBtn = blackoutEl.querySelector('.skit-blackout-btn');
    resumeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      clearBlackout(true);
    });

    var controls = document.createElement('div');
    controls.className = 'skit-controls';

    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'skit-ctrl-btn';
    playBtn.setAttribute('aria-label', 'Play');

    var playIconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
    var pauseIconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    playBtn.innerHTML = playIconSvg;

    var timeLabel = document.createElement('span');
    timeLabel.className = 'skit-time';
    timeLabel.textContent = '00:00 / 00:00';

    var seekWrap = document.createElement('div');
    seekWrap.className = 'skit-seek-wrap';
    var seekInput = document.createElement('input');
    seekInput.type = 'range';
    seekInput.className = 'skit-seek';
    seekInput.min = '0';
    seekInput.max = '100';
    seekInput.step = '0.1';
    seekInput.value = '0';
    seekInput.setAttribute('aria-label', 'Seek video position');
    seekWrap.appendChild(seekInput);

    var muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'skit-ctrl-btn';
    muteBtn.setAttribute('aria-label', 'Mute');
    var volOnSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    var volOffSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
    muteBtn.innerHTML = volOnSvg;

    var fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = 'skit-ctrl-btn';
    fsBtn.setAttribute('aria-label', 'Fullscreen');
    fsBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';

    controls.appendChild(playBtn);
    controls.appendChild(timeLabel);
    controls.appendChild(seekWrap);
    controls.appendChild(muteBtn);
    controls.appendChild(fsBtn);

    videoStage.appendChild(videoEl);
    videoStage.appendChild(shield);
    videoStage.appendChild(watermark);
    videoStage.appendChild(centerWatermark);
    videoStage.appendChild(centerPlayBtn);
    videoStage.appendChild(blackoutEl);

    playerShell.appendChild(videoStage);
    playerShell.appendChild(controls);

    root.appendChild(bar);
    root.appendChild(playerShell);

    var wmPos = 0;
    watermarkTimer = setInterval(function () {
      wmPos = (wmPos + 1) % 4;
      watermark.className = 'skit-watermark wm-pos-' + wmPos;
      centerWatermark.className = 'skit-center-watermark cwm-pos-' + ((wmPos + 2) % 4);
    }, 12000);

    function scheduleControlsAutoHide() {
      if (!playerShell) return;
      playerShell.classList.remove('controls-hidden');
      if (controlsHideTimer) {
        clearTimeout(controlsHideTimer);
      }
      var inFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement || isPseudoFullscreen);
      if (inFullscreen && videoEl && !videoEl.paused) {
        controlsHideTimer = setTimeout(function () {
          var stillFs = !!(document.fullscreenElement || document.webkitFullscreenElement || isPseudoFullscreen);
          if (playerShell && videoEl && !videoEl.paused && stillFs) {
            playerShell.classList.add('controls-hidden');
          }
        }, 3200);
      }
    }

    function blockEvent(e) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    playerShell.addEventListener('contextmenu', blockEvent);
    playerShell.addEventListener('dragstart', blockEvent);
    playerShell.addEventListener('selectstart', blockEvent);
    videoEl.addEventListener('contextmenu', blockEvent);
    videoEl.addEventListener('enterpictureinpicture', function () {
      if (document.exitPictureInPicture) {
        document.exitPictureInPicture().catch(function () {});
      }
    });

    function togglePlay() {
      if (!videoEl) return;
      clearBlackout(false);
      scheduleControlsAutoHide();
      if (videoEl.paused) {
        videoEl.play().catch(function () {});
      } else {
        videoEl.pause();
      }
    }

    function toggleMute() {
      if (!videoEl) return;
      scheduleControlsAutoHide();
      videoEl.muted = !videoEl.muted;
      muteBtn.innerHTML = videoEl.muted ? volOffSvg : volOnSvg;
      muteBtn.setAttribute('aria-label', videoEl.muted ? 'Unmute' : 'Mute');
    }

    function markFsTransition() {
      fsTransitioning = true;
      setTimeout(function () {
        fsTransitioning = false;
      }, 700);
    }

    function enterPseudoFullscreen() {
      if (!playerShell) return;
      playerShell.classList.add('is-pseudo-fullscreen');
      document.body.classList.add('skit-fs-lock');
      isPseudoFullscreen = true;
      scheduleControlsAutoHide();
    }

    function toggleFullscreen() {
      if (!playerShell) return;
      markFsTransition();
      scheduleControlsAutoHide();
      if (document.fullscreenElement || document.webkitFullscreenElement || isPseudoFullscreen) {
        exitAllFullscreen();
        return;
      }
      var reqFs = playerShell.requestFullscreen || playerShell.webkitRequestFullscreen;
      if (reqFs) {
        try {
          var p = reqFs.call(playerShell);
          if (p && typeof p.then === 'function') {
            p.then(function () {
              if (window.screen && window.screen.orientation && window.screen.orientation.lock) {
                window.screen.orientation.lock('landscape').catch(function () {});
              }
            }).catch(function () {
              enterPseudoFullscreen();
            });
          }
        } catch (err) {
          enterPseudoFullscreen();
        }
      } else {
        enterPseudoFullscreen();
      }
    }

    playBtn.addEventListener('click', togglePlay);
    centerPlayBtn.addEventListener('click', togglePlay);
    shield.addEventListener('click', function () {
      if (playerShell && playerShell.classList.contains('controls-hidden') && videoEl && !videoEl.paused) {
        scheduleControlsAutoHide();
        return;
      }
      togglePlay();
    });
    shield.addEventListener('dblclick', toggleFullscreen);
    muteBtn.addEventListener('click', toggleMute);
    fsBtn.addEventListener('click', toggleFullscreen);

    playerShell.addEventListener('pointermove', scheduleControlsAutoHide);
    playerShell.addEventListener('touchstart', scheduleControlsAutoHide, { passive: true });
    controls.addEventListener('click', scheduleControlsAutoHide);

    playerShell.addEventListener('keydown', function (e) {
      scheduleControlsAutoHide();
      if (e.key === 'Escape' && isPseudoFullscreen) {
        e.preventDefault();
        exitAllFullscreen();
      } else if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'ArrowLeft' && videoEl) {
        e.preventDefault();
        videoEl.currentTime = Math.max(0, videoEl.currentTime - 5);
      } else if (e.key === 'ArrowRight' && videoEl && isFinite(videoEl.duration)) {
        e.preventDefault();
        videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 5);
      }
    });

    videoEl.addEventListener('play', function () {
      playBtn.innerHTML = pauseIconSvg;
      playBtn.setAttribute('aria-label', 'Pause');
      centerPlayBtn.classList.add('is-hidden');
      playerShell.classList.add('is-playing');
      scheduleControlsAutoHide();
    });

    videoEl.addEventListener('pause', function () {
      playBtn.innerHTML = playIconSvg;
      playBtn.setAttribute('aria-label', 'Play');
      centerPlayBtn.classList.remove('is-hidden');
      playerShell.classList.remove('is-playing');
      playerShell.classList.remove('controls-hidden');
      if (controlsHideTimer) {
        clearTimeout(controlsHideTimer);
      }
    });

    var userSeeking = false;
    seekInput.addEventListener('input', function () {
      userSeeking = true;
      scheduleControlsAutoHide();
      if (videoEl && isFinite(videoEl.duration) && videoEl.duration > 0) {
        var previewSec = (parseFloat(seekInput.value) / 100) * videoEl.duration;
        timeLabel.textContent = formatPlayerTime(previewSec) + ' / ' + formatPlayerTime(videoEl.duration);
      }
    });
    seekInput.addEventListener('change', function () {
      if (videoEl && isFinite(videoEl.duration) && videoEl.duration > 0) {
        videoEl.currentTime = (parseFloat(seekInput.value) / 100) * videoEl.duration;
      }
      userSeeking = false;
      scheduleControlsAutoHide();
    });

    function syncProgress() {
      if (!videoEl) return;
      var cur = videoEl.currentTime || 0;
      var dur = isFinite(videoEl.duration) ? videoEl.duration : 0;
      if (!userSeeking && dur > 0) {
        seekInput.value = String((cur / dur) * 100);
      }
      timeLabel.textContent = formatPlayerTime(cur) + ' / ' + formatPlayerTime(dur);
    }
    videoEl.addEventListener('timeupdate', syncProgress);
    videoEl.addEventListener('loadedmetadata', syncProgress);

    var MaskedLoader = createMaskedKeyLoader(config.mask);
    hlsInstance = new window.Hls({
      enableWorker: false,
      lowLatencyMode: false,
      maxBufferLength: 20,
      maxMaxBufferLength: 30,
      loader: MaskedLoader
    });

    hlsInstance.on(window.Hls.Events.ERROR, function (event, data) {
      if (data && data.fatal) {
        if (getNow() >= END_MS) {
          renderEnded();
          return;
        }
        if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
          hlsInstance.startLoad();
        } else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
          hlsInstance.recoverMediaError();
        } else {
          renderEnded(
            'Stream interrupted',
            'The protected stream could not continue. Please reload if within the 3:45 PM – 4:30 PM IST window.'
          );
        }
      }
    });

    hlsInstance.loadSource(config.manifest);
    hlsInstance.attachMedia(videoEl);
  }

  function tryLoadLiveStream() {
    if (configPolling) return;
    configPolling = true;
    renderPreparingStream();

    fetch(CONFIG_URL + '?_=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) {
          throw new Error('Stream not available yet');
        }
        return res.json();
      })
      .then(function (cfg) {
        configPolling = false;
        var now = getNow();
        if (now >= END_MS) {
          renderEnded();
          return;
        }
        if (now < START_MS) {
          renderLockedBefore(START_MS - now);
          return;
        }
        if (!cfg || !cfg.manifest || !Array.isArray(cfg.mask) || cfg.mask.length !== 16) {
          throw new Error('Invalid stream config');
        }
        buildPlayerUI(cfg);
      })
      .catch(function () {
        configPolling = false;
        var now = getNow();
        if (now >= END_MS) {
          renderEnded();
          return;
        }
        if (now < START_MS) {
          renderLockedBefore(START_MS - now);
          return;
        }
        setTimeout(function () {
          if (currentState === 'preparing' && getNow() < END_MS) {
            tryLoadLiveStream();
          }
        }, 3000);
      });
  }

  function evaluateWindow() {
    if (!clockSynced) return;
    var now = getNow();

    if (now >= END_MS) {
      if (currentState !== 'ended') {
        renderEnded();
      }
      return;
    }

    if (now < START_MS) {
      var remaining = START_MS - now;
      if (currentState !== 'before') {
        renderLockedBefore(remaining);
      } else {
        var el = document.getElementById('skit-countdown-value');
        if (el) el.textContent = formatDuration(remaining);
      }
      return;
    }

    if (currentState === 'live') {
      var remEl = document.getElementById('skit-remaining-window');
      if (remEl) {
        remEl.textContent = 'Closes in ' + formatDuration(END_MS - now);
      }
      return;
    }

    if (currentState !== 'preparing') {
      syncServerTime()
        .then(function (srvNow) {
          if (srvNow >= END_MS) {
            renderEnded();
          } else if (srvNow < START_MS) {
            renderLockedBefore(START_MS - srvNow);
          } else {
            tryLoadLiveStream();
          }
        })
        .catch(function () {
          renderTimeError();
        });
    }
  }

  function installGuards() {
    try {
      if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
        navigator.mediaDevices.getDisplayMedia = function () {
          return Promise.reject(new DOMException('Screen capture is restricted during private screening.', 'NotAllowedError'));
        };
      }
    } catch (e) {}

    function handleCaptureShortcut(e) {
      var k = (e.key || '').toLowerCase();
      var mod = e.ctrlKey || e.metaKey;
      var isScreenshotKey =
        e.key === 'PrintScreen' ||
        (e.metaKey && e.shiftKey && (k === 's' || k === '3' || k === '4' || k === '5')) ||
        (e.ctrlKey && e.shiftKey && k === 's');
      if (isScreenshotKey) {
        e.preventDefault();
        activateBlackout('Screen capture shortcut detected. Playback paused.', 2500);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText('').catch(function () {});
        }
        return;
      }
      if (
        e.key === 'F12' ||
        (mod && k === 's') ||
        (mod && k === 'u') ||
        (mod && e.shiftKey && (k === 'i' || k === 'j' || k === 'c'))
      ) {
        e.preventDefault();
      }
    }

    document.addEventListener('keydown', handleCaptureShortcut);
    document.addEventListener('keyup', function (e) {
      if (e.key === 'PrintScreen') {
        activateBlackout('Screenshot attempt blocked. Playback paused.', 2500);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText('').catch(function () {});
        }
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        activateBlackout('Playback paused when tab or app is hidden (Capture Protection).');
      } else if (clockSynced) {
        syncServerTime().then(evaluateWindow).catch(function () {});
      }
    });

    window.addEventListener('blur', function () {
      if (currentState === 'live' && videoEl && !videoEl.paused) {
        setTimeout(function () {
          if (currentState === 'live' && videoEl && !videoEl.paused && document.hasFocus && !document.hasFocus() && !fsTransitioning && !document.fullscreenElement && !isPseudoFullscreen) {
            activateBlackout('Playback paused while window is inactive (Capture Protection).');
          }
        }, 180);
      }
    });

    window.addEventListener('pagehide', teardownPlayer);
    window.addEventListener('beforeunload', teardownPlayer);
  }

  function boot() {
    if (tickTimer) clearInterval(tickTimer);
    if (syncTimer) clearInterval(syncTimer);

    syncServerTime()
      .then(function () {
        evaluateWindow();
        tickTimer = setInterval(evaluateWindow, 1000);
        syncTimer = setInterval(function () {
          syncServerTime().then(evaluateWindow).catch(function () {});
        }, 10000);
      })
      .catch(function () {
        renderTimeError();
      });
  }

  installGuards();
  if (document.readyState !== 'loading') {
    boot();
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }
})();
