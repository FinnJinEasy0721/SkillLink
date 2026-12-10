# SkillLink 数据模型与状态枚举

**文档目的** 为后端建表、接口实现和前后端联调提供统一的数据结构参考。  
**适用** 课程项目 MVP，可按实际技术栈（MySQL / PostgreSQL / SQLite）调整字段类型。

---

## 1. 模型总览

~~~text
users
 ├─ 1:1 user_profiles
 ├─ 1:1 campus_verifications
 ├─ 1:N skills
 ├─ 1:N demands
 ├─ 1:N projects
 ├─ N:M favorites
 ├─ 1:N notifications
 ├─ 1:N user_bans (按功能限制)
 ├─ 1:N reports (reporter)
 └─ 1:N reviews (reviewer / reviewee)

skills
 ├─ N:1 categories
 ├─ N:M skill_tags
 └─ 1:N skill_works

demands
 ├─ N:1 users (publisher)
 ├─ N:1 categories
 ├─ 1:N demand_requirements
 └─ 1:N demand_applications

projects
 ├─ N:1 users (owner)
 ├─ 1:N project_roles
 ├─ 1:N project_members
 └─ 1:N project_applications

conversations
 ├─ N:M users (conversation_members)
 ├─ 1:N messages
 └─ 可选关联：skill / demand / project

reviews / favorites / notifications / attachments / reports
 └─ 通过 target_type + target_id 或 user_id 关联

user_bans
 └─ N:1 users；按 capability + expires_at 记录按功能维度的限制
~~~

---

## 2. 通用字段约定

所有业务表建议包含：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) / bigint | 主键，建议 UUID 或雪花 ID |
| created_at | datetime / timestamptz | 创建时间，UTC |
| updated_at | datetime / timestamptz | 更新时间，UTC |
| deleted_at | datetime / timestamptz nullable | 软删除时间；未删除为 null |

约定：

- 所有外键字段使用 _id 后缀。
- 所有时间存 UTC。
- 金额存整数分，字段用 _fen 后缀。
- 枚举在数据库用 varchar 存大写常量，不用中文。
- 不把 tone、icon、statusTone 等 UI 字段存进数据库。
- 用户删除优先软删除，保留历史合作和评价。
- 统计字段（评分、完成数、申请人数）可以缓存，但必须能从明细表重新计算。

---

## 3. 核心表设计

### 3.1 users

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | 用户 ID |
| account | varchar(50) | UNIQUE, NOT NULL | 学号或用户名，登录用 |
| password_hash | varchar(255) | NOT NULL | bcrypt / argon2 哈希 |
| status | varchar(20) | NOT NULL, DEFAULT 'ACTIVE' | ACTIVE / DISABLED / DELETED |
| last_login_at | datetime | nullable | 最后登录 |
| created_at | datetime | NOT NULL | |
| updated_at | datetime | NOT NULL | |
| deleted_at | datetime | nullable | |

索引：account 唯一索引；status + created_at。

### 3.2 user_profiles

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| user_id | varchar(36) | PK, FK users.id | 1:1 |
| name | varchar(30) | NOT NULL | 昵称 |
| avatar_key | varchar(20) | nullable | 当前内置头像 lin / mia / ajie / zhou |
| avatar_url | varchar(500) | nullable | 上传头像 |
| school | varchar(100) | nullable | 学校 |
| major | varchar(100) | nullable | 专业 |
| grade | varchar(30) | nullable | 年级 / 研一 |
| bio | varchar(300) | nullable | 个人简介 |
| profile_visibility | varchar(20) | DEFAULT 'PUBLIC' | PUBLIC / CAMPUS / PRIVATE |
| contact_visibility | varchar(20) | DEFAULT 'IN_APP' | IN_APP / VERIFIED_ONLY |
| updated_at | datetime | NOT NULL | |

说明：公开主页默认展示 name、school、major、grade、bio、技能、评价；手机号、微信号不在此表公开返回。

### 3.3 campus_verifications

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | |
| user_id | varchar(36) | FK users.id, UNIQUE | 一个用户一条当前认证 |
| method | varchar(20) | NOT NULL | EMAIL / STUDENT_CARD |
| school_email | varchar(120) | nullable | 校园邮箱 |
| evidence_url | varchar(500) | nullable | 学生证图片，私有 |
| status | varchar(20) | NOT NULL | UNVERIFIED / PENDING / VERIFIED / REJECTED |
| reject_reason | varchar(200) | nullable | |
| reviewed_by | varchar(36) | nullable | 管理员 |
| reviewed_at | datetime | nullable | |
| created_at | datetime | NOT NULL | |

### 3.4 categories

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | |
| code | varchar(40) | UNIQUE, NOT NULL | development / design / modeling / video / tutoring / other |
| name | varchar(30) | NOT NULL | 编程开发 |
| icon_key | varchar(30) | nullable | 前端映射用 |
| theme_key | varchar(20) | nullable | blue / violet / amber 等，可选 |
| sort_order | int | DEFAULT 0 | |
| is_active | boolean | DEFAULT true | |

### 3.5 skills

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | |
| user_id | varchar(36) | FK users.id, NOT NULL | 技能所有者 |
| category_id | varchar(36) | FK categories.id, NOT NULL | |
| title | varchar(60) | NOT NULL | Unity 游戏开发 |
| description | varchar(200) | NOT NULL | 卡片短描述 |
| long_description | text | nullable | 详情长描述 |
| availability_status | varchar(20) | NOT NULL | AVAILABLE / LOOKING / BUSY / CLOSED |
| availability_note | varchar(100) | nullable | 周三晚、周末全天 |
| response_time | varchar(50) | nullable | 通常 2 小时内回复 |
| rating_avg | decimal(3,2) | DEFAULT 0 | 由评价聚合，不手工填 |
| rating_count | int | DEFAULT 0 | |
| collab_count | int | DEFAULT 0 | 已完成合作数 |
| is_visible | boolean | DEFAULT true | |
| created_at / updated_at / deleted_at | datetime | | |

索引：user_id、category_id、availability_status、created_at；全文搜索可建 title/description 索引。

### 3.6 skill_tags / skill_tag_links

skill_tags：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| name | varchar(40) | 显示名，如 Unity |
| normalized_name | varchar(40) | 去空格小写，唯一索引 |
| created_at | datetime | |

skill_tag_links：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| skill_id | varchar(36) | FK skills.id |
| tag_id | varchar(36) | FK skill_tags.id |
| PRIMARY KEY | (skill_id, tag_id) | 联合主键 |

### 3.7 skill_works

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| skill_id | varchar(36) | FK skills.id |
| title | varchar(80) | 作品名 |
| description | varchar(300) | 可选 |
| url | varchar(500) | 外部链接，可选 |
| cover_url | varchar(500) | 封面，可选 |
| sort_order | int | |

### 3.8 demands

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | |
| publisher_id | varchar(36) | FK users.id | 发布者 |
| category_id | varchar(36) | FK categories.id, nullable | 可为空 |
| type | varchar(30) | NOT NULL | PROJECT_TEAM / SKILL_EXCHANGE / SKILL_HELP |
| status | varchar(30) | NOT NULL | 见枚举 |
| title | varchar(80) | NOT NULL | |
| description | varchar(300) | NOT NULL | 卡片短描述 |
| long_description | text | nullable | |
| reward_text | varchar(100) | nullable | 项目分成 · 作品署名 |
| budget_fen | int | nullable | 预算，分 |
| deadline_at | datetime | nullable | 截止时间 |
| visibility | varchar(20) | DEFAULT 'PUBLIC' | PUBLIC / CAMPUS |
| contact_preference | varchar(20) | DEFAULT 'IN_APP' | IN_APP / VERIFIED_ONLY |
| applicant_count | int | DEFAULT 0 | 可缓存 |
| view_count | int | DEFAULT 0 | |
| published_at | datetime | nullable | |
| closed_at | datetime | nullable | |
| completed_at | datetime | nullable | |
| created_at / updated_at / deleted_at | datetime | | |

索引：publisher_id、category_id、type + status + created_at、deadline_at。

### 3.9 demand_requirements

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| demand_id | varchar(36) | FK demands.id |
| content | varchar(200) | 要求文本 |
| sort_order | int | |

### 3.10 demand_applications

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | varchar(36) | PK | |
| demand_id | varchar(36) | FK demands.id | |
| applicant_id | varchar(36) | FK users.id | |
| message | varchar(500) | nullable | 应征说明 |
| available_time | varchar(100) | nullable | 可投入时间 |
| status | varchar(20) | NOT NULL | PENDING / APPROVED / REJECTED / WITHDRAWN / EXPIRED |
| reviewed_by | varchar(36) | nullable | 发布者 |
| reviewed_at | datetime | nullable | |
| created_at / updated_at | datetime | | |

约束：

- 同一需求同一申请人只能有一条“进行中”的申请。
- 不能申请自己发布的需求，应在服务端校验。
- 需求状态为 RECRUITING 时才允许新申请。

### 3.11 projects

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| owner_id | varchar(36) | FK users.id |
| category_id | varchar(36) | 可选 |
| title | varchar(80) | 项目名称 |
| description | varchar(300) | 一句话介绍 |
| long_description | text | 项目说明 |
| cover_url | varchar(500) | 可选 |
| status | varchar(30) | DRAFT / RECRUITING / TEAM_FORMED / IN_PROGRESS / COMPLETED / DISSOLVED |
| member_limit | int | 可空 |
| start_at / end_at | datetime | 可空 |
| created_at / updated_at / deleted_at | datetime | |

### 3.12 project_roles

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| project_id | varchar(36) | FK projects.id |
| name | varchar(60) | 角色名，如 Unity 开发 |
| description | varchar(200) | 角色要求 |
| headcount | int | 需要人数 |
| filled_count | int | 已招人数 |
| sort_order | int | |

### 3.13 project_members

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| project_id | varchar(36) | FK projects.id |
| user_id | varchar(36) | FK users.id |
| role_id | varchar(36) | FK project_roles.id, nullable |
| status | varchar(20) | ACTIVE / REMOVED / LEFT |
| joined_at | datetime | |
| PRIMARY KEY | (project_id, user_id) | |

### 3.14 project_applications

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| project_id | varchar(36) | FK projects.id |
| applicant_id | varchar(36) | FK users.id |
| role_id | varchar(36) | 申请角色 |
| message | varchar(500) | 申请说明 |
| status | varchar(20) | PENDING / APPROVED / REJECTED / WITHDRAWN / EXPIRED |
| reviewed_at | datetime | |
| created_at / updated_at | datetime | |

### 3.15 conversations / conversation_members / messages

conversations：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| context_type | varchar(20) | SKILL / DEMAND / PROJECT / DIRECT |
| context_id | varchar(36) | 关联业务 ID，可空 |
| last_message_at | datetime | 列表排序用 |
| created_at | datetime | |

conversation_members：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| conversation_id | varchar(36) | |
| user_id | varchar(36) | |
| last_read_message_id | varchar(36) | 已读位置 |
| unread_count | int | 可缓存 |
| joined_at | datetime | |
| PRIMARY KEY | (conversation_id, user_id) | |

messages：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| conversation_id | varchar(36) | |
| sender_id | varchar(36) | |
| type | varchar(20) | TEXT / IMAGE / FILE / SYSTEM |
| content | text | 文本内容或系统文案 |
| attachment_id | varchar(36) | 可选 |
| created_at | datetime | |
| deleted_at | datetime | 软删除 |

消息分页用 created_at + id 游标，避免大偏移。

### 3.16 favorites

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| user_id | varchar(36) | FK users.id |
| target_type | varchar(20) | SKILL / DEMAND / PROJECT / USER |
| target_id | varchar(36) | |
| created_at | datetime | |
| UNIQUE | (user_id, target_type, target_id) | |

### 3.17 reviews

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| target_type | varchar(20) | DEMAND / PROJECT |
| target_id | varchar(36) | |
| reviewer_id | varchar(36) | 评价人 |
| reviewee_id | varchar(36) | 被评价人 |
| rating | tinyint | 1–5 |
| content | varchar(500) | |
| status | varchar(20) | VISIBLE / HIDDEN |
| created_at | datetime | |
| UNIQUE | (target_type, target_id, reviewer_id, reviewee_id) | 同一合作只能评价一次 |

### 3.18 notifications

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| user_id | varchar(36) | 接收人 |
| type | varchar(40) | 见通知枚举 |
| title | varchar(80) | |
| body | varchar(300) | |
| link_url | varchar(300) | 前端跳转 |
| is_read | boolean | 默认 false |
| read_at | datetime | |
| created_at | datetime | |

索引：user_id + is_read + created_at。

### 3.19 attachments

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| owner_id | varchar(36) | 上传人 |
| url | varchar(500) | 对象存储地址 |
| mime_type | varchar(100) | image/png |
| size_bytes | int | |
| width / height | int | 图片可选 |
| created_at | datetime | |

### 3.20 reports

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| reporter_id | varchar(36) | 举报人 |
| target_type | varchar(20) | USER / PROFILE / SKILL / DEMAND / PROJECT / REVIEW / MESSAGE |
| target_id | varchar(36) | 被举报对象 |
| target_title | varchar(120) | 目标标题快照 |
| target_link | varchar(200) | 前端定位链接快照 |
| target_owner_id | varchar(36) | 被举报内容归属账号快照 |
| reasons | json / varchar[] | 理由枚举数组，最多 3 项 |
| detail | varchar(500) | 补充说明 |
| status | varchar(20) | PENDING / REVIEWING / RESOLVED / REJECTED |
| handled_by_account | varchar(50) | 处理管理员账号 |
| handled_at | datetime | 处理时间 |
| resolution | varchar(300) | 处理备注 |
| created_at | datetime | |

说明：

- 举报理由与处理状态只存英文枚举，中文文案由前端 `utils/enumMaps.js` 映射。
- `target_title` / `target_link` / `target_owner_id` 是**落库快照**：目标后续被删除或改名，后台仍能看到当初举报的是什么。目标是否已删除由服务层读时判断，输出 `targetRemoved`。
- 同一举报人对同一对象存在未处理举报时不允许重复提交。
- 用户端视图不返回处理人等后台字段，由 `mappers/report.mapper.js` 的 `toMineReport` 控制。

### 3.21 user_bans

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | PK |
| user_id | varchar(36) | 被限制账号 |
| restrictions | json | `[{ capability, expiresAt }]`，每项能力可单独设置解除时间 |
| reason | varchar(200) | 限制原因 |
| status | varchar(20) | ACTIVE / LIFTED |
| created_by_account | varchar(50) | 设置人 |
| lifted_at | datetime | 解除时间 |
| lifted_by_account | varchar(50) | 解除人 |
| lift_note | varchar(200) | 解除备注 |
| created_at | datetime | |

说明：

- `capability` 取 `SPEAK` / `COOPERATE` / `PUBLISH`；`expiresAt` 为空表示永久。
- 到期是**读时惰性判定**：请求时用 `isPast(expiresAt)` 计算，不改写记录、不需要定时任务；展示态 `effectiveStatus` 取 `ACTIVE` / `EXPIRED` / `LIFTED`。
- 同一时刻每个用户只有一条 `ACTIVE` 记录；新设置会覆盖旧记录（旧记录置为 `LIFTED` 保留审计）。
- 与 `users.status` 完全解耦：限制只拦对应写接口（返回 `40301`），用户仍能登录与浏览。

---

## 4. 状态枚举

### 4.1 用户与认证

| 枚举 | 值 | 前端表现 |
| --- | --- | --- |
| UserStatus | ACTIVE / DISABLED / DELETED | 正常 / 已禁用 / 已注销 |
| VerificationStatus | UNVERIFIED / PENDING / VERIFIED / REJECTED | 未认证 / 审核中 / 已认证 / 未通过 |
| Visibility | PUBLIC / CAMPUS / PRIVATE | 公开 / 校内可见 / 仅自己 |

### 4.2 技能

| 枚举 | 值 | 前端表现 |
| --- | --- | --- |
| AvailabilityStatus | AVAILABLE | 可合作 |
| | LOOKING | 寻找伙伴 |
| | BUSY | 暂时忙碌 |
| | CLOSED | 已下架 |

### 4.3 需求

| 枚举 | 值 | 前端表现 |
| --- | --- | --- |
| DemandType | PROJECT_TEAM | 项目组队 |
| | SKILL_EXCHANGE | 技能交换 |
| | SKILL_HELP | 技能需求 |
| DemandStatus | DRAFT | 草稿 |
| | RECRUITING | 招募中 |
| | IN_PROGRESS | 进行中 |
| | PENDING_CONFIRM | 待确认 |
| | COMPLETED | 已完成 |
| | CANCELLED | 已取消 |
| | EXPIRED | 已过期 |

需求状态流转：

~~~text
DRAFT → RECRUITING → IN_PROGRESS → PENDING_CONFIRM → COMPLETED
             ↓              ↓
         CANCELLED      CANCELLED
             ↓
          EXPIRED
~~~

- 只有发布者可以发布、关闭、发起完成确认。
- 双方都确认后才进入 COMPLETED。
- COMPLETED 后参与方可随时互评，评价不设时间窗口、提交后长期可见。

### 4.4 申请

| 枚举 | 值 | 前端表现 |
| --- | --- | --- |
| ApplicationStatus | PENDING | 待处理 |
| | APPROVED | 已通过 |
| | REJECTED | 已拒绝 |
| | WITHDRAWN | 已撤回 |
| | EXPIRED | 已过期 |

### 4.5 项目

| 枚举 | 值 | 前端表现 |
| --- | --- | --- |
| ProjectStatus | DRAFT | 草稿 |
| | RECRUITING | 招募中 |
| | TEAM_FORMED | 组队中 |
| | IN_PROGRESS | 进行中 |
| | COMPLETED | 已完成 |
| | DISSOLVED | 已解散 |

### 4.6 消息与通知

| 枚举 | 值 |
| --- | --- |
| MessageType | TEXT / IMAGE / FILE / SYSTEM |
| NotificationType | DEMAND_APPLICATION / APPLICATION_RESULT / PROJECT_INVITE / PROJECT_APPLICATION / REVIEW_RECEIVED / COOPERATION_CONFIRMED / COOPERATION_COMPLETED / TERMINATION_REQUESTED / TERMINATION_CONFIRMED / TERMINATION_REJECTED / TERMINATION_WITHDRAWN / REPORT_SUBMITTED / REPORT_RESOLVED / ACCOUNT_RESTRICTED / ACCOUNT_RESTRICTION_LIFTED / REVIEW_REMOVED / SYSTEM |
| FavoriteTargetType | SKILL / DEMAND / PROJECT / USER |
| ReviewTargetType | DEMAND / PROJECT / CONVERSATION |

### 4.7 举报与功能限制

| 枚举 | 值 | 说明 |
| --- | --- | --- |
| ReportTargetType | USER / PROFILE / SKILL / DEMAND / PROJECT / REVIEW / MESSAGE | `PROFILE` 指主页资料，`USER` 指账号整体行为 |
| ReportReason | FAKE_INFO / FRAUD / INACCURATE / IDENTITY_FAKE / INAPPROPRIATE / HARASSMENT / SPAM / INFRINGEMENT / OFF_TOPIC / OTHER | 可多选，最多 3 项 |
| ReportStatus | PENDING / REVIEWING / RESOLVED / REJECTED | 处理状态 |
| ReportAction | REVIEWING / RESOLVE / REJECT | 后台处理动作 |
| BanCapability | SPEAK / COOPERATE / PUBLISH | 发言 / 合作 / 发布 |
| BanStatus | ACTIVE / LIFTED | 记录状态；`EXPIRED` 是读时计算的展示态，不入库 |
| ReviewStatus | VISIBLE / HIDDEN | 评价删除采用 `HIDDEN` 软删 |

状态流转：

~~~text
PENDING → REVIEWING → RESOLVED / REJECTED
（下架被举报内容时直接置为 RESOLVED）

ACTIVE → 到期（读时判定为 EXPIRED）/ 提前解除（LIFTED）/ 被新设置覆盖（LIFTED）
~~~

---

## 5. 关键约束与索引

### 5.1 唯一约束

- users.account 唯一。
- campus_verifications.user_id 唯一。
- skill_tags.normalized_name 唯一。
- skill_tag_links (skill_id, tag_id) 唯一。
- favorites (user_id, target_type, target_id) 唯一。
- reviews (target_type, target_id, reviewer_id, reviewee_id) 唯一。
- project_members (project_id, user_id) 唯一。
- user_bans：同一 user_id 同时最多一条 ACTIVE 记录（业务约束，新设置覆盖旧记录）。
- reports：同一 (reporter_id, target_type, target_id) 在 PENDING / REVIEWING 状态下最多一条（业务约束）。

### 5.2 业务约束

- 用户不能申请自己发布的需求或项目。
- 同一需求同一用户最多一条 PENDING / APPROVED 申请。
- 需求不是 RECRUITING 时不能新增申请。
- 技能 / 需求 / 项目被软删除后，详情接口返回 40400。
- 评分的平均值由 reviews 聚合，不能直接信任客户端传值；评价不设时间窗口，提交后长期可见。
- 完成合作数由 COMPLETED 记录聚合，不能手工改。
- 会话成员才能读取消息；非成员返回 40300。
- 评价必须基于已完成的合作；同一合作同一被评价人只能评价一次。
- 评价删除采用软删（HIDDEN）：唯一性检查不区分状态，硬删会让用户重复评价同一合作；删除后须重算总评与维度均分。
- 不能举报自己或自己发布的内容；举报落库保存目标快照，目标删除后后台仍可追溯。
- 账号功能限制只拦 SPEAK / COOPERATE / PUBLISH 对应的写接口，返回 40301；不影响登录与浏览，到期读时判定。
- 举报处理、功能限制设置 / 解除、评价删除、下架被举报内容都写 adminLogs，记录操作者、对象与 IP。

### 5.3 推荐索引

~~~text
users(account), users(status, created_at)
skills(user_id), skills(category_id), skills(availability_status, created_at)
skill_tag_links(tag_id)
demands(type, status, created_at), demands(publisher_id), demands(deadline_at)
demand_applications(demand_id, status), demand_applications(applicant_id, status)
project_applications(project_id, status)
conversation_members(user_id), messages(conversation_id, created_at)
notifications(user_id, is_read, created_at)
favorites(user_id, created_at)
reviews(reviewee_id, created_at), reviews(reviewer_id, created_at)
reports(reporter_id, created_at), reports(status, target_type, created_at)
user_bans(user_id, status), user_bans(status, created_at)
~~~

---

## 6. 最小 P0 建表顺序

如果后端先只支持首页和登录，建议按以下顺序建：

1. users
2. user_profiles
3. campus_verifications
4. categories
5. skills
6. skill_tags
7. skill_tag_links
8. skill_works
9. demands
10. demand_requirements

P0 可以先不建申请、项目、消息、评价、通知表，但建议在接口文档中预留字段，避免后续改表影响前端。

---

## 7. 与当前 Mock 数据的映射

| Mock 字段 | 数据表 / 接口字段 |
| --- | --- |
| categories[].name | categories.name |
| categories[].count | categories.skillCount（按 skills 聚合） |
| skills[].name | user_profiles.name |
| skills[].major | user_profiles.major + grade |
| skills[].title | skills.title |
| skills[].category | categories.name |
| skills[].tags | skill_tags.name |
| skills[].status | skills.availability_status |
| skills[].rating | skills.rating_avg |
| skills[].collabs | skills.collab_count |
| skills[].works | skill_works.title |
| demands[].type | demands.type |
| demands[].author | user_profiles.name |
| demands[].applicants | demand_applications 聚合 / 缓存 |
| demands[].deadline | demands.deadline_at |
| demands[].requirements | demand_requirements.content |

详细 JSON 示例见同类目录下的 **mock-data.json** 与 **API_DESIGN.md**。

---

## 8. 种子数据建议

- 6 个分类：development、design、modeling、video、tutoring、other。
- 4 个技能用户：小林、Mia、阿杰、小周。
- 3 个需求发布者：陈屿、苏打、林小满。
- 1 个演示登录账号：student001 / 123456。
- 4 个技能、3 条需求，字段与 mock-data.json 对齐。
- 可预置 1 条进行中的需求和 1 条已完成需求，用于验证状态和评价。

---

## 9. 后端技术选型提醒

课程项目没有强制技术栈，以下只是建议：

- 关系型数据库：MySQL 8 / PostgreSQL 15 / SQLite 均可。
- 密码哈希：bcrypt 或 argon2。
- 鉴权：JWT 或 Session 均可；如果使用 JWT，前端已按 Bearer token 设计。
- 文件：本地磁盘 / 对象存储均可，接口统一返回 URL。
- 搜索：数据量小时用 LIKE + 索引；数据量大时再引入全文索引或 Elasticsearch。
- 缓存：首页聚合、分类计数、未读数可用 Redis，但不是 MVP 必需。
- 接口文档：建议用 OpenAPI/Swagger 维护，与本文档字段保持一致。
