import { showToast } from './utils.js';

export function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const clean = String(text || '').replace(/```[\s\S]*?```/g, '已生成程式碼成品').replace(/[*`#]/g, '');
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'zh-TW';
    u.rate = 1.1;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

export function startVoiceRecognition(onResult) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast('此瀏覽器不支援語音輸入，請直接打字');
    return;
  }
  const rec = new SR();
  rec.lang = 'zh-TW';
  rec.interimResults = false;
  showToast('請開始說話...');
  rec.onresult = (ev) => {
    const t = ev.results?.[0]?.[0]?.transcript || '';
    if (t) onResult(t);
  };
  rec.onerror = () => showToast('未收到語音');
  rec.start();
}
