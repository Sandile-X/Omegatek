import { $, escapeHtml, trackUse } from '../../tools/common.js';

let stream = null;
let audioCtx = null;
let raf = 0;

function stop() {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    audioCtx?.close().catch(() => {});
    audioCtx = null;
    $('#mtStage').innerHTML = '<p style="font-size:1.5rem;padding:2rem;text-align:center">Test stopped.</p>';
    $('#mtLevel').style.width = '0';
    $('#mtStop').disabled = true;
    $('#mtStart').disabled = false;
    $('#mtRecord').disabled = true;
}

async function listDevices(kind, select, currentId) {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === kind);
    select.innerHTML = devices.map((d, i) => `<option value="${escapeHtml(d.deviceId)}"${d.deviceId === currentId ? ' selected' : ''}>${escapeHtml(d.label || `Device ${i + 1}`)}</option>`).join('')
        || '<option>None found</option>';
    select.disabled = devices.length === 0;
}

function meter(audioTrackStream) {
    audioCtx = new AudioContext();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    audioCtx.createMediaStreamSource(audioTrackStream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let peakSeen = 0;
    const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += ((v - 128) / 128) ** 2;
        const rms = Math.sqrt(sum / data.length);
        const level = Math.min(100, Math.round(rms * 400));
        peakSeen = Math.max(peakSeen, level);
        $('#mtLevel').style.width = `${level}%`;
        $('#mtMicState').textContent = peakSeen > 8 ? 'Working — sound detected' : 'Listening… (no sound yet)';
        raf = requestAnimationFrame(tick);
    };
    tick();
}

async function start(camId, micId) {
    $('#mtError').textContent = '';
    if (!navigator.mediaDevices?.getUserMedia) {
        $('#mtError').textContent = 'Your browser does not support camera access. Try the latest Chrome, Edge, Firefox or Safari.';
        return;
    }
    stop();
    trackUse('media-test');
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: camId ? { deviceId: { exact: camId } } : { width: { ideal: 1920 }, height: { ideal: 1080 } },
            audio: micId ? { deviceId: { exact: micId } } : true,
        });
    } catch (error) {
        const reason = { NotAllowedError: 'Permission was blocked. Click the camera icon in the address bar and allow access, then try again.',
            NotFoundError: 'No camera or microphone was found. Check that one is connected and enabled.',
            NotReadableError: 'The camera or mic is busy — close Teams, Zoom or other apps using it and try again.' }[error.name];
        $('#mtError').textContent = reason || `Could not start the test (${error.name}).`;
        return;
    }
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    $('#mtStage').replaceChildren(video);

    const vTrack = stream.getVideoTracks()[0];
    const aTrack = stream.getAudioTracks()[0];
    const settings = vTrack?.getSettings() || {};
    video.addEventListener('loadedmetadata', () => {
        $('#mtRes').textContent = `${video.videoWidth} × ${video.videoHeight}${video.videoHeight >= 1080 ? ' (Full HD)' : video.videoHeight >= 720 ? ' (HD)' : ''}`;
    });
    $('#mtFps').textContent = settings.frameRate ? `${Math.round(settings.frameRate)} fps` : '—';
    if (aTrack) meter(new MediaStream([aTrack]));
    else $('#mtMicState').textContent = 'No microphone';

    await listDevices('videoinput', $('#mtCam'), settings.deviceId);
    await listDevices('audioinput', $('#mtMic'), aTrack?.getSettings().deviceId);
    $('#mtStop').disabled = false;
    $('#mtStart').disabled = true;
    $('#mtRecord').disabled = !aTrack || typeof MediaRecorder === 'undefined';
}

async function recordClip() {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    const button = $('#mtRecord');
    const recorder = new MediaRecorder(new MediaStream([track]));
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
        const player = $('#mtPlayback');
        if (player.src) URL.revokeObjectURL(player.src);
        player.src = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
        player.hidden = false;
        player.play().catch(() => {});
        button.disabled = false;
        button.innerHTML = '<i class="fas fa-microphone" aria-hidden="true"></i> Record 5 s &amp; play back';
    };
    button.disabled = true;
    button.textContent = 'Recording… speak now';
    recorder.start();
    setTimeout(() => recorder.state === 'recording' && recorder.stop(), 5000);
}

if ($('#mtStart')) {
    $('#mtStart').addEventListener('click', () => start());
    $('#mtStop').addEventListener('click', stop);
    $('#mtRecord').addEventListener('click', recordClip);
    $('#mtCam').addEventListener('change', (e) => start(e.target.value, $('#mtMic').value));
    $('#mtMic').addEventListener('change', (e) => start($('#mtCam').value, e.target.value));
    window.addEventListener('pagehide', stop);
}
