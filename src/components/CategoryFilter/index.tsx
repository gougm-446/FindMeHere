import { View, ScrollView } from '@tarojs/components'
import { Category } from '@/lib/types'
import styles from './index.module.scss'

interface Props {
  categories: Category[]
  active: Category
  onChange: (cat: Category) => void
}

export default function CategoryFilter({ categories, active, onChange }: Props) {
  return (
    <ScrollView scrollX className={styles.scroll}>
      {categories.map((cat) => (
        <View
          key={cat}
          className={`${styles.filter} ${cat === active ? styles.filterActive : ''}`}
          onClick={() => onChange(cat)}
        >
          {cat}
        </View>
      ))}
    </ScrollView>
  )
}

