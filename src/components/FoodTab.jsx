import React, { useState } from 'react'
import { db, todayStr } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'

export default function FoodTab() {
  const [store, setStore] = useState('pantry')
  const [showAdd, setShowAdd] = useState(false)
  const [showConsume, setShowConsume] = useState(null) // food object
  const [newName, setNewName] = useState('')
  const [newUnit, setNewUnit] = useState('个')
  const [newQty, setNewQty] = useState(1)
  const [consumeQty, setConsumeQty] = useState(1)
  const [consumeMeal, setConsumeMeal] = useState('做饭')

  const foods = useLiveQuery(
    () => db.foods.where('store').equals(store).toArray(),
    [store]
  )

  const sorted = (foods || []).slice().sort((a, b) => a.name.localeCompare(b.name))

  const addFood = async () => {
    if (!newName.trim()) return
    await db.foods.add({
      name: newName.trim(),
      store,
      unit: newUnit || '个',
      qty: Number(newQty) || 0,
      updatedAt: new Date(),
    })
    setNewName(''); setNewQty(1); setNewUnit('个')
    setShowAdd(false)
  }

  const doConsume = async () => {
    const food = showConsume
    if (!food) return
    const q = Number(consumeQty) || 0
    if (q <= 0) return
    await db.transaction('rw', db.foods, db.foodConsumes, async () => {
      const fresh = await db.foods.get(food.id)
      if (!fresh) return
      const remain = Math.max(0, fresh.qty - q)
      await db.foods.update(fresh.id, { qty: remain, updatedAt: new Date() })
      await db.foodConsumes.add({
        foodId: fresh.id,
        qty: q,
        date: todayStr(),
        meal: consumeMeal,
        note: '',
        createdAt: new Date(),
      })
    })
    setShowConsume(null)
    setConsumeQty(1)
  }

  const delFood = async (id) => {
    if (!confirm('删除该食物？')) return
    await db.foods.delete(id)
  }

  const totalKinds = sorted.length
  const lowItems = sorted.filter(f => f.qty <= 2)

  return (
    <div>
      {/* 仓库切换 */}
      <div className="store-tabs">
        <button className={`store-tab ${store === 'pantry' ? 'active' : ''}`} onClick={() => setStore('pantry')}>
          🧊 冰箱/食材
        </button>
        <button className={`store-tab ${store === 'snack' ? 'active' : ''}`} onClick={() => setStore('snack')}>
          🍫 零食柜
        </button>
      </div>

      {/* 概览 */}
      <div className="stat-row">
        <div className="stat-box">
          <div className="stat-num">{totalKinds}</div>
          <div className="stat-label">品种数</div>
        </div>
        <div className="stat-box">
          <div className="stat-num" style={{ color: lowItems.length ? 'var(--danger)' : 'var(--success)' }}>
            {lowItems.length}
          </div>
          <div className="stat-label">低库存</div>
        </div>
        <div className="stat-box">
          <div className="stat-num">{sorted.reduce((s, f) => s + f.qty, 0).toFixed(1)}</div>
          <div className="stat-label">总数量</div>
        </div>
      </div>

      {/* 食物列表 */}
      <div className="card">
        <div className="card-title">
          <span>{store === 'pantry' ? '🧊 食材库存' : '🍫 零食库存'}</span>
          <button className="add-fab" onClick={() => setShowAdd(true)}>+</button>
        </div>
        {sorted.length === 0 ? (
          <div className="empty"><div className="icon">🍽️</div><div>暂无库存，点 + 添加</div></div>
        ) : (
          sorted.map((f) => (
            <div key={f.id} className="food-item">
              <div onDoubleClick={() => delFood(f.id)}>
                <div>{f.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  剩 {f.qty} {f.unit}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className={`food-qty ${f.qty <= 2 ? 'low' : ''}`}>{f.qty} {f.unit}</span>
                <button className="btn small" onClick={() => { setShowConsume(f); setConsumeQty(1); setConsumeMeal('做饭') }}>
                  消耗
                </button>
              </div>
            </div>
          ))
        )}
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>双击名称可删除</div>
      </div>

      {/* 添加食物弹窗 */}
      {showAdd && (
        <div className="modal-mask" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">添加{store === 'pantry' ? '食材' : '零食'}</div>
            <div className="form-row">
              <label className="form-label">名称</label>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：鸡蛋、牛奶" />
            </div>
            <div className="form-row">
              <label className="form-label">数量</label>
              <input type="number" step="0.1" className="input" value={newQty} onChange={(e) => setNewQty(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="form-label">单位</label>
              <input className="input" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="个/包/瓶/克" />
            </div>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setShowAdd(false)}>取消</button>
              <button className="btn" onClick={addFood}>添加</button>
            </div>
          </div>
        </div>
      )}

      {/* 消耗弹窗 */}
      {showConsume && (
        <div className="modal-mask" onClick={() => setShowConsume(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">消耗 · {showConsume.name}</div>
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginBottom: 12 }}>
              当前库存：{showConsume.qty} {showConsume.unit}
            </div>
            <div className="form-row">
              <label className="form-label">消耗数量</label>
              <input type="number" step="0.1" className="input" value={consumeQty} onChange={(e) => setConsumeQty(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="form-label">用途</label>
              <select className="select" value={consumeMeal} onChange={(e) => setConsumeMeal(e.target.value)}>
                <option value="做饭">🍳 做饭</option>
                <option value="直接吃">🍽️ 直接吃</option>
                <option value="饮料">🥤 饮料</option>
                <option value="其他">其他</option>
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setShowConsume(null)}>取消</button>
              <button className="btn" onClick={doConsume}>确认消耗</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
