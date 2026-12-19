// pages/add/add.js 添加物品：拍照 + 语音 + 自定义标签 + 数量/单价 + 表单
const storage = require('../../utils/storage.js')
const util = require('../../utils/util.js')
const ai = require('../../utils/ai.js')
const remind = require('../../utils/remind.js')
const user = require('../../utils/user.js')
const voice = require('../../utils/voice.js')

Page({
  data: {
    image: '',
    name: '',
    tag: '食品',
    tags: [],
    expiryDate: '',
    quantity: '',
    unitPrice: '',
    totalPrice: '',
    note: '',
    isRecording: false,
    recognizing: false,
    voiceAvailable: false,
    quickDates: []
  },

  onLoad() {
    const base = util.today()
    // 快捷日期：7 / 30 / 90 / 365 天后 + 自定义天数
    this.setData({
      tags: storage.getTags(),
      quickDates: [7, 30, 90, 365].map(days => {
        const d = new Date(base.getTime() + days * 86400000)
        return { label: `${days} 天后`, date: util.formatDate(d) }
      }),
      voiceAvailable: voice.isCloudReady()
    })
    voice.init({
      onStart: () => this.setData({ isRecording: true }),
      onStop: res => this.handleVoiceStop(res),
      onError: err => {
        this.setData({ isRecording: false })
        wx.showToast({ title: '录音失败', icon: 'none' })
        console.error('[voice]', err)
      }
    })
  },

  onUnload() {
    if (voice.isRecording()) voice.stop()
  },

  // ===== 拍照 / 相册 =====
  onChooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success: res => {
        const tempPath = res.tempFiles[0].tempFilePath
        wx.saveFile({
          tempFilePath: tempPath,
          success: save => this.setData({ image: save.savedFilePath }),
          fail: () => this.setData({ image: tempPath })
        })
        this.runAI(tempPath)
      }
    })
  },

  // AI 识别（预留接口）
  runAI(path) {
    this.setData({ recognizing: true })
    ai.recognizeExpiry(path).then(result => {
      this.setData({ recognizing: false })
      if (result && result.expiryDate) {
        this.setData({
          name: result.name || this.data.name,
          tag: result.category === 'medicine' ? '药品' : result.category || this.data.tag,
          expiryDate: result.expiryDate || this.data.expiryDate
        })
        wx.showToast({ title: 'AI 识别完成', icon: 'success' })
      } else {
        wx.showToast({ title: '未接入 AI，请手动填写', icon: 'none' })
      }
    })
  },

  // ===== 语音录入 =====
  onVoiceTap() {
    if (!this.data.voiceAvailable) {
      wx.showModal({
        title: '语音功能未启用',
        content: '语音识别需要开通云开发并部署 voiceAsr 云函数（个人主体可用，无需插件）。\n\n启用步骤见 README；当前可先用拍照或手动方式录入。',
        showCancel: false
      })
      return
    }
    if (voice.isRecording()) voice.stop()
    else voice.start()
  },

  handleVoiceStop(res) {
    if (!res || !res.tempFilePath) {
      wx.showToast({ title: '未录到声音，请重试', icon: 'none' })
      return
    }
    this.setData({ isRecording: false, recognizing: true })
    wx.showLoading({ title: '识别中…', mask: true })
    voice
      .recognizeFile(res.tempFilePath)
      .then(text => {
        wx.hideLoading()
        this.setData({ recognizing: false })
        this.handleVoiceText(text)
      })
      .catch(err => {
        wx.hideLoading()
        this.setData({ recognizing: false })
        console.error('[voice] 识别失败：', err)
        wx.showModal({
          title: '识别失败',
          content: '请检查云开发与 voiceAsr 云函数是否已按 README 配置，然后重试。',
          showCancel: false
        })
      })
  },

  handleVoiceText(text) {
    const date = util.extractDateFromText(text)
    const name = util.extractNameFromText(text)
    const patch = {}
    if (date) patch.expiryDate = date
    if (name) patch.name = name
    this.setData(patch)
    const tips = []
    if (date) tips.push(`已识别日期 ${date}`)
    if (name) tips.push(`已识别名称「${name}」`)
    tips.push('请核对后保存')
    wx.showModal({
      title: '语音识别结果',
      content: `原文：${text}\n${tips.join('\n')}`,
      showCancel: false
    })
  },

  // ===== 标签 =====
  onTagTap(e) {
    this.setData({ tag: e.currentTarget.dataset.tag })
  },

  // 新增自定义标签
  onAddTag() {
    wx.showModal({
      title: '新增标签',
      editable: true,
      placeholderText: '如：化妆品、保健品',
      success: res => {
        if (!res.confirm || !res.content) return
        const name = res.content.trim()
        if (!name) return
        if (storage.addTag(name)) {
          this.setData({ tags: storage.getTags(), tag: name })
          wx.showToast({ title: `已添加标签「${name}」`, icon: 'none' })
        } else {
          wx.showToast({ title: '标签已存在或无效', icon: 'none' })
        }
      }
    })
  },

  // ===== 日期 =====
  onDateChange(e) {
    this.setData({ expiryDate: e.detail.value })
  },
  onQuickDateTap(e) {
    this.setData({ expiryDate: e.currentTarget.dataset.date })
  },
  // 自定义天数：输入 N 天后
  onCustomDaysTap() {
    wx.showModal({
      title: '自定义天数',
      editable: true,
      placeholderText: '输入多少天后过期（1-3650）',
      success: res => {
        if (!res.confirm || !res.content) return
        const days = parseInt(res.content, 10)
        if (!days || days < 1 || days > 3650) {
          wx.showToast({ title: '请输入 1-3650 之间的天数', icon: 'none' })
          return
        }
        const d = new Date(util.today().getTime() + days * 86400000)
        this.setData({ expiryDate: util.formatDate(d) })
      }
    })
  },

  // ===== 数量 / 单价 =====
  onQuantityInput(e) {
    const quantity = e.detail.value
    this.setData({ quantity })
    this.calcTotal()
  },
  onUnitPriceInput(e) {
    const unitPrice = e.detail.value
    this.setData({ unitPrice })
    this.calcTotal()
  },
  calcTotal() {
    const q = parseFloat(this.data.quantity)
    const p = parseFloat(this.data.unitPrice)
    this.setData({ totalPrice: q && p ? (q * p).toFixed(2) : '' })
  },

  onNoteInput(e) {
    this.setData({ note: e.detail.value })
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value })
  },

  onSave() {
    const { name, tag, expiryDate, quantity, unitPrice, note, image } = this.data
    if (!name.trim()) {
      wx.showToast({ title: '请填写名称', icon: 'none' })
      return
    }
    if (!expiryDate) {
      wx.showToast({ title: '请选择过期日期', icon: 'none' })
      return
    }
    // 容量检查：普通会员 50 个，超出需扩容
    if (!user.canAddItem()) {
      wx.showModal({
        title: '容量已满',
        content: `当前容量 ${user.getCapacity()} 个。扩容 +30 个仅需 10 狗粮，邀请好友可赚狗粮。`,
        confirmText: '去扩容',
        success: res => {
          if (res.confirm) wx.navigateTo({ url: '/pages/mine/mine' })
        }
      })
      return
    }
    storage.addItem({
      name: name.trim(),
      tag,
      expiryDate,
      quantity: quantity.trim(),
      unitPrice: unitPrice.trim(),
      note: note.trim(),
      image
    })
    remind.requestSubscribe().then(() => {})
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 600)
  }
})
