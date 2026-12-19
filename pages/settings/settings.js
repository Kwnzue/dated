// pages/settings/settings.js 设置：默认提醒天数 + 订阅授权 + 关于
const storage = require('../../utils/storage.js')
const remind = require('../../utils/remind.js')

Page({
  data: {
    defaultRemindDays: 7,
    subscribeGranted: false,
    remindDaysIndex: 2,
    remindDayOptions: [1, 3, 7, 15, 30, 60].map(d => ({
      label: `提前 ${d} 天`,
      value: d
    }))
  },

  onLoad() {
    const s = storage.getSettings()
    const idx = this.data.remindDayOptions.findIndex(o => o.value === s.defaultRemindDays)
    this.setData({
      defaultRemindDays: s.defaultRemindDays,
      subscribeGranted: s.subscribeGranted,
      remindDaysIndex: idx >= 0 ? idx : 2
    })
  },

  onRemindDaysChange(e) {
    const val = Number(e.detail.value)
    const opt = this.data.remindDayOptions[val]
    if (!opt) return
    storage.saveSettings({ defaultRemindDays: opt.value })
    this.setData({ defaultRemindDays: opt.value, remindDaysIndex: val })
    wx.showToast({ title: `已设为提前 ${opt.value} 天`, icon: 'none' })
  },

  onSubscribe() {
    remind.requestSubscribe().then(res => {
      const ok = res && res.errMsg && res.errMsg.indexOf('ok') > -1
      if (ok) {
        this.setData({ subscribeGranted: true })
        wx.showToast({ title: '已获得订阅授权', icon: 'success' })
      } else {
        wx.showToast({
          title: '授权失败：请先在 README 中配置模板 ID',
          icon: 'none'
        })
      }
    })
  }
})
