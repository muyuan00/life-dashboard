import React, { useState } from 'react'
import { db } from '../db'

export default function BackupTab() {
  const [msg, setMsg] = useState('')

  const exportData = async () => {
    setMsg('正在导出...')
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: await db.habits.toArray(),
      habitLogs: await db.habitLogs.toArray(),
      periods: await db.periods.toArray(),
      foods: await db.foods.toArray(),
      foodConsumes: await db.foodConsumes.toArray(),
      bills: await db.bills.toArray(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `life-dashboard-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('✅ 导出成功')
    setTimeout(() => setMsg(''), 3000)
  }

  const importData = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!confirm('导入会覆盖现有所有数据，确认继续？')) {
      e.target.value = ''
      return
    }
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      await db.transaction('rw', db.habits, db.habitLogs, db.periods, db.foods, db.foodConsumes, db.bills, async () => {
        await Promise.all([
          db.habits.clear(),
          db.habitLogs.clear(),
          db.periods.clear(),
          db.foods.clear(),
          db.foodConsumes.clear(),
          db.bills.clear(),
        ])
        if (data.habits) await db.habits.bulkAdd(data.habits)
        if (data.habitLogs) await db.habitLogs.bulkAdd(data.habitLogs)
        if (data.periods) await db.periods.bulkAdd(data.periods)
        if (data.foods) await db.foods.bulkAdd(data.foods)
        if (data.foodConsumes) await db.foodConsumes.bulkAdd(data.foodConsumes)
        if (data.bills) await db.bills.bulkAdd(data.bills)
      })
      setMsg('✅ 导入成功')
      setTimeout(() => setMsg(''), 3000)
    } catch (err) {
      setMsg('❌ 导入失败：' + err.message)
    }
    e.target.value = ''
  }

  const clearAll = async () => {
    if (!confirm('确定清空所有数据？此操作不可恢复！')) return
    if (!confirm('再次确认：所有打卡、经期、库存、账单都将被删除！')) return
    await Promise.all([
      db.habits.clear(),
      db.habitLogs.clear(),
      db.periods.clear(),
      db.foods.clear(),
      db.foodConsumes.clear(),
      db.bills.clear(),
    ])
    setMsg('已清空')
    setTimeout(() => setMsg(''), 3000)
  }

  return (
    <div>
      <div className="card">
        <div className="card-title">💾 数据备份</div>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          所有数据存储在本机浏览器中，不会上传到任何服务器。
          建议定期导出备份文件，换手机或清理浏览器数据时可导入恢复。
        </p>
        <button className="btn btn-full" onClick={exportData}>📥 导出备份</button>
        <div style={{ height: 12 }}></div>
        <label className="btn outline btn-full" style={{ display: 'block', textAlign: 'center' }}>
          📤 导入恢复
          <input type="file" accept="application/json" style={{ display: 'none' }} onChange={importData} />
        </label>
        {msg && <div style={{ textAlign: 'center', marginTop: 12, color: 'var(--primary)', fontSize: 14 }}>{msg}</div>}
      </div>

      <div className="card">
        <div className="card-title">⚠️ 危险区域</div>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>
          清空所有数据，无法恢复。请先导出备份。
        </p>
        <button className="btn danger btn-full" onClick={clearAll}>🗑️ 清空所有数据</button>
      </div>

      <div className="card">
        <div className="card-title">ℹ️ 使用说明</div>
        <ul style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.8, paddingLeft: 20 }}>
          <li><b>打卡</b>：自定义打卡项，每日点击勾选完成</li>
          <li><b>经期</b>：记录开始/结束日期，自动预测下次</li>
          <li><b>食物</b>：分冰箱/零食两仓，点"消耗"自动扣减库存</li>
          <li><b>记账</b>：购物时录入物品并勾"📦"可自动入库到对应仓库</li>
          <li><b>桌面安装</b>：浏览器菜单 → "添加到主屏幕"，即可像App一样使用</li>
        </ul>
      </div>
    </div>
  )
}
