const https = require('https');
const http = require('http');
const { URL } = require('url');

function nativeHttpPost(urlStr, body, headers, timeoutMs) {
  return new Promise((resolve, reject) => {
    console.log('Testing URL:', urlStr);
    const parsedUrl = new URL(urlStr);
    console.log('Parsed URL:');
    console.log('  hostname:', parsedUrl.hostname);
    console.log('  port:', parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80));
    console.log('  path:', parsedUrl.pathname + parsedUrl.search);
    
    const bodyStr = JSON.stringify(body);
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'POST',
      headers: {
        ...headers,
        'Content-Length': Buffer.byteLength(bodyStr)
      }
    };
    console.log('Request options:', options);
    console.log('Headers:', options.headers);
    
    const lib = parsedUrl.protocol === 'https:' ? https : http;
    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('Response status:', res.statusCode);
        console.log('Response data:', data);
        let parsed = data;
        try { parsed = JSON.parse(data); } catch {}
        resolve({ status: res.statusCode || 0, data: parsed });
      });
    });
    req.on('error', (err) => {
      console.log('Request error:', err.message);
      reject(err);
    });
    req.setTimeout(timeoutMs, () => {
      console.log('Request timeout');
      req.destroy();
      reject(new Error('连接超时'));
    });
    req.write(bodyStr);
    req.end();
  });
}

// 测试 Qwen API
async function testQwen() {
  console.log('=== 测试 Qwen API ===');
  try {
    const result = await nativeHttpPost(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      { model: 'qwen3.5-omni', messages: [{ role: 'user', content: 'hi' }], max_tokens: 5 },
      {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-key'
      },
      15000
    );
    console.log('Result:', result);
  } catch (error) {
    console.log('Error:', error.message);
  }
}

// 测试智谱 API
async function testZhipu() {
  console.log('\n=== 测试智谱 API ===');
  try {
    const result = await nativeHttpPost(
      'https://open.bigmodel.cn/api/coding/paas/v4/chat/completions',
      { model: 'glm-4.6', messages: [{ role: 'user', content: 'hi' }], max_tokens: 5 },
      {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-key'
      },
      15000
    );
    console.log('Result:', result);
  } catch (error) {
    console.log('Error:', error.message);
  }
}

testQwen();
setTimeout(testZhipu, 2000);
