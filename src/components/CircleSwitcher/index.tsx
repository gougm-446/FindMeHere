import { useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { Circle } from '@/lib/types'
import { useAppState, useAppActions } from '@/store/store'
import styles from './index.module.scss'

export default function CircleSwitcher() {
  const { activeCircle, myCircles } = useAppState()
  const { switchCircle } = useAppActions()
  const [expanded, setExpanded] = useState(false)

  // 无圈子时的空状态
  if (myCircles.length === 0) {
    return (
      <View className={styles.emptyWrap}>
        <View className={styles.emptyIcon}>加入你的第一个圈子</View>
        <View className={styles.emptyDesc}>圈子是小范围信任分享的秘密空间</View>
        <View className={styles.emptyActions}>
          <View className={styles.primaryBtn} onClick={() => Taro.navigateTo({ url: '/pages/circle/join/index' })}>
            <Text className={styles.primaryBtnText}>加入圈子</Text>
          </View>
          <View className={styles.secondaryBtn} onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}>
            <Text className={styles.secondaryBtnText}>创建圈子</Text>
          </View>
        </View>
      </View>
    )
  }

  const handleSwitch = async (circle: Circle) => {
    await switchCircle(circle)
    setExpanded(false)
  }

  const handleCreateOrJoin = () => {
    setExpanded(false)
    Taro.navigateTo({ url: '/pages/circle/join/index' })
  }

  const handleCircleDetail = (e: any) => {
    e.stopPropagation()
    if (activeCircle) {
      Taro.navigateTo({ url: `/pages/circle/detail/index?id=${activeCircle._id}` })
    }
  }

  const handleItemDetail = (e: any, circle: Circle) => {
    e.stopPropagation()
    setExpanded(false)
    Taro.navigateTo({ url: `/pages/circle/detail/index?id=${circle._id}` })
  }

  return (
    <View className={styles.wrapper}>
      <View className={styles.bar} onClick={() => setExpanded(!expanded)}>
        <View className={styles.activeLabel}>
          <View className={styles.dot} />
          <View className={styles.activeInfo}>
            <Text className={styles.activeName}>
              {activeCircle ? activeCircle.name : '未加入任何圈子'}
            </Text>
            {activeCircle && (
              <Text className={styles.activeMeta}>{activeCircle.memberCount} 成员</Text>
            )}
          </View>
          {activeCircle && (
            <Text className={styles.detailLink} onClick={handleCircleDetail}>详情 ›</Text>
          )}
        </View>
        <View className={styles.right}>
          {myCircles.length > 1 && (
            <Text className={styles.hint}>{myCircles.length} 个圈子</Text>
          )}
          <Text className={`${styles.arrow} ${expanded ? styles.up : ''}`}>›</Text>
        </View>
      </View>

      {expanded && (
        <View className={styles.dropdown}>
          <ScrollView scrollY className={styles.list}>
            {myCircles.map(circle => (
              <View
                key={circle._id}
                className={`${styles.item} ${circle._id === activeCircle?._id ? styles.active : ''}`}
              >
                <View className={styles.itemContent} onClick={() => handleSwitch(circle)}>
                  <Text className={styles.itemName}>{circle.name}</Text>
                  <Text className={styles.itemDesc}>{circle.memberCount} 成员</Text>
                </View>
                <Text className={styles.itemDetail} onClick={(e) => handleItemDetail(e, circle)}>详情</Text>
              </View>
            ))}
          </ScrollView>
          <View className={styles.actions}>
            <View className={styles.actionBtn} onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}>
              <Text className={styles.actionIcon}>+</Text>
              <Text className={styles.actionText}>创建圈子</Text>
            </View>
            <View className={styles.actionBtn} onClick={handleCreateOrJoin}>
              <Text className={styles.actionIcon}>🔍</Text>
              <Text className={styles.actionText}>加入圈子</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}

