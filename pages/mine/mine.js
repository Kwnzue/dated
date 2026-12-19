// pages/mine/mine.js 会员中心：登录状态 + 狗粮 + 扩容 + 邀请 + 收支记录
const storage = require('../../utils/storage.js')
const user = require('../../utils/user.js')

Page({
  data: {
    isLoggedIn: false,
    userId: '',
    inviteCode: '',
    bones: 0,
    capacity: 50,
    used: 0,
    pkgs: [],
    transactions: [],
    expansions: [],
    showExpansion: false,
    shareTip: ''
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const u = storage.getUser()
    const pkgs = user.EXPANSION_PKGS.map(p =>
      Object.assign({}, p, { disabled: u.bones < p.cost })
    )
    const cloud = user.isCloudReady()
    this.setData({
      isLoggedIn: u.isLoggedIn,
      userId: u.userId,
      inviteCode: u.inviteCode,
      bones: u.bones,
      capacity: u.capacity,
      used: user.getUsedCount(),
      pkgs,
      transactions: u.transactions,
      expansions: u.expansions,
      // 无云开发时邀请奖励无法跨设备发放，给出说明
      shareTip: cloud
        ? '好友通过你的邀请打开小程序，你即可获得 50 狗粮（防刷：每名好友仅计一次）'
        : '部署 inviteReward 云函数后，好友通过邀请打开即可为你发放 50 狗粮（当前为本地模式，见 README）'
    })
  },

  // 扩容
  onShowExpansion() {
    this.setData({ showExpansion: true })
  },
  onHideExpansion() {
    this.setData({ showExpansion: false })
  },
  noop() {},

  onBuyExpansion(e) {
    const idx = Number(e.currentTarget.dataset.index)
    const pkg = this.data.pkgs[idx]
    if (!pkg) return
    if (this.data.bones < pkg.cost) {
      wx.showModal({
        title: '狗粮不足',
        content: `扩容 +${pkg.slots} 个需要 ${pkg.cost} 狗粮，当前余额 ${this.data.bones}。\n邀请好友注册可赚取狗粮（每人 50）。`,
        confirmText: '去邀请',
        success: res => {
          if (res.confirm) this.setData({ showExpansion: false })
        }
      })
      return
    }
    wx.showModal({
      title: '确认扩容',
      content: `使用 ${pkg.cost} 狗粮扩容 +${pkg.slots} 个位置？`,
      confirmColor: '#07c160',
      success: res => {
        if (!res.confirm) return
        const r = user.buyExpansion(pkg)
        if (r.ok) {
          wx.showToast({ title: `扩容成功 +${pkg.slots}`, icon: 'success' })
          this.refresh()
        } else {
          wx.showToast({ title: r.msg, icon: 'none' })
        }
      }
    })
  },

  // 邀请
  onCopyInvite() {
    wx.setClipboardData({
      data: this.data.inviteCode,
      success: () => wx.showToast({ title: '邀请码已复制', icon: 'none' })
    })
  },

  onGoSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  onShareAppMessage() {
    return {
      title: '过期汪：管理食品、药品保质期，邀请你一起用（邀请可得狗粮）',
      path: `/pages/index/index?${user.shareParams()}`
    }
  }
})
