import { useEffect, useState } from 'react'
import { View, Text, Image, ScrollView, Input, Textarea, Picker } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import type { Circle, CircleMember, Post, PostTemplate, TemplateField } from '@/lib/types'
import { getCircleById, getCircleMembers, getCirclePosts, approveMember, rejectMember, removeMember, deletePost, pinPost, getCircleTemplates, createTemplate, updateTemplate, deleteTemplate } from '@/lib/cloud'
import { useAppState } from '@/store/store'
import PostCard from '@/components/PostCard'
import styles from './index.module.scss'

const FIELD_TYPES: { value: TemplateField['type']; label: string }[] = [
  { value: 'text', label: '单行文本' },
  { value: 'textarea', label: '多行文本' },
  { value: 'select', label: '下拉选择' },
  { value: 'image', label: '图片' },
  { value: 'location', label: '位置' },
  { value: 'rating', label: '评分' },
  { value: 'url', label: '链接' },
]

function emptyField(): TemplateField {
  return { key: '', label: '', type: 'text', required: false, placeholder: '' }
}

export default function CircleDetail() {
  const router = useRouter()
  const { id } = router.params
  const { user } = useAppState()

  const [circle, setCircle] = useState<Circle | null>(null)
  const [members, setMembers] = useState<CircleMember[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [pending, setPending] = useState<CircleMember[]>([])
  const [tab, setTab] = useState<'posts' | 'members' | 'pending' | 'templates' | 'settings'>('posts')

  // 模板管理 state
  const [templates, setTemplates] = useState<PostTemplate[]>([])
  const [editingTemplate, setEditingTemplate] = useState<PostTemplate | null>(null)
  const [templateName, setTemplateName] = useState('')
  const [templateFields, setTemplateFields] = useState<TemplateField[]>([])
  const [showTemplateForm, setShowTemplateForm] = useState(false)

  const isCurator = (() => {
    if (!circle || !user) return false
    if (circle.curatorId === user._id) return true
    // 兜底：用户 ID 变更过（local_ 迁移到云），通过 _openid 匹配
    const openid = Taro.getStorageSync('findme_openid') || ''
    const circleOpenid = (circle as any)._openid || ''
    return !!(openid && circleOpenid && openid === circleOpenid)
  })()

  useEffect(() => {
    if (!id) return
    ;(async () => {
      const c = await getCircleById(id)
      setCircle(c || null)
    })()
  }, [id])

  useEffect(() => {
    if (!id) return
    if (tab === 'members' || tab === 'pending') {
      getCircleMembers(id).then(setMembers)
    }
    if (tab === 'pending' && isCurator) {
      import('@/lib/cloud').then(m => m.getPendingMembers(id).then(setPending))
    }
    if (tab === 'posts') {
      getCirclePosts(id).then(setPosts)
    }
    if (tab === 'templates' && isCurator) {
      getCircleTemplates(id).then(setTemplates)
    }
  }, [id, tab, isCurator])

  // ===== 模板管理 handlers =====

  const handleNewTemplate = () => {
    setEditingTemplate(null)
    setTemplateName('')
    setTemplateFields([emptyField()])
    setShowTemplateForm(true)
  }

  const handleEditTemplate = (tpl: PostTemplate) => {
    setEditingTemplate(tpl)
    setTemplateName(tpl.name)
    setTemplateFields(tpl.fields.length ? [...tpl.fields] : [emptyField()])
    setShowTemplateForm(true)
  }

  const handleCancelTemplate = () => {
    setShowTemplateForm(false)
    setEditingTemplate(null)
  }

  const handleAddField = () => {
    setTemplateFields(prev => [...prev, emptyField()])
  }

  const handleRemoveField = (idx: number) => {
    if (templateFields.length <= 1) return
    setTemplateFields(prev => prev.filter((_, i) => i !== idx))
  }

  const handleFieldChange = (idx: number, patch: Partial<TemplateField>) => {
    setTemplateFields(prev => prev.map((f, i) => i === idx ? { ...f, ...patch } : f))
  }

  const handleFieldTypeChange = (idx: number, typeIndex: number) => {
    const type = FIELD_TYPES[typeIndex].value
    setTemplateFields(prev => prev.map((f, i) => {
      if (i !== idx) return f
      return { ...f, type, options: type === 'select' ? f.options || [] : undefined }
    }))
  }

  const handleAddOption = (idx: number, option: string) => {
    if (!option.trim()) return
    setTemplateFields(prev => prev.map((f, i) => {
      if (i !== idx) return f
      return { ...f, options: [...(f.options || []), option.trim()] }
    }))
  }

  const handleRemoveOption = (fieldIdx: number, optionIdx: number) => {
    setTemplateFields(prev => prev.map((f, i) => {
      if (i !== fieldIdx) return f
      return { ...f, options: (f.options || []).filter((_, oi) => oi !== optionIdx) }
    }))
  }

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) {
      Taro.showToast({ title: '请输入模板名称', icon: 'none' })
      return
    }
    const validFields = templateFields.filter(f => f.key.trim() && f.label.trim())
    if (validFields.length === 0) {
      Taro.showToast({ title: '至少需要一个字段', icon: 'none' })
      return
    }
    // 校验 select 类型的字段需要有选项
    for (const f of validFields) {
      if (f.type === 'select' && (!f.options || f.options.length === 0)) {
        Taro.showToast({ title: `"${f.label}" 需要至少一个选项`, icon: 'none' })
        return
      }
    }

    if (editingTemplate) {
      try {
        await updateTemplate(editingTemplate._id, { name: templateName.trim(), fields: validFields })
        Taro.showToast({ title: '模板已更新', icon: 'success' })
      } catch {
        Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
        return
      }
    } else if (id) {
      try {
        await createTemplate({ circleId: id, name: templateName.trim(), fields: validFields, createdBy: user!._id })
        Taro.showToast({ title: '模板已创建', icon: 'success' })
      } catch {
        Taro.showToast({ title: '创建失败，请重试', icon: 'none' })
        return
      }
    }

    setShowTemplateForm(false)
    setEditingTemplate(null)
    if (id) getCircleTemplates(id).then(setTemplates)
  }

  const handleDeleteTemplate = async (tplId: string) => {
    const res = await Taro.showModal({ title: '确认删除', content: '删除模板不会影响已有内容' })
    if (!res.confirm) return
    try {
      await deleteTemplate(tplId)
      Taro.showToast({ title: '已删除', icon: 'success' })
      setTemplates(prev => prev.filter(t => t._id !== tplId))
    } catch {
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handleApprove = async (memberId: string) => {
    try {
      await approveMember(memberId)
      Taro.showToast({ title: '已通过', icon: 'success' })
      if (id) {
        getCircleMembers(id).then(setMembers)
        import('@/lib/cloud').then(m => m.getPendingMembers(id).then(setPending))
      }
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const handleReject = async (memberId: string) => {
    try {
      await rejectMember(memberId)
      Taro.showToast({ title: '已拒绝', icon: 'success' })
      if (id) {
        import('@/lib/cloud').then(m => m.getPendingMembers(id).then(setPending))
      }
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const handleRemove = async (memberUserId: string) => {
    if (!id || !circle) return
    const res = await Taro.showModal({ title: '确认移除', content: '移除后该成员将无法查看圈内内容' })
    if (!res.confirm) return
    try {
      await removeMember(id, memberUserId)
      Taro.showToast({ title: '已移除', icon: 'success' })
      getCircleMembers(id).then(setMembers)
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const handleDeletePost = async (postId: string) => {
    const res = await Taro.showModal({ title: '确认删除', content: '删除后无法恢复' })
    if (!res.confirm) return
    try {
      await deletePost(postId)
      Taro.showToast({ title: '已删除', icon: 'success' })
      setPosts(prev => prev.filter(p => p._id !== postId))
    } catch {
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handlePin = async (postId: string, pinned: boolean) => {
    await pinPost(postId, pinned)
    Taro.showToast({ title: pinned ? '已置顶' : '已取消置顶', icon: 'success' })
    setPosts(prev => prev.map(p => p._id === postId ? { ...p, pinned } : p))
  }

  if (!circle) {
    return <View className={styles.page}><View className={styles.loading}><Text>加载中...</Text></View></View>
  }

  return (
    <View className={styles.page}>
      {/* Header */}
      <View className={styles.header}>
        <Image className={styles.cover} src={circle.coverImage || 'https://picsum.photos/seed/circle/400/200'} mode="aspectFill" />
        <View className={styles.headerBody}>
          <Text className={styles.name}>{circle.name}</Text>
          <Text className={styles.desc}>{circle.description}</Text>
          <View className={styles.stats}>
            <Text className={styles.stat}>{circle.memberCount} 成员</Text>
            <Text className={styles.stat}>{circle.postCount} 内容</Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View className={styles.tabs}>
        {[
          { key: 'posts', label: '内容' },
          { key: 'members', label: '成员' },
          ...(isCurator ? [{ key: 'templates' as const, label: '发布模板' }] : []),
          ...(isCurator ? [{ key: 'pending' as const, label: `待审核${pending.length ? `(${pending.length})` : ''}` }] : []),
          ...(isCurator ? [{ key: 'settings' as const, label: '设置' }] : []),
        ].map(t => (
          <View
            key={t.key}
            className={`${styles.tab} ${tab === t.key ? styles.tabActive : ''}`}
            onClick={() => setTab(t.key)}
          >
            <Text className={tab === t.key ? styles.tabTextActive : styles.tabText}>{t.label}</Text>
          </View>
        ))}
      </View>

      {/* Content */}
      <ScrollView scrollY className={styles.content}>
        {tab === 'posts' && (
          <View className={styles.postList}>
            {posts.length === 0 ? (
              <View className={styles.empty}><Text>暂无内容</Text></View>
            ) : (
              posts.map(post => (
                <View key={post._id}>
                  <PostCard post={post} />
                  {isCurator && (
                    <View className={styles.postActions}>
                      <Text className={styles.action} onClick={() => handlePin(post._id, !post.pinned)}>
                        {post.pinned ? '取消置顶' : '置顶'}
                      </Text>
                      <Text className={`${styles.action} ${styles.danger}`} onClick={() => handleDeletePost(post._id)}>删除</Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {tab === 'members' && (
          <View className={styles.memberList}>
            {members.map(m => (
              <View key={m._id} className={styles.member}>
                <View className={styles.memberInfo}>
                  <Text className={styles.memberName}>{m.nickname}</Text>
                  <Text className={styles.memberRole}>{m.role === 'curator' ? '👑 主理人' : '成员'}</Text>
                  <Text className={styles.memberContrib}>贡献 {m.contributionCount}</Text>
                </View>
                {isCurator && m.role !== 'curator' && (
                  <Text className={styles.removeBtn} onClick={() => handleRemove(m.userId)}>移除</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {tab === 'pending' && isCurator && (
          <View className={styles.pendingList}>
            {pending.length === 0 ? (
              <View className={styles.empty}><Text>暂无待审核成员</Text></View>
            ) : (
              pending.map(m => (
                <View key={m._id} className={styles.pendingItem}>
                  <Text className={styles.pendingName}>{m.nickname}</Text>
                  <View className={styles.pendingActions}>
                    <Text className={styles.approveBtn} onClick={() => handleApprove(m._id)}>通过</Text>
                    <Text className={styles.rejectBtn} onClick={() => handleReject(m._id)}>拒绝</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {tab === 'templates' && isCurator && (
          <View className={styles.templates}>
            {!showTemplateForm ? (
              <>
                <View className={styles.sectionHeader}>
                  <Text className={styles.sectionTitle}>发布模板</Text>
                  <Text className={styles.addBtn} onClick={handleNewTemplate}>+ 新建模板</Text>
                </View>
                <Text className={styles.sectionDesc}>定制圈内成员的发布格式，统一内容风格</Text>

                {templates.length === 0 ? (
                  <View className={styles.empty}><Text>暂无模板，点击上方新建</Text></View>
                ) : (
                  <View className={styles.templateList}>
                    {templates.map(tpl => (
                      <View key={tpl._id} className={styles.templateCard}>
                        <View className={styles.templateInfo}>
                          <Text className={styles.templateName}>{tpl.name}</Text>
                          <Text className={styles.templateFields}>
                            {tpl.fields.map(f => f.label).join(' / ')}
                          </Text>
                        </View>
                        <View className={styles.templateActions}>
                          <Text className={styles.editBtn} onClick={() => handleEditTemplate(tpl)}>编辑</Text>
                          <Text className={styles.deleteBtn} onClick={() => handleDeleteTemplate(tpl._id)}>删除</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </>
            ) : (
              <View className={styles.templateForm}>
                <View className={styles.sectionHeader}>
                  <Text className={styles.sectionTitle}>{editingTemplate ? '编辑模板' : '新建模板'}</Text>
                  <Text className={styles.cancelBtn} onClick={handleCancelTemplate}>取消</Text>
                </View>

                {/* 模板名称 */}
                <View className={styles.formField}>
                  <Text className={styles.formLabel}>模板名称 *</Text>
                  <Input
                    className={styles.formInput}
                    value={templateName}
                    onInput={e => setTemplateName(e.detail.value)}
                    placeholder="如：探店笔记、徒步日志"
                    maxlength={20}
                  />
                </View>

                {/* 字段列表 */}
                <View className={styles.fieldsHeader}>
                  <Text className={styles.sectionTitle}>字段配置</Text>
                  <Text className={styles.addBtn} onClick={handleAddField}>+ 添加字段</Text>
                </View>

                {templateFields.map((field, idx) => (
                  <View key={idx} className={styles.fieldEditor}>
                    <View className={styles.fieldHeader}>
                      <Text className={styles.fieldIndex}>字段 {idx + 1}</Text>
                      {templateFields.length > 1 && (
                        <Text className={styles.deleteBtn} onClick={() => handleRemoveField(idx)}>移除</Text>
                      )}
                    </View>

                    <View className={styles.fieldRow}>
                      <View className={styles.fieldHalf}>
                        <Text className={styles.formLabel}>字段标识</Text>
                        <Input
                          className={styles.formInput}
                          value={field.key}
                          onInput={e => handleFieldChange(idx, { key: e.detail.value })}
                          placeholder="英文，如 location"
                        />
                      </View>
                      <View className={styles.fieldHalf}>
                        <Text className={styles.formLabel}>显示名称</Text>
                        <Input
                          className={styles.formInput}
                          value={field.label}
                          onInput={e => handleFieldChange(idx, { label: e.detail.value })}
                          placeholder="如：地点名称"
                        />
                      </View>
                    </View>

                    <View className={styles.fieldRow}>
                      <View className={styles.fieldHalf}>
                        <Text className={styles.formLabel}>字段类型</Text>
                        <Picker
                          mode="selector"
                          range={FIELD_TYPES.map(t => t.label)}
                          value={FIELD_TYPES.findIndex(t => t.value === field.type)}
                          onChange={e => handleFieldTypeChange(idx, Number(e.detail.value))}
                        >
                          <View className={styles.picker}>
                            <Text>{FIELD_TYPES.find(t => t.value === field.type)?.label}</Text>
                            <Text className={styles.pickerArrow}>▼</Text>
                          </View>
                        </Picker>
                      </View>
                      <View className={styles.fieldHalf}>
                        <Text className={styles.formLabel}>占位提示</Text>
                        <Input
                          className={styles.formInput}
                          value={field.placeholder || ''}
                          onInput={e => handleFieldChange(idx, { placeholder: e.detail.value })}
                          placeholder="输入提示文字"
                        />
                      </View>
                    </View>

                    <View className={styles.fieldSwitch}>
                      <Text className={styles.formLabel}>必填</Text>
                      <View
                        className={`${styles.switch} ${field.required ? styles.switchOn : ''}`}
                        onClick={() => handleFieldChange(idx, { required: !field.required })}
                      >
                        <View className={`${styles.switchThumb} ${field.required ? styles.switchThumbOn : ''}`} />
                      </View>
                    </View>

                    {/* Select 类型的选项编辑 */}
                    {field.type === 'select' && (
                      <View className={styles.optionsEditor}>
                        <Text className={styles.formLabel}>选项列表</Text>
                        {(field.options || []).map((opt, oi) => (
                          <View key={oi} className={styles.optionItem}>
                            <Text className={styles.optionText}>{opt}</Text>
                            <Text className={styles.deleteBtn} onClick={() => handleRemoveOption(idx, oi)}>×</Text>
                          </View>
                        ))}
                        <View className={styles.optionAdd}>
                          <Input
                            className={styles.formInput}
                            placeholder="输入新选项，回车添加"
                            onConfirm={e => handleAddOption(idx, e.detail.value)}
                          />
                        </View>
                      </View>
                    )}
                  </View>
                ))}

                <View className={styles.saveBtn} onClick={handleSaveTemplate}>
                  <Text className={styles.saveBtnText}>{editingTemplate ? '更新模板' : '创建模板'}</Text>
                </View>
              </View>
            )}
          </View>
        )}

        {tab === 'settings' && isCurator && circle && (
          <View className={styles.settings}>
            <View className={styles.settingItem}>
              <Text className={styles.settingLabel}>圈子名称</Text>
              <Text className={styles.settingValue}>{circle.name}</Text>
            </View>
            <View className={styles.settingItem}>
              <Text className={styles.settingLabel}>私密性</Text>
              <Text className={styles.settingValue}>{circle.privacyType === 'invite' ? '邀请制' : circle.privacyType === 'password' ? '口令加入' : '审核加入'}</Text>
            </View>
            <View className={styles.settingItem}>
              <Text className={styles.settingLabel}>成员数</Text>
              <Text className={styles.settingValue}>{circle.memberCount}</Text>
            </View>
            <View className={styles.settingItem}>
              <Text className={styles.settingLabel}>创建时间</Text>
              <Text className={styles.settingValue}>{circle.createdAt?.slice(0, 10) || ''}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

