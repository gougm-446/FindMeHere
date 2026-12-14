// ============ 现有类型（保留） ============

export type Category = '咖啡' | '徒步' | '古镇' | '露营' | '书店' | '美术馆' | '农场' | '其他'

export interface Place {
  id: string
  title: string
  description: string
  category: Category
  distance: string
  transport: string
  duration: string
  budget: string
  suitableAlone: number
  environmentScore: number
  images: string[]
  address: string
  coordinates?: { lat: number; lng: number }
  recommended: string
  tips: string[]
  pros: string[]
  cons: string[]
  authorNote: string
  createdAt: string
  featured?: boolean
  isUserSubmitted?: boolean
}

// ============ 圈子核心类型 ============

/** 用户资料 */
export interface User {
  _id: string
  _openid: string
  nickname: string
  avatar: string
  bio: string
  trustScore: number
  createdAt: string
}

/** 圈子 */
export interface Circle {
  _id: string
  name: string
  description: string
  coverImage: string
  curatorId: string
  curatorName: string
  privacyType: 'invite' | 'password' | 'audit'
  password?: string
  tags: string[]
  maxMembers: number
  memberCount: number
  postCount: number
  status: 'active' | 'archived'
  createdAt: string
  updatedAt: string
}

export type PrivacyType = 'invite' | 'password' | 'audit'

/** 圈子成员 */
export interface CircleMember {
  _id: string
  _openid: string
  circleId: string
  userId: string
  nickname: string
  avatar: string
  role: 'curator' | 'member'
  status: 'active' | 'pending' | 'rejected'
  contributionCount: number
  joinedAt: string
}

/** 发布模板字段 */
export interface TemplateField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'image' | 'location' | 'rating' | 'url'
  required: boolean
  options?: string[]
  placeholder?: string
}

/** 发布模板 */
export interface PostTemplate {
  _id: string
  circleId: string
  name: string
  fields: TemplateField[]
  createdBy: string
  createdAt: string
}

/** 帖子 */
export interface Post {
  _id: string
  _openid: string
  scope: 'public' | 'circle'
  circleId?: string
  authorId: string
  authorNickname: string
  authorAvatar: string
  templateId?: string
  title: string
  content: string
  fields?: Record<string, string | number>
  location?: {
    lat: number
    lng: number
    name: string
    address: string
  }
  images: string[]
  tags: string[]
  pinned: boolean
  status: 'published' | 'hidden'
  likeCount: number
  stompCount: number
  wantToGoCount: number
  beenThereCount: number
  commentCount: number
  createdAt: string
  updatedAt: string
}

export type InteractionType = 'like' | 'stomp' | 'want_to_go' | 'been_there'

/** 轻量互动 */
export interface Interaction {
  _id: string
  _openid: string
  postId: string
  circleId: string
  userId: string
  type: InteractionType
  createdAt: string
}

/** 评论 */
export interface Comment {
  _id: string
  _openid: string
  postId: string
  circleId?: string
  parentId?: string
  authorId: string
  authorNickname: string
  authorAvatar: string
  content: string
  createdAt: string
}

/** 勋章定义 */
export interface Badge {
  _id: string
  name: string
  description: string
  icon: string
  conditionType: string
  conditionValue: number
}

/** 用户勋章 */
export interface UserBadge {
  _id: string
  _openid: string
  userId: string
  circleId: string
  badgeId: string
  awardedAt: string
}

/** 邀请码 */
export interface Invitation {
  _id: string
  circleId: string
  code: string
  createdBy: string
  usedCount: number
  maxUses: number | null
  expiresAt: string | null
  createdAt: string
}

