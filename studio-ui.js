import { $, downloadFile, showToast } from '../core/utils.js';

export function initStudioUI() {
  document.querySelectorAll('.studiotab-btn').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.studiotab;
    document.querySelectorAll('.studiotab-btn').forEach(x => x.className = x.dataset.studiotab === t ? 'studiotab-btn py-2.5 rounded-xl btn-mono-primary text-xs font-bold' : 'studiotab-btn py-2.5 rounded-xl opacity-70 text-xs font-semibold');
    $('studioViewPhoto').classList.toggle('hidden', t !== 'photo');
    $('studioViewVideo').classList.toggle('hidden', t !== 'video');
  }));

  let lastPhoto = '';
  $('genPhotoBtn').addEventListener('click', () => {
    const p = $('photoPromptInput').value.trim(); if (!p) return;
    const c = $('photoCanvas'), ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1080);
    ctx.strokeStyle = '#FFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(540, 440, 150, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 54px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(p.slice(0, 16), 540, 740);
    lastPhoto = c.toDataURL('image/png'); showToast('已完成 1080p 黑白海報 ($0)');
  });
  $('downloadPhotoBtn').addEventListener('click', () => {
    if (!lastPhoto) return;
    const a = document.createElement('a'); a.href = lastPhoto; a.download = `nexus-${Date.now()}.png`;
    document.body.appendChild(a); a.click(); a.remove();
  });

  const fmtDur = (s) => s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分鐘${s === 3600 ? ' (1小時)' : ''}`;
  $('videoDurationSlider').addEventListener('input', () => { $('videoDurationLabel').textContent = fmtDur(Number($('videoDurationSlider').value)); });
  let rec = null, raf = null, chunks = [];
  $('startVideoRenderBtn').addEventListener('click', () => {
    const c = $('videoCanvas'), ctx = c.getContext('2d'), total = Number($('videoDurationSlider').value) || 15;
    const title = $('videoTitleInput').value.trim(), lines = $('videoScriptInput').value.split('\n').filter(Boolean);
    if (!c.captureStream || typeof MediaRecorder === 'undefined') { showToast('請使用下方 FFmpeg 1 小時腳本'); return; }
    chunks = []; $('videoDownloadLink').classList.add('hidden');
    rec = new MediaRecorder(c.captureStream(30));
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      if (raf) cancelAnimationFrame(raf);
      $('videoDownloadLink').href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      $('videoDownloadLink').classList.remove('hidden');
      $('startVideoRenderBtn').disabled = false; $('stopVideoRenderBtn').disabled = true;
    };
    rec.start(500); $('startVideoRenderBtn').disabled = true; $('stopVideoRenderBtn').disabled = false;
    const t0 = performance.now();
    function draw(now) {
      const el = (now - t0) / 1000, pct = Math.min(1, el / total);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#FFF'; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'left'; ctx.fillText(title, 36, 48);
      ctx.textAlign = 'right'; ctx.fillText(`${Math.floor(el)}s / ${total}s`, 924, 48);
      ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(lines[Math.min(lines.length - 1, Math.floor(pct * lines.length))] || title, 480, 270);
      ctx.fillRect(36, 500, 888 * pct, 6);
      $('videoRenderStatus').textContent = `錄製中 ${Math.floor(el)}s / ${total}s`;
      if (el >= total) { if (rec.state === 'recording') rec.stop(); return; }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
  });
  $('stopVideoRenderBtn').addEventListener('click', () => { if (rec && rec.state === 'recording') rec.stop(); });
  $('exportFfmpegBtn').addEventListener('click', () => {
    const s = Number($('videoDurationSlider').value) || 3600;
    downloadFile('render-1hour-video.sh', `#!/bin/bash\nffmpeg -y -f lavfi -i "color=c=black:s=1920x1080:r=30:d=${s}" -c:v libx264 -preset veryfast -pix_fmt yuv420p nexus_${s}s.mp4\n`);
  });
}
