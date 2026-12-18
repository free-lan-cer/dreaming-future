import { useEffect, useState } from 'react'
import { DreamList, GoalManager, Hero } from './components/Goals.jsx'
import { GoalEditor } from './components/GoalEditor.jsx'
import { RoutinePanel } from './components/Routines.jsx'
import { RoutineEditor } from './components/RoutineEditor.jsx'
import { CalendarBoard } from './components/CalendarBoard.jsx'
import { CalendarEventEditor } from './components/CalendarEventEditor.jsx'
import { DietJournal } from './components/DietJournal.jsx'
import { Icon } from './components/Icon.jsx'
import { useLocalClock } from './hooks/useToday.js'
import { weekday } from './lib/schedule.js'
import { formatDate } from './lib/calendar.js'
import { saveRoutines } from './lib/dashboard.js'
import { removeEvent, saveEvent } from './lib/events.js'
import { orderGoals, saveGoal } from './lib/goals.js'
import { readDashboard, watchDashboard, writeDashboard } from './lib/storage.js'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './index.css'
import './App.css'

function Header({ open }) {
  return (
    <header id="home">
      <a className="brand" href="#home">
        <img src={import.meta.env.BASE_URL + 'dream.svg'} width="40" height="40" alt="" />
        꿈꾸는 어른이
      </a>
      <nav aria-label="주 메뉴">
        <a href="#home" aria-current="page">홈</a>
        <button aria-haspopup="dialog" onClick={() => open('goal')}>나의 목표</button>
        <button aria-haspopup="dialog" onClick={() => open('routines')}>하루 루틴</button>
      </nav>
    </header>
  )
}

export default function App() {
  const { today, minute } = useLocalClock()
  const day = weekday(today)
  const [{ data, error }, setDashboard] = useState(() => readDashboard())
  const [dialog, setDialog] = useState(null)
  useEffect(() => watchDashboard(setDashboard), [])
  const goals = orderGoals(data.goals, today)
  const events = data.events ?? []
  const tracked = goals.find(goal => goal.id === dialog?.id && goal.category === 'diet')
  const nextGoal = goals.find(goal => goal.target >= today)
  const close = () => setDialog(null)
  const editGoal = goal => setDialog({ page: 'editor', goal })
  const addGoal = () => editGoal(null)
  const journal = id => setDialog({ page: 'journal', id })
  function open(page) {
    if (page === 'goal' && !goals.length) return addGoal()
    setDialog({ page })
  }

  function save(next) {
    setDashboard({ data: next, error: writeDashboard(next) })
    close()
  }

  function saveJournal(details) {
    const next = { ...data, goals: data.goals.map(goal => goal.id === tracked.id ? { ...goal, details } : goal) }
    const failure = writeDashboard(next)
    if (!failure) setDashboard({ data: next, error: '' })
    return failure
  }

  return (
    <>
      <Header open={open} />
      <main>
        {error && (
          <div className="notice" role="alert">
            {error} 새로고침하면 저장하지 못한 내용이 사라질 수 있어요.
          </div>
        )}
        <Hero goal={nextGoal} today={today} hasGoals={goals.length > 0}
          onManage={() => open('goal')} onEdit={editGoal} onAdd={addGoal} />
        <section aria-labelledby="today">
          <div className="section-heading">
            <div>
              <h2 id="today">오늘도 한 걸음 <Icon name="sprout" /></h2>
              <p className="muted">
                <time dateTime={today}>{formatDate(today, true)}</time> · 나를 위한 하루
              </p>
            </div>
          </div>
          <div className="panels">
            <RoutinePanel
              day={day} minute={minute}
              routines={data.routines}
              onEdit={selection => setDialog({ page: 'routines', selection })}
            />
            <DreamList goals={goals} today={today} onAdd={addGoal} onEdit={editGoal} />
          </div>
          <CalendarBoard today={today} events={events} goals={goals}
            onAdd={date => setDialog({ page: 'calendar-event', date })}
            onEdit={event => setDialog({ page: 'calendar-event', event, date: event.startDate })}
            onGoal={editGoal} />
        </section>
      </main>
      <footer>✦ 꿈꾸는 어른이 · Every day, a little closer to your dreams.</footer>

      {dialog?.page === 'goal' && (
        <GoalManager goals={goals} today={today} onAdd={addGoal} onEdit={editGoal} onClose={close} />
      )}
      {dialog?.page === 'editor' && (
        <GoalEditor goal={dialog.goal} initialCategory={dialog.category} today={today} onClose={close} onJournal={journal}
          onSave={goal => save({ ...data, goals: saveGoal(data.goals, goal) })}
          onDelete={id => save({ ...data, goals: data.goals.filter(item => item.id !== id) })} />
      )}
      {dialog?.page === 'routines' && (
        <RoutineEditor
          day={day} minute={minute} selection={dialog.selection}
          routines={data.routines}
          onClose={close}
          onSave={routines => save(saveRoutines(data, routines))}
        />
      )}
      {dialog?.page === 'calendar-event' && (
        <CalendarEventEditor event={dialog.event} date={dialog.date} today={today} minute={minute}
          onClose={close}
          onSave={event => save({ ...data, events: saveEvent(events, event) })}
          onDelete={id => save({ ...data, events: removeEvent(events, id) })} />
      )}
      {dialog?.page === 'journal' && tracked && (
        <DietJournal goal={tracked} today={today} onSave={saveJournal} onClose={close} />
      )}
    </>
  )
}
