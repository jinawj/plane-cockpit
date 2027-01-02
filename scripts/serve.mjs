// 의존성 없는 개발 서버. npm run dev -- 4000 처럼 포트를 바꿀 수 있다
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export function serve(port = 5173, host = '0.0.0.0') {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      // 내 컴퓨터에만 있는 녹음 목록. 없으면 빈 목록으로 답해 오류가 뜨지 않게 한다
      if (path === '/voice/real/list.json' && !existsSync(join(ROOT, path))) return res.end('{}');
      const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(ROOT + sep)) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((ok, fail) => server.once('error', fail).listen(port, host, () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 5173;
  await serve(port);
  console.log(`이 컴퓨터:  http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces()))
    for (const a of list)
      if (a.family === 'IPv4' && !a.internal) console.log(`휴대폰(같은 와이파이):  http://${a.address}:${port}`);
}
