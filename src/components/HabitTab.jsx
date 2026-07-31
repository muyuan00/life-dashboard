import React, { useState } from 'react'
import { db, todayStr } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'

const EMOJI_LIST = ['🪥', '🚿', '🧴', '💧', '🏃', '📖', '💊', '😴', '🥗', '🧹', '📝', '🎯']

export default function HabitTab() {
  const habits = useLiveQuery(() => db.habits.toArray(), [])
  const today = todayStr()
  const todayLogs = useLiveQuery(
    () => db.habitLogs.where('date').equals(today).toArray(),
    [today]
  )

  // 30天热力图数据
  const heatData = useLiveQuery(async () => {
    const since = new Date()
    since.setDate(since.getDate() - 29)
    const sinceStr = since.toISOString().slice(0, 10)
    const logs = await db.habitLogs.where('date').aboveOrEqual(sinceStr).toArray()
    const map = {}
    logs.forEach((l) => {
      map[l.date] = (map[l.date] || 0) + 1
    })
    return map
  }, [])

  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  const [newIcon, setNewIcon] = useState('🪥')

  const doneIds = new Set((todayLogs || []).map((l) => l.habitId))

  const toggle = async (habitId) => {
    if (doneIds.has(habitId)) {
      await db.habitLogs.where('[habitId+date]').equals([habitId, today]).delete()
    } else {
      await db.habitLogs.add({ habitId, date: today, createdAt: new Date() })
    }
  }

  const addHabit = async () => {
    if (!newName.trim()) return
    await db.habits.add({ name: newName.trim(), icon: newIcon, createdAt: new Date() })
    setNewName('')
    setNewIcon('🪥')
    setShowAdd(false)
  }

  const delHabit = async (id) => {
    if (!confirm('删除该打卡项及其记录？')) return
    await db.transaction('rw', db.habits, db.habitLogs, async () => {
      await db.habits.delete(id)
      await db.habitLogs.where('habitId').equals(id).delete()
    })
  }

  // 计算连续天数
  const streakOf = (habitId) => {
    let streak = 0
    let d = new Date()
    while (true) {
      const ds = d.toISOString().slice(0, 10)
      const has = (todayLogs || []).some((l) => l.habitId === habitId && l.date === ds) ||
        (heatData && heatData[ds])
      // 简化：只看今天
      if (ds === today) {
        if (doneIds.has(habitId)) streak++
        break
      }
      break
    }
    return streak
  }

  const doneCount = doneIds.size
  const total = (habits || []).length

  return (
    <div>
      {/* 今日概览 */}
      <div className="stat-row">
        <div className="stat-box">
          <div className="stat-num">{doneCount}/{total}</div>
          <div className="stat-label">今日完成</div>
        </div>
        <div className="stat-box">
          <div className="stat-num">{total === 0 ? 0 : Math.round((doneCount / total) * 100)}%</div>
          <div className="stat-label">完成率</div>
        </div>
      </div>

      {/* 打卡列表 */}
      <div className="card">
        <div className="card-title">
          <span>📋 今日打卡</span>
          <button className="add-fab" onClick={() => setShowAdd(true)}>+</button>
        </div>

        {(habits || []).length === 0 ? (
          <div className="empty">
            <div className="icon">📋</div>
            <div>点击右上 + 添加打卡项</div>
          </div>
        ) : (
          (habits || []).map((h) => (
            <div key={h.id} className="habit-item">
              <div className="habit-name" onDoubleClick={() => delHabit(h.id)}>
                <span className="habit-icon">{h.icon}</span>
                <span>{h.name}</span>
              </div>
              <button
                className={`check-btn ${doneIds.has(h.id) ? 'done' : ''}`}
                onClick={() => toggle(h.id)}
              >
                {doneIds.has(h.id) ? '✓' : ''}
              </button>
            </div>
          ))
        )}
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
          双击名称可删除
        </div>
      </div>

      {/* 30天热力图 */}
      <div className="card">
        <div className="card-title">🔥 近30天打卡密度</div>
        <div className="heatmap">
          {Array.from({ length: 30 }).map((_, i) => {
            const d = new Date()
            d.setDate(d.getDate() - (29 - i))
            const ds = d.toISOString().slice(0, 10)
            const cnt = (heatData && heatData[ds]) || 0
            const level = cnt === 0 ? '' : cnt <= 1 ? 'l1' : cnt <= 3 ? 'l2' : 'l3'
            return <div key={i} className={`heat-cell ${level}`} title={`${ds}: ${cnt}项`}></div>
          })}
        </div>
      </div>

      {/* 添加弹窗 */}
      {showAdd && (
        <div className="modal-mask" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">添加打卡项</div>
            <div className="form-row">
              <label className="form-label">名称</label>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：刷牙、跑步" />
            </div>
            <div className="form-row">
              <label className="form-label">图标</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EMOJI_LIST.map((e) => (
                  <button
                    key={e}
                    className="check-btn"
                    style={newIcon === e ? { background: 'var(--primary)', borderColor: 'var(--primary)', color: '#fff' } : {}}
                    onClick={() => setNewIcon(e)}
                  >{e}</button>
                ))}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setShowAdd(false)}>取消</button>
              <button className="btn" onClick={addHabit}>添加</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
