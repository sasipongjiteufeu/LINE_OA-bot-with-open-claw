export const navItems = [
  { key: 'documents', label: 'Documents' },
  { key: 'faq', label: 'FAQ / Q&A' },
  { key: 'handoff', label: 'Handoff Inbox' },
  { key: 'satisfaction', label: 'Satisfaction' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'bothook', label: 'Bot Hook' },
  { key: 'users', label: 'Users & Roles' },
  { key: 'settings', label: 'Settings' },
]

export const pageMeta = {
  documents: {
    title: 'Documents',
    description: 'อัปโหลดและจัดการเอกสารสำหรับให้บอทค้นหาและตอบกลับได้แม่นขึ้น',
    action: 'Upload',
  },
  faq: {
    title: 'FAQ / Q&A',
    description: 'กำหนดคีย์เวิร์ดและคำตอบสั้นสำหรับคำถามที่พบบ่อย',
    action: 'New FAQ',
  },
  handoff: {
    title: 'Handoff Inbox',
    description: 'คำถามที่บอทยังตอบไม่ได้และต้องส่งต่อให้เจ้าหน้าที่',
  },
  satisfaction: {
    title: 'Satisfaction Report',
    description: 'สรุปผลตอบรับของผู้ใช้งานจากคะแนนและรีแอ็กชัน',
  },
  analytics: {
    title: 'Analytics',
    description: 'มุมมองภาพรวมของการใช้งานบอทแบบ MVP',
  },
  bothook: {
    title: 'Bot Hook',
    description: 'ตั้งค่าการเชื่อมต่อ LINE API และทดสอบคำค้น',
  },
  users: {
    title: 'Users & Roles',
    description: 'กำหนดสิทธิ์เข้าถึงสำหรับทีมแอดมินและผู้แก้ไขข้อมูล',
  },
  settings: {
    title: 'Settings',
    description: 'ตั้งค่า fallback, logging และค่าพื้นฐานของระบบ',
  },
}

export const documents = [
  {
    title: 'แบบฟอร์มขอไปราชการ',
    category: 'ไปราชการ',
    tag: 'แบบฟอร์ม',
    updated: '2026-02-24',
    status: 'Published',
    tone: 'emerald',
  },
  {
    title: 'ระเบียบการเบิกค่าเดินทาง',
    category: 'การเงิน',
    tag: 'ระเบียบ',
    updated: '2026-02-22',
    status: 'Draft',
    tone: 'amber',
  },
]

export const faqs = [
  {
    question: 'ขอเอกสารไปราชการ',
    answer: 'ดาวน์โหลดแบบฟอร์มได้ที่ลิงก์ด้านล่าง',
    linkedDocument: 'แบบฟอร์มขอไปราชการ',
    status: 'Published',
    tone: 'emerald',
  },
  {
    question: 'เบิกค่าเดินทางยังไง',
    answer: 'โปรดตรวจสอบระเบียบและเอกสารประกอบ',
    linkedDocument: 'ระเบียบการเบิกค่าเดินทาง',
    status: 'Draft',
    tone: 'amber',
  },
]

export const tickets = [
  {
    user: 'U0xx...12',
    question: 'ขอเอกสารแต่งตั้งกรรมการสอบ',
    time: '10:12',
    status: 'Unanswered',
    tone: 'rose',
  },
  {
    user: 'U0aa...77',
    question: 'เบิกค่าเดินทางต้องใช้เอกสารอะไรบ้าง',
    time: '09:40',
    status: 'In progress',
    tone: 'amber',
  },
  {
    user: 'U0bb...33',
    question: 'ขอแบบฟอร์มไปราชการ',
    time: 'เมื่อวาน',
    status: 'Resolved',
    tone: 'emerald',
  },
]

export const metrics = [
  { label: 'DAU', value: '512' },
  { label: 'Messages', value: '3,902' },
  { label: 'FAQ hit', value: '61%' },
  { label: 'Avg RT', value: '820ms' },
]

export const feedbackMetrics = [
  { label: 'Total feedback', value: '1,240', detail: 'ทั้งหมดในช่วงเวลาที่เลือก' },
  { label: 'Positive', value: '1,020', detail: '82.3%' },
  { label: 'Negative', value: '220', detail: '17.7%' },
  { label: 'Avg rating', value: '4.3', detail: 'out of 5' },
]

export const recentFeedback = [
  { time: '10:15', user: 'U0xx...12', score: '👎', context: 'ค้นหาเอกสารไม่พบ' },
  { time: '09:58', user: 'U0aa...77', score: '👍', context: 'ตอบจาก FAQ' },
  { time: 'เมื่อวาน', user: 'U0bb...33', score: '4 ⭐', context: 'ส่งลิงก์เอกสาร' },
]