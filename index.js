
Index · JS
const express = require('express');
const crypto = require('crypto');
const https = require('https');
 
const app = express();
 
const CHANNEL_SECRET = 'ee9bc8491b5d0940a1b0262c40deb7be';
const CHANNEL_ACCESS_TOKEN = 'iFGdTu0mCMJQvIZrmZYm+5/U7CAMwzHvcSamF7Z6VqCfDocudo4sK+xn4Jc2FoJmT49yKObfhJw8KTNiB3XO7HD+kJhBNcr5Ba4gMCFoqmzduX5UqI0r9gBBOVXQh0adLzQPaAp/1RFRJ5oxCtveegdB04t89/1O/w1cDnyilFU=';
 
// ข้อมูลลูกค้า — เพิ่มได้เรื่อยๆ
// "Line UserID": { name, balance, slots, level, totalSpent }
const customers = {};
 
app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));
 
function verifySignature(body, signature) {
  const hash = crypto.createHmac('SHA256', CHANNEL_SECRET).update(body).digest('base64');
  return hash === signature;
}
 
function callLineAPI(path, method, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const options = {
      hostname: 'api.line.me',
      path,
      method: method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${CHANNEL_ACCESS_TOKEN}`,
        'Content-Length': Buffer.byteLength(data)
      }
    };
    const req = https.request(options, res => {
      let result = '';
      res.on('data', d => result += d);
      res.on('end', () => {
        console.log(`🔵 LINE API response [${res.statusCode}] ${path}:`, result);
        try {
          resolve(JSON.parse(result || '{}'));
        } catch (e) {
          resolve({ raw: result });
        }
      });
    });
    req.on('error', err => {
      console.error('🔴 LINE API request error:', err);
      reject(err);
    });
    req.write(data);
    req.end();
  });
}
 
function replyMessage(replyToken, messages) {
  return callLineAPI('/v2/bot/message/reply', 'POST', {
    replyToken,
    messages: Array.isArray(messages) ? messages : [messages]
  });
}
 
function pushMessage(userId, messages) {
  return callLineAPI('/v2/bot/message/push', 'POST', {
    to: userId,
    messages: Array.isArray(messages) ? messages : [messages]
  });
}
 
// ─── คำนวณ Level ───────────────────────────────
function getLevel(totalSpent) {
  if (totalSpent >= 100000) return { level: 5, name: 'VIP ทอง 👑', next: null, color: '#f1c40f' };
  if (totalSpent >= 50000)  return { level: 4, name: 'VIP เงิน 🥈', next: 100000, color: '#95a5a6' };
  if (totalSpent >= 20000)  return { level: 3, name: 'แพลทินัม 💎', next: 50000, color: '#1abc9c' };
  if (totalSpent >= 5000)   return { level: 2, name: 'โกลด์ ⭐', next: 20000, color: '#e67e22' };
  if (totalSpent >= 1000)   return { level: 1, name: 'ซิลเวอร์ 🌟', next: 5000, color: '#3498db' };
  return { level: 0, name: 'สมาชิกใหม่ 🌱', next: 1000, color: '#2ecc71' };
}
 
// ─── การ์ดสมาชิก ────────────────────────────────
function memberCard(userId) {
  const c = customers[userId];
  if (!c) {
    return {
      type: 'flex',
      altText: '❌ ไม่พบข้อมูลสมาชิก',
      contents: {
        type: 'bubble',
        body: {
          type: 'box', layout: 'vertical', spacing: 'md',
          contents: [
            { type: 'text', text: '❌ ไม่พบข้อมูล', weight: 'bold', size: 'xl', color: '#e74c3c' },
            { type: 'text', text: 'กรุณาติดต่อแอดมินเพื่อลงทะเบียนครับ', wrap: true, color: '#666' }
          ]
        },
        footer: {
          type: 'box', layout: 'vertical',
          contents: [{
            type: 'button', action: { type: 'uri', label: '📞 ติดต่อแอดมิน', uri: 'https://line.me/ti/p/~@964epapk' },
            style: 'primary', color: '#e91e63'
          }]
        }
      }
    };
  }
 
  const lv = getLevel(c.totalSpent || 0);
  const progress = lv.next ? Math.min(100, Math.round(((c.totalSpent||0) / lv.next) * 100)) : 100;
 
  return {
    type: 'flex',
    altText: `💳 บัตรสมาชิก ${c.name}`,
    contents: {
      type: 'bubble',
      styles: { header: { backgroundColor: '#1a1a2e' }, body: { backgroundColor: '#fff8f9' } },
      header: {
        type: 'box', layout: 'vertical', paddingAll: '16px',
        contents: [
          { type: 'text', text: '🏠 บ้านน้ำหวาน', color: '#f48fb1', size: 'sm', weight: 'bold' },
          { type: 'text', text: c.name, color: '#ffffff', size: 'xxl', weight: 'bold' },
          { type: 'text', text: lv.name, color: '#f1c40f', size: 'sm', margin: 'sm' }
        ]
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'md',
        contents: [
          {
            type: 'box', layout: 'horizontal', spacing: 'sm',
            contents: [
              { type: 'box', layout: 'vertical', flex: 1, backgroundColor: '#fce4ec', cornerRadius: '8px', paddingAll: '10px',
                contents: [
                  { type: 'text', text: '💰 คงเหลือ', size: 'xs', color: '#888' },
                  { type: 'text', text: `฿${(c.balance||0).toLocaleString()}`, size: 'xl', weight: 'bold', color: '#e91e63' }
                ]
              },
              { type: 'box', layout: 'vertical', flex: 1, backgroundColor: '#e8f5e9', cornerRadius: '8px', paddingAll: '10px',
                contents: [
                  { type: 'text', text: '🎯 ช่องจอง', size: 'xs', color: '#888' },
                  { type: 'text', text: `${c.slots || 0} ช่อง`, size: 'xl', weight: 'bold', color: '#27ae60' }
                ]
              }
            ]
          },
          { type: 'separator' },
          { type: 'text', text: `ยอดสะสม: ฿${(c.totalSpent||0).toLocaleString()} ${lv.next ? `/ ฿${lv.next.toLocaleString()}` : '(สูงสุด)'}`, size: 'xs', color: '#888' },
          {
            type: 'box', layout: 'vertical', backgroundColor: '#eee', cornerRadius: '4px', height: '8px',
            contents: [{
              type: 'box', layout: 'vertical', backgroundColor: lv.color,
              height: '8px', cornerRadius: '4px', width: `${progress}%`
            }]
          }
        ]
      },
      footer: {
        type: 'box', layout: 'horizontal', spacing: 'sm',
        contents: [
          { type: 'button', action: { type: 'message', label: '💰 ดูยอด', text: 'ยอด' }, style: 'primary', color: '#e91e63', flex: 1 },
          { type: 'button', action: { type: 'message', label: '🎯 ช่องของฉัน', text: 'ช่อง' }, style: 'secondary', flex: 1 }
        ]
      }
    }
  };
}
 
// ─── เมนูหลัก ────────────────────────────────────
function mainMenu() {
  return {
    type: 'flex',
    altText: '🏠 เมนูบ้านน้ำหวาน',
    contents: {
      type: 'bubble',
      styles: { header: { backgroundColor: '#e91e63' } },
      header: {
        type: 'box', layout: 'vertical', paddingAll: '16px',
        contents: [
          { type: 'text', text: '🏠 บ้านน้ำหวาน', color: '#fff', weight: 'bold', size: 'xl' },
          { type: 'text', text: 'เลท 100 · รางวัล 1,000', color: '#fce4ec', size: 'sm' }
        ]
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          {
            type: 'box', layout: 'horizontal', spacing: 'sm',
            contents: [
              { type: 'button', action: { type: 'message', label: '💳 บัตรสมาชิก', text: 'บัตรสมาชิก' }, style: 'primary', color: '#e91e63', flex: 1 },
              { type: 'button', action: { type: 'message', label: '💰 ดูยอด', text: 'ยอด' }, style: 'primary', color: '#ad1457', flex: 1 }
            ]
          },
          {
            type: 'box', layout: 'horizontal', spacing: 'sm',
            contents: [
              { type: 'button', action: { type: 'message', label: '🎯 ช่องของฉัน', text: 'ช่อง' }, style: 'secondary', flex: 1 },
              { type: 'button', action: { type: 'message', label: '📞 ติดต่อแอดมิน', text: 'ติดต่อ' }, style: 'secondary', flex: 1 }
            ]
          },
          { type: 'button', action: { type: 'message', label: '📋 วิธีเล่น', text: 'วิธีเล่น' }, style: 'secondary' }
        ]
      }
    }
  };
}
 
// ─── วิธีเล่น ────────────────────────────────────
function howToPlay() {
  return {
    type: 'flex',
    altText: '📋 วิธีเล่นบ้านน้ำหวาน',
    contents: {
      type: 'bubble',
      body: {
        type: 'box', layout: 'vertical', spacing: 'md',
        contents: [
          { type: 'text', text: '📋 วิธีเล่น', weight: 'bold', size: 'xl', color: '#e91e63' },
          { type: 'separator' },
          { type: 'text', text: '1️⃣ จองช่องที่ต้องการ (เลท 100 บาท/ช่อง)', wrap: true, size: 'sm' },
          { type: 'text', text: '2️⃣ รอแอดมินเปิดเลข', wrap: true, size: 'sm' },
          { type: 'text', text: '3️⃣ ครบ 4 เลขในแถวเดียวกัน = ชนะ!', wrap: true, size: 'sm' },
          { type: 'text', text: '4️⃣ รางวัล 1,000 บาท/ช่องที่ชนะ', wrap: true, size: 'sm' },
          { type: 'separator' },
          { type: 'text', text: '💡 ยิ่งจองมาก โอกาสชนะมากขึ้น!', wrap: true, size: 'sm', color: '#e91e63' }
        ]
      },
      footer: {
        type: 'box', layout: 'vertical',
        contents: [{
          type: 'button',
          action: { type: 'message', label: '🏠 กลับเมนูหลัก', text: 'เมนู' },
          style: 'primary', color: '#e91e63'
        }]
      }
    }
  };
}
 
// ─── ประมวลผลข้อความ ─────────────────────────────
function getReply(userId, text) {
  const msg = text.trim();
  const msgLower = msg.toLowerCase();
 
  if (msgLower.includes('สวัสดี') || msgLower === 'hi' || msgLower === 'hello' || msgLower === 'หวัดดี') {
    return [
      { type: 'text', text: `สวัสดีครับ! 😊\nยินดีต้อนรับสู่ 🏠 บ้านน้ำหวาน` },
      mainMenu()
    ];
  }
 
  if (msgLower.includes('เมนู') || msgLower.includes('menu') || msgLower.includes('help') || msgLower.includes('ช่วย')) {
    return mainMenu();
  }
 
  if (msgLower.includes('บัตรสมาชิก') || msgLower.includes('สมาชิก') || msgLower.includes('การ์ด')) {
    return memberCard(userId);
  }
 
  if (msgLower.includes('ยอด') || msgLower.includes('เงิน') || msgLower.includes('balance')) {
    const c = customers[userId];
    if (!c) return { type: 'text', text: '❌ ไม่พบข้อมูลในระบบ\nกรุณาติดต่อแอดมิน @bnw789 ครับ' };
    return memberCard(userId);
  }
 
  if (msgLower.includes('ช่อง') || msgLower.includes('จอง')) {
    const c = customers[userId];
    if (!c) return { type: 'text', text: '❌ ไม่พบข้อมูลในระบบ\nกรุณาติดต่อแอดมิน @bnw789 ครับ' };
    return {
      type: 'flex',
      altText: `🎯 ช่องของ ${c.name}`,
      contents: {
        type: 'bubble',
        body: {
          type: 'box', layout: 'vertical', spacing: 'md',
          contents: [
            { type: 'text', text: `🎯 ช่องของ ${c.name}`, weight: 'bold', size: 'lg', color: '#e91e63' },
            { type: 'separator' },
            { type: 'box', layout: 'horizontal',
              contents: [
                { type: 'text', text: 'ช่องที่จอง', color: '#888', flex: 1 },
                { type: 'text', text: `${c.slots || 0} ช่อง`, weight: 'bold', color: '#333' }
              ]
            },
            { type: 'box', layout: 'horizontal',
              contents: [
                { type: 'text', text: 'ต้องเปย์', color: '#888', flex: 1 },
                { type: 'text', text: `฿${((c.slots||0)*100).toLocaleString()}`, weight: 'bold', color: '#e91e63' }
              ]
            },
            { type: 'box', layout: 'horizontal',
              contents: [
                { type: 'text', text: 'ยอดคงเหลือ', color: '#888', flex: 1 },
                { type: 'text', text: `฿${(c.balance||0).toLocaleString()}`, weight: 'bold', color: '#27ae60' }
              ]
            }
          ]
        },
        footer: {
          type: 'box', layout: 'vertical',
          contents: [{
            type: 'button', action: { type: 'message', label: '🏠 เมนูหลัก', text: 'เมนู' },
            style: 'primary', color: '#e91e63'
          }]
        }
      }
    };
  }
 
  if (msgLower.includes('ติดต่อ') || msgLower.includes('แอดมิน')) {
    return {
      type: 'flex',
      altText: '📞 ติดต่อแอดมิน',
      contents: {
        type: 'bubble',
        body: {
          type: 'box', layout: 'vertical', spacing: 'md',
          contents: [
            { type: 'text', text: '📞 ติดต่อแอดมิน', weight: 'bold', size: 'xl', color: '#e91e63' },
            { type: 'text', text: '🏠 บ้านน้ำหวาน @bnw789', size: 'sm' },
            { type: 'text', text: '⏰ ตอบทุกวัน 09.00–22.00 น.', size: 'sm', color: '#888' }
          ]
        },
        footer: {
          type: 'box', layout: 'vertical',
          contents: [{
            type: 'button',
            action: { type: 'uri', label: '💬 แชทกับแอดมิน', uri: 'https://line.me/ti/p/~@964epapk' },
            style: 'primary', color: '#e91e63'
          }]
        }
      }
    };
  }
 
  if (msgLower.includes('วิธีเล่น') || msgLower.includes('กติกา')) {
    return howToPlay();
  }
 
  return [
    { type: 'text', text: '😊 สวัสดีครับ บ้านน้ำหวาน' },
    mainMenu()
  ];
}
 
// ─── Webhook ─────────────────────────────────────
app.post('/webhook', (req, res) => {
  console.log('📩 Webhook received at', new Date().toISOString());
 
  const signature = req.headers['x-line-signature'];
  if (!verifySignature(req.rawBody, signature)) {
    console.log('❌ Signature verification failed');
    return res.status(401).send('Unauthorized');
  }
 
  // ตอบ LINE ทันทีว่ารับ event แล้ว (ไม่ต้องรอ reply เสร็จ)
  res.status(200).send('OK');
 
  const events = req.body.events || [];
  console.log(`📨 ${events.length} event(s) received`);
 
  events.forEach(event => {
    console.log('Event type:', event.type, event.message ? `| text: "${event.message.text}"` : '');
 
    if (event.type === 'message' && event.message.type === 'text') {
      try {
        const reply = getReply(event.source.userId, event.message.text);
        replyMessage(event.replyToken, reply)
          .then(result => console.log('✅ Reply sent successfully:', JSON.stringify(result)))
          .catch(err => console.error('🔴 Reply failed:', err.message || err));
      } catch (err) {
        console.error('🔴 Error in getReply():', err.message || err);
      }
    }
 
    if (event.type === 'follow') {
      pushMessage(event.source.userId, [
        { type: 'text', text: 'ยินดีต้อนรับสู่ 🏠 บ้านน้ำหวาน!\nเลท 100 · รางวัล 1,000 ครับ 😊' },
        mainMenu()
      ]).catch(err => console.error('🔴 Push message failed:', err.message || err));
    }
  });
});
 
// ─── API อัปเดตข้อมูลลูกค้า (แอดมินเรียก) ──────
app.post('/update-customer', (req, res) => {
  const { userId, name, balance, slots, totalSpent } = req.body;
  if (!userId || !name) return res.status(400).json({ error: 'Missing userId or name' });
  customers[userId] = { name, balance: balance||0, slots: slots||0, totalSpent: totalSpent||0 };
  res.json({ success: true, customer: customers[userId] });
});
 
app.get('/', (req, res) => {
  res.send('🏠 บ้านน้ำหวาน Line Bot กำลังทำงานอยู่ครับ!');
});
 
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`บ้านน้ำหวาน Bot เริ่มทำงานที่ port ${PORT}`));
 


