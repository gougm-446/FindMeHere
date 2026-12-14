import { useState, useRef, useCallback } from 'react'
import { View, Text, Input, Textarea, Button, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { updateUserProfile } from '@/lib/auth'
import { useAppState, useAppActions } from '@/store/store'
import { useCloudImageUrl } from '@/hooks/useCloudImageUrl'
import styles from './index.module.scss'

declare const wx: any

export default function UserProfile() {
  const { user } = useAppState()
  const { setUser } = useAppActions()
  const [nickname, setNickname] = useState(user?.nickname || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [avatar, setAvatar] = useState(user?.avatar || '')
  const displayAvatar = useCloudImageUrl(avatar)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  // 用 ref 保持最新值，避免 handleSave 闭包读到旧 state
  const nicknameRef = useRef(nickname)
  const bioRef = useRef(bio)
  const avatarRef = useRef(avatar)

  const updateNickname = useCallback((val: string) => {
    nicknameRef.current = val
    setNickname(val)
  }, [])
  const updateBio = useCallback((val: string) => {
    bioRef.current = val
    setBio(val)
  }, [])
  const updateAvatar = useCallback((val: string) => {
    avatarRef.current = val
    setAvatar(val)
  }, [])

  const handleChooseAvatar = async (e: any) => {
    const { avatarUrl } = e.detail
    if (!avatarUrl) return

    setUploading(true)
    try {
      const cloud = wx?.cloud
      if (!cloud) {
        Taro.showToast({ title: '云服务不可用，无法上传头像', icon: 'none' })
        return
      }
      const uploadRes = await cloud.uploadFile({
        cloudPath: `avatars/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`,
        filePath: avatarUrl,
      })
      updateAvatar(uploadRes.fileID)
      Taro.showToast({ title: '头像已更新', icon: 'success' })
    } catch (err) {
      console.error('upload avatar error:', err)
      Taro.showToast({ title: '头像上传失败，请重试', icon: 'none' })
      // 不更新 avatar，保留旧值，防止临时 URL 被存入库
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async () => {
    // 从 ref 读取最新值，避免闭包陷阱
    const curNickname = nicknameRef.current.trim()
    const curBio = bioRef.current.trim()
    const curAvatar = avatarRef.current.trim()

    if (!curNickname) {
      Taro.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    if (!user) return

    setSaving(true)
    try {
      const updatedData = {
        nickname: curNickname,
        bio: curBio,
        avatar: curAvatar,
      }
      await updateUserProfile(user._id, updatedData)
      const refreshed = Taro.getStorageSync('findme_user')
      setUser(refreshed || { ...user, ...updatedData })
      Taro.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 1500)
    } catch (e) {
      console.error('update profile error:', e)
      Taro.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.form}>
        {/* 头像 */}
        <View className={styles.field}>
          <Text className={styles.label}>头像</Text>
          <View className={styles.avatarCenter}>
            <Button
              className={styles.avatarBtn}
              openType="chooseAvatar"
              onChooseAvatar={handleChooseAvatar}
              disabled={uploading}
            >
              {displayAvatar ? (
                <Image className={styles.avatarImg} src={displayAvatar} mode="aspectFill" />
              ) : (
                <View className={styles.avatarPlaceholder}>
                  <Text className={styles.avatarPlaceholderText}>
                    {(nickname || user?.nickname || '?')[0]}
                  </Text>
                </View>
              )}
            </Button>
          </View>
        </View>

        {/* 昵称 — 非受控避免微信键盘设值后被 React 重置，ref 保证保存时读到最新值 */}
        <View className={styles.field}>
          <Text className={styles.label}>昵称 *</Text>
          <Input
            className={styles.input}
            type="nickname"
            defaultValue={user?.nickname || ''}
            onInput={(e: any) => updateNickname(e.detail.value)}
            onBlur={(e: any) => updateNickname(e.detail.value)}
            placeholder="你的昵称"
            maxlength={20}
          />
        </View>

        {/* 个人简介 */}
        <View className={styles.field}>
          <Text className={styles.label}>个人简介</Text>
          <Textarea
            className={styles.textarea}
            value={bio}
            onInput={(e: any) => updateBio(e.detail.value)}
            placeholder="介绍一下自己..."
            maxlength={100}
          />
        </View>

        {/* 保存 */}
        <View
          className={`${styles.saveBtn} ${saving ? styles.disabled : ''}`}
          onClick={saving ? undefined : handleSave}
        >
          <Text className={styles.saveText}>{saving ? '保存中...' : '保存'}</Text>
        </View>
      </View>
    </View>
  )
}

