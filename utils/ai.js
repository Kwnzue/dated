// utils/ai.js AI 识别预留接口
//
// 当前版本为「拍照 + 手动确认」骨架：拍照后不调用 AI，
// 由用户手动填写名称 / 类别 / 过期日期。
//
// ===== 如何接入真实 AI 识别 =====
// 1. 在微信开发者工具中开通「云开发」，创建云环境；
// 2. 将 cloudfunctions/aiRecognize 目录作为云函数上传（或在云函数中调用
//    你选用的视觉大模型 / OCR 服务，如智谱 GLM-4V、通义千问 VL、腾讯云 OCR）；
// 3. 把下方 recognizeExpiry 改为调用 wx.cloud.callFunction({ name: 'aiRecognize' })，
//    返回 { name, category, expiryDate, purchaseAmount } 即可自动回填表单。

// 识别图片中的物品信息。未配置时返回 null。
const recognizeExpiry = imagePath => {
  return new Promise(resolve => {
    // TODO: 接入 AI 后在此调用云函数，并 resolve 识别结果
    console.log('[ai] recognize called with', imagePath, '— AI 未配置，返回 null')
    resolve(null)
  })
}

module.exports = {
  recognizeExpiry
}
