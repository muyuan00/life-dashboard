import Dexie from 'dexie'

export const db = new Dexie('LifeDashboard')

// 版本 1：初始 schema
db.version(1).stores({
  // 打卡项：id, name, icon, createdAt
  habits: '++id, name, createdAt',
  // 打卡记录：id, habitId, date(YYYY-MM-DD)
  habitLogs: '++id, habitId, date, [habitId+date]',
  // 经期记录：id, startDate, endDate, note
  periods: '++id, startDate',
  // 食物库存：id, name, store(pantry|snack), unit, qty, updatedAt
  foods: '++id, name, store, updatedAt',
  // 食物消耗记录：id, foodId, qty, date, meal, note
  foodConsumes: '++id, foodId, date',
  // 账单：id, date, category, amount, note, items(json)
  bills: '++id, date, category',
})

// === 通用工具 ===
export const todayStr = () => new Date().toISOString().slice(0, 10)

export const fmtYuan = (n) =>
  '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fmtDate = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  return `${dt.getMonth() + 1}月${dt.getDate()}日`
}
