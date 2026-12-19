// pages/detail/detail.js 详情：查看 / 编辑 / 删除 / 单品提醒设置
const storage = require('../../utils/storage.js')
const remind = require('../../utils/remind.js')

Page({
  data: {
    id: '',
    item: null,
    statusText: '',
    statusClass: '',
    tags: [],
    totalPrice: '',
    remindOptions: []
  },

  onLoad(options) {
    this.setData({
      id: options.id || '',
      tags: storage.getTags(),
      remindOptions: [
        { label: '跟随全局默认', value: -1 },
        { label: '提前 1 天', value: 1 },
        { label: '提前 3 天', value: 3 },
        { label: '提前 7 天', value: 7 },
        { label: '提前 15 天', value: 15 },
        { label: '提前 30 天', value: 30 }
      ]
    })
    this.load()
  },

  load() {
    const item = storage.getItem(this.data.id)
    if (!item) {
      wx.showToast({ title: '物品不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 600)
      return
    }
    const settings = storage.getSettings()
    const s = remind.calcItemStatus(item, settings.defaultRemindDays)
    const statusMap = {
      expired: { text: '已过期', cls: 'tag-expired' },
      soon: { text: '即将过期', cls: 'tag-soon' },
      normal: { text: '正常', cls: 'tag-normal' },
      unknown: { text: '未设置日期', cls: 'tag-normal' }
    }
    const status = statusMap[s.status]
    const q = parseFloat(item.quantity)
    const p = parseFloat(item.unitPrice)
    this.setData({
      item: Object.assign({}, item, {
        remindDays: item.remindDays != null ? item.remindDays : -1,
        remainText: remind.formatRemainText(s.remain, s.status)
      }),
      totalPrice: q && p ? (q * p).toFixed(2) : '',
      statusText: status.text,
      statusClass: status.cls
    })
  },

  onNameInput(e) {
    this.setData({ 'item.name': e.detail.value })
  },

  // 标签
  onTagTap(e) {
    this.setData({ 'item.tag': e.currentTarget.dataset.tag })
  },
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
          this.setData({ tags: storage.getTags(), 'item.tag': name })
          wx.showToast({ title: `已添加标签「${name}」`, icon: 'none' })
        } else {
          wx.showToast({ title: '标签已存在或无效', icon: 'none' })
        }
      }
    })
  },

  onDateChange(e) {
    this.setData({ 'item.expiryDate': e.detail.value })
  },

  // 数量 / 单价
  onQuantityInput(e) {
    this.setData({ 'item.quantity': e.detail.value })
    this.calcTotal()
  },
  onUnitPriceInput(e) {
    this.setData({ 'item.unitPrice': e.detail.value })
    this.calcTotal()
  },
  calcTotal() {
    const q = parseFloat(this.data.item.quantity)
    const p = parseFloat(this.data.item.unitPrice)
    this.setData({ totalPrice: q && p ? (q * p).toFixed(2) : '' })
  },

  onNoteInput(e) {
    this.setData({ 'item.note': e.detail.value })
  },
  onRemindChange(e) {
    const idx = Number(e.detail.value)
    const opt = this.data.remindOptions[idx]
    if (opt) this.setData({ 'item.remindDays': opt.value })
  },

  onSave() {
    const item = this.data.item
    if (!item.name.trim()) {
      wx.showToast({ title: '请填写名称', icon: 'none' })
      return
    }
    if (!item.expiryDate) {
      wx.showToast({ title: '请选择过期日期', icon: 'none' })
      return
    }
    storage.updateItem(item.id, {
      name: item.name.trim(),
      tag: item.tag,
      expiryDate: item.expiryDate,
      quantity: (item.quantity || '').trim(),
      unitPrice: (item.unitPrice || '').trim(),
      note: (item.note || '').trim(),
      remindDays: item.remindDays === -1 ? null : item.remindDays,
      remindedKeys: []
    })
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 600)
  },

  onDelete() {
    wx.showModal({
      title: '删除确认',
      content: `确定删除「${this.data.item.name || '该物品'}」吗？`,
      confirmColor: '#e5484d',
      success: res => {
        if (res.confirm) {
          storage.removeItem(this.data.id)
          wx.showToast({ title: '已删除', icon: 'success' })
          setTimeout(() => wx.navigateBack(), 600)
        }
      }
    })
  }
})
