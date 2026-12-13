import { useMemo, useState } from 'react'

const services = [
  { id: 'ac', name: 'AC service', icon: '❄', reason: 'Add only an AC need you already have' },
  { id: 'clean', name: 'Deep clean', icon: '✦', reason: 'Add only a cleaning need you already have' },
  { id: 'plumber', name: 'Plumbing', icon: '💧', reason: 'Add only a plumbing need you already have' },
  { id: 'salon', name: 'Salon at home', icon: '✂', reason: 'Add only a personal-care need you already have' },
  { id: 'pest', name: 'Pest control', icon: '◉', reason: 'Add only a pest-control need you already have' },
]

const categoryLabels = {
  ac: 'AC service',
  cleaning: 'Cleaning',
  plumbing: 'Plumbing',
  salon: 'Salon / personal care',
  pest_control: 'Pest control',
  electrical: 'Electrical',
  appliance: 'Appliance repair',
  other: 'Other',
  unknown: 'Not sure',
}

const clarificationQuestions = {
  specific_need: 'What specific need would you like to keep track of?',
  service_type: 'What kind of service or issue do you mean?',
  timing: 'When would you like to check on this?',
}

export default function HomeCarePlan() {
  const [selected, setSelected] = useState([])
  const [household, setHousehold] = useState('1–2 residents')
  const [completed, setCompleted] = useState([])
  const [date, setDate] = useState('')
  const [needText, setNeedText] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [tasks, setTasks] = useState([])
  const [organizing, setOrganizing] = useState(false)
  const [organizerError, setOrganizerError] = useState('')

  const toggle = (id) => setSelected((current) =>
    current.includes(id) ? current.filter((x) => x !== id) : [...current, id])

  const plan = useMemo(() => selected.map((id) => {
    const service = services.find((item) => item.id === id)
    const chosenDate = date
      ? new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : null
    return { ...service, due: chosenDate }
  }), [selected, date])

  async function organizeNeed() {
    setOrganizerError('')
    setAnalysis(null)
    setOrganizing(true)
    try {
      const response = await fetch('/api/organize-need', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: needText }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'The AI organizer could not process this note.')
      setAnalysis(payload)
    } catch (error) {
      setOrganizerError(error instanceof Error ? error.message : 'The AI organizer could not process this note.')
    } finally {
      setOrganizing(false)
    }
  }

  function addNeedToPlan() {
    if (analysis?.decision !== 'plan_existing_need' || !needText.trim()) return
    setTasks((current) => [...current, {
      id: `${Date.now()}-${current.length}`,
      text: needText.trim(),
      category: analysis.category,
      date: '',
    }])
    setNeedText('')
    setAnalysis(null)
  }

  function updateTask(id, update) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...update } : task))
  }

  return (
    <div className="shell">
      <header className="hero">
        <div>
          <p className="eyebrow">HOME CARE PLAN · PRIVATE TO THIS DEVICE</p>
          <h1>Turn “we should get that done” into one clear next step.</h1>
          <p className="lede">A customer-side planner for the next 90 days. It never books, contacts or changes anything in Urban Company.</p>
        </div>
        <div className="household">
          <label htmlFor="household">Household
            <select id="household" value={household} onChange={(event) => setHousehold(event.target.value)}>
              <option>1–2 residents</option>
              <option>Family with children</option>
              <option>Shared home / flatmates</option>
              <option>Senior residents</option>
            </select>
          </label>
        </div>
      </header>

      <section className="card ai-organizer" aria-labelledby="ai-organizer-title">
        <h2 id="ai-organizer-title">AI organizer for a need you already identified</h2>
        <p className="muted">Describe one existing home or personal-care need. AI can organize it, ask a clarifying question, or choose no action. It will not add services you did not mention.</p>
        <label className="need-label" htmlFor="need-note">Your note
          <textarea
            id="need-note"
            value={needText}
            maxLength={500}
            onChange={(event) => {
              setNeedText(event.target.value)
              setAnalysis(null)
              setOrganizerError('')
            }}
            placeholder="For example: I want to keep track of the AC issue in the bedroom."
          />
        </label>
        <p className="privacy-note">Submitting sends this note to Gemini for classification. Do not include names, addresses, phone numbers, or sensitive details. Connection metadata is temporarily used for rate limiting; notes are not saved after you leave.</p>
        <button className="primary" type="button" onClick={organizeNeed} disabled={organizing || !needText.trim()}>
          {organizing ? 'Organizing…' : 'Ask AI to organize'}
        </button>
        {organizerError && <p className="status-message error" role="alert">{organizerError}</p>}
        {analysis?.decision === 'plan_existing_need' && (
          <div className="organizer-result" role="status">
            <p>This looks like a need you already mentioned. Category: <b>{categoryLabels[analysis.category]}</b>. No schedule or extra service was suggested.</p>
            <button type="button" onClick={addNeedToPlan}>Add my note to the plan</button>
          </div>
        )}
        {analysis?.decision === 'ask_clarifying_question' && (
          <div className="organizer-result" role="status">
            <p>{clarificationQuestions[analysis.clarification] || clarificationQuestions.specific_need}</p>
            <p className="muted">Your note has not been added.</p>
          </div>
        )}
        {analysis?.decision === 'no_action' && (
          <div className="organizer-result" role="status">
            <p>No specific need was added. You can leave the plan empty or write down a need yourself.</p>
          </div>
        )}
        {analysis?.decision === 'safety_notice' && (
          <div className="organizer-result safety-result" role="alert">
            <p>This planner cannot assess immediate hazards. If you think anyone is in immediate danger, move away from the hazard and contact local emergency services or a qualified professional. No task was added.</p>
          </div>
        )}
      </section>

      {tasks.length > 0 && (
        <section className="card plan" aria-label="My notes">
          <div className="plan-title">
            <div><p className="eyebrow">YOUR NOTES</p><h2>Needs you chose to keep</h2></div>
          </div>
          <div className="timeline">
            {tasks.map((task) => (
              <article className="task user-task" key={task.id}>
                <span className="icon" aria-hidden="true">✓</span>
                <div>
                  <strong>{task.text}</strong>
                  <small>Category: {categoryLabels[task.category] || categoryLabels.unknown}</small>
                  <label className="task-date">Optional date you choose
                    <input
                      type="date"
                      value={task.date}
                      onChange={(event) => updateTask(task.id, { date: event.target.value })}
                    />
                  </label>
                </div>
                <button type="button" onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))}>
                  Remove
                </button>
              </article>
            ))}
          </div>
          <p className="disclaimer">Notes are held in this browser session only. No reminders are sent.</p>
        </section>
      )}

      <section className="grid" aria-label="Create home care plan">
        <div className="card">
          <h2>1. What matters in your home?</h2>
          <p className="muted">Choose only things you already know need attention.</p>
          <div className="choices">
            {services.map((service) => {
              const chosen = selected.includes(service.id)
              return (
                <button
                  key={service.id}
                  className={chosen ? 'choice chosen' : 'choice'}
                  aria-pressed={chosen}
                  onClick={() => toggle(service.id)}
                >
                  <span className="icon" aria-hidden="true">{service.icon}</span>
                  <span><strong>{service.name}</strong><small>{service.reason}</small></span>
                  <span className="check" aria-hidden="true">{chosen ? '✓' : '+'}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="card">
          <h2>2. Set timing only if you choose</h2>
          <p className="muted">No timing is suggested. You can leave dates blank.</p>
          <label className="date-label" htmlFor="anchor-date">Optional date for selected items
            <input id="anchor-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <div className="principle">
            <strong>Your choice</strong>
            <span>Nothing is added unless you select it. No maintenance intervals or service recommendations are generated.</span>
          </div>
        </div>
      </section>

      {plan.length > 0 && (
        <section className="card plan" aria-live="polite">
          <div className="plan-title">
            <div><p className="eyebrow">YOUR PLAN</p><h2>Only the items you selected</h2></div>
            <span>{household}</span>
          </div>
          <div className="timeline">
            {plan.map((item) => {
              const done = completed.includes(item.id)
              return (
                <div className={done ? 'task done' : 'task'} key={item.id}>
                  <span className="icon" aria-hidden="true">{item.icon}</span>
                  <div><strong>{item.name}</strong><small>{item.due ? `Date you chose: ${item.due}` : 'No date selected by you'}</small></div>
                  <button
                    aria-pressed={done}
                    onClick={() => setCompleted((current) =>
                      done ? current.filter((id) => id !== item.id) : [...current, item.id])}
                  >
                    {done ? 'Added to my list ✓' : 'Mark handled'}
                  </button>
                </div>
              )
            })}
          </div>
          <p className="disclaimer">This is a private checklist, not maintenance advice or a recommendation to purchase a service.</p>
        </section>
      )}
    </div>
  )
}
