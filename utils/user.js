// utils/user.js 用户 / 会员：微信静默登录、狗粮账本、容量扩容、邀请
const storage = require('./storage.js')

// 扩容套餐：买得越多越优惠
// 基准：+30 个 = 10 狗粮；+90=25（≈8.3折）；+180=45（7.5折）；+300=65（≈7.2折）
const EXPANSION_PKGS = [
  { slots: 30, cost: 10, label: '扩容 +30 个', note: '10 狗粮' },
  { slots: 90, cost: 25, label: '扩容 +90 个', note: '25 狗粮（约 8.3 折）' },
  { slots: 180, cost: 45, label: '扩容 +180 个', note: '45 狗粮（7.5 折）' },
  { slots: 300, cost: 65, label: '扩容 +300 个', note: '65 狗粮（约 7.2 折）' }
]

// 邀请奖励（每人）
const INVITE_REWARD = 50

// 云开发可用？（登录与邀请奖励走云函数，未配置则本地降级）
const isCloudReady = () => {
  let g = null
  try {
    g = getApp() && getApp().globalData
  } catch (e) {
    g = null
  }
  return !!(wx.cloud && wx.cloud.callFunction && g && g.cloudEnvConfigured)
}

const now = () => {
  const d = new Date()
  const p = n => (n < 10 ? '0' + n : '' + n)
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// ===== 微信静默登录 =====
// 配置了云开发：wx.login → 云函数 getOpenId 换 openid，成为「微信会员」；
// 未配置：本地生成匿名 id，仍可正常使用（会员体系本地运行）。
const login = () => {
  const user = storage.getUser()
  if (user.isLoggedIn) return Promise.resolve(user)

  return new Promise(resolve => {
    wx.login({
      success: res => {
        // 邀请码需在登录前确定，并随登录上报，保证与云数据库登记一致
        const inviteCode = storage.getUser().inviteCode || genInviteCode()

        if (isCloudReady() && res.code) {
          wx.cloud
            .callFunction({ name: 'getOpenId', data: { code: res.code, inviteCode } })
            .then(r => {
              const openid = r.result && r.result.openid
              finishLogin(openid ? `wx_${openid.slice(-12)}` : genGuestId(), openid, inviteCode)
              resolve(storage.getUser())
            })
            .catch(() => {
              finishLogin(genGuestId(), '', inviteCode)
              resolve(storage.getUser())
            })
        } else {
          finishLogin(genGuestId(), '', inviteCode)
          resolve(storage.getUser())
        }
      },
      fail: () => {
        finishLogin(genGuestId(), '', genInviteCode())
        resolve(storage.getUser())
      }
    })
  })
}

const genGuestId = () => `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const genInviteCode = () => `I${Math.random().toString(36).slice(2, 8).toUpperCase()}`

const finishLogin = (userId, openid, inviteCode) => {
  storage.saveUser({
    userId,
    openid,
    isLoggedIn: true,
    inviteCode
  })
}

// ===== 狗粮账本 =====
const getBones = () => storage.getUser().bones

const addBones = (amount, desc) => {
  const user = storage.getUser()
  user.bones += amount
  user.transactions = [
    { type: 'in', amount, desc, date: now() }
  ].concat(user.transactions).slice(0, 100)
  storage.saveUser(user)
  return user.bones
}

// 扣狗粮，余额不足返回 false
const spendBones = (amount, desc) => {
  const user = storage.getUser()
  if (user.bones < amount) return false
  user.bones -= amount
  user.transactions = [
    { type: 'out', amount, desc, date: now() }
  ].concat(user.transactions).slice(0, 100)
  storage.saveUser(user)
  return true
}

// ===== 扩容 =====
const getCapacity = () => storage.getUser().capacity
const getUsedCount = () => storage.getItems().length

// 购买扩容套餐：扣狗粮 + 增加容量
const buyExpansion = pkg => {
  if (!pkg || !pkg.slots) return { ok: false, msg: '套餐无效' }
  const ok = spendBones(pkg.cost, `扩容 +${pkg.slots} 个位置`)
  if (!ok) return { ok: false, msg: '狗粮不足，可通过邀请好友获得狗粮' }
  const user = storage.getUser()
  user.capacity += pkg.slots
  user.expansions = [
    { slots: pkg.slots, cost: pkg.cost, date: now() }
  ].concat(user.expansions).slice(0, 50)
  storage.saveUser(user)
  return { ok: true }
}

// 是否还能添加物品
const canAddItem = () => getUsedCount() < getCapacity()

// ===== 邀请 =====
// 生成分享参数（带邀请码）
const shareParams = () => `inviter=${storage.getUser().inviteCode || ''}`

// 被邀请人首次打开：记录邀请关系；云开发可用时上报，由云函数给邀请人发放奖励
const acceptInvite = inviterCode => {
  const user = storage.getUser()
  if (!inviterCode || user.inviteAccepted || inviterCode === user.inviteCode) {
    return Promise.resolve(false)
  }
  storage.saveUser({ invitedBy: inviterCode, inviteAccepted: true })

  if (isCloudReady() && user.openid) {
    return wx.cloud
      .callFunction({
        name: 'inviteReward',
        data: { inviterCode, openid: user.openid }
      })
      .then(r => !!(r.result && r.result.ok))
      .catch(() => false)
  }
  return Promise.resolve(false)
}

module.exports = {
  EXPANSION_PKGS,
  INVITE_REWARD,
  isCloudReady,
  login,
  getBones,
  addBones,
  spendBones,
  getCapacity,
  getUsedCount,
  buyExpansion,
  canAddItem,
  shareParams,
  acceptInvite
}
