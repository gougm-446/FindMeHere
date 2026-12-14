import Taro from '@tarojs/taro'
import type { User } from './types'

declare const wx: any

function getCloud() {
  return wx?.cloud || (Taro as any).cloud
}

function db() {
  return getCloud().database()
}

const COLLECTION = 'users'
const LOCAL_KEY = 'findme_user'
const OPENID_KEY = 'findme_openid'

function toUser(data: any): User {
  if (!data) return data
  return { ...data, _id: data._id || data.id }
}

/** 生成稳定的本地用户 ID（包含随机数，避免跨设备碰撞） */
function createLocalUser(): User {
  const id = 'local_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
  return {
    _id: id,
    _openid: '',
    nickname: '微信用户',
    avatar: '',
    bio: '',
    trustScore: 0,
    createdAt: new Date().toISOString(),
  }
}

/** 从云数据库添加用户，读取完整文档（含 _openid），存本地缓存 */
async function createCloudUser(data: Record<string, unknown>): Promise<User> {
  const addRes = await db().collection(COLLECTION).add({ data })
  const docRes = await db().collection(COLLECTION).doc(addRes._id).get()
  const cloudUser = toUser(docRes.data)
  Taro.setStorageSync(LOCAL_KEY, cloudUser)
  if (cloudUser._openid) Taro.setStorageSync(OPENID_KEY, cloudUser._openid)
  return cloudUser
}

/** 更新本地缓存中的 circles 和 posts，将 oldId 替换为 newId */
function migrateLocalOwnership(oldId: string, newId: string) {
  try {
    const CIRCLE_KEY = 'findme_circles'
    const circles: any[] = Taro.getStorageSync(CIRCLE_KEY) || []
    let changed = false
    for (const c of circles) {
      if (c.curatorId === oldId) { c.curatorId = newId; changed = true }
    }
    if (changed) Taro.setStorageSync(CIRCLE_KEY, circles)
  } catch { /* non-critical */ }
  try {
    const POST_KEY = 'findme_posts'
    const posts: any[] = Taro.getStorageSync(POST_KEY) || []
    let changed = false
    for (const p of posts) {
      if (p.authorId === oldId) { p.authorId = newId; changed = true }
    }
    if (changed) Taro.setStorageSync(POST_KEY, posts)
  } catch { /* non-critical */ }
}

/** 获取当前用户，保证 _id 稳定 */
export async function getCurrentUser(): Promise<User> {
  const cached = Taro.getStorageSync(LOCAL_KEY) as User | null

  try {
    const cloud = getCloud()
    if (!cloud) throw new Error('cloud not available')

    // 1. 用缓存 _id 直接查云文档
    if (cached && !cached._id.startsWith('local_')) {
      try {
        const docRes = await db().collection(COLLECTION).doc(cached._id).get()
        if (docRes.data) {
          const cloudUser = toUser(docRes.data)
          Taro.setStorageSync(LOCAL_KEY, cloudUser)
          if (cloudUser._openid) Taro.setStorageSync(OPENID_KEY, cloudUser._openid)
          console.log('👤 用户身份：云用户（通过 _id 查找）', cloudUser._id)
          return cloudUser
        }
      } catch { /* 文档不存在，继续用 openid 查 */ }
    }

    // 2. 用 _openid 占位符查云文档
    try {
      const res = await db().collection(COLLECTION)
        .where({ _openid: '{openid}' })
        .get()
      if (res.data && res.data.length > 0) {
        const cloudUser = toUser(res.data[0])

        // 如果本地缓存的 ID 与云不一致（local_xxx 或旧 cloud ID），迁移数据归属
        if (cached && cached._id !== cloudUser._id) {
          console.log('🔄 检测到 ID 变化，迁移本地数据归属:', cached._id, '→', cloudUser._id)
          migrateLocalOwnership(cached._id, cloudUser._id)
        }

        Taro.setStorageSync(LOCAL_KEY, cloudUser)
        if (cloudUser._openid) Taro.setStorageSync(OPENID_KEY, cloudUser._openid)
        console.log('👤 用户身份：云用户（通过 openid 查找）', cloudUser._id)
        return cloudUser
      }
    } catch { /* {openid} 占位符查询失败 */ }

    // 3. 云中尚无用户记录
    if (cached && cached._id.startsWith('local_')) {
      // local_xxx 用户首次遇到可用云 → 迁移到云
      try {
        const cloudUser = await createCloudUser({
          nickname: cached.nickname,
          avatar: cached.avatar,
          bio: cached.bio,
          trustScore: cached.trustScore,
          createdAt: cached.createdAt,
        })
        // 迁移本地缓存中所有圈子/帖子的归属到新云 ID
        migrateLocalOwnership(cached._id, cloudUser._id)
        console.log('🔄 local_xxx 迁移至云:', cached._id, '→', cloudUser._id)
        return cloudUser
      } catch {
        console.log('👤 用户身份：local_xxx（云迁移失败，保持本地）', cached._id)
        return cached
      }
    }

    if (!cached) {
      // 全新用户 → 在云中创建
      try {
        const cloudUser = await createCloudUser({
          nickname: '微信用户',
          avatar: '',
          bio: '',
          trustScore: 0,
          createdAt: new Date().toISOString(),
        })
        console.log('👤 用户身份：全新云用户', cloudUser._id)
        return cloudUser
      } catch {
        // 云创建失败，使用本地 ID 兜底
        const localUser = createLocalUser()
        Taro.setStorageSync(LOCAL_KEY, localUser)
        console.log('👤 用户身份：全新 local_xxx（云创建失败）', localUser._id)
        return localUser
      }
    }
  } catch (e) {
    console.warn('⚠️ 云用户获取失败:', e)
  }

  // 兜底：返回缓存的身份
  if (cached) {
    console.log('👤 用户身份：缓存兜底', cached._id)
    return cached
  }

  const localUser = createLocalUser()
  Taro.setStorageSync(LOCAL_KEY, localUser)
  console.log('👤 用户身份：兜底新建 local_xxx', localUser._id)
  return localUser
}

/**
 * 更新用户资料
 */
export async function updateUserProfile(
  userId: string,
  data: Partial<Pick<User, 'nickname' | 'avatar' | 'bio'>>
): Promise<void> {
  const cached = Taro.getStorageSync(LOCAL_KEY) as User | null

  if (userId.startsWith('local_')) {
    // local_ 用户：先保存本地，再尝试迁移到云
    const merged = { ...cached, ...data }
    Taro.setStorageSync(LOCAL_KEY, merged)
    try {
      // 先检查云中是否已有同 openid 用户（避免重复创建）
      let cloudUser: User | undefined
      try {
        const res = await db().collection(COLLECTION)
          .where({ _openid: '{openid}' })
          .get()
        if (res.data && res.data.length > 0) {
          cloudUser = toUser(res.data[0])
        }
      } catch { /* 忽略 */ }

      if (cloudUser) {
        // 已有云用户，直接迁移到该用户
        await db().collection(COLLECTION).doc(cloudUser._id).update({ data: merged })
        migrateLocalOwnership(userId, cloudUser._id)
        Taro.setStorageSync(LOCAL_KEY, { ...merged, _id: cloudUser._id, _openid: cloudUser._openid })
      } else {
        // 无云用户，创建新的
        const newCloudUser = await createCloudUser({
          nickname: merged.nickname || '微信用户',
          avatar: merged.avatar || '',
          bio: merged.bio || '',
          trustScore: merged.trustScore || 0,
          createdAt: merged.createdAt || new Date().toISOString(),
        })
        migrateLocalOwnership(userId, newCloudUser._id)
        Taro.setStorageSync(LOCAL_KEY, { ...merged, _id: newCloudUser._id, _openid: newCloudUser._openid })
      }
    } catch (e) {
      console.warn('local_ user cloud migration failed, data saved locally:', e)
    }
    return
  }

  // 云用户：先写云数据库，成功后再更新本地缓存
  await db().collection(COLLECTION).doc(userId).update({ data })
  if (cached && cached._id === userId) {
    Taro.setStorageSync(LOCAL_KEY, { ...cached, ...data })
  }
}

/**
 * 获取指定用户信息
 */
export async function getUserById(userId: string): Promise<User | undefined> {
  if (userId.startsWith('local_')) {
    const cached = Taro.getStorageSync(LOCAL_KEY) as User | null
    if (cached && cached._id === userId) return cached
    return undefined
  }
  // 先查本地缓存
  const cached = Taro.getStorageSync(LOCAL_KEY) as User | null
  if (cached && cached._id === userId) return cached

  try {
    const res = await db().collection(COLLECTION).doc(userId).get()
    return toUser(res.data)
  } catch {
    return undefined
  }
}

