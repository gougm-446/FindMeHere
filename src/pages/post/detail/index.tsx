import { useState, useEffect } from 'react'
import { View, Text, Image, ScrollView, Input } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import type { Post, Comment, InteractionType } from '@/lib/types'
import { getPostById, getPostComments, createComment, deleteComment, deletePost, toggleInteraction, getUserInteractions } from '@/lib/cloud'
import { useAppState } from '@/store/store'
import styles from './index.module.scss'

const INTERACTION_LIST: { type: InteractionType; icon: string; label: string }[] = [
  { type: 'like', icon: '👍', label: '' },
  { type: 'want_to_go', icon: '🎯', label: '' },
  { type: 'been_there', icon: '✅', label: '' },
  { type: 'stomp', icon: '👎', label: '' },
]

export default function PostDetailPage() {
  const { user } = useAppState()
  const { id } = useRouter().params

  const [post, setPost] = useState<Post | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [myInteractions, setMyInteractions] = useState<InteractionType[]>([])
  const [counts, setCounts] = useState({ like: 0, stomp: 0, want_to_go: 0, been_there: 0 })
  const [interacting, setInteracting] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!id) return
    loadPost()
    loadComments()
    if (user) loadMyInteractions()
  }, [id, user])

  const loadPost = async () => {
    const p = await getPostById(id!)
    if (p) {
      setPost(p)
      setCounts({ like: p.likeCount, stomp: p.stompCount, want_to_go: p.wantToGoCount, been_there: p.beenThereCount })
    }
    setLoading(false)
  }

  const loadComments = async () => {
    const list = await getPostComments(id!)
    setComments(list)
  }

  const loadMyInteractions = async () => {
    if (!user) return
    const types = await getUserInteractions(id!, user._id)
    setMyInteractions(types)
  }

  const countKey = (type: InteractionType): 'like' | 'stomp' | 'want_to_go' | 'been_there' => {
    if (type === 'want_to_go') return 'want_to_go'
    if (type === 'been_there') return 'been_there'
    return type
  }

  const handleInteraction = async (type: InteractionType) => {
    if (!user || !post || interacting) {
      if (!user) Taro.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    setInteracting(true)
    try {
      const { added } = await toggleInteraction(post._id, user._id, type, post.circleId)
      const key = countKey(type)
      if (added) {
        setMyInteractions(prev => [...prev, type])
        setCounts(prev => ({ ...prev, [key]: prev[key] + 1 }))
      } else {
        setMyInteractions(prev => prev.filter(t => t !== type))
        setCounts(prev => ({ ...prev, [key]: Math.max(0, prev[key] - 1) }))
      }
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    } finally {
      setInteracting(false)
    }
  }

  const handleSubmitComment = async () => {
    if (!commentText.trim() || !user || !post) return
    setSubmitting(true)
    try {
      const c = await createComment({
        postId: post._id,
        circleId: post.circleId,
        authorId: user._id,
        authorNickname: user.nickname,
        authorAvatar: user.avatar,
        content: commentText.trim(),
      })
      setComments(prev => [...prev, c])
      setCommentText('')
      // 刷新帖子计数器（commentCount 已由云函数 inc）
      if (post) {
        getPostById(post._id).then(p => {
          if (p) setCounts({ like: p.likeCount, stomp: p.stompCount, want_to_go: p.wantToGoCount, been_there: p.beenThereCount })
        })
      }
    } catch {
      Taro.showToast({ title: '评论失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeletePost = async () => {
    if (!post || !user) return
    if (post.authorId !== user._id) return
    const res = await Taro.showModal({ title: '确认删除', content: '删除后无法恢复' })
    if (!res.confirm) return
    try {
      await deletePost(post._id)
      Taro.showToast({ title: '已删除', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 1500)
    } catch {
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    if (!post || !user) return
    const res = await Taro.showModal({ title: '删除评论', content: '确定删除这条评论？' })
    if (!res.confirm) return
    try {
      await deleteComment(commentId, post._id)
      setComments(prev => prev.filter(c => c._id !== commentId))
      Taro.showToast({ title: '已删除', icon: 'success' })
    } catch {
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handlePreviewImage = (url: string, urls: string[]) => {
    Taro.previewImage({ current: url, urls })
  }

  if (loading) return <View className={styles.container}><View className={styles.loading}>加载中...</View></View>
  if (!post) return <View className={styles.container}><View className={styles.loading}>内容不存在</View></View>

  return (
    <ScrollView className={styles.container} scrollY>
      {/* 图片 */}
      {post.images.length > 0 && (
        <ScrollView className={styles.imageGallery} scrollX enhanced showScrollbar={false}>
          {post.images.map((url, i) => (
            <Image key={i} className={styles.image} src={url} mode="widthFix" onClick={() => handlePreviewImage(url, post.images)} />
          ))}
        </ScrollView>
      )}

      <View className={styles.body}>
        {/* 标题 */}
        <Text className={styles.title}>{post.title}</Text>

        {/* 作者 + 时间 */}
        <View className={styles.meta}>
          <View className={styles.author}>
            {post.authorAvatar ? (
              <Image className={styles.avatar} src={post.authorAvatar} mode="aspectFill" />
            ) : (
              <View className={styles.avatarPlaceholder}>
                <Text className={styles.avatarText}>{post.authorNickname?.[0] || '?'}</Text>
              </View>
            )}
            <Text className={styles.authorName}>{post.authorNickname}</Text>
          </View>
          <Text className={styles.date}>{post.createdAt?.slice(0, 10)}</Text>
          {user && post.authorId === user._id && (
            <Text className={styles.deletePostBtn} onClick={handleDeletePost}>删除</Text>
          )}
        </View>

        {/* 标签 */}
        {post.tags.length > 0 && (
          <View className={styles.tags}>
            {post.tags.map((tag, i) => (
              <View key={i} className={styles.tag}><Text className={styles.tagText}>{tag}</Text></View>
            ))}
          </View>
        )}

        {/* 内容 */}
        <View className={styles.content}>
          <Text className={styles.contentText}>{post.content}</Text>
        </View>

        {/* 互动按钮 */}
        <View className={styles.interactions}>
          {INTERACTION_LIST.map(item => {
            const active = myInteractions.includes(item.type)
            const count = counts[countKey(item.type)]
            return (
              <View
                key={item.type}
                className={`${styles.interactBtn} ${active ? styles.interactActive : ''}`}
                onClick={() => handleInteraction(item.type)}
              >
                <Text className={styles.interactIcon}>{item.icon}</Text>
                <Text className={styles.interactCount}>{count}</Text>
              </View>
            )
          })}
        </View>
      </View>

      {/* 评论列表 */}
      <View className={styles.commentSection}>
        <Text className={styles.commentTitle}>评论 ({comments.length})</Text>

        {comments.length === 0 ? (
          <View className={styles.noComment}>
            <Text className={styles.noCommentText}>暂无评论，来说两句</Text>
          </View>
        ) : (
          comments.map(c => (
            <View key={c._id} className={styles.commentItem}>
              <View className={styles.commentAvatar}>
                {c.authorAvatar ? (
                  <Image className={styles.commentAvatarImg} src={c.authorAvatar} mode="aspectFill" />
                ) : (
                  <View className={styles.commentAvatarPlaceholder}>
                    <Text className={styles.commentAvatarText}>{c.authorNickname?.[0] || '?'}</Text>
                  </View>
                )}
              </View>
              <View className={styles.commentBody}>
                <View className={styles.commentHeader}>
                  <Text className={styles.commentAuthor}>{c.authorNickname}</Text>
                  <Text className={styles.commentTime}>{c.createdAt?.slice(0, 10)}</Text>
                </View>
                <Text className={styles.commentContent}>{c.content}</Text>
              </View>
              {user && c.authorId === user._id && (
                <Text className={styles.commentDeleteBtn} onClick={() => handleDeleteComment(c._id)}>×</Text>
              )}
            </View>
          ))
        )}
      </View>

      {/* 评论输入 */}
      <View className={styles.commentInputBar}>
        <Input
          className={styles.commentInput}
          value={commentText}
          onInput={e => setCommentText(e.detail.value)}
          placeholder="写下你的评论..."
          confirmType="send"
          onConfirm={handleSubmitComment}
        />
        <View className={`${styles.sendBtn} ${submitting || !commentText.trim() ? styles.sendBtnDisabled : ''}`} onClick={handleSubmitComment}>
          <Text className={styles.sendBtnText}>发送</Text>
        </View>
      </View>
    </ScrollView>
  )
}

