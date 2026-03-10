
import './App.css'

function App() {

  return (
    <div>
      <body class="bg-slate-50 text-slate-900">
        <div class="min-h-screen flex">

          <aside class="w-64 bg-white border-r border-slate-200 p-4">
            <div class="font-bold text-lg">LINE Bot Backoffice</div>
            <div class="text-sm text-slate-500 mt-1">Customer Project</div>

            <nav class="mt-6 space-y-1 text-sm">
              <button data-page="documents" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Documents</button>
              <button data-page="faq" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">FAQ / Q&A</button>
              <button data-page="handoff" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Handoff Inbox</button>
              <button data-page="satisfaction" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Satisfaction</button>
              <button data-page="analytics" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Analytics</button>
              <button data-page="bothook" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Bot Hook</button>
              <hr class="my-3" />
              <button data-page="users" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Users & Roles</button>
              <button data-page="settings" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100">Settings</button>
            </nav>

          </aside>


          <main class="flex-1 p-6">

            <div class="flex items-center justify-between gap-4">
              <div>
                <h1 id="pageTitle" class="text-2xl font-bold">Documents</h1>
                <p id="pageDesc" class="text-slate-600 text-sm mt-1">อัปโหลดและจัดการเอกสารสำหรับให้บอทค้นหา/ตอบ</p>
              </div>

              <div id="pageActions" class="flex items-center gap-2">
                <button class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                  onclick="toast('Mock action: Upload')">+ Upload</button>
              </div>
            </div>

            <div class="mt-6 space-y-6">

              <section id="page-documents" class="page">
                <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="ค้นหาเอกสาร / keyword..." />
                  <select class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option>All Categories</option>
                    <option>ไปราชการ</option>
                    <option>การเงิน</option>
                    <option>บุคคล</option>
                  </select>
                  <select class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option>All Tags</option><option>แบบฟอร์ม</option><option>ระเบียบ</option><option>คู่มือ</option>
                  </select>
                  <select class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option>All Status</option><option>Published</option><option>Draft</option>
                  </select>
                </div>

                <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden mt-4">
                  <table class="w-full text-sm">
                    <thead class="bg-slate-50 text-slate-600">
                      <tr>
                        <th class="text-left px-4 py-3">Title</th>
                        <th class="text-left px-4 py-3">Category</th>
                        <th class="text-left px-4 py-3">Tags</th>
                        <th class="text-left px-4 py-3">Updated</th>
                        <th class="text-left px-4 py-3">Status</th>
                        <th class="text-right px-4 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr class="border-t">
                        <td class="px-4 py-3 font-medium">แบบฟอร์มขอไปราชการ</td>
                        <td class="px-4 py-3">ไปราชการ</td>
                        <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-slate-100">แบบฟอร์ม</span></td>
                        <td class="px-4 py-3">2026-02-24</td>
                        <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">Published</span></td>
                        <td class="px-4 py-3 text-right space-x-2">
                          <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('View document')">View</button>
                          <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Edit document')">Edit</button>
                        </td>
                      </tr>
                      <tr class="border-t">
                        <td class="px-4 py-3 font-medium">ระเบียบการเบิกค่าเดินทาง</td>
                        <td class="px-4 py-3">การเงิน</td>
                        <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-slate-100">ระเบียบ</span></td>
                        <td class="px-4 py-3">2026-02-22</td>
                        <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-amber-50 text-amber-700">Draft</span></td>
                        <td class="px-4 py-3 text-right space-x-2">
                          <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('View document')">View</button>
                          <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Edit document')">Edit</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section id="page-faq" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="flex items-center justify-between">
                    <div>
                      <div class="font-bold text-lg">FAQ / Q&A</div>
                      <div class="text-sm text-slate-600 mt-1">กำหนด Keyword/คำถาม → คำตอบที่บอทตอบทันที (เร็วและแม่น)</div>
                    </div>
                    <button class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                      onclick="toast('Mock: Create FAQ')">+ New</button>
                  </div>

                  <div class="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="ค้นหา keyword/คำถาม..." />
                    <select class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                      <option>All Tags</option><option>ไปราชการ</option><option>การเงิน</option>
                    </select>
                    <select class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                      <option>All Status</option><option>Published</option><option>Draft</option>
                    </select>
                  </div>

                  <div class="mt-4 border border-slate-200 rounded-2xl overflow-hidden">
                    <table class="w-full text-sm">
                      <thead class="bg-slate-50 text-slate-600">
                        <tr>
                          <th class="text-left px-4 py-3">Question / Keyword</th>
                          <th class="text-left px-4 py-3">Answer (short)</th>
                          <th class="text-left px-4 py-3">Link Doc</th>
                          <th class="text-left px-4 py-3">Status</th>
                          <th class="text-right px-4 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr class="border-t">
                          <td class="px-4 py-3 font-medium">ขอเอกสารไปราชการ</td>
                          <td class="px-4 py-3 text-slate-700">ดาวน์โหลดแบบฟอร์มได้ที่ลิงก์ด้านล่าง</td>
                          <td class="px-4 py-3"><span class="underline cursor-pointer" onclick="toast('Open linked doc')">แบบฟอร์มขอไปราชการ</span></td>
                          <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">Published</span></td>
                          <td class="px-4 py-3 text-right space-x-2">
                            <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Edit FAQ')">Edit</button>
                          </td>
                        </tr>
                        <tr class="border-t">
                          <td class="px-4 py-3 font-medium">เบิกค่าเดินทางยังไง</td>
                          <td class="px-4 py-3 text-slate-700">โปรดตรวจสอบระเบียบและเอกสารประกอบ</td>
                          <td class="px-4 py-3"><span class="underline cursor-pointer" onclick="toast('Open linked doc')">ระเบียบการเบิกค่าเดินทาง</span></td>
                          <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-amber-50 text-amber-700">Draft</span></td>
                          <td class="px-4 py-3 text-right space-x-2">
                            <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Edit FAQ')">Edit</button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div class="mt-4 text-xs text-slate-500">
                    TOR tip: FAQ ช่วยให้ตอบเร็ว ≤ 3 วินาที โดยไม่ต้องรอ AI (เหมาะกับ requirement performance)
                  </div>
                </div>
              </section>


              <section id="page-broadcast" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="flex items-center justify-between">
                    <div>
                      <div class="font-bold text-lg">Broadcast</div>
                      <div class="text-sm text-slate-600 mt-1">ส่งข้อความประกาศ (กำหนดกลุ่ม/ตั้งเวลา/ติดตามสถานะ)</div>
                    </div>
                    <button class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                      onclick="toast('Mock: Create broadcast job')">+ New Broadcast</button>
                  </div>

                  <div class="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div class="lg:col-span-2 border border-slate-200 rounded-2xl p-4">
                      <div class="font-semibold">Create Broadcast</div>

                      <div class="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label class="text-xs text-slate-600">Audience</label>
                          <select class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                            <option>All users</option>
                            <option>Active in last 7 days</option>
                            <option>Active in last 30 days</option>
                            <option>Custom segment (tags/roles)</option>
                          </select>
                        </div>

                        <div>
                          <label class="text-xs text-slate-600">Schedule</label>
                          <select class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                            <option>Send now</option>
                            <option>Schedule</option>
                          </select>
                        </div>

                        <div class="md:col-span-2">
                          <label class="text-xs text-slate-600">Message</label>
                          <textarea class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" rows="4"
                            placeholder="พิมพ์ข้อความประกาศ..."></textarea>
                          <div class="text-xs text-slate-500 mt-1">รองรับข้อความ + ลิงก์เอกสาร (URL) + Rich message (ถ้าต้องการ)</div>
                        </div>

                        <div>
                          <label class="text-xs text-slate-600">Attach Document (optional)</label>
                          <select class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                            <option>None</option>
                            <option>แบบฟอร์มขอไปราชการ</option>
                            <option>ระเบียบการเบิกค่าเดินทาง</option>
                          </select>
                        </div>

                        <div>
                          <label class="text-xs text-slate-600">Estimated recipients</label>
                          <div class="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">2,340 users</div>
                        </div>
                      </div>

                      <div class="mt-4 flex gap-2 justify-end">
                        <button class="px-4 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-50" onclick="toast('Mock: Save draft')">Save draft</button>
                        <button class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800" onclick="toast('Mock: Send broadcast')">Send</button>
                      </div>
                    </div>

                    <div class="border border-slate-200 rounded-2xl p-4 bg-slate-50">
                      <div class="font-semibold">Monthly quota (TOR)</div>
                      <div class="mt-2 text-sm text-slate-700">
                        Target: <span class="font-semibold">15,000</span> messages / month
                      </div>
                      <div class="mt-3">
                        <div class="text-xs text-slate-600">Used</div>
                        <div class="w-full bg-white border border-slate-200 rounded-xl overflow-hidden h-3 mt-1">
                          <div class="h-3 bg-slate-900 w-[32%]"></div>
                        </div>
                        <div class="text-xs text-slate-500 mt-1">4,800 / 15,000 (32%)</div>
                      </div>

                      <div class="mt-4 text-xs text-slate-600">
                        หมายเหตุ: โควต้าจริงขึ้นกับ LINE OA plan/credits ของลูกค้า (ระบบเราทำ UI + ตรวจนับจาก log ได้)
                      </div>
                    </div>
                  </div>

                  <div class="mt-5 border border-slate-200 rounded-2xl overflow-hidden">
                    <table class="w-full text-sm">
                      <thead class="bg-slate-50 text-slate-600">
                        <tr>
                          <th class="text-left px-4 py-3">Job</th>
                          <th class="text-left px-4 py-3">Audience</th>
                          <th class="text-left px-4 py-3">Schedule</th>
                          <th class="text-left px-4 py-3">Status</th>
                          <th class="text-right px-4 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr class="border-t">
                          <td class="px-4 py-3 font-medium">ประกาศปิดปรับปรุงระบบ</td>
                          <td class="px-4 py-3">All users</td>
                          <td class="px-4 py-3">Send now</td>
                          <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">Sent</span></td>
                          <td class="px-4 py-3 text-right space-x-2">
                            <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Mock: View report')">Report</button>
                          </td>
                        </tr>
                        <tr class="border-t">
                          <td class="px-4 py-3 font-medium">แจ้งเตือนการอบรม</td>
                          <td class="px-4 py-3">Active 7 days</td>
                          <td class="px-4 py-3">2026-03-01 09:00</td>
                          <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-amber-50 text-amber-700">Scheduled</span></td>
                          <td class="px-4 py-3 text-right space-x-2">
                            <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Mock: Cancel job')">Cancel</button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <section id="page-handoff" class="page hidden">
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div class="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5">
                    <div class="flex items-center justify-between">
                      <div>
                        <div class="font-bold text-lg">Handoff Inbox</div>
                        <div class="text-sm text-slate-600 mt-1">คำถามที่บอทตอบไม่ได้ → ส่งต่อให้เจ้าหน้าที่ตอบ / สร้าง FAQ ใหม่</div>
                      </div>
                      <div class="flex items-center gap-2">
                        <select class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                          <option>All</option>
                          <option>Unassigned</option>
                          <option>In progress</option>
                          <option>Resolved</option>
                        </select>
                      </div>
                    </div>

                    <div class="mt-4 border border-slate-200 rounded-2xl overflow-hidden">
                      <table class="w-full text-sm">
                        <thead class="bg-slate-50 text-slate-600">
                          <tr>
                            <th class="text-left px-4 py-3">User</th>
                            <th class="text-left px-4 py-3">Question</th>
                            <th class="text-left px-4 py-3">Time</th>
                            <th class="text-left px-4 py-3">Status</th>
                            <th class="text-right px-4 py-3">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr class="border-t">
                            <td class="px-4 py-3 font-medium">U0xx...12</td>
                            <td class="px-4 py-3">ขอเอกสารแต่งตั้งกรรมการสอบ</td>
                            <td class="px-4 py-3">10:12</td>
                            <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-rose-50 text-rose-700">Unanswered</span></td>
                            <td class="px-4 py-3 text-right space-x-2">
                              <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="openTicket('U0xx...12','ขอเอกสารแต่งตั้งกรรมการสอบ')">Open</button>
                            </td>
                          </tr>
                          <tr class="border-t">
                            <td class="px-4 py-3 font-medium">U0aa...77</td>
                            <td class="px-4 py-3">เบิกค่าเดินทางต้องใช้เอกสารอะไรบ้าง</td>
                            <td class="px-4 py-3">09:40</td>
                            <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-amber-50 text-amber-700">In progress</span></td>
                            <td class="px-4 py-3 text-right space-x-2">
                              <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="openTicket('U0aa...77','เบิกค่าเดินทางต้องใช้เอกสารอะไรบ้าง')">Open</button>
                            </td>
                          </tr>
                          <tr class="border-t">
                            <td class="px-4 py-3 font-medium">U0bb...33</td>
                            <td class="px-4 py-3">ขอแบบฟอร์มไปราชการ</td>
                            <td class="px-4 py-3">เมื่อวาน</td>
                            <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">Resolved</span></td>
                            <td class="px-4 py-3 text-right">
                              <button class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" onclick="toast('Mock: View resolution')">View</button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div class="mt-4 text-xs text-slate-500">
                      TOR mapping: “หากบอทตอบไม่ได้ ส่งต่อเจ้าหน้าที่” → หน้านี้คือคิวให้เจ้าหน้าที่ตอบ + แปลงเป็น FAQ ได้
                    </div>
                  </div>

                  <div class="bg-white border border-slate-200 rounded-2xl p-5">
                    <div class="font-bold text-lg">Ticket</div>
                    <div class="text-sm text-slate-600 mt-1">ตอบกลับผู้ใช้ + สร้าง FAQ จากคำตอบ</div>

                    <div class="mt-4">
                      <label class="text-xs text-slate-600">User</label>
                      <div id="tkUser" class="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">-</div>
                    </div>

                    <div class="mt-3">
                      <label class="text-xs text-slate-600">Question</label>
                      <div id="tkQuestion" class="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">-</div>
                    </div>

                    <div class="mt-3">
                      <label class="text-xs text-slate-600">Staff Reply</label>
                      <textarea class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" rows="5"
                        placeholder="พิมพ์คำตอบเจ้าหน้าที่..."></textarea>
                    </div>

                    <div class="mt-3 grid grid-cols-1 gap-2">
                      <button class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                        onclick="toast('Mock: Send reply to user via LINE')">Send reply to LINE</button>

                      <button class="px-4 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-50"
                        onclick="toast('Mock: Convert to FAQ (Question+Answer)')">Convert to FAQ</button>

                      <button class="px-4 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-50"
                        onclick="toast('Mock: Link to Document')">Link Document</button>
                    </div>
                  </div>
                </div>
              </section>


              <section id="page-satisfaction" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="flex items-center justify-between">
                    <div>
                      <div class="font-bold text-lg">Satisfaction Report</div>
                      <div class="text-sm text-slate-600 mt-1">รายงานความพึงพอใจจากผู้ใช้งาน (👍/👎 หรือ 1–5 ดาว)</div>
                    </div>
                    <div class="flex items-center gap-2">
                      <input type="date" class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
                      <input type="date" class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
                      <button class="px-4 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-50" onclick="toast('Mock: Apply filter')">Apply</button>
                    </div>
                  </div>

                  <div class="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div class="rounded-2xl border border-slate-200 bg-white p-4">
                      <div class="text-xs text-slate-500">Total feedback</div>
                      <div class="text-2xl font-bold mt-1">1,240</div>
                    </div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4">
                      <div class="text-xs text-slate-500">Positive (👍)</div>
                      <div class="text-2xl font-bold mt-1">1,020</div>
                      <div class="text-xs text-slate-500 mt-1">82.3%</div>
                    </div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4">
                      <div class="text-xs text-slate-500">Negative (👎)</div>
                      <div class="text-2xl font-bold mt-1">220</div>
                      <div class="text-xs text-slate-500 mt-1">17.7%</div>
                    </div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4">
                      <div class="text-xs text-slate-500">Avg rating</div>
                      <div class="text-2xl font-bold mt-1">4.3</div>
                      <div class="text-xs text-slate-500 mt-1">out of 5</div>
                    </div>
                  </div>

                  <div class="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="border border-slate-200 rounded-2xl p-4">
                      <div class="font-semibold">Top failed intents (จาก 👎)</div>
                      <div class="mt-3 space-y-2 text-sm">
                        <div class="flex items-center justify-between">
                          <div>เอกสารเฉพาะทาง/ไม่พบในระบบ</div>
                          <div class="text-slate-600">84</div>
                        </div>
                        <div class="flex items-center justify-between">
                          <div>ขั้นตอนการเงิน/เบิกจ่ายซับซ้อน</div>
                          <div class="text-slate-600">61</div>
                        </div>
                        <div class="flex items-center justify-between">
                          <div>ติดต่อเจ้าหน้าที่</div>
                          <div class="text-slate-600">29</div>
                        </div>
                      </div>
                    </div>

                    <div class="border border-slate-200 rounded-2xl p-4">
                      <div class="font-semibold">Recent feedback</div>
                      <div class="mt-3 border border-slate-200 rounded-2xl overflow-hidden">
                        <table class="w-full text-sm">
                          <thead class="bg-slate-50 text-slate-600">
                            <tr>
                              <th class="text-left px-3 py-2">Time</th>
                              <th class="text-left px-3 py-2">User</th>
                              <th class="text-left px-3 py-2">Score</th>
                              <th class="text-left px-3 py-2">Context</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr class="border-t">
                              <td class="px-3 py-2">10:15</td>
                              <td class="px-3 py-2">U0xx...12</td>
                              <td class="px-3 py-2">👎</td>
                              <td class="px-3 py-2">ค้นหาเอกสารไม่พบ</td>
                            </tr>
                            <tr class="border-t">
                              <td class="px-3 py-2">09:58</td>
                              <td class="px-3 py-2">U0aa...77</td>
                              <td class="px-3 py-2">👍</td>
                              <td class="px-3 py-2">ตอบจาก FAQ</td>
                            </tr>
                            <tr class="border-t">
                              <td class="px-3 py-2">เมื่อวาน</td>
                              <td class="px-3 py-2">U0bb...33</td>
                              <td class="px-3 py-2">4 ⭐</td>
                              <td class="px-3 py-2">ส่งลิงก์เอกสาร</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div class="mt-3 text-xs text-slate-500">
                        TOR mapping: “รายงานความพึงพอใจผู้ใช้งาน” → ต้องมี flow ในแชทให้กดให้คะแนน แล้วเก็บลง DB
                      </div>
                    </div>
                  </div>
                </div>
              </section>


              <section id="page-analytics" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="font-bold text-lg">Analytics (MVP)</div>
                  <div class="text-sm text-slate-600 mt-1">DAU, Messages/day, Top keywords, Avg response time, FAQ hit rate</div>
                  <div class="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div class="rounded-2xl border border-slate-200 bg-white p-4"><div class="text-xs text-slate-500">DAU</div><div class="text-2xl font-bold mt-1">512</div></div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4"><div class="text-xs text-slate-500">Messages</div><div class="text-2xl font-bold mt-1">3,902</div></div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4"><div class="text-xs text-slate-500">FAQ hit</div><div class="text-2xl font-bold mt-1">61%</div></div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-4"><div class="text-xs text-slate-500">Avg RT</div><div class="text-2xl font-bold mt-1">820ms</div></div>
                  </div>
                  <div class="mt-4 text-xs text-slate-500">Mock only: กราฟจริงค่อยต่อ Chart.js/Recharts ตอนทำ UI จริง</div>
                </div>
              </section>

              <section id="page-bothook" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">

                  <div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="border border-slate-200 rounded-2xl p-4">
                      <div class="font-semibold">LINE API Key</div>

                      <div class="mt-3">
                        <label class="text-xs text-slate-600">API Line Base</label>
                        <input id="lineApiBaseUrl" type="password" class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="xxxxx.xxxxx.xxx.xxx.xxxx" />
                        <span id="togglePassword">👁️</span>
                      </div>
                      <div class="mt-3 flex gap-2">
                        <button id="lineGetKeyBtn" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800">Connect API Key from LINE</button>
                      </div>
                      <div id="lineApiKeyMeta" class="mt-2 text-xs text-slate-500">Use header: Authorization: Bearer &lt;token&gt;</div>
                    </div>

                    <div class="border border-slate-200 rounded-2xl p-4">
                      <div class="font-semibold">Test search</div>
                      <div class="mt-2">
                        <input class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="พิมพ์คำถาม เช่น ขอเอกสารไปราชการ" />
                        <button class="mt-2 w-full px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                          onclick="toast('Mock: Run search /api/bot/search')">Run</button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section id="page-users" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="font-bold text-lg">Users & Roles</div>
                  <div class="text-sm text-slate-600 mt-1">MVP แนะนำ 2 role: Admin / Editor</div>
                </div>
              </section>

              <section id="page-settings" class="page hidden">
                <div class="bg-white border border-slate-200 rounded-2xl p-5">
                  <div class="font-bold text-lg">Settings</div>
                  <div class="text-sm text-slate-600 mt-1">ตั้งค่าโปรเจกต์/ข้อความ fallback/การเก็บ log</div>
                </div>
              </section>

            </div>
          </main>
        </div>
      </body>

    </div>
  )
}

export default App
