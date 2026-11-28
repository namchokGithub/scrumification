# Scrumification — Legacy Context

เอกสารนี้สรุประบบเดิม (CodeIgniter 3) ที่เก็บไว้ใน `legacy/` เพื่อใช้เป็น spec ของการ rewrite เป็น Next.js
path ทั้งหมดในเอกสารนี้นับจาก `legacy/` เช่น `application/models/User.php` = `legacy/application/models/User.php`
สรุปจากโค้ดใน repo เดิม (private) ที่ commit `e9eb86f`

`legacy/` ไม่มีข้อมูลส่วนตัว: ไม่มี SQL dump (มีแค่ `database/schema.sql`), ไม่มีรูปผู้ใช้, ไม่มีผลรัน Robot และรหัสผ่านใน `.robot` ถูกแทนด้วยตัวแปร

## โปรเจกต์นี้คืออะไร

**Scrumification = Scrum + Gamification** — เว็บแอปที่นำแนวคิดเกมมาใช้กับการทำงานแบบ Scrum ใช้ในค่ายของนักศึกษา ("OSSD")
ผู้เล่นถูกแบ่งเป็นทีม เรียกว่า **"มกุล" 0–9** ทีมสะสมแต้มจากการเช็กอินกิจกรรมและการได้ achievement
แล้วนำแต้มไปซื้อไอเทมในร้านค้า โดยการใช้ไอเทมต้องรอ admin อนุมัติ ทีมแข่งกันบน Leaderboard
ทีมได้รับมอบหมาย "งาน" (Work) และมีหน้า Kanban board ส่วน ScrumMaster / Administrator ดูแลระบบและดู report

## Tech Stack

| ชั้น | เทคโนโลยี |
|---|---|
| ภาษา backend | PHP 7.4 |
| Framework | **CodeIgniter 3.1.4** (MVC) — `system/` คือ core ของ CI ห้ามแก้ |
| Database | **MariaDB 10.4** (ใช้ MySQL 5.7+ แทนได้) ผ่าน driver `mysqli`, ใช้ทั้ง Query Builder และ raw SQL |
| Auth / RBAC | Library `Auth` ของ Firoz Ahmad Likhon (MIT) ที่ขยายเพิ่ม — users / roles / permissions |
| Session | CI session driver แบบ `files` |
| UI | **AdminLTE 2.4.18** (Bootstrap 3 + jQuery) |
| JS libs | DataTables + altEditor (CRUD ในหน้า admin), select2, jquery.datetimepicker, toastr, OwlCarousel2, moment, Flot, tinycolor |
| Test | **Robot Framework + SeleniumLibrary** (Chrome) ใน `Test/` |
| Web server | Apache + `mod_rewrite` (`.htaccess`) หรือ IIS (`web.config`) |
| Timezone | `Asia/Bangkok` (ตั้งใน `BaseController`) |

repo นี้ไม่มี Composer และไม่มี npm build

## โครงสร้างไดเรกทอรี

```
index.php                     Front controller ของ CodeIgniter
.htaccess / web.config        Rewrite rule (Apache / IIS)
database/schema.sql           Schema จาก dump เดิม (ไม่มี data)
application/
  config/                     config.php, database.php, routes.php, autoload.php ...
  controllers/                ดูตารางด้านล่าง
  models/                     User (logic เกมส่วนใหญ่), Role, Permission, Data_manager (CRUD + report)
  libraries/Auth.php          Login, session, role/permission, get_second_role()
  helpers/auth_helper.php     Global helper: check(), can(), hasRole()
  database/migrations/        Migration RBAC รุ่นแรก (ไม่ได้ใช้ ใช้ database/schema.sql แทน)
  views/
    includes/                 header.php, sidebar.php, footer.php
    auth/login.php
    v_*.php                   หน้าผู้เล่น: v_home, v_challenger, v_mainreward, v_achievement, v_leaderboard, v_Kanban
    manager/v_*.php           หน้า admin
    test.php                  หน้าทดลอง (ใช้กับ Home::test)
assets/
  dist/img/cluster/           รูปประจำทีม (roles.image_path)
  dist/img/item/              รูปไอเทมตาม type: Common / Daliy / Special
  dist/img/user/              (ถูกลบออก) เดิมเป็นรูปโปรไฟล์ <username>.jpg
Test/<มอดูล>/*.robot          Robot test (ไม่มีผลรัน)
system/                       CodeIgniter core (ห้ามแก้)
```

## Autoload และ Routing

- Autoload libraries: `database`, `session` · helpers: `auth_helper`, `url` · models: `User`, `Role`, `Permission`
- `default_controller` = `login` · URL รูปแบบ `index.php/<controller>/<method>/<args>`
- `permitted_uri_chars` เพิ่ม `@` และ `=` แล้ว

## Controllers

ทุก controller ยกเว้น `Login` extend `BaseController` และ render หน้าผ่าน
`output($view, $data, $scripts, $detail)` (เช็ก login → header + sidebar + view + footer)

| Controller | URL | หน้าที่ |
|---|---|---|
| `Login` | `/login`, `/login/logout` | Login/logout |
| `Home` | `/home` | Dashboard + แจ้งเตือนไอเทมที่ได้รับอนุมัติ, `get_Activity`, `get_all_Achievement`, `calulate_point`, `upload_file_image`, `test` |
| `Challenger` | `/challenger/index/{role_id}` | ดูสมาชิกของทีม |
| `Mainreward` | `/mainreward/index/{role_id}` | เช็กอินกิจกรรม `add_Activity`, `get_Activity`, `get_status_activity` |
| `Achievement` | `/achievement` | ร้านค้า (เมนู "Shopping"): `BuyItem`, `UseItem`, `confirmItem`, `usedItem`, `get_Item`, `get_Point`, `get_Inventory` |
| `Leaderboard` | `/leaderboard` | อันดับแต้มทีมและรายบุคคล, `update_status_show` (admin), `getTeamColor` |
| `Kanban` | `/kanban` | Kanban board — **ตอนนี้เป็น UI ล้วน** ไม่มี AJAX/DB |
| `Source_manager` | `/Source_manager/index/{Name}` | หน้า admin (ScrumMaster หรือ Administrator) render `views/manager/v_{Name}.php` |

### หน้า admin (`Source_manager`)

| เมนู | `{Name}` | ตารางหลัก |
|---|---|---|
| User Achievement | `UserAchievement` | `log_achievement` |
| User Individual Achievement | `UserIndividual` | `user_individual` |
| Activity | `Activity` | `activity` (มี `toggle_activity`, `updateTimeActity`) |
| Request Item | `Request_Item` | `log_shop` (`get_log_shop_request`) |
| Activity Report | `ActivityReport` | `activity_checkin` ตามช่วงวันที่และทีม |
| Achievement Report | `/Source_manager/AchievementReport/{id}` | achievement ต่อทีม |
| Assign Role | `AssignRole` | `roles_users` |
| Group Management | `Groups` (+ `Group`) | `roles` (ชื่อ, รูป, สีทีม) |
| Users Management | `Users` | `users` — เพิ่มทีละคน หรือ **import CSV** (`name, username, password, ...`) |
| Role / Achievement / Individual / Shop / Work Management | `Roles`, `Achievement`, `Individual`, `Shop`, `Work` | ตารางชื่อเดียวกัน |

CRUD ใช้ endpoint generic: `get_data`, `add_data`, `edit_data`, `delete_data`, `*_with_twoid` ที่รับ **ชื่อตารางจาก URL**

## Roles

ข้อมูล roles จาก dump เดิม (ไม่มีใน `schema.sql` — ต้องสร้างใหม่ใน seed):

| id | role | หมายเหตุ |
|---|---|---|
| 1–10 | `มกุล 0` … `มกุล 9` | ทีมผู้เล่น มี `image_path`, `color` |
| 11 | `ProductOwener` | (สะกดตาม DB) |
| 12 | `ScrumMaster` | admin |
| 13 | `Administrator` | admin |
| 14–23 | `พี่เลี้ยงมกุล 0` … `9` | พี่เลี้ยงของแต่ละทีม — โค้ด map เป็นทีมด้วย `id - 13` |

- `users.code` = ตำแหน่งรองในทีม เช่น "ประธานมกุล" (`NULL` = สมาชิกทั่วไป) อ่านผ่าน `Auth::get_second_role()`
- `relation_role (role_id, target_role_id)` = ผู้ใช้ใน `target_role_id` (พี่เลี้ยง) มีสิทธิ์เช็กอินให้และดูแต้ม/inventory ของ `role_id`
- เมนู admin ใน sidebar ซ่อนหรือแสดงด้วย CSS class `ScrumMaster`

## Domain / Game logic

- **กิจกรรม (`activity`)**: แสดงเมื่อวันนี้อยู่ในช่วง `date_start`–`date_end` และเช็กอินได้เฉพาะช่วง `time_start`–`time_end` (ScrumMaster ข้ามเงื่อนไขได้)
  `status` 0/1 เปิด/ปิดกิจกรรม การเช็กอินซ้ำในวันเดียวกันจะยกเลิกการเช็กอิน (toggle) — `User::add_Activity`
- **Achievement**: `target_activity > 0` แต้ม = `(สมาชิกที่เช็กอิน / สมาชิกทั้งทีม) * point`
  ส่วน `target_activity = 0` (รางวัลพิเศษ) admin มอบผ่าน `log_achievement` และได้แต้ม `count * point`
- **แต้มทีม**: `User::calulate_point` เขียนผลรวมลง `roles_point.raw_point` แต้มที่ใช้ได้ = `raw_point - used_point`
- **ร้านค้า (`shop.type`)**: 1 = Common, 2 = Daily (จำกัดจำนวน + ช่วงเวลา `time_start`–`time_end`), 3 = Special (จำกัดจำนวน ตัด `shop.total`)
- **วงจรไอเทม (`log_shop.status`)**:
  1. `BuyItem` → หักแต้ม, เพิ่ม `total`, `status = 0` (มีของแต่ยังใช้ไม่ได้)
  2. `UseItem` → `total - 1`, `status = 2` (ร้องขอใช้งาน) → ขึ้นในหน้า admin "Request Item"
  3. `confirmItem` → `status = 1` (อนุมัติแล้ว) → ผู้เล่นเห็นแจ้งเตือนบน Home
  4. `usedItem` → `status = 0` หรือ `-1` (ไม่มีไอเทมเหลือ)
- **รายบุคคล**: `individual (name_indi, detail_indi)` + `user_individual` แสดงบน Leaderboard
- **Work**: `work` (ชื่องาน เช่น "ระบบทำข้อสอบออนไลน์") มีหน้า CRUD แล้ว
  ตาราง `work_assign (role_id, work_id)` มีใน DB แต่**ยังไม่มีโค้ดใช้**
- **Leaderboard**: admin เปิด/ปิดการแสดงผลผ่าน `show_topic` (`page = 'LeaderBoard'`)

## Database

`database/schema.sql` = โครงสร้างตารางจาก dump เดิม (MariaDB 10.4, Mar 2021) ไม่มี data
DB `gemi_ossddb` @ `localhost` (user `root`, password ว่าง) ดู `application/config/database.php`

```bash
mysql -uroot -e "CREATE DATABASE gemi_ossddb CHARACTER SET utf8mb4"
mysql -uroot gemi_ossddb < legacy/database/schema.sql
```

ถ้าจะรันระบบเดิม ต้องสร้าง user เอง (password เป็น bcrypt `$2y$`) และสร้าง roles ตามตารางด้านบน

18 ตาราง: `users`, `roles`, `roles_users`, `permissions`, `permission_roles`, `relation_role`,
`activity`, `activity_checkin`, `achievement`, `log_achievement`, `roles_point`, `individual`, `user_individual`,
`shop`, `log_shop`, `show_topic`, `work`, `work_assign`

จุดที่ควรรู้:
- ไม่มี foreign key และ charset ปนกัน (`latin1` / `utf8` / `utf8mb4`) — ตาราง `latin1` อย่าง `users` และ `roles` เก็บข้อความภาษาไทยไม่ได้อย่างปลอดภัย
- `log_shop` ใช้ PK `(role_id, shop_id)` สำหรับ `ON DUPLICATE KEY UPDATE`
- `roles.id` เป็น `smallint unsigned` ขณะที่ FK ในตารางอื่นเป็น `int`

## Test

Robot Framework + SeleniumLibrary เปิด Chrome รัน E2E แยกตามมอดูลใน `Test/`:
มอดูลจัดการกิจกรรม, จัดการคะแนนของผู้เล่น, จัดการงานที่รับผิดชอบ, จัดการร้านค้า, แสดงประวัติกิจกรรม
(test case id รูปแบบ `SCM-<Module>-TC<n>-<nn>`)

```bash
pip install robotframework robotframework-seleniumlibrary
robot --variable USERNAME:<user> --variable PASSWORD:<pass> "legacy/Test/มอดูลจัดการร้านค้า/shop.robot"
```

ต้องมี ChromeDriver และต้องตั้ง `${url}` ในไฟล์ `.robot` ให้ตรงกับเครื่อง test case เป็น spec ของพฤติกรรมเดิมที่ใช้อ้างอิงตอนเขียน E2E ใหม่ได้

## Config ที่ต้องรู้

- `config.php`: `base_url` hard-code เป็น `https://localhost/gami_ossd`
- `Home::upload_file_image` hard-code path เป็น `/home/htdocs/gami_ossd/assets/dist/img/user/`

## ข้อควรระวัง / Tech debt

- **SQL injection**: raw SQL ต่อ string จาก URL segment ใน `User.php` (`add_Activity`, `BuyItem`, `Useitem`, `usedItem`, `confirmItem`, report queries ฯลฯ)
- **ขาดการเช็กสิทธิ์**: `Achievement::confirmItem` / `usedItem` ไม่เช็ก role ผู้เล่นทั่วไปจึงอนุมัติไอเทมของตัวเองได้ผ่าน URL
- `Source_manager` / `Data_manager` รับชื่อตารางจาก URL — เช็กแค่ว่าเป็น ScrumMaster หรือ Administrator
- **map role ไม่ตรงกัน**: `Home::index` ใช้ `id - 11` ส่วน `Login`, `Challenger`, `Mainreward` และ `Achievement` ใช้ `id - 13`
  พี่เลี้ยงที่เข้า Home จึงอาจถูก map ผิดทีม
- `Achievement::confirmItem` set session ด้วย string literal `'$shop_id'` แทนค่าตัวแปร
- รูปโปรไฟล์ถูกลบออกจาก `legacy/` หน้าที่แสดงรูปผู้ใช้จึงแสดงรูปไม่ขึ้น (รวมรูป default `unknown-who.jpg` ที่เป็นภาพ stock ติดลิขสิทธิ์)
- Secret (encryption key, DB creds) อยู่ใน repo
- `Kanban` ยังเป็น mock UI และ `work_assign` ยังไม่ถูกใช้
- สะกดผิดที่ฝังอยู่ใน API/DB: `calulate_point`, `ProductOwener`, `Daliy.png`, `updateTimeActity`, สถานะ `"Comple"`, พารามิเตอร์ `$rold_id`
- ไฟล์ทดลอง/ค้าง: `views/test.php`, `Home::test`, `assets/AdminLTE-2.4.18.zip`, ผลรัน Robot ที่ commit ไว้

## Conventions

- Header comment ของไฟล์: `@Author`, `@Create Date` (พ.ศ. เช่น 22-02-2564 = 2021-02-22), `@Update by`
- ชื่อ view: `v_<page>.php` และหน้า admin อยู่ใน `views/manager/v_<Name>.php`
- AJAX endpoint `echo json_encode(...)` ออกจาก controller โดยตรง
- Controller ใหม่ให้ extend `BaseController` แล้วเรียก `$this->output(...)`
- Branch: feature branch (เช่น `dev-usermanagement`, `auth-login`) → `devmaster` → `main`
