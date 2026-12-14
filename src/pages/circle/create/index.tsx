import { useState } from 'react'
import { View, Text, Input, Textarea } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { createCircle, joinCircle } from '@/lib/cloud'
import { useAppState, useAppActions } from '@/store/store'
import type { PrivacyType } from '@/lib/types'
import styles from './index.module.scss'

const PRIVACY_OPTIONS: { value: PrivacyType; label: string; desc: string }[] = [
  { value: 'invite', label: '邀请制', desc: '通过邀请链接加入' },
  { value: 'password', label: '口令加入', desc: '输入正确口令即可加入' },
  { value: 'audit', label: '审核加入', desc: '申请后需主理人审核' },
]

export default function CircleCreate() {
  const { user, loading: authLoading } = useAppState()
  const { refreshUser, refreshMyCircles, switchCircle } = useAppActions()

  const PRESET_TAGS = ['咖啡', '徒步', '露营', '探店', '摄影', '读书', '美食', '户外', '古镇', '看展', '骑行', '宠物', '亲子', '手工', '音乐']

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [privacyType, setPrivacyType] = useState<PrivacyType>('invite')
  const [password, setPassword] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [coverImage, setCoverImage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const toggleTag = (tag: string) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  const addCustomTag = () => {
    const t = tagInput.trim()
    if (!t || tags.includes(t) || tags.length >= 5) return
    setTags(prev => [...prev, t])
    setTagInput('')
  }

  const removeTag = (tag: string) => {
    setTags(prev => prev.filter(t => t !== tag))
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      Taro.showToast({ title: '请输入圈子名称', icon: 'none' })
      return
    }
    if (!description.trim()) {
      Taro.showToast({ title: '请输入圈子简介', icon: 'none' })
      return
    }
    if (privacyType === 'password' && !password.trim()) {
      Taro.showToast({ title: '请输入加入口令', icon: 'none' })
      return
    }
    if (!user) {
      Taro.showToast({ title: '登录中，请稍后再试', icon: 'none' })
      return
    }

    setSubmitting(true)

    try {
      const circle = await createCircle({
        name: name.trim(),
        description: description.trim(),
        coverImage: coverImage.trim() || '',
        curatorId: user._id,
        curatorName: user.nickname,
        privacyType,
        password: privacyType === 'password' ? password.trim() : undefined,
        tags,
        maxMembers: 200,
        status: 'active',
      })

      // 创建者自动加入为 curator
      await joinCircle(circle._id, user._id, user.nickname, user.avatar, 'curator', 'active')

      await refreshMyCircles()
      await switchCircle(circle)

      Taro.showToast({ title: '圈子创建成功', icon: 'success' })
      setTimeout(() => Taro.switchTab({ url: '/pages/index/index' }), 1500)
    } catch (e) {
      console.error('createCircle error:', e)
      Taro.showToast({ title: '创建失败，请重试', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  // 初始化中
  if (authLoading) {
    return (
      <View className={styles.page}>
        <View className={styles.errorState}>
          <Text className={styles.errorTitle}>加载中...</Text>
        </View>
      </View>
    )
  }

  return (
    <View className={styles.page}>
      <View className={styles.form}>
        <View className={styles.field}>
          <Text className={styles.label}>圈子名称 *</Text>
          <Input
            className={styles.input}
            value={name}
            onInput={e => setName(e.detail.value)}
            placeholder='给你的圈子起个名字'
            maxlength={20}
          />
        </View>

        <View className={styles.field}>
          <Text className={styles.label}>简介 *</Text>
          <Textarea
            className={styles.textarea}
            value={description}
            onInput={e => setDescription(e.detail.value)}
            placeholder='描述圈子的主题和风格...'
            maxlength={200}
          />
        </View>

        <View className={styles.field}>
          <Text className={styles.label}>封面图 URL</Text>
          <Input
            className={styles.input}
            value={coverImage}
            onInput={e => setCoverImage(e.detail.value)}
            placeholder='可选，粘贴图片链接'
          />
        </View>

        <View className={styles.field}>
          <Text className={styles.label}>标签（最多5个）</Text>
          {/* 已选标签 */}
          {tags.length > 0 && (
            <View className={styles.tagRow}>
              {tags.map(tag => (
                <View key={tag} className={styles.tagChip} onClick={() => removeTag(tag)}>
                  <Text className={styles.tagChipText}>{tag} ×</Text>
                </View>
              ))}
            </View>
          )}
          {/* 预设标签 */}
          <View className={styles.tagRow}>
            {PRESET_TAGS.filter(t => !tags.includes(t)).map(tag => (
              <View
                key={tag}
                className={`${styles.tagChip} ${styles.tagAdd}`}
                onClick={() => toggleTag(tag)}
              >
                <Text className={styles.tagAddText}>+ {tag}</Text>
              </View>
            ))}
          </View>
          {/* 自定义标签 */}
          {tags.length < 5 && (
            <View className={styles.tagInputRow}>
              <Input
                className={styles.tagInput}
                value={tagInput}
                onInput={e => setTagInput(e.detail.value)}
                onConfirm={addCustomTag}
                placeholder='输入自定义标签'
                maxlength={10}
              />
              <View className={styles.tagAddBtn} onClick={addCustomTag}>
                <Text className={styles.tagAddBtnText}>添加</Text>
              </View>
            </View>
          )}
        </View>

        <View className={styles.field}>
          <Text className={styles.label}>私密性设置 *</Text>
          {PRIVACY_OPTIONS.map(opt => (
              <View
                key={opt.value}
                className={`${styles.radioItem} ${privacyType === opt.value ? styles.radioActive : ''}`}
                onClick={() => setPrivacyType(opt.value)}
              >
                <View className={styles.radioRow}>
                  <View className={`${styles.radio} ${privacyType === opt.value ? styles.checked : ''}`}>
                    {privacyType === opt.value && <View className={styles.radioInner} />}
                  </View>
                  <Text className={styles.radioLabel}>{opt.label}</Text>
                </View>
                <Text className={styles.radioDesc}>{opt.desc}</Text>
              </View>
            ))}
        </View>

        {privacyType === 'password' && (
          <View className={styles.field}>
            <Text className={styles.label}>加入口令 *</Text>
            <Input
              className={styles.input}
              value={password}
              onInput={e => setPassword(e.detail.value)}
              placeholder='设置一个加入口令'
              maxlength={20}
            />
          </View>
        )}

        <View
          className={`${styles.submitBtn} ${submitting ? styles.disabled : ''}`}
          onClick={submitting ? undefined : handleSubmit}
        >
          <Text className={styles.submitText}>{submitting ? '创建中...' : '创建圈子'}</Text>
        </View>
      </View>
    </View>
  )
}

