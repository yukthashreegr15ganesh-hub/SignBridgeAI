/**
 * Helpers for manual and camera-assisted ISL alphabet text building and speech synthesis.
 */

export function appendLetterToText(currentText, letter) {
  const clean = String(letter || '').trim().toUpperCase();
  if (!clean || !/^[A-Z]$/.test(clean)) return currentText || '';
  return `${currentText || ''}${clean}`;
}

export function removeLastCharacter(currentText) {
  if (!currentText) return '';
  return currentText.slice(0, -1);
}

export function appendSpaceToText(currentText) {
  const text = currentText || '';
  if (!text || text.endsWith(' ')) return text;
  return `${text} `;
}

export function speakTextWithBrowser(text, { rate = 1.0, pitch = 1.0 } = {}) {
  const clean = String(text || '').trim();
  if (!clean) {
    return { ok: false, reason: 'No text available to speak.' };
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return { ok: false, reason: 'Browser Speech Synthesis API is not supported in this environment.' };
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = rate;
  utterance.pitch = pitch;
  window.speechSynthesis.speak(utterance);
  return { ok: true };
}
