// utils/storage.js 本地存储：物品、标签、用户数据
const util = require('./util.js')

const KEY_ITEMS = 'dated_items'
const KEY_TAGS = 'dated_tags'
const KEY_SETTINGS = 'dated_settings'
const KEY_USER = 'dated_user'

// 固定标签（不可删除），其余为自定义标签
const FIXED_TAGS = ['食品', '药品']

// ===== 物品 =====
// 兼容旧数据：旧字段 category('food'/'medicine') 与新字段 tag(中文) 并存
const normalizeItem = item => {
  if (!item.tag && item.category) {
    item.tag = item.category === 'medicine' ? '药品' : '食品'
  }
  if (!item.tag) item.tag = '食品'
  return item
}

// 读取全部物品（已归一化 tag），按过期日期升序
const getItems = () => {
  const items = wx.getStorageSync(KEY_ITEMS) || []
  return items.map(normalizeItem).sort((a, b) => (a.expiryDate < b.expiryDate ? -1 : 1))
}

const saveItems = items => {
  wx.setStorageSync(KEY_ITEMS, items)
}

// 新增物品，返回新 id；容量检查由调用方（add 页）完成
const addItem = data => {
  const items = getItems()
  const item = Object.assign(
    {
      id: util.genId(),
      name: '',
      tag: '食品',
      expiryDate: '',
      quantity: '', // 购买数量
      unitPrice: '', // 单价（元）
      note: '',
      image: '',
      remindDays: null,
      remindedKeys: [],
      createdAt: Date.now()
    },
    data
  )
  items.push(item)
  saveItems(items)
  return item.id
}

const updateItem = (id, patch) => {
  const items = getItems()
  const idx = items.findIndex(i => i.id === id)
  if (idx === -1) return false
  items[idx] = Object.assign({}, items[idx], patch)
  saveItems(items)
  return true
}

const removeItem = id => {
  saveItems(getItems().filter(i => i.id !== id))
}

const getItem = id => {
  const it = getItems().find(i => i.id === id)
  return it || null
}

// ===== 标签 =====
const getTags = () => {
  const tags = wx.getStorageSync(KEY_TAGS) || []
  // 始终保证固定标签存在且在前
  const merged = FIXED_TAGS.concat(tags.filter(t => FIXED_TAGS.indexOf(t) === -1))
  return merged
}

// 添加自定义标签（返回 true 表示新增成功）
const addTag = name => {
  const n = (name || '').trim()
  if (!n) return false
  const tags = getTags()
  if (tags.indexOf(n) > -1) return false
  tags.push(n)
  wx.setStorageSync(KEY_TAGS, tags)
  return true
}

// 删除自定义标签：使用该标签的物品回退到固定标签「食品」
const removeTag = name => {
  if (FIXED_TAGS.indexOf(name) > -1) return false
  const tags = getTags().filter(t => t !== name)
  wx.setStorageSync(KEY_TAGS, tags)
  const items = getItems()
  items.forEach(i => {
    if (i.tag === name) i.tag = '食品'
  })
  saveItems(items)
  return true
}

// ===== 设置 =====
const getSettings = () => {
  const s = wx.getStorageSync(KEY_SETTINGS) || {}
  return Object.assign({ defaultRemindDays: 7, subscribeGranted: false }, s)
}

const saveSettings = patch => {
  wx.setStorageSync(KEY_SETTINGS, Object.assign(getSettings(), patch))
}

// ===== 用户 / 会员数据 =====
const defaultUser = () => ({
  userId: '',
  openid: '',
  isLoggedIn: false,
  bones: 0, // 狗粮余额
  capacity: 50, // 当前可容纳物品数（普通会员 50）
  expansions: [], // 扩容记录 [{slots, cost, date}]
  transactions: [], // 狗粮收支 [{type:'in'|'out', amount, desc, date}]
  inviteCode: '',
  invitedBy: '', // 被谁邀请（邀请码）
  inviteAccepted: false // 是否已接受过邀请
})

const getUser = () => {
  const u = wx.getStorageSync(KEY_USER) || {}
  return Object.assign(defaultUser(), u)
}

const saveUser = patch => {
  wx.setStorageSync(KEY_USER, Object.assign(getUser(), patch))
}

module.exports = {
  FIXED_TAGS,
  getItems,
  getItem,
  addItem,
  updateItem,
  removeItem,
  getTags,
  addTag,
  removeTag,
  getSettings,
  saveSettings,
  getUser,
  saveUser
}
