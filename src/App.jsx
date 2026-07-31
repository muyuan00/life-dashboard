import React, { useState } from 'react'
import HabitTab from './components/HabitTab.jsx'
import PeriodTab from './components/PeriodTab.jsx'
import FoodTab from './components/FoodTab.jsx'
import BillTab from './components/BillTab.jsx'
import BackupTab from './components/BackupTab.jsx'

const TABS = [
  { key: 'habit', label: '打卡', icon: '✅', component: HabitTab },
  { key: 'period', label: '经期', icon: '🌸', component: PeriodTab },
  { key: 'food', label: '食物', icon: '🧊', component: FoodTab },
  { key: 'bill', label: '记账', icon: '📒', component: BillTab },
  { key: 'more', label: '更多', icon: '⚙️', component: BackupTab },
]

const todayCN = () => {
  const d = new Date()
  const w = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
  return `${d.getMonth() + 1}月${d.getDate()}日 · 周${w}`
}

export default function App() {
  const [active, setActive] = useState('habit')
  const ActiveComp = TABS.find((t) => t.key === active).component

  return (
    <div className="app">
      <div className="header">
        <h1>生活工作台</h1>
        <div className="date">{todayCN()}</div>
      </div>
      <div className="content">
        <ActiveComp />
      </div>
      <div className="tabbar">
        {TABS.map((t) => (
          <button key={t.key} className={`tab ${active === t.key ? 'active' : ''}`} onClick={() => setActive(t.key)}>
            <span className="icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
