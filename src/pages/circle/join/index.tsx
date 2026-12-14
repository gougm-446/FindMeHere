import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { findInvitationByCode, verifyInvitation, useInvitation, joinCircle, getCircleById } from '@/lib/cloud'
import { useAppState, useAppActions } from '@/store/store'
import styles from './index.module.scss'

export default function CircleJoin() {
  const { user } = useAppState()
  const { refreshMyCircles, switchCircle } = useAppActions()

  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  const handleJoin = async () => {
    if (!code.trim()) {
      Taro.showToast({ title: '请输入邀请码', icon: 'none' })
      return
    }
    if (!user) {
      Taro.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    setLoading(true)
    try {
      const invite = await findInvitationByCode(code.trim())
      if (!invite) {
        Taro.showToast({ title: '邀请码无效', icon: 'none' })
        return
      }

      const check = await verifyInvitation(invite.circleId, code.trim())
      if (!check.valid) {
        Taro.showToast({ title: check.error || '邀请码无效', icon: 'none' })
        return
      }

      const circle = await getCircleById(invite.circleId)
      if (!circle) {
        Taro.showToast({ title: '圈子不存在', icon: 'none' })
        return
      }

      const confirmRes = await Taro.showModal({
        title: '加入圈子',
        content: `确认加入「${circle.name}」？`,
      })
      if (!confirmRes.confirm) return

      const memberStatus = circle.privacyType === 'audit' ? 'pending' : 'active'
      await joinCircle(circle._id, user._id, user.nickname, user.avatar, 'member', memberStatus)
      await useInvitation(invite._id)
      await refreshMyCircles()

      if (memberStatus === 'pending') {
        Taro.showToast({ title: '已提交申请，等待主理人审核', icon: 'success' })
      } else {
        await switchCircle(circle)
        Taro.showToast({ title: '加入成功！', icon: 'success' })
        setTimeout(() => Taro.switchTab({ url: '/pages/index/index' }), 1500)
      }
    } catch (e) {
      console.error('join error:', e)
      Taro.showToast({ title: '加入失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.card}>
        <View className={styles.icon}>🔐</View>
        <Text className={styles.title}>输入邀请码加入圈子</Text>
        <Text className={styles.subtitle}>向圈子主理人或成员索取邀请码</Text>

        <View className={styles.inputWrap}>
          <Input
            className={styles.input}
            value={code}
            onInput={e => setCode(e.detail.value)}
            placeholder='输入邀请码'
            maxlength={20}
            focus
          />
        </View>

        <View
          className={`${styles.btn} ${loading || !code.trim() ? styles.disabled : ''}`}
          onClick={loading || !code.trim() ? undefined : handleJoin}
        >
          <Text className={styles.btnText}>{loading ? '验证中...' : '加入圈子'}</Text>
        </View>
      </View>

      <View className={styles.footer}>
        <Text className={styles.footerText}>没有邀请码？</Text>
        <Text className={styles.link} onClick={() => Taro.navigateTo({ url: '/pages/circle/create/index' })}>
          创建自己的圈子
        </Text>
      </View>
    </View>
  )
}

