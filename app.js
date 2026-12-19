// app.js
const remind = require('./utils/remind.js')
const user = require('./utils/user.js')

// 云开发环境 ID（已开通：cloud1-d4g7onoh4092f090c）
// 只要不是占位符 YOUR_ENV_ID，即视为已配置并初始化云开发
const cloudEnv = 'cloud1-d4g7onoh4092f090c'
const CLOUD_CONFIGURED = !!(cloudEnv && cloudEnv !== 'YOUR_ENV_ID')

App({
  onLaunch(options) {
    // 启动时计算一次全局提醒状态（首页 onShow 也会刷新）
    remind.checkReminders()

    // 初始化云开发（仅当已配置真实环境 ID）
    try {
      if (wx.cloud && CLOUD_CONFIGURED) {
        wx.cloud.init({ env: cloudEnv, traceUser: true })
      }
    } catch (e) {
      console.warn('[cloud] init 失败：', e)
    }

    // 微信静默登录成为会员（无需用户授权弹窗；云函数 getOpenId 已配置时拿 openid）
    // 登录完成后处理分享邀请参数（inviter 为邀请人邀请码），确保 openid 就绪
    user.login().then(() => {
      const query = (options && options.query) || {}
      if (query.inviter) {
        user.acceptInvite(query.inviter).then(ok => {
          if (ok) {
            wx.showToast({ title: '已接受邀请', icon: 'none' })
          }
        })
      }
    })
  },
  globalData: {
    // 全局默认提醒提前天数（天），可在设置页修改，单位：天
    defaultRemindDays: 7,
    // 订阅消息模板 ID 占位：申请方式见 README，申请后填入真实 ID 即可
    subscribeTemplateId: 'TEMPLATE_ID_PLEASE_REPLACE',
    // 云开发是否已配置（供登录 / 语音识别 / 邀请奖励等能力判断）
    cloudEnvConfigured: CLOUD_CONFIGURED
  }
})
