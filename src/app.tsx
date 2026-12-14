import { PropsWithChildren, useEffect } from 'react'
import { AppProvider } from '@/store/store'
import './app.scss'

declare const wx: any
declare const CLOUD_ENV_ID: string

let cloudReady = false

export function isCloudReady() {
  return cloudReady
}

function App({ children }: PropsWithChildren) {
  useEffect(() => {
    if (!CLOUD_ENV_ID) {
      console.warn('未配置开发环境，跳过云初始化')
      return
    }
    const cloud = wx?.cloud
    if (!cloud) {
      console.error('❌ wx.cloud 不可用 — 云开发未启用，所有数据仅保存在本地')
      return
    }
    try {
      cloud.init({
        env: CLOUD_ENV_ID,
        traceUser: true,
      })
      cloudReady = true
      console.log('✅ CloudBase 初始化成功')
      // 测试数据库连接
      cloud.database().collection('users').limit(1).get().then(() => {
        console.log('✅ 云数据库连接正常')
      }).catch((err: any) => {
        console.error('❌ 云数据库连接失败:', err)
      })
    } catch (e) {
      console.error('❌ CloudBase 初始化失败:', e)
    }
  }, [])

  return <AppProvider>{children}</AppProvider>
}

export default App

