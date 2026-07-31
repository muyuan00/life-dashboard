import React, { useState } from 'react'
import { db, fmtDate } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'

export default function PeriodTab() {
  const periods = useLiveQuery(() => db.periods.toArray(), [])
  const [showAdd, setShowAdd] = useState(false)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [note, setNote] = useState('')

  const sorted = (periods || []).slice().sort((a, b) => b.startDate.localeCompare(a.startDate))

  // 预测
  const predict = () => {
    if (!sorted.length) return null
    const last = sorted[0]
    const lastStart = new Date(last.startDate)
    // 平均周期（按 startDate 间隔）
    let avgCycle = 28
    if (sorted.length >= 2) {
      const cycles = []
      for (let i = 0; i < sorted.length - 1; i++) {
        const diff = (new Date(sorted[i].startDate) - new Date(sorted[i + 1].startDate)) / 86400000
        if (diff > 0 && diff < 60) cycles.push(diff)
      }
      if (cycles.length) avgCycle = Math.round(cycles.reduce((a, b) => a + b, 0) / cycles.length)
    }
    const next = new Date(lastStart)
    next.setDate(next.getDate() + avgCycle)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days = Math.round((next - today) / 86400000)
    return { nextDate: next, days, avgCycle }
  }

  const p = predict()
  const today = new Date().toISOString().slice(0, 10)
  const inPeriod = sorted.length && sorted[0].endDate && sorted[0].endDate >= today && sorted[0].startDate <= today
  const ongoing = sorted.length && !sorted[0].endDate

  const addPeriod = async () => {
    if (!startDate) return
    await db.periods.add({
      startDate,
      endDate: endDate || null,
      note: note || '',
      createdAt: new Date(),
    })
    setStartDate(''); setEndDate(''); setNote('')
    setShowAdd(false)
  }

  const endPeriod = async (id) => {
    const d = today
    await db.periods.update(id, { endDate: d })
  }

  const delPeriod = async (id) => {
    if (!confirm('删除该经期记录？')) return
    await db.periods.delete(id)
  }

  const avgLen = () => {
    const lens = sorted.filter(p => p.endDate).map(p =>
      Math.round((new Date(p.endDate) - new Date(p.startDate)) / 86400000) + 1
    )
    if (!lens.length) return null
    return Math.round(lens.reduce((a, b) => a + b, 0) / lens.length)
  }

  return (
    <div>
      {/* 状态卡片 */}
      <div className="card period-card">
        {ongoing ? (
          <>
            <div style={{ fontSize: 40 }}>🌷</div>
            <div className="period-big">经期中</div>
            <div className="period-status">{fmtDate(sorted[0].startDate)} 开始</div>
            <button className="btn small" style={{ marginTop: 12 }} onClick={() => endPeriod(sorted[0].id)}>
              标记结束
            </button>
          </>
        ) : p ? (
          <>
            <div style={{ fontSize: 40 }}>🌸</div>
            <div className="period-big">{p.days > 0 ? `还有 ${p.days} 天` : '已到/超期'}</div>
            <div className="period-status">
              预计 {fmtDate(p.nextDate)} · 周期 {p.avgCycle}天
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 40 }}>🌼</div>
            <div className="period-status">尚无记录，开始记录吧</div>
          </>
        )}
        <button className="btn outline small" style={{ marginTop: 12 }} onClick={() => setShowAdd(true)}>
          + 记录经期
        </button>
      </div>

      {/* 统计 */}
      {sorted.length > 0 && (
        <div className="stat-row">
          <div className="stat-box">
            <div className="stat-num">{sorted.length}</div>
            <div className="stat-label">已记录次数</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">{p ? p.avgCycle : '-'}</div>
            <div className="stat-label">平均周期(天)</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">{avgLen() || '-'}</div>
            <div className="stat-label">平均经期(天)</div>
          </div>
        </div>
      )}

      {/* 历史记录 */}
      <div className="card">
        <div className="card-title">📜 历史记录</div>
        {sorted.length === 0 ? (
          <div className="empty"><div className="icon">📜</div><div>暂无记录</div></div>
        ) : (
          sorted.map((p) => {
            const len = p.endDate ? Math.round((new Date(p.endDate) - new Date(p.startDate)) / 86400000) + 1 : null
            return (
              <div key={p.id} className="period-list-item" onDoubleClick={() => delPeriod(p.id)}>
                <div>
                  <div>{fmtDate(p.startDate)}{p.endDate ? ` ~ ${fmtDate(p.endDate)}` : ' 至今'}</div>
                  {len && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{len}天</div>}
                  {p.note && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.note}</div>}
                </div>
                <button className="btn ghost small" onClick={() => delPeriod(p.id)}>删除</button>
              </div>
            )
          })
        )}
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>双击记录可删除</div>
      </div>

      {/* 添加弹窗 */}
      {showAdd && (
        <div className="modal-mask" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">记录经期</div>
            <div className="form-row">
              <label className="form-label">开始日期</label>
              <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="form-label">结束日期（可不填，之后点"标记结束"）</label>
              <input type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="form-label">备注（症状/经量等）</label>
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="如：量正常、轻微痛经" />
            </div>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setShowAdd(false)}>取消</button>
              <button className="btn" onClick={addPeriod}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
