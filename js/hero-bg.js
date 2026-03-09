/**
 * Hero Background — Motion Tracking System
 * Adapted from standalone Hero project.
 * Wrapped in IIFE to avoid global scope pollution.
 */
(function () {
    'use strict';

    const video = document.getElementById('hero-bg-video');
    const canvas = document.getElementById('hero-tracking-canvas');
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    const heroSection = document.getElementById('hero');

    // ── Mobile guard ──────────────────────────────────────────────
    const MOBILE_BP = 900;
    function isMobile() { return window.innerWidth <= MOBILE_BP; }

    // ── Base config (same values on mobile, modulated on desktop) ─
    const baseConfig = {
        threshold: 130,
        sampleStep: 5,
        fadeSpeed: 0.33,
        blobDistance: 720
    };

    const ranges = {
        threshold: { min: 10, max: 250 },
        sampleStep: { min: 2, max: 15 },
        fadeSpeed: { min: 0.05, max: 0.8 },
        blobDistance: { min: 100, max: 1500 }
    };

    const config = {
        threshold: baseConfig.threshold,
        sampleStep: baseConfig.sampleStep,
        fadeSpeed: baseConfig.fadeSpeed,
        blobDistance: baseConfig.blobDistance,
        analysisScale: 0.97,
        lineColor: 'rgba(255, 255, 255, 1.0)',
        rectColor: 'rgba(255, 255, 255, 0.9)',
        textColor: 'rgba(255, 255, 255, 0.7)'
    };

    // ── Spatial modulation (desktop only) ─────────────────────────
    let interactionX = window.innerWidth / 2;
    let interactionY = window.innerHeight / 2;

    function updateModulation() {
        if (isMobile()) return; // keep base values on mobile

        const w = window.innerWidth;
        const h = window.innerHeight;

        const nx = Math.max(0, Math.min(1, interactionX / w));
        const ny = Math.max(0, Math.min(1, interactionY / h));

        const px = nx * 2 - 1;
        const py = ny * 2 - 1;

        const d1 = (px - py) / 2;
        const d2 = (px + py) / 2;

        const interpolate = (base, range, d) => {
            if (d > 0) return base + d * (range.max - base);
            return base + d * (base - range.min);
        };

        config.threshold = Math.max(0, Math.round(interpolate(baseConfig.threshold, ranges.threshold, -d1)));
        config.blobDistance = Math.max(0, Math.round(interpolate(baseConfig.blobDistance, ranges.blobDistance, -d1)));
        config.sampleStep = Math.max(1, Math.round(interpolate(baseConfig.sampleStep, ranges.sampleStep, d2)));
        config.fadeSpeed = Math.max(0, interpolate(baseConfig.fadeSpeed, ranges.fadeSpeed, -d2));
    }

    // Only bind modulation listeners on desktop; re-evaluate on resize
    function bindModulationListeners() {
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('touchmove', onTouchMove);
    }
    function unbindModulationListeners() {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('touchmove', onTouchMove);
        // Reset to base values
        config.threshold = baseConfig.threshold;
        config.sampleStep = baseConfig.sampleStep;
        config.fadeSpeed = baseConfig.fadeSpeed;
        config.blobDistance = baseConfig.blobDistance;
    }

    function onMouseMove(e) {
        interactionX = e.clientX;
        interactionY = e.clientY;
        updateModulation();
    }
    function onTouchMove(e) {
        if (e.touches.length > 0) {
            interactionX = e.touches[0].clientX;
            interactionY = e.touches[0].clientY;
            updateModulation();
        }
    }

    let modulationBound = false;
    function evalModulation() {
        if (!isMobile() && !modulationBound) {
            bindModulationListeners();
            modulationBound = true;
        } else if (isMobile() && modulationBound) {
            unbindModulationListeners();
            modulationBound = false;
        }
    }

    // ── Offscreen canvas for pixel analysis ───────────────────────
    const offscreenCanvas = document.createElement('canvas');
    const offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });

    let prevImageData = null;
    let previousBlobs = [];
    let animationId;

    // ── Cursor tracking ───────────────────────────────────────────
    let cursorX = -1000, cursorY = -1000;
    let prevCursorX = -1000, prevCursorY = -1000;
    let isClicking = false;

    window.addEventListener('mousedown', (e) => {
        prevCursorX = cursorX !== -1000 ? cursorX : e.clientX;
        prevCursorY = cursorY !== -1000 ? cursorY : e.clientY;
        cursorX = e.clientX;
        cursorY = e.clientY;
        isClicking = true;
    });
    window.addEventListener('mouseup', () => { isClicking = false; });

    // ── Resize handling (scoped to hero section) ──────────────────
    function resize() {
        if (!heroSection) return;
        const rect = heroSection.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const videoAspect = video.videoWidth / video.videoHeight || 16 / 9;
        const windowAspect = rect.width / rect.height;

        let drawWidth, drawHeight;
        if (windowAspect > videoAspect) {
            drawWidth = rect.width;
            drawHeight = rect.width / videoAspect;
        } else {
            drawHeight = rect.height;
            drawWidth = rect.height * videoAspect;
        }

        offscreenCanvas.width = drawWidth * config.analysisScale;
        offscreenCanvas.height = drawHeight * config.analysisScale;

        prevImageData = null;
        previousBlobs = [];

        evalModulation();
    }

    window.addEventListener('resize', resize);
    video.addEventListener('loadedmetadata', resize);

    // ── Frame processing ──────────────────────────────────────────
    function getPixelDiff(r1, g1, b1, r2, g2, b2) {
        return Math.max(Math.abs(r1 - r2), Math.abs(g1 - g2), Math.abs(b1 - b2));
    }

    function processFrame() {
        if (video.paused || video.ended) {
            animationId = requestAnimationFrame(processFrame);
            return;
        }

        // Translate canvas coordinates relative to hero section
        const heroRect = heroSection.getBoundingClientRect();

        // 1. Fade old drawings
        ctx.fillStyle = `rgba(0, 0, 0, ${config.fadeSpeed})`;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';

        // 2. Draw current video frame to offscreen canvas
        const videoAspect = video.videoWidth / video.videoHeight || 16 / 9;
        const canvasAspect = offscreenCanvas.width / offscreenCanvas.height;

        let sWidth = video.videoWidth;
        let sHeight = video.videoHeight;
        let sx = 0, sy = 0;

        if (videoAspect > canvasAspect) {
            sWidth = sHeight * canvasAspect;
            sx = (video.videoWidth - sWidth) / 2;
        } else {
            sHeight = sWidth / canvasAspect;
            sy = (video.videoHeight - sHeight) / 2;
        }

        offscreenCtx.drawImage(
            video,
            sx, sy, sWidth, sHeight,
            0, 0, offscreenCanvas.width, offscreenCanvas.height
        );

        const currentImageData = offscreenCtx.getImageData(0, 0, offscreenCanvas.width, offscreenCanvas.height);
        const data = currentImageData.data;

        if (!prevImageData) {
            prevImageData = currentImageData;
            animationId = requestAnimationFrame(processFrame);
            return;
        }

        const prevData = prevImageData.data;
        const width = offscreenCanvas.width;
        const height = offscreenCanvas.height;
        const currentBlobs = [];

        // 3. Compare frames
        for (let y = 0; y < height; y += config.sampleStep) {
            for (let x = 0; x < width; x += config.sampleStep) {
                const i = (y * width + x) * 4;
                const diff = getPixelDiff(
                    data[i], data[i + 1], data[i + 2],
                    prevData[i], prevData[i + 1], prevData[i + 2]
                );

                if (diff > config.threshold) {
                    const screenX = x / config.analysisScale;
                    const screenY = y / config.analysisScale;

                    let addedToBlob = false;
                    for (const blob of currentBlobs) {
                        const dx = screenX - blob.x;
                        const dy = screenY - blob.y;
                        if (Math.sqrt(dx * dx + dy * dy) < config.blobDistance) {
                            blob.x = (blob.x * blob.count + screenX) / (blob.count + 1);
                            blob.y = (blob.y * blob.count + screenY) / (blob.count + 1);
                            blob.count++;
                            addedToBlob = true;
                            break;
                        }
                    }

                    if (!addedToBlob) {
                        currentBlobs.push({ x: screenX, y: screenY, count: 1 });
                    }
                }
            }
        }

        // 4. Draw blobs
        ctx.lineWidth = 1;
        ctx.font = '10px monospace';

        for (const blob of currentBlobs) {
            if (blob.count < 1) continue;

            let nearestPrev = null;
            let minDist = config.blobDistance * 1.5;

            for (const pBlob of previousBlobs) {
                const dx = blob.x - pBlob.x;
                const dy = blob.y - pBlob.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < minDist) {
                    minDist = dist;
                    nearestPrev = pBlob;
                }
            }

            if (nearestPrev) {
                ctx.beginPath();
                ctx.moveTo(nearestPrev.x, nearestPrev.y);
                ctx.lineTo(blob.x, blob.y);
                ctx.strokeStyle = config.lineColor;
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            const dotRadius = 2;
            ctx.fillStyle = config.rectColor;
            ctx.beginPath();
            ctx.arc(blob.x, blob.y, dotRadius, 0, Math.PI * 2);
            ctx.fill();

            const boxSize = 50;
            ctx.strokeStyle = config.rectColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(blob.x - boxSize / 2, blob.y - boxSize / 2, boxSize, boxSize);

            ctx.fillStyle = config.textColor;
            const text = `OBJ_${Math.round(blob.x)},${Math.round(blob.y)}`;
            ctx.fillText(text, blob.x + 8, blob.y + 4);
        }

        // 5. Draw cursor vector (click events only)
        if (isClicking && cursorX > -1000 && prevCursorX > -1000) {
            // Convert page coords to hero-local coords
            const lx = cursorX - heroRect.left;
            const ly = cursorY - heroRect.top;
            const plx = prevCursorX - heroRect.left;
            const ply = prevCursorY - heroRect.top;

            const dx = lx - plx;
            const dy = ly - ply;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > 5) {
                ctx.beginPath();
                ctx.moveTo(plx, ply);
                ctx.lineTo(lx, ly);
                ctx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            ctx.fillStyle = 'rgba(255, 100, 100, 1)';
            ctx.beginPath();
            ctx.arc(lx, ly, 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
            ctx.lineWidth = 1;
            ctx.strokeRect(lx - 25, ly - 25, 50, 50);

            ctx.fillStyle = 'rgba(255, 100, 100, 0.8)';
            ctx.fillText(`SYS_${Math.round(lx)},${Math.round(ly)}`, lx + 8, ly + 4);
        }

        prevImageData = currentImageData;
        previousBlobs = currentBlobs;
        animationId = requestAnimationFrame(processFrame);
    }

    // ── Start sequence ────────────────────────────────────────────
    video.addEventListener('play', () => {
        resize();
        if (animationId) cancelAnimationFrame(animationId);
        processFrame();
    });

    video.play().catch(e => console.log('Hero BG autoplay prevented:', e));

    evalModulation();
    updateModulation();
})();
