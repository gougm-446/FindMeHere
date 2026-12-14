import { useState, useCallback, useRef } from 'react'
import { View, Text, Input, Textarea, ScrollView, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { createPost } from '@/lib/cloud'
import { useAppState, useAppActions } from '@/store/store'
import styles from './index.module.scss'

declare const wx: any

const CATEGORIES = ['咖啡', '徒步', '古镇', '露营', '书店', '美术馆', '农场', '其他']
const MAX_IMAGES = 9

export default function AddPage() {
  const { user, myCircles, activeCircle } = useAppState()
  const { switchCircle } = useAppActions()

  const [scope, setScope] = useState<'public' | 'circle'>('public')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [rating, setRating] = useState(0)
  const [images, setImages] = useState<string[]>([])
  const [showMore, setShowMore] = useState(false)
  const [distance, setDistance] = useState('')
  const [duration, setDuration] = useState('')
  const [budget, setBudget] = useState('')
  const [address, setAddress] = useState('')
  const [tips, setTips] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [location, setLocation] = useState<{ lat: number; lng: number; name: string; address: string } | null>(null)

  const resetForm = useCallback(() => {
    setTitle('')
    setCategory('')
    setDescription('')
    setRating(0)
    setImages([])
    setDistance('')
    setDuration('')
    setBudget('')
    setAddress('')
    setTips('')
    setShowMore(false)
    setSubmitting(false)
    setSubmitted(false)
    setUploadProgress('')
    setLocation(null)
  }, [])

  const skipResetRef = useRef(false)

  useDidShow(() => {
    // 从图片选择/预览等原生操作返回时不重置表单
    if (skipResetRef.current) {
      skipResetRef.current = false
      return
    }
    resetForm()
  })

  const handleChooseImages = () => {
    const remain = MAX_IMAGES - images.length
    if (remain <= 0) return
    skipResetRef.current = true
    Taro.chooseImage({
      count: remain,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        if (res.tempFilePaths?.length) {
          setImages(prev => [...prev, ...res.tempFilePaths])
        }
      },
      fail: () => {
        skipResetRef.current = false
      },
      complete: () => {
        // 确保 cancel 也能重置标记
      },
    })
  }

  const handleRemoveImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx))
  }

  const handleChooseLocation = () => {
    skipResetRef.current = true
    Taro.chooseLocation({
      success: (res) => {
        if (res.name) {
          const addr = res.name + (res.address ? ' ' + res.address : '')
          setAddress(addr)
          setLocation({ lat: res.latitude, lng: res.longitude, name: res.name, address: res.address || '' })
        }
      },
    })
  }

  const handlePreviewImage = (idx: number) => {
    skipResetRef.current = true
    Taro.previewImage({
      current: images[idx],
      urls: images,
      fail: () => { skipResetRef.current = false },
    })
  }

  const uploadImages = async (): Promise<string[]> => {
    const results: string[] = []
    for (let i = 0; i < images.length; i++) {
      setUploadProgress(`上传图片 ${i + 1}/${images.length}...`)
      try {
        const cloud = wx?.cloud || (Taro as any).cloud
        if (!cloud) {
          // 无云环境，直接存本地路径
          results.push(images[i])
          continue
        }
        const ext = images[i].split('.').pop()?.split('?')[0] || 'jpg'
        const cloudPath = `posts/${Date.now()}_${i}.${ext}`
        const uploadRes = await cloud.uploadFile({
          cloudPath,
          filePath: images[i],
        })
        results.push(uploadRes.fileID)
      } catch (e) {
        console.error('upload image error:', e)
        // 上传失败兜底存本地路径
        results.push(images[i])
      }
    }
    return results
  }

  const handleSubmit = async () => {
    if (!title.trim()) { Taro.showToast({ title: '请输入标题', icon: 'none' }); return }
    if (!description.trim()) { Taro.showToast({ title: '请输入描述', icon: 'none' }); return }
    if (!user) { Taro.showToast({ title: '登录中，请稍后', icon: 'none' }); return }
    if (scope === 'circle' && !activeCircle) {
      Taro.showToast({ title: '请先选择圈子', icon: 'none' })
      return
    }

    setSubmitting(true)

    // 上传图片到云存储
    const uploadedUrls = await uploadImages()

    // 组装内容
    const parts: string[] = [description.trim()]
    if (category) parts.unshift(`分类：${category}`)
    if (distance) parts.push(`距离：${distance}`)
    if (duration) parts.push(`耗时：${duration}`)
    if (budget) parts.push(`预算：${budget}`)
    if (rating > 0) parts.push(`推荐指数：${'★'.repeat(rating)}`)
    if (tips.trim()) parts.push(`小贴士：${tips.trim()}`)
    if (address.trim()) parts.push(`地址：${address.trim()}`)

    try {
      await createPost({
        scope,
        circleId: scope === 'circle' ? activeCircle?._id : undefined,
        authorId: user._id,
        authorNickname: user.nickname,
        authorAvatar: user.avatar,
        title: title.trim(),
        content: parts.join(' | '),
        images: uploadedUrls,
        tags: category ? [category] : [],
        pinned: false,
        status: 'published',
        location: location || undefined,
      })

      setSubmitted(true)
      setTimeout(() => Taro.switchTab({ url: '/pages/index/index' }), 1500)
    } catch {
      Taro.showToast({ title: '发布失败，请重试', icon: 'none' })
    } finally {
      setSubmitting(false)
      setUploadProgress('')
    }
  }

  if (submitted) {
    return (
      <View className={styles.container}>
        <View className={styles.successBlock}>
          <View className={styles.successIcon} />
          <Text className={styles.successTitle}>发布成功</Text>
          <Text className={styles.successDesc}>正在跳转...</Text>
        </View>
      </View>
    )
  }

  return (
    <View className={styles.container}>
      <ScrollView scrollY className={styles.scrollArea} enhanced showScrollbar={false}>
        {/* 发布范围 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>发布到</Text>
          <View className={styles.scopeBar}>
            <View
              className={`${styles.scopeItem} ${scope === 'public' ? styles.scopeActive : ''}`}
              onClick={() => setScope('public')}
            >
              <Text className={scope === 'public' ? styles.scopeTextActive : styles.scopeText}>公共频道</Text>
            </View>
            <View
              className={`${styles.scopeItem} ${scope === 'circle' ? styles.scopeActive : ''}`}
              onClick={() => setScope('circle')}
            >
              <Text className={scope === 'circle' ? styles.scopeTextActive : styles.scopeText}>圈子</Text>
            </View>
          </View>
        </View>

        {/* 选择圈子 */}
        {scope === 'circle' && (
          <View className={styles.section}>
            <Text className={styles.sectionLabel}>选择圈子</Text>
            {myCircles.length > 0 ? (
              <View className={styles.circleList}>
                {myCircles.map(c => (
                  <View
                    key={c._id}
                    className={`${styles.circleItem} ${activeCircle?._id === c._id ? styles.circleItemActive : ''}`}
                    onClick={() => switchCircle(c)}
                  >
                    <View className={styles.circleAvatar}>{c.name[0]}</View>
                    <Text className={`${styles.circleName} ${activeCircle?._id === c._id ? styles.circleNameActive : ''}`}>{c.name}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <View className={styles.hintRow}>
                <Text className={styles.hintText}>还没有圈子，</Text>
                <Text className={styles.hintLink} onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}>去创建一个</Text>
              </View>
            )}
          </View>
        )}

        {/* 标题 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>标题 <Text className={styles.required}>*</Text></Text>
          <Input
            className={styles.input}
            value={title}
            onInput={e => setTitle(e.detail.value)}
            placeholder='给这个好去处起个名字'
            maxlength={50}
          />
        </View>

        {/* 分类 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>分类</Text>
          <View className={styles.chipGrid}>
            {CATEGORIES.map(cat => (
              <View
                key={cat}
                className={`${styles.chip} ${category === cat ? styles.chipActive : ''}`}
                onClick={() => setCategory(category === cat ? '' : cat)}
              >
                <Text className={category === cat ? styles.chipTextActive : styles.chipText}>{cat}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 描述 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>描述 <Text className={styles.required}>*</Text></Text>
          <Textarea
            className={styles.textarea}
            value={description}
            onInput={e => setDescription(e.detail.value)}
            placeholder='详细说说这个地方怎么样，有什么值得去的...'
            maxlength={1000}
            autoHeight
          />
          <Text className={styles.charCount}>{description.length}/1000</Text>
        </View>

        {/* 图片 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>图片（{images.length}/{MAX_IMAGES}）</Text>
          <View className={styles.imageGrid}>
            {images.map((url, idx) => (
              <View key={idx} className={styles.imageItem} onClick={() => handlePreviewImage(idx)}>
                <Image className={styles.imageThumb} src={url} mode='aspectFill' />
                <View className={styles.imageRemove} onClick={e => { e.stopPropagation(); handleRemoveImage(idx) }}>
                  <Text className={styles.imageRemoveText}>×</Text>
                </View>
              </View>
            ))}
            {images.length < MAX_IMAGES && (
              <View className={styles.imageAdd} onClick={handleChooseImages}>
                <Text className={styles.imageAddIcon}>+</Text>
                <Text className={styles.imageAddText}>添加图片</Text>
              </View>
            )}
          </View>
        </View>

        {/* 推荐指数 */}
        <View className={styles.section}>
          <Text className={styles.sectionLabel}>推荐指数</Text>
          <View className={styles.ratingBar}>
            {[1, 2, 3, 4, 5].map(n => (
              <View
                key={n}
                className={`${styles.star} ${n <= rating ? styles.starActive : ''}`}
                onClick={() => setRating(rating === n ? 0 : n)}
              >
                <Text className={styles.starText}>{n <= rating ? '★' : '☆'}</Text>
              </View>
            ))}
            {rating > 0 && <Text className={styles.ratingLabel}>{rating} 分</Text>}
          </View>
        </View>

        {/* 更多信息 — 可折叠 */}
        <View className={styles.section}>
          <View className={styles.moreToggle} onClick={() => setShowMore(!showMore)}>
            <Text className={styles.moreToggleText}>{showMore ? '收起更多信息 ▲' : '更多信息（选填） ▼'}</Text>
          </View>
          {showMore && (
            <View className={styles.morePanel}>
              <View className={styles.row}>
                <View className={styles.halfField}>
                  <Text className={styles.fieldLabel}>距离</Text>
                  <Input className={styles.input} value={distance} onInput={e => setDistance(e.detail.value)} placeholder='如：市区出发 1h' maxlength={20} />
                </View>
                <View className={styles.halfField}>
                  <Text className={styles.fieldLabel}>建议耗时</Text>
                  <Input className={styles.input} value={duration} onInput={e => setDuration(e.detail.value)} placeholder='如：半天' maxlength={20} />
                </View>
              </View>
              <View className={styles.singleField}>
                <Text className={styles.fieldLabel}>人均预算</Text>
                <Input className={styles.input} value={budget} onInput={e => setBudget(e.detail.value)} placeholder='如：50-100元' maxlength={30} />
              </View>
              <View className={styles.singleField}>
                <Text className={styles.fieldLabel}>地址</Text>
                {location ? (
                  <View className={styles.addressSelected} onClick={handleChooseLocation}>
                    <Text className={styles.addressText}>{address}</Text>
                    <Text className={styles.addressChange}>重新选择</Text>
                  </View>
                ) : (
                  <View className={styles.mapBtn} onClick={handleChooseLocation}>
                    <Text className={styles.mapBtnText}>选择地址</Text>
                  </View>
                )}
              </View>
              <View className={styles.singleField}>
                <Text className={styles.fieldLabel}>小贴士</Text>
                <Textarea
                  className={styles.textareaSmall}
                  value={tips}
                  onInput={e => setTips(e.detail.value)}
                  placeholder='停车方便吗？需要预约吗？...'
                  maxlength={200}
                  autoHeight
                />
              </View>
            </View>
          )}
        </View>

        {/* 底部留白给提交按钮 */}
        <View className={styles.bottomSpacer} />
      </ScrollView>

      {/* 提交按钮 — 固定在底部 */}
      <View className={styles.submitBar}>
        {uploadProgress ? (
          <View className={`${styles.submitBtn} ${styles.submitBtnLoading}`}>
            <Text className={styles.submitText}>{uploadProgress}</Text>
          </View>
        ) : (
          <View
            className={`${styles.submitBtn} ${submitting ? styles.submitBtnDisabled : ''}`}
            onClick={submitting ? undefined : handleSubmit}
          >
            <Text className={styles.submitText}>{submitting ? '发布中...' : '发布'}</Text>
          </View>
        )}
      </View>
    </View>
  )
}

