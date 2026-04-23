const net = require('net');

const client = net.createConnection({ port: 9339, host: '127.0.0.1' }, () => {
  console.log('Connected to SFS server');
  client.write('<policy-file-request/>\x00');
});

let step = 0;
const expectedSteps = ['policy', 'apiOK', 'rndK', 'loginResponse', 'roomList'];

client.on('data', (data) => {
  const messages = data.toString('utf8').split('\x00').filter(m => m.length > 0);
  for (const msg of messages) {
    console.log(`[STEP ${step}] Received:`, msg.substring(0, 300));
    step++;

    if (msg.includes('<cross-domain-policy>')) {
      console.log('Sending verChk...');
      client.write('<msg t="sys"><body action="verChk" r="0"><ver v="161" /></body></msg>\x00');
    } else if (msg.includes("apiOK")) {
      console.log('Sending rndK...');
      client.write('<msg t="sys"><body action="rndK" r="0"></body></msg>\x00');
    } else if (msg.includes("rndK")) {
      console.log('Sending login...');
      const crypto = require('crypto');
      const keyMatch = msg.match(/<k>([^<]+)<\/k>/);
      const randomKey = keyMatch ? keyMatch[1] : '';
      const username = 'testuser';
      const password = 'test1234';
      const hashedPassword = crypto.createHash('md5').update(randomKey + password).digest('hex');
      console.log(`  randomKey=${randomKey}, hash=${hashedPassword}`);
      const loginXml = `<msg t="sys"><body action="login" r="0"><login z='ekoloko'><nick><![CDATA[${username}]]></nick><pword><![CDATA[${hashedPassword}]]></pword></login></body></msg>\x00`;
      client.write(loginXml);
    } else if (msg.includes("logOK")) {
      console.log('SUCCESS: Login OK! Sending getRmList...');
      client.write('<msg t="sys"><body action="getRmList" r="0"></body></msg>\x00');
    } else if (msg.includes("logKO")) {
      console.log('FAIL: Login failed');
      client.end();
    } else if (msg.includes("rmList")) {
      console.log('SUCCESS: Room list received!');
      client.end();
    }
  }
});

client.on('error', (err) => {
  console.error('Connection error:', err.message);
  process.exit(1);
});

client.on('close', () => {
  console.log('Connection closed');
  process.exit(0);
});

setTimeout(() => {
  console.error('Timeout - no response after 15s');
  client.end();
  process.exit(1);
}, 15000);
