// Mimic OpusMaxClient EXACTLY including extra body fields.
const key = 'sk-ant-opm-UYUSvBQFp-l8ykDLujrg71qbtUZ2_Dxj';
const url = 'https://api.opusmax.pro/v1/chat/completions';

const body = {
  model: 'opusmax-1',
  max_tokens: 800,
  temperature: 0.6,
  stream: false,
  messages: [{ role: 'user', content: 'ping' }],
};

const r = await fetch(url, {
  method: 'POST',
  headers: {
    'x-api-key': key,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  body: JSON.stringify(body),
});

console.log('status:', r.status);
console.log('body:', (await r.text()).slice(0, 500));