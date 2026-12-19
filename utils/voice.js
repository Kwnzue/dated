// utils/voice.js 语音转文字：录音 + 云函数 ASR（个人主体可用，无需任何插件）
//
// 流程：getRecorderManager 录音(mp3) → 上传到云存储 → 调用云函数 voiceAsr
//      （云函数内用腾讯云「一句话识别」转文字）→ 返回识别文本
//
// 前置条件（步骤详见 README.MD「启用语音录入」）：
//   1. 开发者工具开通「云开发」并创建环境，把环境 ID 填到 app.js 的 cloudEnv；
//   2. 部署 cloudfunctions/voiceAsr 云函数（云端安装依赖）；
//   3. 注册腾讯云，开通「语音识别」服务，把 SecretId/SecretKey 填进云函数。
// 未满足前置条件时 isCloudReady() 返回 false，语音按钮显示「未启用」，
// 不影响拍照 / 手动录入等其它功能。

const ASR_FUNCTION_NAME = 'voiceAsr' // 云函数名

let recorder = null
let recording = false
let autoStopTimer = null
let callbacks = { onStart: null, onStop: null, onError: null }

// 云开发是否已配置（app.js 里根据 cloudEnv 判断）
const isCloudReady = () => {
  let g = null
  try {
    g = getApp() && getApp().globalData
  } catch (e) {
    g = null
  }
  return !!(wx.cloud && wx.cloud.uploadFile && g && g.cloudEnvConfigured)
}

const setup = () => {
  if (recorder) return
  recorder = wx.getRecorderManager()
  recorder.onStart(() => {
    recording = true
    callbacks.onStart && callbacks.onStart()
  })
  recorder.onStop(res => {
    recording = false
    if (autoStopTimer) {
      clearTimeout(autoStopTimer)
      autoStopTimer = null
    }
    callbacks.onStop && callbacks.onStop(res)
  })
  recorder.onError(err => {
    recording = false
    if (autoStopTimer) {
      clearTimeout(autoStopTimer)
      autoStopTimer = null
    }
    callbacks.onError && callbacks.onError(err)
  })
}

// 注册页面回调：{ onStart, onStop(res), onError(err) }
const init = cb => {
  callbacks = Object.assign(callbacks, cb || {})
  setup()
}

const start = () => {
  setup()
  // mp3 / 16kHz 单声道，适配腾讯云一句话识别（最长 60s，这里限 30s）
  recorder.start({
    duration: 30000,
    sampleRate: 16000,
    numberOfChannels: 1,
    encodeBitRate: 48000,
    format: 'mp3'
  })
  autoStopTimer = setTimeout(() => {
    if (recording) recorder.stop()
  }, 32000)
}

const stop = () => {
  if (recorder) recorder.stop()
}

const isRecording = () => recording

// 上传录音并调用云函数识别，返回 Promise<识别文本>
const recognizeFile = tempFilePath => {
  return new Promise((resolve, reject) => {
    const cloudPath = `voice/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.mp3`
    wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath,
      success: up => {
        wx.cloud.callFunction({
          name: ASR_FUNCTION_NAME,
          data: { fileID: up.fileID },
          success: r => {
            const res = r.result || {}
            if (res.ok && res.text) {
              resolve(res.text)
            } else {
              reject(new Error(res.error || '识别结果为空'))
            }
          },
          fail: e => reject(e)
        })
      },
      fail: e => reject(e)
    })
  })
}

module.exports = {
  isCloudReady,
  init,
  start,
  stop,
  isRecording,
  recognizeFile
}
