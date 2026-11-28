# Scrumification

**Scrum + Gamification** — เว็บแอปที่ทำให้การทำงานแบบ Scrum เป็นเกม
ผู้เล่นถูกแบ่งเป็นทีม ("มกุล") ทีมสะสมแต้มจากการเช็กอินกิจกรรมและการได้ achievement แล้วนำแต้มไปแลกไอเทมในร้านค้า
และแข่งกันบน Leaderboard

## Features

- **Login / RBAC** — ผู้ใช้, ทีม, พี่เลี้ยง และ admin (`ScrumMaster`, `Administrator`)
- **Dashboard** — ภาพรวมกิจกรรม, achievement และแจ้งเตือนไอเทมที่ได้รับอนุมัติ
- **Challenger** — ดูสมาชิกของแต่ละทีม
- **Main reward** — เช็กอินกิจกรรมตามช่วงเวลาที่กำหนด
- **Shopping** — ใช้แต้มซื้อไอเทม (Common / Daily / Special) และส่งคำขอใช้ไอเทมให้ admin อนุมัติ
- **Leaderboard** — อันดับแต้มทีมและ achievement รายบุคคล
- **Kanban board** — บอร์ดงานของทีม (ตอนนี้ยังเป็นแค่ UI)
- **Admin** — จัดการ Users (รองรับ import CSV), Groups, Roles, Assign Role, Activity, Achievement, Individual, Shop, Work,
  Request Item พร้อม Activity Report และ Achievement Report

## Tech Stack

- PHP 7.4 + **CodeIgniter 3.1.4**
- MariaDB 10.4 / MySQL 5.7+ (`mysqli`)
- **AdminLTE 2.4.18** (Bootstrap 3, jQuery) พร้อม DataTables, select2, toastr, OwlCarousel2, moment, Flot
- **Robot Framework + SeleniumLibrary** สำหรับ E2E test
- Apache `mod_rewrite` หรือ IIS

## Getting Started

### Requirements

- PHP 7.4 (CodeIgniter 3.1.4 ยังไม่รองรับ PHP 8 เต็มรูปแบบ)
- MariaDB 10.4+ หรือ MySQL 5.7+
- Apache ที่เปิด `mod_rewrite` (หรือใช้ XAMPP/MAMP)

### Installation

1. Clone repo ไปไว้ใน web root เช่น `htdocs/gami_ossd`
2. สร้างฐานข้อมูลแล้ว import dump:
   ```bash
   mysql -uroot -e "CREATE DATABASE gemi_ossddb CHARACTER SET utf8mb4"
   mysql -uroot gemi_ossddb < legacy/database/schema.sql
   ```
3. แก้ `application/config/database.php` ให้ตรงกับ DB ของเครื่อง (`hostname`, `username`, `password`, `database`)
4. แก้ `application/config/config.php`:
   - `base_url` (ค่าเริ่มต้นคือ `https://localhost/gami_ossd`)
   - `encryption_key`
5. ถ้าจะใช้การอัปโหลดรูปโปรไฟล์ ให้แก้ path ใน `Home::upload_file_image` (`application/controllers/Home.php`)
6. เปิด `http://localhost/gami_ossd/` แล้วระบบจะพาไปหน้า login

> **หมายเหตุ:** dump มีข้อมูลผู้ใช้จริง ถ้าใช้เพื่อพัฒนา ให้สร้าง user ทดสอบเองหรือ reset password ใน DB ของเครื่อง

### Running Tests

```bash
pip install robotframework robotframework-seleniumlibrary
robot "Test/มอดูลจัดการร้านค้า/shop.robot"
```

ต้องมี ChromeDriver และต้องตั้ง `${url}`, user และ password ในไฟล์ `.robot` ให้ตรงกับเครื่อง

## Project Structure

```
application/
  controllers/   Login, Home, Challenger, Mainreward, Achievement, Leaderboard, Kanban, Source_manager, BaseController
  models/        User, Role, Permission, Data_manager
  libraries/     Auth.php (authentication + RBAC)
  helpers/       auth_helper.php (check, can, hasRole)
  views/         includes/ (layout), auth/, manager/ (admin), v_*.php
database/        SQL dump (schema + data)
Test/            Robot Framework tests แยกตามมอดูล
assets/          AdminLTE และรูปภาพ (cluster, item, user)
system/          CodeIgniter core
```

ดูรายละเอียดสถาปัตยกรรม, roles, game logic และข้อควรระวังได้ที่ [context.md](context.md)

## Development Workflow

- Branch หลัก: `main`
- พัฒนาบน feature branch แล้ว merge เข้า `devmaster` ก่อนเข้า `main`

## Credits

- [CodeIgniter](https://codeigniter.com/) — MIT License
- [AdminLTE](https://adminlte.io/) — MIT License
- Auth library โดย [Firoz Ahmad Likhon](https://github.com/firoz-ahmad-likhon) — MIT License
