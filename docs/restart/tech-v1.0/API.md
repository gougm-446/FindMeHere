# FindMeHere · 前后端接口契约 v1.0

提案，尚未部署。现有 [cloud.ts](../../../src/lib/cloud.ts) 是客户端数据库函数集，没有下述云端 action。统一由小程序调用事件型云函数 fmhApi。媒体字节走单独受控通道，第三方服务密钥保留在云端。禁止将 HTTP 代理的调用者身份当成微信事件上下文。

## 1　调用约定

|对象|约定|
|---|---|
|请求|apiVersion 固定 1，action 白名单，requestId 每次逻辑写唯一且同一重试复用，payload 按下表校验。拒绝未知权限字段；actor 从运行上下文解析，不接受传入的本人 uid、角色、计数或状态|
|成功|ok=true、data、requestId、traceId、serverTime。时间均 UTC 毫秒，显示及录入按北京时间。领域对象主键统一 id，版本均为整数|
|失败|ok=false、error {code, message, retryable, fields?}、requestId、traceId、serverTime；无权时不附旧对象和用户列表。传输中断独立标记 UNKNOWN，不能推断写失败|
|幂等|按身份、action、requestId 关联规范化请求摘要及结果引用，写成功与业务变更同事务。不同载荷用同号拒绝；重复返回前重验读权。超时先查 operation.get，再以原号原载荷重试，禁止生成新号盲重发。达到幂等记录保留期仍不确定时人工核对|
|列表|入参可加 cursor、limit（建议默认 15，上限 30）。返回 items、nextCursor（结束为 null）、asOf。游标绑定用户、空间和条件、快照上界及最后排序键；条件变化重新取首屏，过期返回 CURSOR_EXPIRED。不得仅用时间戳翻页|
|写冲突|更新带 expectedVersion；排期相关答复另带 scheduleVersion。基于最新对象校验后写入。字段省略表示不修改，明确允许清空才接受 null，拒绝空 ID、非法枚举和未知字段。undefined 不上线，数值 0 不等同于缺失|

### 共享数据

- Space 为 {scope:"private"} 或 {scope:"circle",circleId}，前者按会话身份取本人数据，不允许附圈 ID。公共仅用于历史读取。
- Place 为 {name, address?, location?:{lat,lng}, provider?, poiId?, placeKey?}。位置坐标以 GCJ-02 为约定，成对提供，经纬度分别校验范围，0 不按空处理。placeKey 由服务端确定。只有名称时可保存，约局需可辨认的集合点。地址和坐标缺失时以单独的 meetingPoint 表示集合说明。
- Post 为 {id,scope,circleId?,author,text,media,place?,status,createdAt,commentCount,version}。author 仅展示名、头像及必要的公开标识。media 为有序描述项 {id,kind,width,height,durationMs?,coverId?}，无永久地址。纯地点、纯图、视频、纯文字均允许。
- Plan 为 {id,host,audience,circleId?,place,meetingPoint?,startAt,message,status,version,scheduleVersion,counts,myReply?,permissions,previousSchedule?}。counts 含 confirmed、maybe、no、reconfirm。confirmed 含发起人。发起人专属 confirmedMembers 在独立授权后提供，其他人不返回名单。回复以本人、约局唯一，当前选择 yes / maybe / no，撤回后为空，旧排期派生 reconfirm。
- UI 只以返回的 permissions 决定展示操作，执行时服务端再验证。邀请凭据、签名、坐标、正文、口令与 OPENID 不进入分析日志或 URL 埋点。

## 2　操作目录

同一行按顺序对应多个动作。所有修改动作遵守第 1 节，目标 id 及 expectedVersion 仅在操作既有可变资源时需要。

|action|业务载荷|成功返回与约束|
|---|---|---|
|session.bootstrap / profile.update|客户端版本、上次空间提示 / 昵称、avatarMediaId|用户摘要、可用空间、能力开关和有效当前空间 / 最新资料。无资格回私人空间|
|operation.get|原 action、原 requestId|本人操作 committed、pending 或 unknown，已提交回资源引用，读取仍需鉴权|
|circle.create / circle.get / circle.list|name、description?、coverMediaId? / circleId / 分页|新圈和主理人关系 / 当前角色与权限 / 本人圈子，资料不含口令|
|invite.issue / invite.revoke / invite.list|circleId、有效期及次数策略 / invitationId / circleId|仅主理人生成可分享凭据或撤销，列表默认脱敏。旧邀请无法还原时重新签发|
|invite.preview / circle.join|code 或 token 二选一 / 同上及 password? |最小预览和加入规则 / 实际成员状态，重复申请不重复扣次；口令与审核圈独立判断|
|member.list / member.review / member.remove|circleId、状态 / 目标成员和 approve 或 reject / 目标成员|在权范围内返回成员或申请 / 审核结果 / 撤销权限；拒绝普通人指定他人角色|
|member.applications / circle.impact / circle.leave / circle.archive|本人申请 / circleId、动作、目标? / circleId / circleId|申请进度 / 影响场次 / 退圈或解散结果。影响有变化时重新确认|
|media.prepare / media.complete / media.discard|用途、kind、大小与类型 / mediaId / mediaId|受限上传凭据及过期时间 / 校验处理中或就绪 / 废弃未绑定素材。拒绝写入其他用户文件|
|media.status / media.access|mediaIds / mediaId、用途、所属资源|处理状态及封面引用 / 限时受众凭证。按父对象复核权限，下载通道校验凭证；不通过 fmhApi 传大文件|
|post.publish / post.withdraw / post.get|Space 展开、text?、mediaIds?、place? / postId / postId|已提交结果和实际可见状态 / 撤回 / 详情。未就绪不可发布，审核中不混入正式列表|
|post.list / post.mine|Space、分页 / 本人分页|圈内或私人动态、本人可管理分享。createdAt 和 id 同向倒序。失权记录不返回正文|
|comment.list / comment.add / comment.remove|postId / postId、text / commentId|回复列表 / 最新评论与数量 / 删除后数量。必须先确认父帖可读，不凭评论 ID 独立授权|
|report.create / moderation.review|对象类型、id、原因 / reportId、处理决定|举报受理号 / 有权管理者隐藏或驳回的结果，普通成员不可改他人内容|
|place.search / place.map / place.sources|Space、keyword、city、来源 / Space、bounds、zoom、状态筛选 / Space、placeKey|可见内容与外部候选分组 / 当前视野聚合点和是否截断 / 有权限的原动态分页。外部接口故障返回降级标识|
|save.list / save.get / save.put / save.remove|state? / saveId / place、state、note?、mediaIds?、budgetFen?、category? / saveId|仅本人。want 与 been 互斥。相同地点已存在则提示已有记录，更新需指定 id 和版本，budgetFen=0 为免费，null 清空|
|plan.create / plan.update|audience、circleId?、place、startAt、message?、meetingPoint? / planId 与修改字段|新局 / 修改后的 Plan，范围创建后锁定。换地点、集合说明或时间递增 scheduleVersion，仅留言变更不递增|
|plan.list / plan.get|当前空间或我的分组 / planId、token?|按权限可见的列表 / 详情。圈内需有效成员，微信局凭有效邀请或有效参与关系，未授权不返回地址|
|plan.share / plan.rotate / plan.removeGuest|planId、分享用途 / planId / planId、目标成员|合法卡片参数 / 轮换微信邀请使旧卡失效 / 发起人移除可识别的确认者。取消通知不附地点|
|plan.reply / plan.withdraw|planId、scheduleVersion、answer、displayName?、token? / planId、scheduleVersion|本人最新选择与汇总。首次提交校验资格。更新带本人回复版本，其他人改答不导致本人的冲突|
|plan.cancel / plan.finish / plan.absent|planId、reason? / planId / planId|发起人取消或提前结束 / 已开始后确认者标记缺席。结束和取消以后只读|
|plan.reminder|planId、scheduleVersion、optIn|按授权记录提醒意向；不把客户端布尔值等同于平台授权或送达|
|legacy.list / legacy.get / legacy.mutate|类型、原范围、分页 / 类型、旧 id / 白名单操作与参数|旧地点、帖子、评论及互动。写入覆盖层，删除或隐藏优先于原文。禁止通过传集合名直接访问|

## 3　联调样例

以下值为模拟数据。小林收到圈内约局后，先用 plan.get 读取排期版本 3。

```json
{"apiVersion":1,"action":"plan.reply","requestId":"demo-reply-001","payload":{"planId":"plan_42","scheduleVersion":3,"answer":"yes"}}
```

```json
{"ok":true,"data":{"myReply":{"answer":"yes","version":1,"scheduleVersion":3},"counts":{"confirmed":2,"maybe":0,"no":0,"reconfirm":0}},"requestId":"demo-reply-001","traceId":"trace_demo","serverTime":1797300000000}
```

若发起人已换店，未提交过的旧请求返回 SCHEDULE_CHANGED。已提交的幂等重放不得给新排期补一票，回读 plan.get 获取当前结果。无权打开旧卡时只显示「此邀请不可用」，不返回旧地址。

|归一化错误|客户端行为|
|---|---|
|UNAUTHENTICATED / FORBIDDEN / UNAVAILABLE|重新建立会话一次 / 立即清敏感缓存并返回合法空间 / 资源不可用，禁止继续展示旧图|
|INVITE_EXPIRED / INVITE_REVOKED / FULL / PASSWORD_INVALID|请求新邀请、名额已满或重填口令，未加入不得预加载动态|
|INVALID_ARGUMENT / MEDIA_PENDING / MEDIA_REJECTED|定位具体字段或媒体，保留其他输入。就绪后由用户继续，不自动替换素材|
|VERSION_CONFLICT / SCHEDULE_CHANGED / PLAN_CLOSED|拉最新值，比较差异后重新确认，不能自动代答|
|REQUEST_MISMATCH / RATE_LIMITED / TEMPORARY_FAILURE|拒绝同号不同载荷 / 按服务端等待时间重试 / 保留现场，先查结果再决定重试|

## 4　字段对齐补充

- plan.get 同时回 replyRevision，plan.reply 首次答复不传本人版本，已有答复更新时 expectedVersion 指本人的回复版本。plan.update 的 expectedVersion 指计划编辑版。plan.share 仅受支持的用途可取卡片参数。微信局发起人从我的打开不需原 token，已有答复者需持有效参与关系。
- plan.create 可带 sourceRef，用来提示删除原内容后的独立约局。来自圈内资源时须校验可读及同圈限制，复制时仅取地点基础字段。临时缺席更新本人当前有效答复为 no 并记录缺席事件，不重复计数。
- place.map 的 cell 仅作候选筛选。place.sources 在私人空间只返回本人动态与收藏，在圈内只返回授权动态。首版不把他人私密收藏、签到或未经授权的昵称聚合到地图上。
- media.access 由云函数签发绑定 uid、资源、用途、有效期的短时票据。代理只认可经过验证的票据与当前有效的对象资格；不能仅据 URL 中的 uid 判定身份。票据若可被复制，仍有有效期内转用风险。须验证原生 Image、Video 的凭据传递和防转用能力，未通过前不将私密内容交给公共读链路。
- drafts 仅本地隔离，未设计跨端同步接口。上传状态和授权以重新读取服务端为准。历史评论写入指定来源 postRef；legacy.mutate 只支持历史评论新增/删除、本人撤回、管理隐藏、本人互动设值，绝不接受任意字段更新。
