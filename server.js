// Простой сервер для Railway: отдаёт index.html
const http = require('http');
const fs = require('fs');
const path = require('path');
const port = process.env.PORT || 3000;
const page = fs.readFileSync(path.join(__dirname, 'index.html'));
http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(page);
}).listen(port, () => console.log('QAZTRACKER platform on port ' + port));
