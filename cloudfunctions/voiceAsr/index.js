/**
 * cloudfunctions/voiceAsr —— 语音转文字云函数
 *
 * 实现：小程序端录音(mp3/16kHz) → 上传云存储 → 本函数下载音频 →
 *      调用腾讯云「一句话识别」ASR → 返回识别文本。
 *
 * 部署步骤（详见根目录 README.MD「启用语音录入」）：
 *   1. 注册腾讯云账号并开通「语音识别」服务：
 *      https://console.cloud.tencent.com/asr
 *      （个人开发者也有免费额度：新用户开通即送、每月免费额度）
 *   2. 创建 API 密钥：https://console.cloud.tencent.com/cam/capi
 *   3. 把下面的 SECRET_ID / SECRET_KEY 替换成你的密钥。
 *      ⚠️ 正式项目建议改用云函数环境变量或密钥托管，避免硬编码。
 *   4. 在微信开发者工具中把本目录上传并部署为云函数（选择「云端安装依赖」）。
 *
 * 备选服务（如需更换识别服务商，改本文件即可）：
 *   - 讯飞开放平台「语音听写」：https://www.xfyun.cn/services/voicedictation
 *   - 百度智能云「短语音识别」：https://cloud.baidu.com/product/speech
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// ===== 腾讯云配置（替换成你的密钥）=====
const SECRET_ID = 'YOUR_TENCENT_SECRET_ID'
const SECRET_KEY = 'YOUR_TENCENT_SECRET_KEY'
// 一句话识别可用地域：ap-guangzhou / ap-beijing / ap-shanghai 等
const REGION = 'ap-guangzhou'

const tencentcloud = require('tencentcloud-sdk-nodejs-asr')

exports.main = async event => {
  const { fileID } = event
  if (!fileID) {
    return { ok: false, error: '缺少 fileID' }
  }

  try {
    // 1. 从云存储下载录音
    const dl = await cloud.downloadFile({ fileID })
    const audio = dl.fileContent // Buffer
    if (!audio || audio.length === 0) {
      return { ok: false, error: '录音文件为空' }
    }

    // 2. 调用腾讯云一句话识别（SourceType=1 表示本地 base64 语音）
    const client = new tencentcloud.asr.v20190614.Client({
      credential: { secretId: SECRET_ID, secretKey: SECRET_KEY },
      region: REGION,
      profile: { httpProfile: { endpoint: 'asr.tencentcloudapi.com' } }
    })
    const resp = await client.SentenceRecognition({
      ProjectId: 0,
      SubServiceType: 2,
      EngSerViceType: '16k_zh',
      SourceType: 1,
      VoiceFormat: 'mp3',
      Data: audio.toString('base64'),
      DataLen: audio.length
    })

    return { ok: true, text: (resp && resp.Result) || '' }
  } catch (e) {
    console.error('[voiceAsr] 调用失败：', e)
    return {
      ok: false,
      error: (e && (e.message || e.errMsg)) || 'ASR 调用失败'
    }
  }
}
