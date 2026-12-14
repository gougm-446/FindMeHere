import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import styles from './index.module.scss'

const TAB_LIST = [
  { pagePath: 'pages/index/index', text: '发现', icon: '🔍' },
  { pagePath: 'pages/add/index', text: '发布', icon: '+' },
  { pagePath: 'pages/my/index', text: '我的', icon: '👤' },
]

export default function CustomTabBar() {
  const [current, setCurrent] = useState(0)

  useDidShow(() => {
    // 获取当前页面路径来判断选中 tab
    const pages = Taro.getCurrentPages()
    if (pages.length > 0) {
      const route = pages[pages.length - 1].route
      const idx = TAB_LIST.findIndex(t => t.pagePath === route)
      if (idx >= 0) setCurrent(idx)
    }
  })

  const handleSwitch = (index: number) => {
    setCurrent(index)
    Taro.switchTab({ url: `/${TAB_LIST[index].pagePath}` })
  }

  return (
    <View className={styles.bar}>
      {TAB_LIST.map((tab, index) => {
        const isMiddle = index === 1
        const isActive = current === index

        if (isMiddle) {
          return (
            <View key={index} className={styles.middleWrap} onClick={() => handleSwitch(index)}>
              <View className={`${styles.middleBtn} ${isActive ? styles.middleBtnActive : ''}`}>
                <Text className={styles.middleIcon}>+</Text>
              </View>
              <Text className={`${styles.label} ${isActive ? styles.labelActive : ''}`}>{tab.text}</Text>
            </View>
          )
        }

        return (
          <View key={index} className={styles.item} onClick={() => handleSwitch(index)}>
            <Text className={`${styles.icon} ${isActive ? styles.iconActive : ''}`}>{tab.icon}</Text>
            <Text className={`${styles.label} ${isActive ? styles.labelActive : ''}`}>{tab.text}</Text>
          </View>
        )
      })}
    </View>
  )
}
