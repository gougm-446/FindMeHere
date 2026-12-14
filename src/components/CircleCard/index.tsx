import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { Circle } from '@/lib/types'
import styles from './index.module.scss'

interface Props {
  circle: Circle
  showCurator?: boolean
  onClick?: (circle: Circle) => void
}

const privacyLabel: Record<string, string> = {
  invite: '邀请制',
  password: '口令加入',
  audit: '审核加入',
}

export default function CircleCard({ circle, showCurator = true, onClick }: Props) {
  const handleClick = () => {
    if (onClick) {
      onClick(circle)
    } else {
      Taro.navigateTo({ url: `/pages/circle/detail/index?id=${circle._id}` })
    }
  }

  return (
    <View className={styles.card} onClick={handleClick}>
      <Image className={styles.cover} src={circle.coverImage || 'https://picsum.photos/seed/circle/400/200'} mode="aspectFill" />
      <View className={styles.body}>
        <Text className={styles.name}>{circle.name}</Text>
        <Text className={styles.desc}>{circle.description}</Text>
        <View className={styles.meta}>
          <View className={styles.tags}>
            {circle.tags.slice(0, 3).map(tag => (
              <Text key={tag} className={styles.tag}>{tag}</Text>
            ))}
          </View>
          <View className={styles.info}>
            <Text className={styles.privacy}>{privacyLabel[circle.privacyType] || circle.privacyType}</Text>
            <Text className={styles.count}>{circle.memberCount} 成员</Text>
            <Text className={styles.count}>{circle.postCount} 内容</Text>
          </View>
        </View>
        {showCurator && (
          <Text className={styles.curator}>主理人：{circle.curatorName}</Text>
        )}
      </View>
    </View>
  )
}

