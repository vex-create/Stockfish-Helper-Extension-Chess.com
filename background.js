async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (existing.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['WORKERS'],
    justification: 'Runs the Stockfish engine in a web worker'
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== 'background') return;
  ensureOffscreen()
    .then(() => (message.fen ? chrome.runtime.sendMessage({ target: 'offscreen', fen: message.fen }) : null))
    .then(sendResponse);
  return true;
});
