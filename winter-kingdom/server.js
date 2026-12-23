/* 겨울 왕국 작품 공유 서버 — 추가 설치 없이 Node.js 18 이상에서 실행: node server.js
   같은 와이파이(내부망) 안에서만 쓰도록 만든 서버입니다. 로그인 기능이 없으니 인터넷에 공개하지 마세요. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = +process.env.PORT || 8080, DIR = path.join(__dirname, 'data'), FILE = path.join(DIR, 'works.json');
const MAX_BODY = 2e6, MAX_WORKS = 1000;
let works = [], rev = Date.now();
if (fs.existsSync(FILE)) {
  try { works = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (!Array.isArray(works)) throw 0; }
  catch { const bad = FILE + '.' + Date.now() + '.broken'; fs.renameSync(FILE, bad); works = []; console.error('작품 파일을 읽지 못해 따로 보관했습니다:', bad); }
}
function save(next) { // 새 파일을 다 쓴 뒤 바꿔치기해서, 도중에 꺼져도 기존 작품이 남습니다
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(next)); fs.renameSync(FILE + '.tmp', FILE); works = next; rev++;
}
const urls = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${PORT}`);
const ID = /^[a-z0-9]{6,32}$/;
http.createServer((req, res) => {
  const send = (code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  const guard = f => { try { f(); } catch (e) { console.error(e.message); send(500, { error: 'server' }); } };
  let u; try { u = new URL(req.url, 'http://x'); } catch { return send(400, { error: 'url' }); }
  const p = u.pathname;
  // 다른 웹사이트가 이 서버의 작품을 바꾸지 못하게 막음
  if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return send(403, { error: 'origin' });
  if (req.method === 'GET' && (p === '/' || p === '/index.html')) return fs.readFile(path.join(__dirname, 'index.html'), (e, b) => e ? send(500, 'index.html 이 없습니다', 'text/plain; charset=utf-8') : send(200, b, 'text/html; charset=utf-8'));
  if (req.method === 'GET' && p === '/api/info') return send(200, { app: 'winter-kingdom', urls: urls() });
  if (req.method === 'GET' && p === '/api/works') return send(200, u.searchParams.get('rev') === String(rev) ? { rev } : { rev, works });
  if (req.method === 'POST' && p === '/api/works') {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(415, { error: 'type' });
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
    return req.on('end', () => {
      if (size > MAX_BODY) return send(413, { error: 'size' });
      let w; try { w = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(400, { error: 'json' }); }
      if (!w || typeof w !== 'object' || !ID.test(w.id) || !Array.isArray(w.strokes)) return send(400, { error: 'work' });
      if (works.some(x => x.id === w.id)) return send(200, { ok: true });
      if (works.length >= MAX_WORKS) return send(507, { error: 'full' });
      const pick = {}; for (const k of ['id', 'kind', 'name', 'at', 'char', 'bg', 'move', 'fx', 'x', 'y', 'strokes']) pick[k] = w[k];
      guard(() => { save([...works, pick]); send(200, { ok: true }); });
    });
  }
  const m = p.match(/^\/api\/works\/([a-z0-9]{6,32})$/);
  if (req.method === 'DELETE' && m) return guard(() => { if (works.some(x => x.id === m[1])) save(works.filter(x => x.id !== m[1])); send(200, { ok: true }); });
  send(404, { error: 'not found' });
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT}번 포트를 이미 쓰고 있습니다. 다른 창에서 켜 둔 서버가 있는지 확인하세요.` : e.message); process.exit(1); })
  .listen(PORT, () => { console.log('\n  멈춰 버린 겨울 왕국 — 작품 공유 서버가 켜졌습니다.\n\n  이 컴퓨터(전자칠판):  http://localhost:' + PORT); for (const a of urls()) console.log('  태블릿에서 열 주소:   ' + a); console.log('\n  끄려면 이 창을 닫으세요.\n'); });
