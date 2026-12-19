/**
 * cloudfunctions/remindSender —— 到期提醒订阅消息推送（参考实现，未部署）
 *
 * 说明：
 * 1. 本项目的物品数据默认存放在用户手机本地（wx.setStorageSync），
 *    云函数无法直接读取。若要让本函数真正工作，需要二选一：
 *    a) 将物品数据同步到云数据库（collection: items），本函数读取云数据库；
 *    b) 在云函数中接入自己的后端 / 数据源。
 *    下面的实现按「读取云数据库 items 集合」编写，可作为接入模板。
 *
 * 2. 部署步骤（详见根目录 README.MD）：
 *    - 微信开发者工具中开通云开发，创建环境；
 *    - 将本目录作为云函数上传并部署；
 *    - 配置 config.json 中的定时触发器（每天定时扫描）；
 *    - 把小程序端 utils/remind.js 中的 TEMPLATE_ID 换成真实模板 ID；
 *    - 小程序端 wx.cloud.init() 连接同一云环境。
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 订阅消息模板 ID（与小程序端 utils/remind.js 保持一致）
const TEMPLATE_ID = 'Cip10TeG1YLr8F1cjK5JH0PSYzyb5GR_qMsu9dOsZNM'

// 默认提前提醒天数（与小程序设置页默认值一致）
const DEFAULT_REMIND_DAYS = 7

exports.main = async () => {
  const db = cloud.database()
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  const { data: items } = await db.collection('items').limit(1000).get()
  const sent = []
  const errors = []

  for (const item of items) {
    if (!item.expiryDate || !item._openid) continue

    const expiry = new Date(item.expiryDate)
    expiry.setHours(0, 0, 0, 0)
    const remainDays = Math.round((expiry.getTime() - now.getTime()) / 86400000)
    if (remainDays < 0) continue // 已过期，不再推送

    const remindDays = item.remindDays != null ? item.remindDays : DEFAULT_REMIND_DAYS
    if (remainDays > remindDays) continue // 尚未进入提醒窗口

    // 避免重复推送：记录本次窗口
    const key = `${item.expiryDate}@${remindDays}`
    if (item.remindedKeys && item.remindedKeys.includes(key)) continue

    try {
      await cloud.openapi.subscribeMessage.send({
        touser: item._openid,
        templateId: TEMPLATE_ID,
        page: 'pages/index/index',
        data: {
          thing1: { value: (item.name || '物品').slice(0, 20) },
          date2: { value: item.expiryDate },
          thing3: { value: `还剩${remainDays}天` }
        },
        miniprogramState: 'developer' // 上线后改为 'formal'
      })
      await db.collection('items').doc(item._id).update({
        data: { remindedKeys: (item.remindedKeys || []).concat(key) }
      })
      sent.push(item.name)
    } catch (e) {
      errors.push({ name: item.name, err: e.errMsg || e.message })
    }
  }

  return { sentCount: sent.length, sent, errors }
}
