// utils/util.js 通用工具

const formatNumber = n => {
  n = n.toString()
  return n[1] ? n : `0${n}`
}

// 日期 -> 'YYYY-MM-DD'
const formatDate = date => {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${year}-${formatNumber(month)}-${formatNumber(day)}`
}

// 'YYYY-MM-DD' 字符串 -> Date（本地零点）
const parseDate = str => {
  if (!str) return null
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str.trim())
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3])
}

// 今天（本地零点）
const today = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

// 剩余天数：正数=还有几天过期，0=今天过期，负数=已过期 N 天
const remainingDays = expiryDateStr => {
  const d = parseDate(expiryDateStr)
  if (!d) return null
  return Math.round((d.getTime() - today().getTime()) / 86400000)
}

// 生成唯一 id
const genId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

// 时间戳 -> 友好日期时间
const formatDateTime = ts => {
  const d = new Date(ts)
  return `${formatDate(d)} ${formatNumber(d.getHours())}:${formatNumber(d.getMinutes())}`
}

// ===== 语音文本解析 =====
// 从语音转写文本中提取日期（支持多种常见写法），返回 'YYYY-MM-DD' 或 null
// 支持示例：
//   "2025年6月30号过期" "保质期到2025-06-30" "六月三十号到期"
//   "6月30日" "2025/6/30" "后天过期" "明天" "今天"
const extractDateFromText = text => {
  if (!text) return null
  const str = String(text).replace(/\s+/g, '')

  // 1. 完整日期：2025年6月30日 / 2025-06-30 / 2025/6/30
  let m = /(20\d{2})[年\-/.](\d{1,2})[月\-/.](\d{1,2})[日号]?/.exec(str)
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3])
    return formatDate(d)
  }

  // 2. 无年份：6月30号（默认今年，若已过则视为明年）
  m = /(\d{1,2})月(\d{1,2})[日号]/.exec(str)
  if (m) {
    let d = new Date(today().getFullYear(), +m[1] - 1, +m[2])
    if (d.getTime() < today().getTime()) {
      d = new Date(d.getFullYear() + 1, +m[1] - 1, +m[2])
    }
    return formatDate(d)
  }

  // 3. 中文月份：六月三十号 / 十月一号
  const cnNum = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
  m = /([一二两三四五六七八九十])月([一二两三四五六七八九十]+)[日号]/.exec(str)
  if (m) {
    const month = cnNum[m[1]]
    let day = 0
    const dayStr = m[2]
    if (dayStr === '十') day = 10
    else if (dayStr.startsWith('十')) day = 10 + cnNum[dayStr[1]]
    else if (dayStr.endsWith('十')) day = cnNum[dayStr[0]] * 10
    else if (dayStr.length === 2) day = cnNum[dayStr[0]] * 10 + cnNum[dayStr[1]]
    else day = cnNum[dayStr]
    if (!day) return null
    let d = new Date(today().getFullYear(), month - 1, day)
    if (d.getTime() < today().getTime()) {
      d = new Date(d.getFullYear() + 1, month - 1, day)
    }
    return formatDate(d)
  }

  // 4. 相对日期：今天 / 明天 / 后天
  if (str.includes('今天')) return formatDate(today())
  if (str.includes('明天')) {
    const d = new Date(today().getTime() + 86400000)
    return formatDate(d)
  }
  if (str.includes('后天')) {
    const d = new Date(today().getTime() + 2 * 86400000)
    return formatDate(d)
  }

  return null
}

// 从语音文本中粗略提取物品名称：去掉日期和常见语气词后取前若干字
const extractNameFromText = text => {
  if (!text) return ''
  let str = String(text).replace(/\s+/g, '')
  // 去掉日期片段
  str = str
    .replace(/(20\d{2})[年\-/.](\d{1,2})[月\-/.](\d{1,2})[日号]?/g, '')
    .replace(/(\d{1,2})月(\d{1,2})[日号]/g, '')
    .replace(/([一二两三四五六七八九十])月([一二两三四五六七八九十]+)[日号]/g, '')
  // 去掉常见前缀/语气词
  str = str.replace(/^(请帮我)?(记录|添加|录入|保存)?(一下|一个|这个)?(叫做|叫|是)?/, '')
  str = str.replace(/^(保质期|过期|到期|有效期|食物|药品)/, '')
  str = str.replace(/(过期|到期|保质期|有效期|还有|剩下|购买|买的).*$/, '')
  return str.slice(0, 20)
}

module.exports = {
  formatDate,
  formatDateTime,
  parseDate,
  today,
  remainingDays,
  genId,
  extractDateFromText,
  extractNameFromText
}
