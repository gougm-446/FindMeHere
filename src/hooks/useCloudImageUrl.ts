import { useState, useEffect } from 'react'

declare const wx: any

/**
 * 将 cloud:// fileID 转换为临时 HTTP URL（模拟器中 cloud:// 无法直接被 <Image> 渲染）
 */
export function useCloudImageUrl(fileID: string | undefined): string {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!fileID) {
      setUrl('')
      return
    }
    if (!fileID.startsWith('cloud://')) {
      setUrl(fileID)
      return
    }
    try {
      const cloud = wx?.cloud
      if (!cloud) {
        setUrl(fileID)
        return
      }
      cloud.getTempFileURL({
        fileList: [fileID],
      }).then((res: any) => {
        if (res.fileList?.[0]?.tempFileURL) {
          setUrl(res.fileList[0].tempFileURL)
        } else {
          setUrl(fileID)
        }
      }).catch(() => {
        setUrl(fileID)
      })
    } catch {
      setUrl(fileID)
    }
  }, [fileID])

  return url
}

