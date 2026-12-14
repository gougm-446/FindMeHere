# FindMeHere · 数据基准与集合变更草案 v1.0

2026-12-14 · PENDING_REVIEW · [云端方案](CLOUD.md) · [接口](API.md)

## 1　现状证据与边界

以下按恢复源码盘点。只能证明客户端预期字段，未读取云环境、行数、字段实际分布、索引、规则或文件权限。数据库为文档集合，本稿提供集合及索引设计，无 SQL DDL、无部署指令。云端真实元数据和可执行迁移清单需另核，不能以此文档替代已核实基准。

|现有集合|对应位置，路径相对 src|有风险的差异与处理|
|---|---|---|
|users|lib/auth.ts:39–40、70–100、172–218|客户端使用 _openid、缓存 ID 和临时身份。用可信归属证据映射，重复或不明身份单独隔离|
|places|lib/cloud.ts:37–93，lib/types.ts Place|id 和 _id 并存，coordinates 可选，旧地址文本不推断坐标|
|circles、circle_members|lib/cloud.ts:98–209、243–290、350–379|旧 curatorId、userId、_openid 来源不同。核对权属后导入，人数按有效关系重算，口令不随圈资料复制|
|invitations|lib/cloud.ts:701 起，lib/types.ts Invitation|旧 code、usedCount、maxUses、expiresAt。保留可证明有效的邀请，失效码不恢复；日期格式异常或同码多圈暂挂|
|posts|lib/cloud.ts:383–536|scope 仅 public/circle，标题必填，location 可空。独立历史入口保留原文和图片，缺范围不能推定公开|
|comments、interactions|lib/cloud.ts:574–670|按 postId 回查父帖权限；旧想去/去过仅为互动，不批量转为用户地点记录|
|post_templates|lib/cloud.ts:673–697|保留原数据，历史模板字段原样读，无新动态模板依赖|

核对依据为 [恢复说明](../../../RECOVERY.md)。实际集合数、权限不以代码常量代替。基准确认时按环境导出脱敏字段类型分布、状态集合、总量、空值、重复业务键、孤儿关系数、数据增速、索引及存储访问策略，仅留汇总和版本。禁止把原始口令、凭证、用户正文带入文档。

## 2　拟新增集合与索引

集合统一前缀 `fmh_`，下表省略前缀。均有字符串主键 _id（外部 id）、createdAt、updatedAt（服务端 UTC 毫秒）；可变记录带整数 version。简写 `?` 表可缺，未标注类型的 ID 与枚举均为字符串。唯一性优先靠规范编码的确定性业务主键和事务内仅新建，避免依赖未核实的唯一索引能力。索引括号内从左到右，默认升序，↓ 降序；最终以下游实测查询计划裁减。

|集合|字段及所有权|主键或唯一约束；拟建查询索引|
|---|---|---|
|users|uid、nickname、avatarMediaId?、bio?、status|按环境、应用、可信身份的不可逆带密钥摘要生成稳定 uid，密钥轮换保留旧映射|
|circles|name、description?、coverMediaId?、creatorId、privacyType=invite/password/audit、status=active/archived、maxMembers?、memberCount、aclVersion 整数|id；(creatorId,status,createdAt↓)|
|circle_secrets|circleId、salt、verifier、算法版本，仅兼容存量口令|circleId，无列表访问|
|members|circleId、uid、role=curator/member、status=pending/active/rejected/left/removed、epoch 整数、joinedAt?|圈×用户；(uid,status,updatedAt↓)、(circleId,status,createdAt)|
|invites|circleId、creatorId、tokenDigest、usedCount、maxUses?、expiresAt?、revokedAt?|令牌摘要唯一；(circleId,createdAt↓)。需要复显的有效码仅在受控密钥下加密留存，撤销即销毁密文|
|posts|authorId、authorEpoch?、scope、circleId?、spaceKey、text、mediaIds[]、place?、placeKey?、cell?、status=pending/published/hidden/withdrawn、commentCount 整数|id；(spaceKey,status,createdAt↓,_id↓)、(spaceKey,status,placeKey,createdAt↓)、(spaceKey,status,cell,_id)、(authorId,status,createdAt↓)|
|comments|postRef、authorId、authorEpoch?、text、status=pending/published/hidden/withdrawn|id；(postRef,status,createdAt,_id)|
|media|ownerId、kind=image/video、stageKey、objectKey?、previewKey?、bytes、width、height、coverId?、durationMs?、digest?、state、binding?、expiresAt?|id；(ownerId,state,createdAt↓)、(state,expiresAt)、(binding,state)。binding 为唯一业务对象引用，缩略图继承原件权限|
|saves|uid、placeKey、place、state=want/been、note?、mediaIds[]、category?、budgetFen? 整数、cell?、deletedAt?|用户×地点；(uid,state,updatedAt↓,_id↓)、(uid,updatedAt↓,_id↓)、(uid,cell,_id)|
|plans|hostId、hostEpoch?、audience、circleId?、place、sourceRef?、meetingPoint?、replyRevision、message?、startAt、endAt、status、scheduleVersion、inviteVersion、inviteDigest?、previousSchedule?、cancelReason?|id；(circleId,status,startAt)、(hostId,status,startAt)、(circleId,hostId,status)、(sourceRef,status)|
|replies|planId、uid、memberEpoch?、scheduleVersion、answer?、displayName?、withdrawnAt?、removedAt?|约局×用户；(uid,updatedAt↓)、(planId,scheduleVersion,answer)、(planId,_id)|
|reminders|planId、uid、scheduleVersion、optIn、authorizationRef?、state、dueAt|局×用户×日程版；(state,dueAt)|
|reports|reporterId、targetRef、reason、status=open/handled、handlerId?、resolution?|id；(targetRef,status)、(status,createdAt)|
|requests|uid、action、requestId、payloadDigest、resultRef、expiresAt|用户×动作×请求号；(expiresAt)，不留敏感响应原文|
|jobs|type、ref、eventVersion、state、runAt、attempts、leaseUntil?、lastErrorCode?|类型×对象×事件版本×接收人或分片；(state,runAt)、(state,leaseUntil)|
|legacy_map|kind、legacyId、targetId?、batch、checksum、state=verified/quarantined|来源种类×旧主键；(batch,state)、(kind,targetId)|
|legacy_overlays|ref、kind、uid?、effectiveValue、actorId、reason?，表示旧对象撤回、隐藏、个人互动最终值|来源引用×变更类型×作用用户；(ref,kind)、(uid,kind,updatedAt↓)|

## 3　关系与约束

- spaceKey 只在服务端生成，私人为用户维度，圈内为圈维度。private 不接受 circleId；circle 必有且仅有一个有效圈。圈内对象记录创建时成员 epoch，退出后即使重新加入也不复活旧内容。独立微信局不接受 circleId。plan.status 为 scheduled、started、ended、cancelled；reply.answer 为 yes、maybe、no，reconfirm 只在读时派生。media.state 取值见云端方案 3.3，批量审核时 pending 内容不进入有效列表。
- place 由 name、address?、location?（GCJ-02 的 lat/lng）、provider?、poiId?、placeKey 组成，是显式选定的基础快照，仅含必要地点字段。外部稳定地点用来源加门店 ID，手填生成独立标识。同名不同店不可自动合并，补录命中已有地点须用户确认。经纬度必须成对且范围合法，缺坐标省略 cell；0 是有效值。预算 0 表免费，省略表示未知；更新时缺字段保留，显式 null 只允许清空可选项。
- postRef、targetRef、sourceRef 用来源和对象类型区分旧帖、新帖、评论、收藏。禁止把客户端传入的归属、索引派生值直接落库。地理格仅筛候选，仍按范围、坐标和权限过滤。列表按时间加主键断点续查，游标绑定用户、空间、查询条件与授权版本，不能换圈复用。
- 新发帖子绑定 0–9 图或 1 视频，图视频互斥，0 媒体需正文或地点。评论和媒体不拥有独立浏览权。收藏与约局只引用允许共享的地点基础值。约局以 startAt 为起点、默认四小时为评审假设，实际有效状态由取消/提前终止及服务端时间决定。
- 创建、邀请、口令、媒体凭据、订阅授权均按最小必要保存。重试窗口和清理周期由评审确定，建议请求去重七天、未绑定暂存媒体一天。过期记录不自动触发业务删除，清理任务逐条核实绑定与期限，客户端跨去重窗口不得静默重发。

## 4　DDL 等价变更与分片策略

预案按环境隔离，先建空集合并关闭直接读写，再加索引、核实索引就绪与查询计划，后启用云端读路径。旧集合不原地改字段、不删数据。导入顺序为身份映射 → 圈与主理人 → 成员与有效邀请 → 旧内容权限引用。存量口令只转验证摘要，原库封存仍需另行批准清除敏感历史值。导入前冻结旧写，逐批比对主键、人数、权限、文件可读性和异常隔离数。任何身份串联或非成员越权停止切流。

初期不做应用层分库分片。按空间和用户约束扫描。成员最后名额、热门约局并发和大圈读取是压力点，先实测最热圈的写冲突与分页延迟。超限再按空间或约局拆读模型，保持同一邀请扣次和同一用户回执的一致性边界。数据量级、索引上限、事务可覆盖操作数、存量冻结条件、备份恢复演练均待核实。没有生产云执行授权，当前仅为文档设计。
