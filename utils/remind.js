// utils/remind.js 到期提醒：计算状态 + 订阅消息封装
const storage = require('./storage.js')
const util = require('./util.js')

// 微信订阅消息模板 ID（占位）：请到 mp.weixin.qq.com 申请「到期提醒」类订阅消息模板后替换。
// 替换后，部署 cloudfunctions/remindSender 云函数即可真正推送（部署步骤见 README）。
const TEMPLATE_ID = 'Cip10TeG1YLr8F1cjK5JH0PSYzyb5GR_qMsu9dOsZNM'

// 计算单个物品的状态
// status: expired(已过期) | soon(即将过期) | normal(正常)
// remain: 剩余天数
const calcItemStatus = (item, defaultRemindDays) => {
  const remain = util.remainingDays(item.expiryDate)
  if (remain === null) return { status: 'unknown', remain: null }
  if (remain < 0) return { status: 'expired', remain }
  const remindDays = item.remindDays != null ? item.remindDays : defaultRemindDays
  if (remain <= remindDays) return { status: 'soon', remain }
  return { status: 'normal', remain }
}

// 计算所有物品的展示状态（含分类统计），供首页使用
const buildList = () => {
  const settings = storage.getSettings()
  const items = storage.getItems()
  const list = items.map(item => {
    const s = calcItemStatus(item, settings.defaultRemindDays)
    return Object.assign({}, item, {
      status: s.status,
      remain: s.remain,
      remainText: formatRemainText(s.remain, s.status),
      remindDays: item.remindDays != null ? item.remindDays : settings.defaultRemindDays
    })
  })
  const stats = {
    total: list.length,
    expired: list.filter(i => i.status === 'expired').length,
    soon: list.filter(i => i.status === 'soon').length,
    normal: list.filter(i => i.status === 'normal').length
  }
  return { list, stats, settings }
}

const formatRemainText = (remain, status) => {
  if (status === 'unknown') return '未设置日期'
  if (remain === 0) return '今天过期'
  if (remain < 0) return `已过期 ${-remain} 天`
  return `还剩 ${remain} 天`
}

// 到期提醒检查：把「进入提前提醒窗口」的物品标记为待提醒。
// 本地存储方案下，此处记录提醒计划 + 弹出订阅消息授权；
// 真正的推送需后端调用 subscribeMessage.send（参考 cloudfunctions/remindSender）。
const checkReminders = () => {
  const settings = storage.getSettings()
  const items = storage.getItems()
  const today = util.today()
  const todayKey = util.formatDate(today)
  const pending = []

  items.forEach(item => {
    if (!item.expiryDate) return
    const remain = util.remainingDays(item.expiryDate)
    if (remain === null) return
    const remindDays = item.remindDays != null ? item.remindDays : settings.defaultRemindDays
    // 在提醒窗口内：0 <= 剩余天数 <= 提前天数
    if (remain >= 0 && remain <= remindDays) {
      // 每个「到期日+窗口」只提醒一次
      const key = `${item.expiryDate}@${remindDays}`
      if (!item.remindedKeys || !item.remindedKeys.includes(key)) {
        pending.push({
          id: item.id,
          name: item.name || '未命名物品',
          expiryDate: item.expiryDate,
          remain,
          remindDays
        })
        item.remindedKeys = (item.remindedKeys || []).concat(key)
        storage.updateItem(item.id, { remindedKeys: item.remindedKeys })
      }
    }
  })

  if (pending.length > 0) {
    wx.setStorageSync('dated_pending_remind', pending)
    wx.setStorageSync('dated_pending_remind_date', todayKey)
  }
  return pending
}

// 读取待提醒列表（当天已展示过则不再重复弹出）
const getPendingRemind = () => {
  const date = wx.getStorageSync('dated_pending_remind_date')
  if (date === util.formatDate(util.today())) {
    return wx.getStorageSync('dated_pending_remind') || []
  }
  return []
}

const clearPendingRemind = () => {
  wx.removeStorageSync('dated_pending_remind')
  wx.removeStorageSync('dated_pending_remind_date')
}

// 请求订阅消息授权（一次性订阅）
const requestSubscribe = () => {
  return new Promise(resolve => {
    if (!wx.requestSubscribeMessage) {
      resolve({ errMsg: '当前基础库不支持订阅消息' })
      return
    }
    wx.requestSubscribeMessage({
      tmplIds: [TEMPLATE_ID],
      success: res => {
        const ok = res[TEMPLATE_ID] === 'accept'
        if (ok) storage.saveSettings({ subscribeGranted: true })
        resolve(res)
      },
      fail: err => resolve(err)
    })
  })
}

module.exports = {
  TEMPLATE_ID,
  calcItemStatus,
  buildList,
  formatRemainText,
  checkReminders,
  getPendingRemind,
  clearPendingRemind,
  requestSubscribe
}
