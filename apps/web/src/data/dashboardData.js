export const navItems = [
  { key: 'documents', label: 'เอกสาร' },
  { key: 'handoff', label: 'กล่องข้อความส่งต่อ' },
  { key: 'satisfaction', label: 'แดชบอร์ด' },
  { key: 'bothook', label: 'บอทฮุก' },
  { key: 'users', label: 'Login Users' },
]

export const pageMeta = {
  documents: {
    title: 'เอกสาร',
    description: 'อัปโหลดและจัดการเอกสารสำหรับให้บอทค้นหาและตอบกลับได้แม่นยำขึ้น',
    action: 'อัปโหลด',
  },
  handoff: {
    title: 'กล่องข้อความส่งต่อ',
    description: 'คำถามที่บอทยังตอบไม่ได้และต้องส่งต่อให้เจ้าหน้าที่',
  },
  satisfaction: {
    title: 'แดชบอร์ด',
    description: 'สรุปผลตอบรับของผู้ใช้งานจากคะแนนและรีแอ็กชัน',
  },
  bothook: {
    title: 'บอทฮุก',
    description: 'ตั้งค่าการเชื่อมต่อ LINE API และทดสอบการส่งข้อความ',
  },
  users: {
    title: 'Login Users',
    description: 'Add, edit, and delete dashboard login credentials stored securely in the database.',
  },
}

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
