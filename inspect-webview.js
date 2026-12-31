const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:9222/devtools/page/AF57B6087FDA74502C2FCBE3147DE3CE');

let msgId = 1;

ws.on('open', () => {
  console.log('Connected to WebView DevTools');
  
  // Enable Console domain
  ws.send(JSON.stringify({ id: msgId++, method: 'Console.enable' }));
  
  // Enable Network domain
  ws.send(JSON.stringify({ id: msgId++, method: 'Network.enable' }));
  
  // Enable Runtime domain
  ws.send(JSON.stringify({ id: msgId++, method: 'Runtime.enable' }));
  
  // Get console messages
  ws.send(JSON.stringify({ id: msgId++, method: 'Console.getMessages' }));
});

ws.on('message', (data) => {
  const msg = JSON.parse(data);
  console.log('Response:', JSON.stringify(msg, null, 2));
});

ws.on('error', (err) => {
  console.error('WebSocket error:', err);
});

ws.on('close', () => {
  console.log('WebSocket closed');
});