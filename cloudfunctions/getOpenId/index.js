/**
 * cloudfunctions/getOpenId —— 微信静默登录
 * 返回当前用户的 openid，并在云数据库 users 集合中登记该用户（含邀请码）。
 * 小程序端 utils/user.js 的 login() 在云开发可用时调用本函数。
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async event => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { openid: '' }

  const users = db.collection('users')
  const exist = await users.where({ openid: OPENID }).limit(1).get()

  if (exist.data.length === 0) {
    // 新用户：登记（邀请码用客户端生成的，与本地存储保持一致）
    const inviteCode = event.inviteCode || OPENID.slice(-6)
    try {
      await users.add({
        data: {
          openid: OPENID,
          inviteCode,
          bones: 0,
          capacity: 50,
          createdAt: Date.now()
        }
      })
    } catch (e) {
      console.error('[getOpenId] 登记用户失败：', e)
    }
  }

  return { openid: OPENID }
}
