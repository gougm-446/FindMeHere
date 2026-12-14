import Taro from '@tarojs/taro'
import type { Place, Category, Circle, CircleMember, Post, Comment, Interaction, InteractionType, PostTemplate, Invitation } from './types'

declare const wx: any

function getCloud() {
  return wx?.cloud || (Taro as any).cloud
}

function db() {
  const cloud = getCloud()
  if (!cloud) throw new Error('Cloud not available')
  return cloud.database()
}

function dbSafe() {
  try {
    return db()
  } catch {
    return null
  }
}

// ============ 通用辅助函数 ============

function toItem(data: any) {
  if (!data) return data
  return { ...data, _id: data._id || data.id }
}

function toItems(list: any[]) {
  return list.map(toItem)
}

// ============ Places (现有，保留) ============

const PLACES = 'places'

export async function getAllPlaces(): Promise<Place[]> {
  try {
    const res = await db().collection(PLACES).orderBy('createdAt', 'desc').limit(50).get()
    return toItems(res.data) as Place[]
  } catch (e) {
    console.error('getAllPlaces error:', e)
    return []
  }
}

export async function getUserPlaces(): Promise<Place[]> {
  try {
    const res = await db().collection(PLACES).where({ _openid: '{openid}' }).orderBy('createdAt', 'desc').get()
    return toItems(res.data) as Place[]
  } catch (e) {
    console.error('getUserPlaces error:', e)
    return []
  }
}

export async function getPlaceById(id: string): Promise<Place | undefined> {
  try {
    const res = await db().collection(PLACES).doc(id).get()
    return toItem(res.data) as Place
  } catch { return undefined }
}

export async function getPlacesByCategory(category: Category): Promise<Place[]> {
  try {
    const res = await db().collection(PLACES).where({ category }).orderBy('createdAt', 'desc').get()
    return toItems(res.data) as Place[]
  } catch (e) {
    console.error('getPlacesByCategory error:', e)
    return []
  }
}

export async function getFeaturedPlaces(): Promise<Place[]> {
  try {
    const res = await db().collection(PLACES).where({ featured: true }).orderBy('createdAt', 'desc').limit(10).get()
    return toItems(res.data) as Place[]
  } catch (e) {
    console.error('getFeaturedPlaces error:', e)
    return []
  }
}

export async function saveUserPlace(place: Omit<Place, 'id' | 'createdAt' | 'isUserSubmitted'>): Promise<Place> {
  const newPlace = { ...place, createdAt: new Date().toISOString().slice(0, 10), featured: false }
  const res = await db().collection(PLACES).add({ data: newPlace })
  return { ...newPlace, _id: res._id, id: res._id } as Place
}

export async function deleteUserPlace(id: string): Promise<void> {
  await db().collection(PLACES).doc(id).remove()
}

// ============ Circles 圈子 ============

const CIRCLES = 'circles'
const CIRCLES_CACHE_KEY = 'findme_circles'
const POSTS_CACHE_KEY = 'findme_posts'

function loadLocalCircles(): Circle[] {
  try { return Taro.getStorageSync(CIRCLES_CACHE_KEY) || [] } catch { return [] }
}

function saveLocalCircles(circles: Circle[]) {
  try { Taro.setStorageSync(CIRCLES_CACHE_KEY, circles) } catch { /* ignore */ }
}

function loadLocalPosts(): Post[] {
  try { return Taro.getStorageSync(POSTS_CACHE_KEY) || [] } catch { return [] }
}

function saveLocalPosts(posts: Post[]) {
  try { Taro.setStorageSync(POSTS_CACHE_KEY, posts) } catch { /* ignore */ }
}

export async function createCircle(data: Omit<Circle, '_id' | 'memberCount' | 'postCount' | 'createdAt' | 'updatedAt'>): Promise<Circle> {
  const now = new Date().toISOString()
  const storedOpenid = Taro.getStorageSync('findme_openid') || ''
  const circle = { ...data, _openid: storedOpenid, memberCount: 1, postCount: 0, createdAt: now, updatedAt: now }

  // 先生成临时本地 _id 存缓存，防止云失败导致数据丢失
  const tempId = 'temp_circle_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
  const tempResult = { ...circle, _id: tempId } as Circle
  const localBefore = loadLocalCircles()
  localBefore.push(tempResult)
  saveLocalCircles(localBefore)

  try {
    const res = await db().collection(CIRCLES).add({ data: circle })
    const result = { ...circle, _id: res._id } as Circle
    // 用真实 _id 更新本地缓存
    const local = loadLocalCircles().map(c => c._id === tempId ? result : c)
    saveLocalCircles(local)
    console.log('✅ 圈子创建成功（已存云+本地）', result._id)
    return result
  } catch (e) {
    console.error('⚠️ 圈子仅存本地（云失败）:', e)
    return tempResult
  }
}

export async function getCircleById(id: string): Promise<Circle | undefined> {
  // 先查本地缓存
  const local = loadLocalCircles().find(c => c._id === id)
  if (local) return local
  try {
    const res = await db().collection(CIRCLES).doc(id).get()
    return toItem(res.data) as Circle
  } catch { return undefined }
}

export async function getUserCircles(userId: string): Promise<Circle[]> {
  const circleMap: Record<string, Circle> = {}
  const storedOpenid = Taro.getStorageSync('findme_openid') || ''

  // 先加载本地缓存（始终保留，不依赖 userId）
  loadLocalCircles().forEach(c => { circleMap[c._id] = c })

  // 方式1：通过 circle_members 查（加入的圈子），优先用 _openid（稳定不变）
  try {
    let membersRes: any
    if (storedOpenid) {
      membersRes = await db().collection('circle_members')
        .where({ _openid: storedOpenid, status: 'active' })
        .get()
      // 如果 openid 查询为空但 userId 不同，加上 userId 兜底
      if (!membersRes.data || membersRes.data.length === 0) {
        membersRes = await db().collection('circle_members')
          .where({ userId, status: 'active' })
          .get()
      }
    } else {
      membersRes = await db().collection('circle_members')
        .where({ userId, status: 'active' })
        .get()
    }
    const circleIds = (membersRes.data || []).map((m: any) => m.circleId)
    if (circleIds.length > 0) {
      const _ = db().command
      const res = await db().collection(CIRCLES)
        .where({ _id: _.in(circleIds), status: 'active' })
        .get()
      ;(toItems(res.data) as Circle[]).forEach(c => { circleMap[c._id] = c })
    }
  } catch (e) {
    console.warn('getUserCircles via members failed:', e)
  }

  // 方式2：通过 curatorId + _openid 双通道查创建的圈子
  try {
    if (storedOpenid) {
      // 主查询：用 _openid（云自动赋值，绝对稳定）
      const curatorRes = await db().collection(CIRCLES)
        .where({ _openid: storedOpenid, status: 'active' })
        .get()
      ;(toItems(curatorRes.data) as Circle[]).forEach(c => { circleMap[c._id] = c })
    }
    // 兜底：用 curatorId（兼容旧数据）
    const curatorRes = await db().collection(CIRCLES)
      .where({ curatorId: userId, status: 'active' })
      .get()
    ;(toItems(curatorRes.data) as Circle[]).forEach(c => { circleMap[c._id] = c })
  } catch (e) {
    console.warn('getUserCircles via curator failed:', e)
  }

  const circles = Object.values(circleMap)
  console.log(`📋 圈子列表：共 ${circles.length} 个（本地缓存 ${loadLocalCircles().length} 个，storedOpenid=${storedOpenid ? '有' : '无'}）`)
  // 同步更新本地缓存（仅在有数据时写入，避免云故障时空结果覆盖本地缓存）
  if (circles.length > 0) {
    saveLocalCircles(circles)
  }
  return circles
}

export async function getCuratedCircles(userId: string): Promise<Circle[]> {
  try {
    const membersRes = await db().collection('circle_members')
      .where({ userId, role: 'curator', status: 'active' })
      .get()
    const circleIds = (membersRes.data || []).map((m: any) => m.circleId)
    if (circleIds.length === 0) return []

    const res = await db().collection(CIRCLES)
      .where({ _id: db().command.in(circleIds) })
      .get()
    return toItems(res.data) as Circle[]
  } catch (e) {
    console.error('getCuratedCircles error:', e)
    return []
  }
}

export async function updateCircle(id: string, data: Partial<Pick<Circle, 'name' | 'description' | 'coverImage' | 'password' | 'tags' | 'maxMembers' | 'status'>>): Promise<void> {
  await db().collection(CIRCLES).doc(id).update({ data: { ...data, updatedAt: new Date().toISOString() } })
  // 同步更新本地缓存
  const local = loadLocalCircles().map(c => c._id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c)
  saveLocalCircles(local)
}

export async function deleteCircle(id: string): Promise<void> {
  // 先从本地缓存移除
  saveLocalCircles(loadLocalCircles().filter(c => c._id !== id))

  // 清理关联数据（本地）
  saveLocalPosts(loadLocalPosts().filter(p => p.circleId !== id))

  // 从云数据库移除
  if (id.startsWith('temp_') || id.startsWith('local_')) return
  try {
    // 清理云中关联数据
    try { await db().collection('circle_members').where({ circleId: id }).remove() } catch { /* 忽略 */ }
    try { await db().collection('posts').where({ circleId: id }).remove() } catch { /* 忽略 */ }
    try { await db().collection('comments').where({ circleId: id }).remove() } catch { /* 忽略 */ }
    try { await db().collection('invitations').where({ circleId: id }).remove() } catch { /* 忽略 */ }
    try { await db().collection('post_templates').where({ circleId: id }).remove() } catch { /* 忽略 */ }
    await db().collection(CIRCLES).doc(id).remove()
  } catch (e) {
    console.warn('deleteCircle cloud error:', e)
  }
}

// ============ Circle Members 圈子成员 ============

const MEMBERS = 'circle_members'

export async function joinCircle(
  circleId: string, userId: string, nickname: string, avatar: string,
  role: 'curator' | 'member' = 'member',
  status: 'active' | 'pending' = 'pending'
): Promise<CircleMember> {
  // 检查是否已加入
  const existing = await db().collection(MEMBERS).where({ circleId, userId }).get()
  if (existing.data && existing.data.length > 0) {
    return toItem(existing.data[0]) as CircleMember
  }

  const storedOpenid = Taro.getStorageSync('findme_openid') || ''
  const member = {
    _openid: storedOpenid,
    circleId, userId, nickname, avatar, role, status,
    contributionCount: 0,
    joinedAt: new Date().toISOString(),
  }
  const res = await db().collection(MEMBERS).add({ data: member })
  return { ...member, _id: res._id } as CircleMember
}

export async function getCircleMembers(circleId: string): Promise<CircleMember[]> {
  try {
    const res = await db().collection(MEMBERS)
      .where({ circleId, status: 'active' })
      .orderBy('joinedAt', 'asc')
      .get()
    return toItems(res.data) as CircleMember[]
  } catch (e) {
    console.error('getCircleMembers error:', e)
    return []
  }
}

export async function getPendingMembers(circleId: string): Promise<CircleMember[]> {
  try {
    const res = await db().collection(MEMBERS)
      .where({ circleId, status: 'pending' })
      .get()
    return toItems(res.data) as CircleMember[]
  } catch (e) {
    console.error('getPendingMembers error:', e)
    return []
  }
}

export async function getMemberStatus(circleId: string, userId: string): Promise<CircleMember | undefined> {
  const storedOpenid = Taro.getStorageSync('findme_openid') || ''
  try {
    // 优先用 _openid 查（稳定不变）
    if (storedOpenid) {
      const res = await db().collection(MEMBERS).where({ circleId, _openid: storedOpenid }).get()
      if (res.data && res.data.length > 0) return toItem(res.data[0]) as CircleMember
    }
    // 兜底用 userId
    const res = await db().collection(MEMBERS).where({ circleId, userId }).get()
    if (res.data && res.data.length > 0) return toItem(res.data[0]) as CircleMember
    // 兜底：查询 circles 看是不是 curator（优先 _openid，其次 curatorId）
    const circle = await getCircleById(circleId)
    if (circle) {
      const isCurator = (storedOpenid && (circle as any)._openid === storedOpenid) || circle.curatorId === userId
      if (isCurator) {
        return {
          _id: 'curator_' + circleId,
          _openid: storedOpenid,
          circleId,
          userId,
          nickname: circle.curatorName,
          avatar: '',
          role: 'curator',
          status: 'active',
          contributionCount: 0,
          joinedAt: circle.createdAt,
        }
      }
    }
    return undefined
  } catch { return undefined }
}

export async function approveMember(memberId: string): Promise<void> {
  const memberRes = await db().collection(MEMBERS).doc(memberId).get()
  const member = toItem(memberRes.data) as CircleMember | undefined
  await db().collection(MEMBERS).doc(memberId).update({ data: { status: 'active' } })
  if (member?.circleId) {
    try {
      const _ = db().command
      await db().collection(CIRCLES).doc(member.circleId).update({ data: { memberCount: _.inc(1), updatedAt: new Date().toISOString() } })
    } catch { /* 忽略 */ }
  }
}

export async function rejectMember(memberId: string): Promise<void> {
  await db().collection(MEMBERS).doc(memberId).update({ data: { status: 'rejected' } })
}

export async function removeMember(circleId: string, userId: string): Promise<void> {
  const res = await db().collection(MEMBERS).where({ circleId, userId }).get()
  if (res.data && res.data.length > 0) {
    await db().collection(MEMBERS).doc(res.data[0]._id).remove()
    try {
      const _ = db().command
      await db().collection(CIRCLES).doc(circleId).update({ data: { memberCount: _.inc(-1), updatedAt: new Date().toISOString() } })
    } catch { /* 忽略 */ }
  }
}

export async function updateMemberProfile(memberId: string, data: { nickname?: string; avatar?: string }): Promise<void> {
  await db().collection(MEMBERS).doc(memberId).update({ data })
}

// ============ Posts 圈内帖子 ============

const POSTS = 'posts'

export async function createPost(data: Omit<Post, '_id' | '_openid' | 'likeCount' | 'stompCount' | 'wantToGoCount' | 'beenThereCount' | 'commentCount' | 'createdAt' | 'updatedAt'>): Promise<Post> {
  const now = new Date().toISOString()
  const post = {
    ...data,
    likeCount: 0, stompCount: 0, wantToGoCount: 0, beenThereCount: 0, commentCount: 0,
    createdAt: now, updatedAt: now,
  }

  // 补上 _openid（从本地缓存读取，用于帖子归属的兜底匹配）
  const storedOpenid = Taro.getStorageSync('findme_openid') || ''

  // 先生成临时本地 _id 存缓存，防止云失败导致数据丢失
  const tempId = 'temp_post_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
  const tempResult = { ...post, _id: tempId, _openid: storedOpenid } as Post
  const localBefore = loadLocalPosts()
  localBefore.unshift(tempResult)
  saveLocalPosts(localBefore)

  try {
    const res = await db().collection(POSTS).add({ data: post })
    const result = { ...post, _id: res._id, _openid: storedOpenid } as Post
    // 更新圈子 postCount
    if (data.circleId) {
      try {
        const _ = db().command
        await db().collection(CIRCLES).doc(data.circleId).update({ data: { postCount: _.inc(1), updatedAt: now } })
      } catch { /* 忽略 */ }
    }
    // 用真实 _id 更新本地缓存
    const local = loadLocalPosts().map(p => p._id === tempId ? result : p)
    saveLocalPosts(local)
    console.log('✅ 帖子发布成功（已存云+本地）', result._id)
    return result
  } catch (e) {
    console.error('⚠️ 帖子仅存本地（云失败）:', e)
    return tempResult
  }
}

export async function getPublicPosts(limit: number = 50): Promise<Post[]> {
  const postMap: Record<string, Post> = {}
  // 本地缓存
  loadLocalPosts().filter(p => p.scope === 'public' && p.status === 'published').forEach(p => { postMap[p._id] = p })
  try {
    const res = await db().collection(POSTS)
      .where({ scope: 'public', status: 'published' })
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get()
    ;(toItems(res.data) as Post[]).forEach(p => { postMap[p._id] = p })
  } catch (e) {
    console.error('getPublicPosts error:', e)
  }
  const posts = Object.values(postMap).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  return posts.slice(0, limit)
}

export async function getUserPosts(userId: string, limit: number = 50): Promise<Post[]> {
  const postMap: Record<string, Post> = {}
  // 本地缓存：按 authorId 或 _openid 兜底
  // 同时兜底拉入 authorId 以 temp_ 开头或 _openid 为空的本地帖子（避免身份迁移后看不到自己的老数据）
  const openid = Taro.getStorageSync('findme_openid') || ''
  loadLocalPosts().filter(p =>
    p.status === 'published' &&
    (p.authorId === userId ||
     (openid && (p as any)._openid === openid) ||
     (p.authorId && p.authorId.startsWith('temp_')) ||
     (p.authorId && p.authorId.startsWith('local_') && !openid))
  ).forEach(p => { postMap[p._id] = p })
  try {
    const _ = db().command
    const res = await db().collection(POSTS)
      .where(openid
        ? _.or([
            { authorId: userId, status: 'published' },
            { _openid: openid, status: 'published' },
          ])
        : { authorId: userId, status: 'published' }
      )
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get()
    ;(toItems(res.data) as Post[]).forEach(p => { postMap[p._id] = p })
  } catch (e) {
    console.error('getUserPosts error:', e)
  }
  const posts = Object.values(postMap).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  return posts.slice(0, limit)
}

export async function getMultiCirclePosts(circleIds: string[], limit: number = 50): Promise<Post[]> {
  if (circleIds.length === 0) return []
  const postMap: Record<string, Post> = {}
  const idSet = new Set(circleIds)
  loadLocalPosts().filter(p => p.scope === 'circle' && p.circleId && idSet.has(p.circleId) && (p.status === 'published' || p.status === undefined)).forEach(p => { postMap[p._id] = p })
  try {
    const _ = db().command
    const res = await db().collection(POSTS)
      .where({
        scope: 'circle',
        circleId: _.in(circleIds),
        status: 'published',
      })
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get()
    ;(toItems(res.data) as Post[]).forEach(p => { postMap[p._id] = p })
  } catch (e) {
    console.error('getMultiCirclePosts error:', e)
  }
  return Object.values(postMap).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, limit)
}

export async function getCirclePosts(circleId: string): Promise<Post[]> {
  const postMap: Record<string, Post> = {}
  // 本地缓存：匹配 circleId + scope + status
  loadLocalPosts().filter(p =>
    p.scope === 'circle' &&
    p.circleId === circleId &&
    (p.status === 'published' || p.status === undefined)
  ).forEach(p => { postMap[p._id] = p })

  // 云查询：获取圈子内所有帖子（不用 _openid 过滤，因为需要展示所有成员的帖子）
  try {
    const res = await db().collection(POSTS)
      .where({
        scope: 'circle',
        circleId,
        status: 'published',
      })
      .orderBy('pinned', 'desc')
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
    ;(toItems(res.data) as Post[]).forEach(p => { postMap[p._id] = p })
  } catch (e) {
    console.error('getCirclePosts error:', e)
  }
  return Object.values(postMap).sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return (b.createdAt || '').localeCompare(a.createdAt || '')
  })
}

export async function getPostById(id: string): Promise<Post | undefined> {
  // 先查本地缓存
  const local = loadLocalPosts().find(p => p._id === id)
  if (local) return local
  try {
    const res = await db().collection(POSTS).doc(id).get()
    return toItem(res.data) as Post
  } catch { return undefined }
}

export async function updatePost(id: string, data: Partial<Pick<Post, 'title' | 'content' | 'fields' | 'location' | 'images' | 'tags' | 'status' | 'pinned'>>): Promise<void> {
  await db().collection(POSTS).doc(id).update({ data: { ...data, updatedAt: new Date().toISOString() } })
}

export async function deletePost(id: string): Promise<void> {
  // 先查帖子获取 circleId 用于减计数
  let circleId: string | undefined
  try {
    const post = await db().collection(POSTS).doc(id).get()
    circleId = (post.data as any)?.circleId
  } catch { /* 忽略 */ }

  // 删除关联评论
  try { await db().collection('comments').where({ postId: id }).remove() } catch { /* 忽略 */ }
  // 删除关联互动
  try { await db().collection('interactions').where({ postId: id }).remove() } catch { /* 忽略 */ }
  // 删除帖子
  await db().collection(POSTS).doc(id).remove()
  // 清理本地缓存
  saveLocalPosts(loadLocalPosts().filter(p => p._id !== id))
  // 减圈子帖子数
  if (circleId) {
    try {
      const _ = db().command
      await db().collection(CIRCLES).doc(circleId).update({ data: { postCount: _.inc(-1), updatedAt: new Date().toISOString() } })
    } catch { /* 忽略 */ }
  }
}

export async function pinPost(id: string, pinned: boolean): Promise<void> {
  await db().collection(POSTS).doc(id).update({ data: { pinned, updatedAt: new Date().toISOString() } })
}

// ============ Comments 评论 ============

const COMMENTS = 'comments'

export async function createComment(data: Omit<Comment, '_id' | '_openid' | 'createdAt'>): Promise<Comment> {
  const storedOpenid = Taro.getStorageSync('findme_openid') || ''
  const comment = { ...data, _openid: storedOpenid, createdAt: new Date().toISOString() }
  // 先增评论计数，再创建评论（计数先变，评论后到，短暂多计比少计好）
  try {
    const _ = db().command
    await db().collection(POSTS).doc(data.postId).update({ data: { commentCount: _.inc(1), updatedAt: new Date().toISOString() } })
  } catch { /* 忽略计数失败 */ }
  const res = await db().collection(COMMENTS).add({ data: comment })
  return { ...comment, _id: res._id } as Comment
}

export async function getPostComments(postId: string): Promise<Comment[]> {
  try {
    const res = await db().collection(COMMENTS)
      .where({ postId })
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get()
    return toItems(res.data) as Comment[]
  } catch (e) {
    console.error('getPostComments error:', e)
    return []
  }
}

export async function deleteComment(id: string, postId: string): Promise<void> {
  // 先减评论计数，再删评论（计数先变，避免计数偏高）
  try {
    const _ = db().command
    await db().collection(POSTS).doc(postId).update({ data: { commentCount: _.inc(-1) } })
  } catch { /* 忽略 */ }
  await db().collection(COMMENTS).doc(id).remove()
}

// ============ Interactions 轻量互动 ============

const INTERACTIONS = 'interactions'

export async function toggleInteraction(
  postId: string, userId: string, type: InteractionType, circleId?: string
): Promise<{ added: boolean }> {
  const existing = await db().collection(INTERACTIONS)
    .where({ postId, userId, type })
    .get()

  const _ = db().command
  const countField = type === 'like' ? 'likeCount'
    : type === 'stomp' ? 'stompCount'
    : type === 'want_to_go' ? 'wantToGoCount'
    : 'beenThereCount'

  if (existing.data && existing.data.length > 0) {
    // 先删互动记录，再减计数
    await db().collection(INTERACTIONS).doc(existing.data[0]._id).remove()
    try {
      await db().collection(POSTS).doc(postId).update({ data: { [countField]: _.inc(-1), updatedAt: new Date().toISOString() } })
    } catch {
      // 计数更新失败，尽力恢复互动记录
      try { await db().collection(INTERACTIONS).add({ data: existing.data[0] }) } catch { /* 无法恢复 */ }
    }
    return { added: false }
  }

  // 先加互动记录，再增计数
  const addRes = await db().collection(INTERACTIONS).add({ data: { postId, circleId: circleId || '', userId, type, createdAt: new Date().toISOString() } })
  try {
    await db().collection(POSTS).doc(postId).update({ data: { [countField]: _.inc(1), updatedAt: new Date().toISOString() } })
  } catch {
    // 计数更新失败，删除已创建的互动记录
    try { await db().collection(INTERACTIONS).doc(addRes._id).remove() } catch { /* 无法回滚 */ }
    throw new Error('互动失败')
  }
  return { added: true }
}

export async function getUserInteractions(postId: string, userId: string): Promise<InteractionType[]> {
  try {
    const res = await db().collection(INTERACTIONS).where({ postId, userId }).get()
    return (res.data || []).map((i: any) => i.type as InteractionType)
  } catch { return [] }
}

export async function getPostInteractionCounts(postId: string): Promise<Record<InteractionType, number>> {
  // 直接读取帖子上的计数器
  const post = await getPostById(postId)
  if (!post) return { like: 0, stomp: 0, want_to_go: 0, been_there: 0 }
  return {
    like: post.likeCount,
    stomp: post.stompCount,
    want_to_go: post.wantToGoCount,
    been_there: post.beenThereCount,
  }
}

// ============ Post Templates 发布模板 ============

const TEMPLATES = 'post_templates'

export async function createTemplate(data: Omit<PostTemplate, '_id' | 'createdAt'>): Promise<PostTemplate> {
  const template = { ...data, createdAt: new Date().toISOString() }
  const res = await db().collection(TEMPLATES).add({ data: template })
  return { ...template, _id: res._id } as PostTemplate
}

export async function getCircleTemplates(circleId: string): Promise<PostTemplate[]> {
  try {
    const res = await db().collection(TEMPLATES).where({ circleId }).get()
    return toItems(res.data) as PostTemplate[]
  } catch (e) {
    console.error('getCircleTemplates error:', e)
    return []
  }
}

export async function updateTemplate(id: string, data: Partial<Pick<PostTemplate, 'name' | 'fields'>>): Promise<void> {
  await db().collection(TEMPLATES).doc(id).update({ data })
}

export async function deleteTemplate(id: string): Promise<void> {
  await db().collection(TEMPLATES).doc(id).remove()
}

// ============ Invitations 邀请码 ============

const INVITES = 'invitations'

export async function createInvitation(data: Omit<Invitation, '_id' | 'usedCount' | 'createdAt'>): Promise<Invitation> {
  const invite = { ...data, usedCount: 0, createdAt: new Date().toISOString() }
  const res = await db().collection(INVITES).add({ data: invite })
  return { ...invite, _id: res._id } as Invitation
}

export async function verifyInvitation(circleId: string, code: string): Promise<{ valid: boolean; invite?: Invitation; error?: string }> {
  try {
    const res = await db().collection(INVITES).where({ circleId, code }).get()
    if (!res.data || res.data.length === 0) return { valid: false, error: '邀请码无效' }

    const invite = toItem(res.data[0]) as Invitation

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return { valid: false, error: '邀请码已过期' }
    }
    if (invite.maxUses !== null && invite.usedCount >= invite.maxUses) {
      return { valid: false, error: '邀请码已被使用到上限' }
    }

    return { valid: true, invite }
  } catch (e) {
    console.error('verifyInvitation error:', e)
    return { valid: false, error: '验证失败' }
  }
}

export async function useInvitation(inviteId: string): Promise<void> {
  const _ = db().command
  await db().collection(INVITES).doc(inviteId).update({ data: { usedCount: _.inc(1) } })
}

export async function getCircleInvitations(circleId: string): Promise<Invitation[]> {
  try {
    const res = await db().collection(INVITES).where({ circleId }).orderBy('createdAt', 'desc').get()
    return toItems(res.data) as Invitation[]
  } catch (e) {
    console.error('getCircleInvitations error:', e)
    return []
  }
}

export async function findInvitationByCode(code: string): Promise<Invitation | undefined> {
  try {
    const res = await db().collection(INVITES).where({ code }).limit(1).get()
    if (res.data && res.data.length > 0) return toItem(res.data[0]) as Invitation
    return undefined
  } catch (e) {
    console.error('findInvitationByCode error:', e)
    return undefined
  }
}

export async function deleteInvitation(id: string): Promise<void> {
  await db().collection(INVITES).doc(id).remove()
}

