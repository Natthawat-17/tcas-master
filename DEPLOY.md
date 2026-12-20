# คู่มือ Host เว็บ TCAS Master ขึ้นออนไลน์ฟรี 100% (GitHub + Render + Turso)

โครงสร้างและขั้นตอนเดียวกับโปรเจกต์ `pybuddy-grader` ที่คุณเคย Deploy ไว้เลยครับ ใช้เวลาประมาณ 5 นาทีและฟรีไม่ต้องผูกบัตรเครดิต:

---

## ขั้นที่ 1: สร้างฐานข้อมูลถาวรฟรีบน Turso (เก็บคะแนนและประวัติการสอบไม่ให้หาย)
1. เข้า [https://turso.tech](https://turso.tech) → ล็อกอินด้วย GitHub
2. กด **Create Database**
   - ตั้งชื่อ เช่น `tcas-master`
   - เลือก Group / Region ใกล้ไทย (**Singapore** หรือ **Tokyo**)
3. เข้าหน้า Database ที่สร้าง → กด **Create Token** (หรือ **Connect**) แล้วคัดลอก 2 ค่าเก็บไว้:
   - `TURSO_DATABASE_URL` (ขึ้นต้นด้วย `libsql://...`)
   - `TURSO_AUTH_TOKEN` (ข้อความยาวๆ)

---

## ขั้นที่ 2: สร้าง Repository บน GitHub แล้ว Push โค้ดขึ้นไป
*(ระบบได้ `git init` และ Commit โค้ดทั้งหมดไว้ในเครื่องให้เรียบร้อยแล้ว)*

1. เปิด [https://github.com/new](https://github.com/new) สร้าง Repository ใหม่ชื่อ **`tcas-master`** (เลือก Public หรือ Private ก็ได้, ไม่ต้องติ๊ก Add README)
2. รันคำสั่ง 2 บรรทัดนี้ใน PowerShell ที่โฟลเดอร์ `c:\Users\natth\Desktop\Tcas`:
```powershell
git remote add origin https://github.com/Natthawat-17/tcas-master.git
git push -u origin main
```

---

## ขั้นที่ 3: Deploy อัตโนมัติบน Render (Singapore)
1. เข้า [https://dashboard.render.com](https://dashboard.render.com) → กด **New +** → เลือก **Blueprint**
2. เลือก Repository **`Natthawat-17/tcas-master`** (Render จะอ่านไฟล์ `render.yaml` ให้ครบอัตโนมัติ)
3. กรอกค่า Environment Variables 3 ช่อง:
   - `ADMIN_PASSWORD` = รหัสผ่านเข้าหน้า `/admin` ที่คุณต้องการ (เช่น `myadmin2026`)
   - `TURSO_DATABASE_URL` = URL จาก Turso
   - `TURSO_AUTH_TOKEN` = Token จาก Turso
4. กด **Apply** รอประมาณ 2–3 นาที จะได้ลิงก์ออนไลน์จริง เช่น `https://tcas-master-prep.onrender.com` พร้อมใช้งานทันที!

> 💡 ระบบ seed ข้อสอบทั้งหมด **54 ชุด (1,001 ข้อ)** ถูกปรับให้ยิงแบบ Batch transaction + เช็ก `seed_version` จึงบูตบน Render + Turso รวดเร็วมากภายในไม่กี่วินาที

---

## ขั้นที่ 4 (แนะนำ): ทำให้เว็บตื่น 24 ชม. ไม่ต้องรอโหลด
1. เข้า [https://cron-job.org](https://cron-job.org) หรือ [https://uptimerobot.com](https://uptimerobot.com) (ฟรี)
2. สร้าง Cron/Monitor ยิง HTTP `GET` ทุกๆ **10 นาที** มาที่:
   `https://<ชื่อเว็บของคุณ>.onrender.com/api/health`
