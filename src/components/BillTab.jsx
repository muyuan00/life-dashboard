import React, { useState } from 'react'
import { db, todayStr, fmtYuan, fmtDate } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'

const CATEGORIES = [
  { key: 'food', label: '🛒 食材', defaultStore: 'pantry' },
  { key: 'snack', label: '🍫 零食', defaultStore: 'snack' },
  { key: 'meal', label: '🍽️ 餐饮', defaultStore: null },
  { key: 'daily', label: '🧴 日用', defaultStore: null },
  { key: 'other', label: '📦 其他', defaultStore: null },
]

export default function BillTab() {
  const [showAdd, setShowAdd] = useState(false)
  const [date, setDate] = useState(todayStr())
  const [category, setCategory] = useState('food')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [items, setItems] = useState([{ name: '', qty: 1, unit: '个', toStock: false }])
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7))

  const bills = useLiveQuery(
    () => db.bills.where('date').startsWith(monthFilter).toArray(),
    [monthFilter]
  )

  const sorted = (bills || []).slice().sort((a, b) => b.date.localeCompare(a.date))

  const monthTotal = sorted.reduce((s, b) => s + Number(b.amount || 0), 0)
  const byCat = {}
  sorted.forEach((b) => { byCat[b.category] = (byCat[b.category] || 0) + Number(b.amount || 0) })

  const catLabel = (k) => (CATEGORIES.find((c) => c.key === k) || {}).label || k

  const addBill = async () => {
    if (!amount || Number(amount) <= 0) return
    const validItems = items.filter((i) => i.name.trim())
    const catObj = CATEGORIES.find((c) => c.key === category)
    const billId = await db.transaction('rw', db.bills, db.foods, async () => {
      const id = await db.bills.add({
        date,
        category,
        amount: Number(amount),
        note: note || '',
        items: validItems,
        createdAt: new Date(),
      })
      // 联动：勾选了 toStock 的物品自动入库
      for (const it of validItems) {
        if (it.toStock && catObj.defaultStore) {
          // 若已有同名食物，累加数量
          const exist = await db.foods.where('name').equalsIgnoreCase(it.name.trim()).and(f => f.store === catObj.defaultStore).first()
          if (exist) {
            await db.foods.update(exist.id, { qty: exist.qty + Number(it.qty || 0), updatedAt: new Date() })
          } else {
            await db.foods.add({
              name: it.name.trim(),
              store: catObj.defaultStore,
              unit: it.unit || '个',
              qty: Number(it.qty || 0),
              updatedAt: new Date(),
            })
          }
        }
      }
      return id
    })
    // 重置
    setDate(todayStr()); setCategory('food'); setAmount(''); setNote('')
    setItems([{ name: '', qty: 1, unit: '个', toStock: false }])
    setShowAdd(false)
  }

  const delBill = async (id) => {
    if (!confirm('删除该账单？')) return
    await db.bills.delete(id)
  }

  const updateItem = (i, key, val) => {
    setItems((prev) => {
      const next = prev.slice()
      next[i] = { ...next[i], [key]: val }
      return next
    })
  }
  const addItem = () => setItems([...items, { name: '', qty: 1, unit: '个', toStock: false }])
  const delItem = (i) => setItems(items.filter((_, idx) => idx !== i))

  const curCatObj = CATEGORIES.find((c) => c.key === category)

  return (
    <div>
      {/* 月份选择 */}
      <div className="card" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <input type="month" className="input" style={{ width: 'auto' }} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} />
          <button className="btn small" onClick={() => setShowAdd(true)}>+ 记账</button>
        </div>
      </div>

      {/* 月度统计 */}
      <div className="stat-row">
        <div className="stat-box" style={{ flex: 2 }}>
          <div className="stat-num" style={{ color: 'var(--danger)' }}>{fmtYuan(monthTotal)}</div>
          <div className="stat-label">本月支出</div>
        </div>
        <div className="stat-box">
          <div className="stat-num">{sorted.length}</div>
          <div className="stat-label">笔数</div>
        </div>
      </div>

      {/* 分类占比 */}
      {Object.keys(byCat).length > 0 && (
        <div className="card">
          <div className="card-title">📊 分类统计</div>
          {Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14 }}>
              <span>{catLabel(k)}</span>
              <span style={{ color: 'var(--danger)' }}>{fmtYuan(v)}</span>
            </div>
          ))}
        </div>
      )}

      {/* 账单列表 */}
      <div className="card">
        <div className="card-title">📒 账单明细</div>
        {sorted.length === 0 ? (
          <div className="empty"><div className="icon">📒</div><div>暂无账单</div></div>
        ) : (
          sorted.map((b) => (
            <div key={b.id} className="bill-item" onDoubleClick={() => delBill(b.id)}>
              <div>
                <div className="bill-cat">{catLabel(b.category)}</div>
                {b.note && <div className="bill-note">{b.note}</div>}
                {b.items && b.items.length > 0 && (
                  <div className="bill-note">
                    {b.items.map((it) => `${it.name}×${it.qty}${it.toStock ? '✓' : ''}`).join('，')}
                  </div>
                )}
                <div className="bill-note">{fmtDate(b.date)}</div>
              </div>
              <div className="bill-amount">{fmtYuan(b.amount)}</div>
            </div>
          ))
        )}
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>双击可删除账单</div>
      </div>

      {/* 记账弹窗 */}
      {showAdd && (
        <div className="modal-mask" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">新增账单</div>
            <div className="form-row">
              <label className="form-label">日期</label>
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="form-label">分类</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    className={`store-tab ${category === c.key ? 'active' : ''}`}
                    onClick={() => setCategory(c.key)}
                  >{c.label}</button>
                ))}
              </div>
            </div>
            <div className="form-row">
              <label className="form-label">金额（元）</label>
              <input type="number" step="0.01" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
            </div>
            <div className="form-row">
              <label className="form-label">备注</label>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="如：永辉超市" />
            </div>

            {/* 物品明细 */}
            <div className="form-row">
              <label className="form-label">
                买回来的物品 {curCatObj.defaultStore && `（勾"入库"自动加到${curCatObj.defaultStore === 'pantry' ? '冰箱' : '零食柜'}）`}
              </label>
              {items.map((it, i) => (
                <div key={i} className="consume-row">
                  <input
                    className="input"
                    placeholder="物品名"
                    value={it.name}
                    onChange={(e) => updateItem(i, 'name', e.target.value)}
                    style={{ flex: 2 }}
                  />
                  <input
                    type="number" step="0.1"
                    className="input"
                    placeholder="数量"
                    value={it.qty}
                    onChange={(e) => updateItem(i, 'qty', e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <input
                    className="input"
                    placeholder="单位"
                    value={it.unit}
                    onChange={(e) => updateItem(i, 'unit', e.target.value)}
                    style={{ width: 50, flex: '0 0 50px' }}
                  />
                  {curCatObj.defaultStore && (
                    <button
                      className={`check-btn ${it.toStock ? 'done' : ''}`}
                      style={{ width: 32, height: 32, fontSize: 14 }}
                      onClick={() => updateItem(i, 'toStock', !it.toStock)}
                      title="勾选后自动入库"
                    >📦</button>
                  )}
                  <button className="btn ghost small" onClick={() => delItem(i)}>✕</button>
                </div>
              ))}
              <button className="btn ghost small" onClick={addItem}>+ 添加物品</button>
            </div>

            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setShowAdd(false)}>取消</button>
              <button className="btn" onClick={addBill}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
