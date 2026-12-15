const http = require('node:http');

const port = Number(process.env.PORT || 8101);
const key = process.env.AI_API_KEY || 'hw-mock-api-key';
const delay = Math.max(0, Number(process.env.MOCK_DELAY_MS || 200));

function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
}

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { status: 'ok' });
  }
  if (req.method !== 'POST' || req.url !== '/v1/detect') {
    return send(res, 404, { error: 'not_found' });
  }
  if (req.headers.authorization !== `Bearer ${key}`) {
    return send(res, 401, { error: 'unauthorized' });
  }

  const chunks = [];
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > 32 * 1024 * 1024) {
      send(res, 413, { error: 'file_too_large' });
      req.destroy();
    } else chunks.push(chunk);
  });
  req.on('end', () => {
    if (res.writableEnded) return;
    const body = Buffer.concat(chunks).toString('latin1');
    const match = body.match(/filename="([^"]+)"/i);
    if (!match) return send(res, 400, { error: 'invalid_image' });

    const filename = match[1].split(/[\\/]/).pop();
    const base = filename.replace(/\.[^.]*$/, '');
    const poison = /poison/i.test(base);
    const fail = /fail2/i.test(base) && /^[12]$/.test(req.headers['x-attempt'] || '');
    if (poison || fail) {
      return setTimeout(() => send(res, 500, { error: 'inference_failed' }), delay);
    }

    const counts = base.match(/^a(\d+)_f(\d+)_s(\d+)/);
    let [cola, fanta, sprite] = counts ? counts.slice(1).map(Number) : [8, 8, 8];
    if (!counts || [cola, fanta, sprite].some(n => n > 999)) [cola, fanta, sprite] = [8, 8, 8];
    const boxes = [];
    for (const [cls, count] of [['coca-cola', cola], ['fanta', fanta], ['sprite', sprite]]) {
      for (let i = 0; i < count; i++) {
        const x = 20 + (boxes.length % 30) * 60;
        const y = 20 + (Math.floor(boxes.length / 30) % 10) * 100;
        boxes.push({ cls, conf: 0.9, xyxy: [x, y, x + 40, y + 80] });
      }
    }
    setTimeout(() => send(res, 200, {
      raw: { boxes, conf_threshold: 0.25, imgsz: 640 },
      answer: { cola, fanta, sprite },
    }), delay);
  });
}).listen(port, '0.0.0.0');
