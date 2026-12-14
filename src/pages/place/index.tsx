import { useState, useEffect } from 'react'
import { View, Image } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { getPlaceById } from '@/lib/cloud'
import { Place } from '@/lib/types'
import styles from './index.module.scss'

const tagClassMap: Record<string, string> = {
  '咖啡': styles.tagCoffee,
  '徒步': styles.tagHiking,
  '古镇': styles.tagTown,
  '露营': styles.tagCamping,
  '书店': styles.tagBookstore,
  '美术馆': styles.tagArt,
  '农场': styles.tagFarm,
  '其他': styles.tagOther,
}

export default function PlacePage() {
  const router = useRouter()
  const id = router.params.id as string
  const [place, setPlace] = useState<Place | undefined>()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getPlaceById(id).then((data) => {
      setPlace(data)
      setLoading(false)
    })
  }, [id])

  if (loading) {
    return (
      <View className={styles.notFound}>
        <View className={styles.notFoundText}>加载中...</View>
      </View>
    )
  }

  if (!place) {
    return (
      <View className={styles.notFound}>
        <View className={styles.notFoundText}>目的地不存在或已下架</View>
        <View className={styles.notFoundLink} onClick={() => Taro.switchTab({ url: '/pages/index/index' })}>
          回到首页
        </View>
      </View>
    )
  }

  return (
    <View>
      {/* Back button */}
      <View className={styles.backBtn} onClick={() => Taro.navigateBack()}>
        ← 返回
      </View>

      {/* Hero image */}
      <View className={styles.imageWrap}>
        <Image
          src={place.images[0]}
          mode="aspectFill"
          className={styles.image}
        />
        <View className={`${styles.tag} ${tagClassMap[place.category] || styles.tagOther}`}>
          {place.category}
        </View>
      </View>

      {/* Content */}
      <View className={styles.content}>
        <View className={styles.title}>{place.title}</View>
        <View className={styles.desc}>{place.description}</View>

        {/* Quick info */}
        <View className={styles.infoGrid}>
          <View className={styles.infoItem}>
            <View className={styles.infoLabel}>距离</View>
            <View className={styles.infoValue}>{place.distance}</View>
          </View>
          <View className={styles.infoItem}>
            <View className={styles.infoLabel}>交通</View>
            <View className={styles.infoValue}>{place.transport}</View>
          </View>
          <View className={styles.infoItem}>
            <View className={styles.infoLabel}>耗时</View>
            <View className={styles.infoValue}>{place.duration}</View>
          </View>
          <View className={styles.infoItem}>
            <View className={styles.infoLabel}>预算</View>
            <View className={styles.infoValue}>{place.budget}</View>
          </View>
        </View>

        <View className={styles.soloScore}>
          <View className={styles.soloLabel}>适合一个人去</View>
          <View className={styles.soloStars}>
            {'⭐'.repeat(place.suitableAlone)}{'☆'.repeat(5 - place.suitableAlone)}
          </View>
        </View>

        {/* Author note */}
        <View className={styles.authorNote}>
          <View className={styles.authorLabel}>亲测体验</View>
          <View className={styles.authorText}>{place.authorNote}</View>
        </View>

        {/* Recommended itinerary */}
        <View className={styles.section}>
          <View className={styles.sectionTitle}>推荐行程</View>
          <View className={styles.sectionText}>{place.recommended}</View>
        </View>

        {/* Tips */}
        <View className={styles.section}>
          <View className={styles.sectionTitle}>实用建议</View>
          <View className={styles.tipsList}>
            {place.tips.map((tip, i) => (
              <View key={i} className={styles.tipItem}>
                <View className={styles.tipDot}>·</View>
                {tip}
              </View>
            ))}
          </View>
        </View>

        {/* Pros & Cons */}
        <View className={styles.prosCons}>
          <View className={styles.prosConsCol}>
            <View className={styles.sectionTitle}>优点</View>
            {place.pros.map((item, i) => (
              <View key={i} className={styles.proItem}>+ {item}</View>
            ))}
          </View>
          <View className={styles.prosConsCol}>
            <View className={styles.sectionTitle}>缺点</View>
            {place.cons.map((item, i) => (
              <View key={i} className={styles.conItem}>- {item}</View>
            ))}
          </View>
        </View>

        {/* Address */}
        <View className={styles.divider} />
        <View className={styles.address}>
          <View className={styles.addressLabel}>📍 地址</View>
          <View className={styles.addressText}>{place.address}</View>
        </View>

        {/* Share hint */}
        <View className={styles.shareHint}>
          <View className={styles.shareTitle}>觉得有用？分享给朋友</View>
          <View className={styles.shareDesc}>复制链接发到小红书/朋友圈</View>
        </View>
      </View>
    </View>
  )
}

