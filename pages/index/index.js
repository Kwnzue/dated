// pages/index/index.js 首页：物品列表 + 容量 + 统计 + 到期提醒横幅
const remind = require('../../utils/remind.js')
const storage = require('../../utils/storage.js')
const user = require('../../utils/user.js')

Page({
  data: {
    list: [],
    viewList: [],
    stats: { total: 0, expired: 0, soon: 0, normal: 0 },
    pending: [],
    filter: 'all',
    filters: [],
    capacity: 50,
    used: 0,
    capacityFull: false,
    bones: 0
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const { list, stats } = remind.buildList()
    remind.checkReminders()
    const pending = remind.getPendingRemind()

    // 筛选 tab：全部 + 动态标签（食品/药品固定 + 自定义）+ 即将过期 + 已过期
    const tags = storage.getTags()
    const filters = [
      { key: 'all', label: '全部' }
    ].concat(
      tags.map(t => ({ key: 'tag_' + t, label: t })),
      [
        { key: 'soon', label: '即将过期' },
        { key: 'expired', label: '已过期' }
      ]
    )

    const used = list.length
    const capacity = user.getCapacity()
    this.setData({
      list,
      stats,
      pending,
      filters,
      used,
      capacity,
      capacityFull: used >= capacity,
      bones: user.getBones()
    })
    this.applyFilter()
  },

  applyFilter() {
    const { list, filter } = this.data
    let viewList = list
    if (filter === 'soon' || filter === 'expired') {
      viewList = list.filter(i => i.status === filter)
    } else if (filter.indexOf('tag_') === 0) {
      const tagName = filter.slice(4)
      viewList = list.filter(i => i.tag === tagName)
    }
    this.setData({ viewList })
  },

  onFilterTap(e) {
    this.setData({ filter: e.currentTarget.dataset.key })
    this.applyFilter()
  },

  onAddTap() {
    if (!user.canAddItem()) {
      wx.showModal({
        title: '容量已满',
        content: `当前容量 ${this.data.capacity} 个，已用 ${this.data.used} 个。\n扩容 +30 个仅需 10 狗粮，邀请好友可赚狗粮。`,
        confirmText: '去扩容',
        success: res => {
          if (res.confirm) wx.navigateTo({ url: '/pages/mine/mine' })
        }
      })
      return
    }
    wx.navigateTo({ url: '/pages/add/add' })
  },

  onItemTap(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` })
  },

  onGoMine() {
    wx.navigateTo({ url: '/pages/mine/mine' })
  },

  onDismissPending() {
    remind.clearPendingRemind()
    this.setData({ pending: [] })
  },

  onSubscribe() {
    remind.requestSubscribe().then(res => {
      const msg = res && res.errMsg && res.errMsg.indexOf('ok') > -1
        ? '已请求订阅授权'
        : '订阅授权失败，请确认已配置模板 ID（见 README）'
      wx.showToast({ title: msg, icon: 'none' })
    })
  },

  // 分享（带邀请码，用于推广到微信群）
  onShareAppMessage() {
    return {
      title: '过期汪：管理食品、药品保质期，到期自动提醒',
      path: `/pages/index/index?${user.shareParams()}`
    }
  }
})
