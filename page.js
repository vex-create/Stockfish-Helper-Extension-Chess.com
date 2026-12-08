let lastFen = '';

setInterval(() => {
  const chessBoard = document.querySelector('chess-board') || document.querySelector('wc-chess-board');
  const game = chessBoard && chessBoard.game;
  let fen = '';
  if (game && game.getTurn() === game.getPlayingAs()) fen = game.getFEN();
  if (fen === lastFen) return;
  lastFen = fen;
  window.postMessage({ source: 'engineTesterBoard', fen, playingAs: game ? game.getPlayingAs() : 1 }, '*');
}, 300);
