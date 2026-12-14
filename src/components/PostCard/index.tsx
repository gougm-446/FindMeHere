import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { Post } from '@/lib/types'
import styles from './index.module.scss'

interface PostCardProps {
  post: Post
  showCircleName?: boolean
  circleName?: string
  showScopeBadge?: boolean
}

export default function PostCard({ post, showCircleName, circleName, showScopeBadge }: PostCardProps) {
  const authorInitial = post.authorNickname ? post.authorNickname[0] : '?'

  const handleTap = () => {
    Taro.navigateTo({ url: `/pages/post/detail/index?id=${post._id}` })
  }

  return (
    <View className={styles.card} onClick={handleTap}>
      {/* 缩略图 */}
      {post.images.length > 0 && (
        <View className={styles.thumbnail}>
          <Image
            className={styles.thumbnailImage}
            src={post.images[0]}
            mode="aspectFill"
          />
        </View>
      )}

      <View className={styles.body}>
        {/* 置顶标记 */}
        {post.pinned && (
          <View className={styles.pinnedBadge}>
            <Text className={styles.pinnedText}>置顶</Text>
          </View>
        )}

        {/* 标题 + 范围标识 */}
        <View className={styles.titleRow}>
          <Text className={styles.title}>{post.title}</Text>
          {showScopeBadge && (
            <View className={`${styles.scopeBadge} ${post.scope === 'circle' ? styles.scopeBadgeCircle : styles.scopeBadgePublic}`}>
              <Text className={styles.scopeBadgeText}>{post.scope === 'circle' ? (circleName || '圈子') : '公共'}</Text>
            </View>
          )}
        </View>

        {/* 正文预览 */}
        {post.content ? (
          <Text className={styles.contentPreview}>{post.content}</Text>
        ) : null}

        {/* 标签 */}
        {post.tags.length > 0 && (
          <View className={styles.tags}>
            {post.tags.slice(0, 4).map((tag, i) => (
              <View key={i} className={styles.tag}>
                <Text className={styles.tagText}>{tag}</Text>
              </View>
            ))}
            {post.tags.length > 4 && (
              <Text className={styles.tagMore}>+{post.tags.length - 4}</Text>
            )}
          </View>
        )}

        {/* 底部行：作者 + 圈子名 + 互动 */}
        <View className={styles.footer}>
          <View className={styles.author}>
            {post.authorAvatar ? (
              <Image
                className={styles.authorAvatar}
                src={post.authorAvatar}
                mode="aspectFill"
              />
            ) : (
              <View className={styles.authorAvatarPlaceholder}>
                <Text className={styles.authorInitial}>{authorInitial}</Text>
              </View>
            )}
            <Text className={styles.authorName}>{post.authorNickname}</Text>
          </View>

          {showCircleName && circleName && (
            <Text className={styles.circleName}>· {circleName}</Text>
          )}

          <View className={styles.stats}>
            <Text className={styles.stat}>
              {'\uD83D\uDC4D'} {post.likeCount || 0}
            </Text>
            <Text className={styles.stat}>
              {'\uD83D\uDC4E'} {post.stompCount || 0}
            </Text>
            <Text className={styles.stat}>
              {'\uD83D\uDCAC'} {post.commentCount || 0}
            </Text>
          </View>
        </View>

        {/* 时间 */}
        <Text className={styles.time}>{post.createdAt?.slice(0, 10) || ''}</Text>
      </View>
    </View>
  )
}

