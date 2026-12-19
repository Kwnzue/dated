/**
 * cloudfunctions/inviteReward —— 邀请奖励发放
 *
 * 被邀请人通过分享链接首次打开小程序时（带 inviter=邀请码），
 * 小程序端 utils/user.js 的 acceptInvite() 会调用本函数：
 *   1. 校验：被邀请人（以 openid 去重）只能被邀请一次；
 *   2. 按邀请码找到邀请人，给邀请人 bones + 50。
 *
 * 部署前需在云数据库创建集合：users（登录时自动登记）、invite_accepted。
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const REWARD = 50

exports.main = async event => {
  const { inviterCode, openid } = event
  if (!inviterCode) return { ok: false, error: '缺少邀请码' }

  const { OPENID } = cloud.getWXContext()
  // 被邀请人 openid 以客户端登录返回的 openid 为准（同一微信）
  const inviteeOpenid = openid || OPENID
  if (!inviteeOpenid) return { ok: false, error: '缺少 openid' }

  // 防重复：invite_accepted 集合以被邀请人 openid 为 _id，重复添加会冲突
  try {
    await db.collection('invite_accepted').add({
      data: { _id: inviteeOpenid, inviterCode, acceptedAt: Date.now() }
    })
  } catch (e) {
    return { ok: false, error: '已接受过邀请' }
  }

  // 找到邀请人
  const res = await db.collection('users').where({ inviteCode: inviterCode }).limit(1).get()
  if (res.data.length === 0) {
    return { ok: false, error: '邀请人不存在' }
  }
  const inviter = res.data[0]

  // 给邀请人发放奖励
  await db.collection('users').doc(inviter._id).update({
    data: { bones: db.command.inc(REWARD) }
  })

  return { ok: true, rewarded: REWARD }
}
