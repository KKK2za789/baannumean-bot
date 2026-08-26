const express = require('express');
const crypto = require('crypto');
const https = require('https');

const app = express();

// ===== ตั้งค่าตรงนี้ =====
const CHANNEL_SECRET = 'ee9bc8491b5d0940a1b0262c40deb7be';
const CHANNEL_ACCESS_TOKEN = 'iFGdTu0mCMJQvIZrmZYm+5/U7CAMwzHvcSamF7Z6VqCfDocudo4sK+xn4Jc2FoJmT49yKObfhJw8KTNiB3XO7HD+kJhBNcr5Ba4gMCFoqmzduX5UqI0r9gBBOVXQh0adLzQPaAp/1RFRJ5oxCtveegdB04t89/1O/w1cDnyilFU=';
// =========================

// ข้อมูลลูกค้า (เพิ่มได้เรื่อยๆ)
// key = Line User ID, value = ข้อมูลลูกค้า
const customers = {
  // ตัวอย่าง — จะเพิ่มลูกค้าจริงทีหลัง
  // "Uxxxxxxxxx": { name: "อาท", balance: 1500, slots: 3 }
};

app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

// ตรวจสอบ signature จาก Line
function verifySignature(body, signature) {
  const hash = crypto
    .createHmac('SHA256', CHANNEL_SECRET)
    .update(body)
    .digest('base64');
  return hash === signature;
}

// ส่งข้อความกลับหา Line
function replyMessage(replyToken, messages) {
  const body = JSON.stringify({
    replyToken,
    messages: Array.isArray(messages) ? messages : [messages]
  });

  const options = {
    hostname: 'api.line.me',
    path: '/v2/bot/message/reply',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${CHANNEL_ACCESS_TOKEN}`,
      'Content-Length': Buffer.byteLength(body)
    }
  };

  const req = https.request(options);
  req.write(body);
  req.end();
}

// สร้างข้อความตอบกลับ
function getReply(userId, text) {
  const msg = text.trim().toLowerCase();
  const customer = customers[userId];

  // ทักทาย
  if (msg.includes('สวัสดี') || msg.includes('หวัดดี') || msg === 'hi' || msg === 'hello') {
    const name = customer ? customer.name : 'น้องใหม่';
    return {
      type: 'text',
      text: `สวัสดีครับ คุณ${name} 😊\n🏠 บ้านน้ำหวาน @bnw789\nเลท 100 รับ 1,000\n\nพิมพ์ได้เลยครับ:\n💰 "ยอด" — ดูยอดเงิน\n🎯 "ช่อง" — ดูช่องที่จอง\n📞 "ติดต่อ" — ติดต่อแอดมิน`
    };
  }

  // ดูยอดเงิน
  if (msg.includes('ยอด') || msg.includes('เงิน') || msg.includes('balance')) {
    if (!customer) {
      return {
        type: 'text',
        text: `❌ ไม่พบข้อมูลของคุณในระบบครับ\n\nกรุณาติดต่อแอดมินเพื่อลงทะเบียนครับ 😊\n📞 Line: @bnw789`
      };
    }
    return {
      type: 'text',
      text: `💰 ยอดเงินของคุณ${customer.name}\n─────────────────\n✅ คงเหลือ: ฿${customer.balance.toLocaleString()}\n🎯 ช่องที่จอง: ${customer.slots} ช่อง\n💵 ต้องเปย์: ฿${(customer.slots * 100).toLocaleString()}\n─────────────────\n🏠 บ้านน้ำหวาน @bnw789`
    };
  }

  // ดูช่องที่จอง
  if (msg.includes('ช่อง') || msg.includes('จอง')) {
    if (!customer) {
      return {
        type: 'text',
        text: `❌ ไม่พบข้อมูลของคุณในระบบครับ\n\nกรุณาติดต่อแอดมินเพื่อลงทะเบียนครับ 😊`
      };
    }
    return {
      type: 'text',
      text: `🎯 ช่องที่จองของคุณ${customer.name}\n─────────────────\nจองอยู่: ${customer.slots} ช่อง\nค่าเล่น: ฿${(customer.slots * 100).toLocaleString()}\n─────────────────\n🏠 บ้านน้ำหวาน @bnw789`
    };
  }

  // ติดต่อแอดมิน
  if (msg.includes('ติดต่อ') || msg.includes('แอดมิน') || msg.includes('admin')) {
    return {
      type: 'text',
      text: `📞 ติดต่อแอดมินได้เลยครับ\n🏠 บ้านน้ำหวาน\n📱 Line OA: @bnw789\n⏰ ตอบทุกวัน 09.00-22.00 น.`
    };
  }

  // ช่วยเหลือ / เมนู
  if (msg.includes('เมนู') || msg.includes('help') || msg.includes('ช่วย')) {
    return {
      type: 'text',
      text: `🏠 บ้านน้ำหวาน @bnw789\nเลท 100 รับ 1,000\n─────────────────\n📋 คำสั่งที่ใช้ได้:\n\n💰 พิมพ์ "ยอด" — ดูยอดเงินคงเหลือ\n🎯 พิมพ์ "ช่อง" — ดูช่องที่จองอยู่\n📞 พิมพ์ "ติดต่อ" — ติดต่อแอดมิน\n─────────────────\nขอบคุณที่ใช้บริการครับ 🌸`
    };
  }

  // ไม่เข้าใจ
  return {
    type: 'text',
    text: `😊 สวัสดีครับ บ้านน้ำหวาน\n\nพิมพ์คำสั่งได้เลยครับ:\n💰 "ยอด" — ดูยอดเงิน\n🎯 "ช่อง" — ดูช่องที่จอง\n📞 "ติดต่อ" — ติดต่อแอดมิน\n❓ "เมนู" — ดูคำสั่งทั้งหมด`
  };
}

// รับ Webhook จาก Line
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-line-signature'];
  
  if (!verifySignature(req.rawBody, signature)) {
    return res.status(401).send('Unauthorized');
  }

  const events = req.body.events || [];
  
  events.forEach(event => {
    if (event.type === 'message' && event.message.type === 'text') {
      const userId = event.source.userId;
      const text = event.message.text;
      const reply = getReply(userId, text);
      replyMessage(event.replyToken, reply);
    }
  });

  res.status(200).send('OK');
});

// Health check
app.get('/', (req, res) => {
  res.send('🏠 บ้านน้ำหวาน Line Bot กำลังทำงานอยู่ครับ!');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`บ้านน้ำหวาน Bot เริ่มทำงานที่ port ${PORT}`);
});
