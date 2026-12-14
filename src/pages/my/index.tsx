import { useState, useEffect, useMemo } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import type { Circle, Post } from '@/lib/types'
import { getUserPosts, deleteCircle } from '@/lib/cloud'
import { useAppState, useAppActions } from '@/store/store'
import { useCloudImageUrl } from '@/hooks/useCloudImageUrl'
import CircleCard from '@/components/CircleCard'
import PostCard from '@/components/PostCard'
import styles from './index.module.scss'

export default function MyPage() {
  const { user, activeCircle, myCircles } = useAppState()
  const { refreshMyCircles, switchCircle } = useAppActions()

  const avatarUrl = useCloudImageUrl(user?.avatar)

  const [myPosts, setMyPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(false)
  const [tab, setTab] = useState<'circles' | 'posts'>('circles')
  const [editing, setEditing] = useState(false)

  const circleMap = useMemo(() => {
    const map: Record<string, Circle> = {}
    for (const c of myCircles) map[c._id] = c
    return map
  }, [myCircles])

  const loadMyPosts = () => {
    if (!user) return
    setPostsLoading(true)
    getUserPosts(user._id).then(setMyPosts).finally(() => setPostsLoading(false))
  }

  useDidShow(() => {
    refreshMyCircles()
    loadMyPosts()
  })

  useEffect(() => {
    if (tab === 'posts') loadMyPosts()
  }, [tab])

  // 切换 Tab 时退出编辑模式
  useEffect(() => {
    setEditing(false)
  }, [tab])

  const handleSelectCircle = (circle: Circle) => {
    if (editing) return
    switchCircle(circle)
  }

  const handleDeleteCircle = (circle: Circle, e: any) => {
    e.stopPropagation()
    Taro.showModal({
      title: '删除圈子',
      content: `确定要删除「${circle.name}」吗？该操作不可撤销。`,
      confirmColor: '#ef4444',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await deleteCircle(circle._id)
          Taro.showToast({ title: '已删除', icon: 'success' })
          refreshMyCircles()
        } catch {
          Taro.showToast({ title: '删除失败', icon: 'none' })
        }
      },
    })
  }

  const handleEditProfile = () => {
    Taro.navigateTo({ url: '/pages/user/profile/index' })
  }

  const isCurator = (circle: Circle) => {
    if (!user) return false
    if (circle.curatorId === user._id) return true
    // 兜底：用户 ID 变更过（local_ 迁移到云），通过 openid 匹配
    const openid = Taro.getStorageSync('findme_openid') || ''
    const circleOpenid = (circle as any)._openid || ''
    return !!(openid && circleOpenid && openid === circleOpenid)
  }

  return (
    <View className={styles.container}>
      {/* User Profile Section */}
      <View className={styles.profile} onClick={handleEditProfile}>
        <View className={styles.avatarWrap}>
          {avatarUrl ? (
            <Image className={styles.avatar} src={avatarUrl} mode="aspectFill" />
          ) : (
            <View className={styles.avatarPlaceholder}>
              <Text className={styles.avatarText}>{(user?.nickname || '?')[0]}</Text>
            </View>
          )}
        </View>
        <View className={styles.profileInfo}>
          <Text className={styles.nickname}>{user?.nickname || '微信用户'}</Text>
          <Text className={styles.bio}>{user?.bio || '点击编辑个人资料'}</Text>
        </View>
        <Text className={styles.editIcon}>›</Text>
      </View>

      {/* Sub tabs */}
      <View className={styles.tabBar}>
        <View
          className={`${styles.tab} ${tab === 'circles' ? styles.tabActive : ''}`}
          onClick={() => setTab('circles')}
        >
          <Text className={tab === 'circles' ? styles.tabTextActive : styles.tabText}>圈子管理</Text>
        </View>
        <View
          className={`${styles.tab} ${tab === 'posts' ? styles.tabActive : ''}`}
          onClick={() => setTab('posts')}
        >
          <Text className={tab === 'posts' ? styles.tabTextActive : styles.tabText}>我的发布</Text>
        </View>
      </View>

      {tab === 'circles' ? (
        <>
          {/* Current Circle */}
          {activeCircle && (
            <View className={styles.section}>
              <Text className={styles.sectionTitle}>当前圈子</Text>
              <CircleCard
                circle={activeCircle}
                showCurator={false}
                onClick={() => Taro.navigateTo({ url: `/pages/circle/detail/index?id=${activeCircle._id}` })}
              />
            </View>
          )}

          {/* My Circles */}
          <View className={styles.section}>
            <View className={styles.sectionHeader}>
              <Text className={styles.sectionTitle}>我的圈子 ({myCircles.length})</Text>
              <View className={styles.sectionActions}>
                {myCircles.length > 0 && (
                  <Text className={styles.actionLink} onClick={() => setEditing(!editing)}>
                    {editing ? '完成' : '编辑'}
                  </Text>
                )}
                <Text
                  className={styles.actionLink}
                  onClick={() => Taro.navigateTo({ url: '/pages/circle/join/index' })}
                >
                  加入
                </Text>
                <Text
                  className={styles.actionLink}
                  onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}
                >
                  创建
                </Text>
              </View>
            </View>

            {myCircles.length === 0 ? (
              <View className={styles.empty}>
                <Text className={styles.emptyText}>还没有加入任何圈子</Text>
              </View>
            ) : (
              <View className={styles.circleGrid}>
                {myCircles.map(circle => (
                  <View
                    key={circle._id}
                    className={`${styles.circleItem} ${circle._id === activeCircle?._id ? styles.activeCircle : ''}`}
                    onClick={() => handleSelectCircle(circle)}
                  >
                    <View className={styles.circleDot} />
                    <View className={styles.circleInfo}>
                      <Text className={styles.circleName}>{circle.name}</Text>
                      <Text className={styles.circleMeta}>{circle.memberCount} 成员 · {circle.postCount} 内容</Text>
                    </View>
                    {circle._id === activeCircle?._id && !editing && (
                      <Text className={styles.activeBadge}>当前</Text>
                    )}
                    {editing && isCurator(circle) && (
                      <View
                        className={styles.deleteBtn}
                        onClick={(e: any) => handleDeleteCircle(circle, e)}
                      >
                        <Text className={styles.deleteBtnText}>删除</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        </>
      ) : (
        /* My Posts */
        <ScrollView scrollY className={styles.postList}>
          {postsLoading ? (
            <View className={styles.empty}><Text className={styles.emptyText}>加载中...</Text></View>
          ) : myPosts.length === 0 ? (
            <View className={styles.empty}>
              <Text className={styles.emptyText}>还没有发布过内容</Text>
            </View>
          ) : (
            myPosts.map(post => (
              <PostCard
                key={post._id}
                post={post}
                showScopeBadge
                circleName={post.circleId ? circleMap[post.circleId]?.name : undefined}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  )
}

