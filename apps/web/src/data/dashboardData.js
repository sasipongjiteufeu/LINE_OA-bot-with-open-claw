export const navItems = [
  { key: 'documents', label: 'เอกสาร' },
  { key: 'faq', label: 'คำถามที่พบบ่อย' },
  { key: 'handoff', label: 'กล่องข้อความส่งต่อ' },
  { key: 'satisfaction', label: 'แดชบอร์ด' },
  { key: 'analytics', label: 'รายงานวิเคราะห์' },
  { key: 'bothook', label: 'บอทฮุก' },
  { key: 'users', label: 'ผู้ใช้และสิทธิ์' },
  { key: 'settings', label: 'ตั้งค่า' },
]

export const pageMeta = {
  documents: {
    title: 'เอกสาร',
    description: 'อัปโหลดและจัดการเอกสารสำหรับให้บอทค้นหาและตอบกลับได้แม่นยำขึ้น',
    action: 'อัปโหลด',
  },
  faq: {
    title: 'คำถามที่พบบ่อย',
    description: 'กำหนดคีย์เวิร์ดและคำตอบสั้นสำหรับคำถามที่พบบ่อย',
    action: 'เพิ่มคำถาม',
  },
  handoff: {
    title: 'กล่องข้อความส่งต่อ',
    description: 'คำถามที่บอทยังตอบไม่ได้และต้องส่งต่อให้เจ้าหน้าที่',
  },
  satisfaction: {
    title: 'แดชบอร์ด',
    description: 'สรุปผลตอบรับของผู้ใช้งานจากคะแนนและรีแอ็กชัน',
  },
  analytics: {
    title: 'รายงานวิเคราะห์',
    description: 'มุมมองภาพรวมของการใช้งานบอทแบบ MVP',
  },
  bothook: {
    title: 'บอทฮุก',
    description: 'ตั้งค่าการเชื่อมต่อ LINE API และทดสอบการส่งข้อความ',
  },
  users: {
    title: 'ผู้ใช้และสิทธิ์',
    description: 'กำหนดสิทธิ์เข้าถึงสำหรับทีมแอดมินและผู้แก้ไขข้อมูล',
  },
  settings: {
    title: 'ตั้งค่า',
    description: 'ตั้งค่า fallback, logging และค่าพื้นฐานของระบบ',
  },
}

export const documents = [
  {
    title: 'แบบฟอร์มขอไปราชการ',
    category: 'ไปราชการ',
    tag: 'แบบฟอร์ม',
    updated: '2026-02-24',
    status: 'เผยแพร่',
    tone: 'emerald',
  },
  {
    title: 'ระเบียบการเบิกค่าเดินทาง',
    category: 'การเงิน',
    tag: 'ระเบียบ',
    updated: '2026-02-22',
    status: 'ฉบับร่าง',
    tone: 'amber',
  },
]

export const faqs = [
  {
    question: 'ขอเอกสารไปราชการ',
    answer: 'ดาวน์โหลดแบบฟอร์มได้จากลิงก์เอกสารที่แนบไว้',
    linkedDocument: 'แบบฟอร์มขอไปราชการ',
    status: 'เผยแพร่',
    tone: 'emerald',
  },
  {
    question: 'เบิกค่าเดินทางยังไง',
    answer: 'โปรดตรวจสอบระเบียบและเอกสารประกอบก่อนยื่นคำขอ',
    linkedDocument: 'ระเบียบการเบิกค่าเดินทาง',
    status: 'ฉบับร่าง',
    tone: 'amber',
  },
]

export const tickets = [
  {
    user: 'U0xx...12',
    question: 'ขอเอกสารแต่งตั้งกรรมการสอบ',
    time: '10:12',
    status: 'ยังไม่ตอบ',
    tone: 'rose',
  },
  {
    user: 'U0aa...77',
    question: 'เบิกค่าเดินทางต้องใช้เอกสารอะไรบ้าง',
    time: '09:40',
    status: 'กำลังดำเนินการ',
    tone: 'amber',
  },
  {
    user: 'U0bb...33',
    question: 'ขอแบบฟอร์มไปราชการ',
    time: 'เมื่อวาน',
    status: 'แก้ไขแล้ว',
    tone: 'emerald',
  },
]

export const metrics = [
  { label: 'ผู้ใช้รายวัน', value: '512' },
  { label: 'ข้อความ', value: '3,902' },
  { label: 'ตอบจาก FAQ', value: '61%' },
  { label: 'เวลาตอบเฉลี่ย', value: '820ms' },
]

export const feedbackMetrics = [
  { label: 'ผลตอบรับทั้งหมด', value: '1,240', detail: 'ทั้งหมดในช่วงเวลาที่เลือก' },
  { label: 'เชิงบวก', value: '1,020', detail: '82.3%' },
  { label: 'เชิงลบ', value: '220', detail: '17.7%' },
  { label: 'คะแนนเฉลี่ย', value: '4.3', detail: 'จาก 5' },
]

export const recentFeedback = [
  { time: '10:15', user: 'U0xx...12', score: 'ไม่พอใจ', context: 'ค้นหาเอกสารไม่พบ' },
  { time: '09:58', user: 'U0aa...77', score: 'พอใจ', context: 'ตอบจาก FAQ' },
  { time: 'เมื่อวาน', user: 'U0bb...33', score: '4 ดาว', context: 'ส่งลิงก์เอกสาร' },
]
