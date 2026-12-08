const engineFile = 'stockfish-19-lite-single.js';
const maxThinkMilliseconds = 4500;
const minThinkMilliseconds = 800;
const engineWorker = new Worker(engineFile);

let activeHandler = null;
let activeJob = null;

engineWorker.onmessage = event => {
  if (activeHandler) activeHandler(event.data);
};

const engineReady = new Promise(resolve => {
  activeHandler = line => {
    if (line === 'uciok') {
      engineWorker.postMessage('setoption name Hash value 128');
      engineWorker.postMessage('isready');
    }
    if (line === 'readyok') resolve();
  };
  engineWorker.postMessage('uci');
});

let jobQueue = engineReady;

function describeScore(mateIn, centipawns) {
  if (mateIn !== null) return mateIn > 0 ? `mate in ${mateIn}` : `mated in ${-mateIn}`;
  return (centipawns >= 0 ? '+' : '') + (centipawns / 100).toFixed(2);
}

function runJob(fen) {
  return new Promise(resolve => {
    const startedAt = Date.now();
    let depth = 0, leadingMove = '', stableDepths = 0, previousScore = 0, scoreText = '';
    activeJob = { stop: () => engineWorker.postMessage('stop') };
    activeHandler = line => {
      if (line.startsWith('info') && line.includes(' pv ') && !line.includes('bound')) {
        depth = Number(line.match(/ depth (\d+)/)[1]);
        const mateMatch = line.match(/ score mate (-?\d+)/);
        const centipawnMatch = line.match(/ score cp (-?\d+)/);
        const mateIn = mateMatch ? Number(mateMatch[1]) : null;
        const centipawns = centipawnMatch ? Number(centipawnMatch[1]) : 0;
        const scoreValue = mateIn !== null ? Math.sign(mateIn) * (100000 - Math.abs(mateIn)) : centipawns;
        const move = line.match(/ pv (\S+)/)[1];
        stableDepths = move === leadingMove ? stableDepths + 1 : 0;
        leadingMove = move;
        scoreText = describeScore(mateIn, centipawns);
        const thoughtLongEnough = Date.now() - startedAt >= minThinkMilliseconds;
        if (depth >= 18 && thoughtLongEnough && stableDepths >= 5 && Math.abs(scoreValue - previousScore) < 20) {
          activeJob.stop();
        }
        previousScore = scoreValue;
      }
      if (line.startsWith('bestmove')) {
        const move = line.split(' ')[1];
        activeJob = null;
        activeHandler = null;
        resolve({ move: move === '(none)' ? '' : move, depth, scoreText });
      }
    };
    engineWorker.postMessage('position fen ' + fen);
    engineWorker.postMessage('go movetime ' + maxThinkMilliseconds);
  });
}

function analyze(fen) {
  if (activeJob) activeJob.stop();
  jobQueue = jobQueue.then(() => runJob(fen));
  return jobQueue;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== 'offscreen') return;
  analyze(message.fen).then(sendResponse);
  return true;
});
