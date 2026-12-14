import { useState, useEffect, useMemo } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import PostCard from '@/components/PostCard'
import type { Post, Circle } from '@/lib/types'
import { getCirclePosts, getPublicPosts } from '@/lib/cloud'
import { useAppState, useAppActions } from '@/store/store'
import styles from './index.module.scss'

type FeedTab = 'public' | 'circle'

export default function IndexPage() {
  const { activeCircle, myCircles, loading: authLoading, error: loginError } = useAppState()
  const { refreshUser, refreshMyCircles } = useAppActions()

  const [tab, setTab] = useState<FeedTab>('circle')
  const [publicPosts, setPublicPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedCircleId, setExpandedCircleId] = useState<string | null>(null)
  const [circlePostsCache, setCirclePostsCache] = useState<Record<string, Post[]>>({})

  const circleMap = useMemo(() => {
    const map: Record<string, Circle> = {}
    for (const c of myCircles) map[c._id] = c
    return map
  }, [myCircles])

  const toggleCircleExpand = async (circleId: string) => {
    if (expandedCircleId === circleId) { setExpandedCircleId(null); return }
    setExpandedCircleId(circleId)
    if (!circlePostsCache[circleId]) {
      const posts = await getCirclePosts(circleId)
      setCirclePostsCache(prev => ({ ...prev, [circleId]: posts }))
    }
  }

  useEffect(() => { if (!authLoading) fetchData() }, [tab, authLoading])

  useDidShow(() => {
    const init = async () => {
      await refreshUser()
      await refreshMyCircles()
      fetchData()
    }
    init()
  })

  const fetchData = async () => {
    setLoading(true)
    try { setPublicPosts(await getPublicPosts()) } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  if (!authLoading && loginError) {
    return (
      <View className={styles.container}>
        <View className={styles.emptyState}>
          <Text className={styles.emptyIcon}>登录失败</Text>
          <Text className={styles.emptyDesc}>{loginError}</Text>
          <View className={styles.emptyActions}>
            <View className={styles.primaryBtn} onClick={() => refreshUser()}><Text className={styles.primaryBtnText}>重试</Text></View>
          </View>
        </View>
      </View>
    )
  }

  if (authLoading) return <View className={styles.container}><View className={styles.empty}>加载中...</View></View>

  return (
    <View className={styles.container}>
      <View className={styles.tabBar}>
        <View className={`${styles.tab} ${tab === 'public' ? styles.tabActive : ''}`} onClick={() => setTab('public')}>
          <Text className={tab === 'public' ? styles.tabTextActive : styles.tabText}>公共</Text>
        </View>
        <View className={`${styles.tab} ${tab === 'circle' ? styles.tabActive : ''}`} onClick={() => setTab('circle')}>
          <Text className={tab === 'circle' ? styles.tabTextActive : styles.tabText}>圈子</Text>
        </View>
      </View>

      {/* 公共 tab */}
      {tab === 'public' && (
        <ScrollView scrollY className={styles.feed}>
          {loading ? <View className={styles.empty}>加载中...</View>
          : publicPosts.length === 0 ? <View className={styles.empty}>暂无内容</View>
          : publicPosts.map(post => (
            <PostCard key={post._id} post={post} showCircleName circleName={circleMap[post.circleId || '']?.name} />
          ))}
        </ScrollView>
      )}

      {/* 圈子 tab — 直接列出所有圈子，点击展开 */}
      {tab === 'circle' && (
        <ScrollView scrollY className={styles.feed}>
          {myCircles.length === 0 ? (
            <View className={styles.emptyState}>
              <Text className={styles.emptyIcon}>加入你的第一个圈子</Text>
              <Text className={styles.emptyDesc}>圈子是小范围信任分享的秘密空间</Text>
              <View className={styles.emptyActions}>
                <View className={styles.primaryBtn} onClick={() => Taro.navigateTo({ url: '/pages/circle/join/index' })}><Text className={styles.primaryBtnText}>加入圈子</Text></View>
                <View className={styles.secondaryBtn} onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}><Text className={styles.secondaryBtnText}>创建圈子</Text></View>
              </View>
            </View>
          ) : (
            myCircles.map(c => {
              const isExpanded = expandedCircleId === c._id
              const posts = circlePostsCache[c._id] || []
              const isActive = activeCircle?._id === c._id
              return (
                <View key={c._id} className={`${styles.circleDrawer} ${isActive ? styles.circleDrawerActive : ''}`}>
                  <View className={styles.circleDrawerHead} onClick={() => toggleCircleExpand(c._id)}>
                    <View className={styles.circleAvatar}>{c.name[0]}</View>
                    <View className={styles.circleDrawerInfo}>
                      <Text className={styles.circleDrawerName}>{c.name}</Text>
                      <Text className={styles.circleDrawerMeta}>{c.memberCount} 成员 · {c.postCount} 内容</Text>
                    </View>
                    <Text className={`${styles.circleDrawerArrow} ${isExpanded ? styles.circleDrawerArrowUp : ''}`}>›</Text>
                  </View>
                  {isExpanded && (
                    <View className={styles.circleDrawerBody}>
                      {posts.length === 0 ? (
                        <Text className={styles.circleDrawerEmpty}>暂无内容</Text>
                      ) : (
                        posts.map(post => (
                          <View key={post._id} className={styles.circleDrawerPost} onClick={() => Taro.navigateTo({ url: `/pages/post/detail/index?id=${post._id}` })}>
                            {post.images[0] && <Image className={styles.circleDrawerThumb} src={post.images[0]} mode="aspectFill" />}
                            <View className={styles.circleDrawerPostInfo}>
                              <Text className={styles.circleDrawerPostTitle}>{post.title}</Text>
                              <Text className={styles.circleDrawerPostMeta}>{post.authorNickname} · {post.createdAt?.slice(0, 10)}</Text>
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </View>
              )
            })
          )}
        </ScrollView>
      )}
    </View>
  )
}

