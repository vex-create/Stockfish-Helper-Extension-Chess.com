const panel = document.createElement('div');
panel.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;padding:10px 14px;border-radius:10px;background:#16242b;color:#f2f6f7;font:600 14px system-ui,sans-serif;display:none;';
document.body.appendChild(panel);

const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
overlay.style.cssText = 'position:fixed;z-index:99998;pointer-events:none;';
document.body.appendChild(overlay);

let latestFen = '';
let hintMove = '';
let playingAs = 1;

const warmUp = setInterval(() => {
  if (findBoard()) {
    chrome.runtime.sendMessage({ target: 'background' });
    clearInterval(warmUp);
  }
}, 500);

function findBoard() {
  return document.querySelector('chess-board') || document.querySelector('wc-chess-board');
}

function drawHint() {
  const chessBoard = findBoard();
  if (!hintMove || !chessBoard) {
    overlay.innerHTML = '';
    return;
  }
  const rect = chessBoard.getBoundingClientRect();
  overlay.style.left = rect.left + 'px';
  overlay.style.top = rect.top + 'px';
  overlay.style.width = rect.width + 'px';
  overlay.style.height = rect.height + 'px';
  const size = rect.width / 8;
  const corner = square => {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;
    return [(playingAs === 1 ? file : 7 - file) * size, (playingAs === 1 ? 7 - rank : rank) * size];
  };
  const [fromX, fromY] = corner(hintMove.slice(0, 2));
  const [toX, toY] = corner(hintMove.slice(2, 4));
  overlay.innerHTML = `
    <defs><marker id="hintHead" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="#1ea05a"/></marker></defs>
    <rect x="${fromX}" y="${fromY}" width="${size}" height="${size}" fill="rgba(30,160,90,0.4)"/>
    <rect x="${toX}" y="${toY}" width="${size}" height="${size}" fill="rgba(30,160,90,0.4)"/>
    <line x1="${fromX + size / 2}" y1="${fromY + size / 2}" x2="${toX + size / 2}" y2="${toY + size / 2}" stroke="#1ea05a" stroke-opacity="0.85" stroke-width="${size * 0.16}" stroke-linecap="round" marker-end="url(#hintHead)"/>`;
}

window.addEventListener('message', event => {
  if (event.source !== window || !event.data || event.data.source !== 'engineTesterBoard') return;
  latestFen = event.data.fen;
  playingAs = event.data.playingAs;
  hintMove = '';
  drawHint();
  if (!latestFen) {
    panel.style.display = 'none';
    return;
  }
  const requestedFen = latestFen;
  panel.style.display = 'block';
  panel.textContent = 'Stockfish is thinking…';
  chrome.runtime.sendMessage({ target: 'background', fen: requestedFen }, reply => {
    if (requestedFen !== latestFen) return;
    hintMove = reply.move;
    panel.textContent = hintMove
      ? `Best move: ${hintMove.slice(0, 2)} → ${hintMove.slice(2)} · depth ${reply.depth} · eval ${reply.scoreText}`
      : 'No moves available';
    drawHint();
  });
});

window.addEventListener('resize', drawHint);
window.addEventListener('scroll', drawHint);
