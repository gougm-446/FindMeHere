import { View, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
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

interface Props {
  place: Place
}

export default function PlaceCard({ place }: Props) {
  const handleTap = () => {
    Taro.navigateTo({ url: `/pages/place/index?id=${place.id}` })
  }

  return (
    <View className={styles.card} onClick={handleTap}>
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
      <View className={styles.info}>
        <View className={styles.title}>{place.title}</View>
        <View className={styles.desc}>{place.description}</View>
        <View className={styles.meta}>
          <View>{place.distance}</View>
          <View>{place.duration}</View>
          <View>¥{place.budget.replace('¥', '')}</View>
        </View>
      </View>
    </View>
  )
}

