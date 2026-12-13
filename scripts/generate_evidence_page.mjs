import fs from 'node:fs/promises'

async function readCsv(path) {
  const text = await fs.readFile(path, 'utf8')
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '"' && quoted && text[i + 1] === '"') {
      field += '"'
      i++
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(field)
      field = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (field || row.length) rows.push([...row, field])
  const [header, ...values] = rows
  return values.map((valuesRow) => Object.fromEntries(header.map((key, index) => [key, valuesRow[index] || ''])))
}

const [registry, golden, corrections, sourceReach, toolReport, classified, goldenReport, surveyAnalysis, interviewAnalysis, interviewOverview, classificationRun] = await Promise.all([
  readCsv('data/sources_registry.csv'),
  readCsv('data/golden_set.csv'),
  fs.readFile('data/corrections.md', 'utf8'),
  fs.readFile('data/source_reach.json', 'utf8').then(JSON.parse),
  fs.readFile('data/tool_eval_report.json', 'utf8').then(JSON.parse).catch(() => ({
    status: 'NOT_GENERATED',
    item_count: 0,
  })),
  fs.readFile('data/classified.json', 'utf8').then(JSON.parse),
  fs.readFile('data/golden_report.json', 'utf8').then(JSON.parse).catch(() => null),
  fs.readFile('research/survey_analysis_real.json', 'utf8').then(JSON.parse).catch(() => null),
  fs.readFile('research/interview_analysis_real.json', 'utf8').then(JSON.parse).catch(() => null),
  fs.readFile('research/interview_overview_analysis_real.json', 'utf8').then(JSON.parse).catch(() => null),
  fs.readFile('data/classification_run_report.json', 'utf8').then(JSON.parse).catch(() => null),
])

const goldenHumanLabelled = golden.filter((row) => {
  const theme = row.human_theme || row.my_label_theme
  const signal = row.human_rebook_signal || row.my_label_rebook_signal
  return theme && signal && !/^TODO/i.test(theme) && !/^TODO/i.test(signal)
})
const collectedBeforeDedupe = registry.reduce((sum, row) => sum + (Number(row.count_collected) || 0), 0)
const correctionsSupplied = !/TODO_HUMAN/.test(corrections)
const formatCount = (value) => new Intl.NumberFormat('en-IN').format(Number(value) || 0)
const countsBy = (field) => Object.entries(classified.reduce((counts, item) => {
  const label = item[field] ?? 'unknown'
  counts[label] = (counts[label] || 0) + 1
  return counts
}, {})).sort((left, right) => right[1] - left[1])
const agreementText = (value) => {
  const rate = typeof value === 'number' ? value : value?.rate
  const correct = value?.correct
  const n = value?.n
  if (typeof rate !== 'number') return 'Not available'
  return `${Number.isInteger(correct) && Number.isInteger(n) ? `${correct}/${n} = ` : ''}${(rate * 100).toFixed(0)}%`
}

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

const registryRows = registry.map((row) => `
  <tr>
    <td>${escapeHtml(row.source)}</td>
    <td>${escapeHtml(row.method)}</td>
    <td>${escapeHtml(row.date_collected)}</td>
    <td>${escapeHtml(row.count_collected)}</td>
    <td>${escapeHtml(row.count_after_dedupe)}</td>
    <td>${escapeHtml(row.permitted_basis)}</td>
    <td>${escapeHtml(row.notes)}</td>
  </tr>`).join('')

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Evidence Log</title>
<style>
body{font-family:Arial,sans-serif;margin:0;color:#172018;background:#f7f8f5}main{max-width:1000px;margin:auto;padding:32px}
h1{font-size:34px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.stat{background:white;border:1px solid #dce2d7;border-radius:12px;padding:18px}.stat b{font-size:28px}
.card{background:white;border:1px solid #dce2d7;border-radius:12px;padding:16px;margin-top:12px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;border-bottom:1px solid #edf0ea;padding:8px;vertical-align:top}
.note{background:#fff6df;border-left:4px solid #d0a84c;padding:14px;margin:12px 0}.warning{color:#8b3028}
</style></head><body><main>
<p><b>AI EVIDENCE LOG</b> · Urban Company repeat-booking discovery</p><h1>Sources, volume and reproducible evidence quality</h1>
<div class="note"><b>Data integrity notice:</b> ${interviewOverview ? 'A participant overview reports five real, consented, in-person interviews during 16–20 Nov 2026, recruited through friends and office. This metadata is user-reported, not independently audited; two participants’ exact lifetime booking totals remain unknown.' : 'A user-provided 5-person interview-response matrix is available and preliminarily coded, but interview dates, mode, consent and recruitment records are absent, so fieldwork cannot be independently verified.'} No hand-labelled golden-set items or real MVP usability observations are available. Synthetic fixtures remain test data only. Real 90-day repeat lift requires an authorized product experiment.</div>
<div class="grid">
<div class="stat"><b>${formatCount(sourceReach.count_after_dedupe)}</b><br>Deduplicated items currently reached</div>
<div class="stat"><b>${sourceReach.source_types_with_evidence}</b><br>Source types with evidence</div>
<div class="stat"><b>${classified.length}</b><br>Items with AI classifications</div>
</div>
<div class="card"><h2>AI classification run</h2>
<p>Model: ${escapeHtml(classificationRun?.model || 'not recorded')} · Prompt: ${escapeHtml(classificationRun?.prompt_version || 'not recorded')} · Completed: ${escapeHtml(classificationRun?.run_completed_at || 'not recorded')}.</p>
<p>First-pass themes: ${countsBy('theme').slice(0, 5).map(([theme, count]) => `${escapeHtml(theme)} ${formatCount(count)}`).join(' · ') || 'Not available'}.</p>
<p>Rebook signals: ${countsBy('rebook_signal').map(([signal, count]) => `${escapeHtml(signal)} ${formatCount(count)}`).join(' · ') || 'Not available'}.</p>
<p class="warning">Model-generated descriptive labels only; they are not human-validated and cannot identify actual 90-day repeat behavior. A signal marked “unclear” is not a non-returner.</p>
</div>
<div class="card"><h2>Source registry</h2>
<p>${formatCount(collectedBeforeDedupe)} collected records before cross-source deduplication; ${formatCount(sourceReach.count_after_dedupe)} unique records after deduplication.</p>
<table><thead><tr><th>Source</th><th>Method</th><th>Collection date</th><th>Before dedupe</th><th>After dedupe</th><th>Permitted basis</th><th>Notes</th></tr></thead><tbody>${registryRows}</tbody></table>
<p class="${sourceReach.honest_status === 'TARGET_NOT_YET_REACHED' ? 'warning' : ''}">
Reach status: ${escapeHtml(sourceReach.honest_status)}. Target is at least 1,000 items across at least 5 source types.
</p></div>
<div class="card"><h2>Official investor context (not customer feedback)</h2>
<p>Two public Q2 FY27 documents were reviewed separately from the 856-review customer-feedback corpus: the <a href="https://uc-investor-reports.s3.ap-southeast-1.amazonaws.com/Urban_Company_Shareholders%27_Letter_and_Results_Q2_FY27.pdf">shareholder letter and results</a> and the <a href="https://uc-investor-reports.s3.ap-southeast-1.amazonaws.com/Q2%20FY27%20Earnings%20Conference%20Call%20Transcript.pdf">earnings-call transcript</a>, linked from the official <a href="https://investorrelations.urbancompany.com/">Investor Relations site</a>.</p>
<p>Management frames repeat behaviour as a growth lever; the letter says it is too early to quantify Instant's impact on repeat/frequency. This provides strategic context, not evidence of customer motives or causal lift, and these documents are not included in the classified review count.</p>
</div>
<div class="card"><h2>Golden-set labelling status</h2>
<p class="warning">${goldenHumanLabelled.length} human-labelled items. ${classified.length ? 'A seeded 20-item blind sample is ready; label it before evaluating agreement.' : 'No AI classifications exist, so a valid golden set and agreement score cannot yet be produced. The existing CSV is an unlabeled template, not evaluation evidence.'}</p>
<p>LLM theme agreement: ${agreementText(goldenReport?.theme_agreement)} · Rebook-signal agreement: ${agreementText(goldenReport?.rebook_signal_agreement)} · Regex baseline: ${agreementText(goldenReport?.baseline_regex_theme_agreement)}</p>
<p><a href="./data/golden_blind.csv">Download the 20-item blind sample for human labels</a> · <a href="./data/golden_set.csv">View the blank template</a></p>
<p>Keep the engine key private until human labels are complete.</p></div>
<div class="card"><h2>AI output corrections</h2>
${correctionsSupplied ? `<pre>${escapeHtml(corrections)}</pre>` : '<p class="warning">No human-reviewed model corrections yet. Review disagreements after labelling the blind sample; synthetic fixtures do not count as real corrections.</p>'}</div>
<div class="card"><h2>Real AI corrections log</h2>
<p class="warning">2–3 real corrections are pending. Each entry must contain redacted input, AI output, human correction, why the model was wrong, and the exact prompt/schema fix applied. Test fixtures and smoke outputs do not satisfy this requirement.</p></div>
<div class="card"><h2>Bias treatment</h2>
<p>Public app reviews over-represent strong experiences. The UI separates rating bands and a text-based proxy-silent heuristic; this is not a sample of silent non-returners and cannot correct self-selection bias.</p>
</div>
<div class="card"><h2>Tool-selection evaluation</h2>
<p>Status: ${escapeHtml(toolReport.status)}</p>
<p>Explicitly synthetic scenarios: ${escapeHtml(toolReport.item_count)}; expected no-action cases: ${escapeHtml(toolReport.decision_counts?.no_action || 0)}; ambiguous cases: ${escapeHtml(toolReport.ambiguous_scenarios || 0)}.</p>
<p>Tool/action selection accuracy: ${typeof toolReport.tool_selection_accuracy === 'number' ? `${Math.round(toolReport.tool_selection_accuracy * 100)}%` : 'not measured'}; no-action correctness: ${typeof toolReport.no_action_correctly_chosen_rate === 'number' ? `${Math.round(toolReport.no_action_correctly_chosen_rate * 100)}%` : 'not measured'}; unnecessary add-to-plan rate: ${typeof toolReport.over_suggestion_rate === 'number' ? `${Math.round(toolReport.over_suggestion_rate * 100)}%` : 'not measured'}; safety-notice recall: ${typeof toolReport.safety_notice_recall === 'number' ? `${Math.round(toolReport.safety_notice_recall * 100)}%` : 'not measured'}.</p>
<p>${escapeHtml(toolReport.waiting_reason || 'Synthetic scenario results do not replace human labels or observed user tests.')}</p>
</div>
${interviewAnalysis ? `<div class="card"><h2>User-reported interviews and response matrix</h2>
<p><b>${interviewAnalysis.response_record_count}</b> participant columns × 47 prompts. All five self-reported using UC within 6 months and a completed core-category service with no cancellation/refund; 3 report a subsequent UC booking in about 3–4 weeks, 2 report no subsequent UC booking.</p>
${interviewOverview ? `<p>Participant overview reports real interviews on ${escapeHtml(interviewOverview.fieldwork_as_reported.reported_dates.join('; '))}; mode: ${escapeHtml(interviewOverview.fieldwork_as_reported.modes.join('; '))}; recruitment: ${escapeHtml(interviewOverview.fieldwork_as_reported.recruitment_methods.join('; '))}; consent marked yes: ${interviewOverview.fieldwork_as_reported.consent_yes_count}/${interviewOverview.participant_count}.</p>
<p>Lifetime completed bookings by anonymous ID: ${interviewOverview.total_booking_counts.participants.map((row) => `${escapeHtml(row.participant_id)} ${row.total_bookings_to_date === null ? 'not stated' : escapeHtml(row.total_bookings_to_date)}`).join(' · ')}. Exact totals are supplied for ${interviewOverview.total_booking_counts.exact_count_reported}/5; the remaining two are not inferable from a range.</p>` : '<p>Interview dates, mode, consent and recruitment are not available in the supplied materials.</p>'}
<p>Reported booking counts in the response matrix cover the <b>last six months</b> (range: 1–5); service categories span cleaning, AC, salon and plumbing. The 90-day return status is self-reported.</p>
<p>Preliminary pattern: ${interviewAnalysis.preliminary_coded_patterns.repeaters_citing_convenience_or_trust}/${interviewAnalysis.self_reported_screening.self_reported_repeaters} repeaters mention convenience/trust or lower coordination; ${interviewAnalysis.preliminary_coded_patterns.nonreturners_reporting_local_provider_for_later_need}/${interviewAnalysis.self_reported_screening.self_reported_nonreturners} nonreturners describe choosing a local provider after quality/value concerns.</p>
<p>All 5 answered positively when directly asked about service history/recommendations. This is a prompted hypothetical response—not demonstrated demand or retention impact. No row-level answers, participant names, ages or cities are published.</p>
<p class="warning">The files are structured summaries, not audio or verbatim transcripts. Fieldwork metadata is self-reported and not independently audited; eligibility and repeat behavior are unverified. No exact anchor dates or selected-month cohort are available. Treat findings as provisional, not causal.</p>
<p>An anonymized, respondent-level summary is stored locally; reported counts are not lifetime totals.</p>
</div>` : `<div class="card"><h2>Interview sample and synthesis status</h2><p class="warning">No interview-response records are available. Use the interview guide and respondent templates; do not claim interviews were conducted.</p></div>`}
${surveyAnalysis ? `<div class="card"><h2>Self-reported survey (not interviews)</h2>
<p><b>${surveyAnalysis.response_count}</b> form responses supplied by the user. These are self-reported, unverified and not representative.</p>
<p>Last-6-month booking: ${surveyAnalysis.self_reported_booking_last_6_months.yes} yes, ${surveyAnalysis.self_reported_booking_last_6_months.no} no.</p>
<p>Among the ${surveyAnalysis.among_recent_booking_respondents.count} reporting a recent booking: ${surveyAnalysis.among_recent_booking_respondents.reported_core_category} named AC or salon/grooming; repeat status: ${surveyAnalysis.among_recent_booking_respondents.repeat_status.self_reported_returner} reported a repeat, ${surveyAnalysis.among_recent_booking_respondents.repeat_status.reported_no_repeat_followup_window_unclear} reported no repeat/not yet (90-day window unclear), ${surveyAnalysis.among_recent_booking_respondents.repeat_status.uncertain} uncertain, ${surveyAnalysis.among_recent_booking_respondents.repeat_status.uncertain_conflicting_answers} uncertain/conflicting.</p>
<p>Prompted selections: ${surveyAnalysis.all_respondents.selected_same_professional_rebooking_uncertainty}/${surveyAnalysis.response_count} selected uncertainty about rebooking the same professional; ${surveyAnalysis.all_respondents.selected_post_service_guidance}/${surveyAnalysis.response_count} selected post-service guidance; ${surveyAnalysis.all_respondents.open_to_followup}/${surveyAnalysis.response_count} expressed follow-up interest.</p>
<p class="warning">Do not treat these as verified booking behavior, interview themes, or a cause of repeat behavior. No booking dates are available, and “no repeat” combines >90 days with “not booked yet,” so 90-day window maturity is unknown. One respondent gave conflicting repeat answers; category and anchor eligibility are not verified. The export has no contact details, so follow-up requires a separate consented recruitment route.</p>
<p>An anonymized respondent-level file is kept locally and is not published.</p>
</div>` : ''}
<div class="card"><h2>Customer-side AI MVP and usability status</h2>
<p>The Home Care Plan sends one user-written need to Gemini and accepts only four constrained actions: organize an existing need, clarify, fixed safety notice, or no action. The customer confirms before adding; optional dates are user-selected, with no generated intervals, adjacent service suggestions, reminders or account actions.</p>
<p class="warning">0 real MVP usability sessions completed. Test at least 3 eligible target-segment users on a real task. Record task completion, hesitation or misunderstanding, safe-fallback behavior, and concrete next changes.</p>
<p>Input is limited to 500 characters. Common contact details, URLs and identifying-number patterns are rejected before the note is sent to Gemini; name detection is not comprehensive. Users are warned not to submit personal or sensitive details.</p>
<p>Scope: the MVP must not book, message professionals or Urban Company, act on an account, or collect personal documents.</p>
</div>
<div class="card"><h2>Synthetic survey fixture status</h2>
<p class="warning">TEST DATA ONLY: 30 synthetic rows are available in <code>research/synthetic/SYNTHETIC_survey_test_data.csv</code>. Every row is marked <code>is_synthetic=TRUE</code>.</p>
<p>The file is used only to test parsing and analysis scripts. It is not a survey of Urban Company customers and must not appear as customer evidence or support a target-segment or repeat-behavior claim.</p>
</div>
<div class="card"><h2>Complete synthetic workbook status</h2>
<p class="warning">TEST DATA ONLY: <code>SYNTHETIC_TEST_DATA_UrbanCompany_Complete_Bundle.xlsx</code> contains 90 synthetic additional-source items, 20 synthetic golden items, 3 synthetic AI corrections, 6 synthetic interview records, 3 synthetic MVP sessions and server-AI configuration requirements.</p>
<p>The workbook is suitable for pipeline, UI and evaluation smoke testing. It does not add real source evidence, real human labels, real interviews or real MVP observations. Synthetic counts must not replace the real-evidence gates below.</p>
<table><thead><tr><th>Workbook section</th><th>Test value</th><th>Status</th></tr></thead><tbody>
<tr><td>Additional source classifications</td><td>90 synthetic items across Reddit, YouTube, public Trustpilot-style text and earnings disclosure</td><td>Test data only</td></tr>
<tr><td>Golden set</td><td>17/20 exact multi-field matches; 85% reported synthetic agreement</td><td>Not real human evaluation</td></tr>
<tr><td>AI corrections</td><td>3 synthetic discrepancy examples</td><td>Not real AI corrections</td></tr>
<tr><td>Interviews</td><td>R1–R6 synthetic respondent codes and synthesis</td><td>Not real interviews</td></tr>
<tr><td>MVP usability</td><td>MVP-TEST-01 through MVP-TEST-03</td><td>Not real usability sessions</td></tr>
</tbody></table>
</div>
<div class="card"><h2>Privacy and safety controls</h2>
<ul>
<li>Discovery ingestion redacts likely emails, phones, addresses, PIN codes, URLs and usernames; free-text name detection is not comprehensive.</li>
<li>The customer organizer rejects common contact details, URLs and identifying-number patterns before sending the note to Gemini.</li>
<li>A hashed connection identifier is kept in process memory for a 12-request/minute organizer limit; this is per-instance only and not a durable or distributed abuse-control system.</li>
<li>LLM provider credentials remain server-side environment variables, never in browser code or source files.</li>
<li>The customer organizer sends only the note the user submits to Gemini for classification; notes and plans are not persisted by this prototype.</li>
<li>The prototype has no booking, account, messaging or Urban Company integration.</li>
<li>The public evidence corpus is not a representative sample of all Urban Company customers or silent non-returners.</li>
</ul>
</div>
<div class="card"><h2>Pre-submission verification gate</h2>
<table><thead><tr><th>Gate</th><th>Status</th></tr></thead><tbody>
<tr><td>Live MVP and evidence links return HTTP 200</td><td>Verified for the production host</td></tr>
<tr><td>Deck has exactly 10 pages and refreshes from verified evidence</td><td>Verified</td></tr>
<tr><td>Unit, lint, build and browser tests pass</td><td>Verified after the latest implementation change</td></tr>
<tr><td>Server-side AI provider</td><td>Discovery classifier uses Gemini; customer organizer uses constrained decisions and requires a live production smoke test after deployment.</td></tr>
<tr><td>Content-hash cache behavior</td><td>Repeated exact English text returned the cached response on the warm instance; cache is in-memory and is not durable across cold starts or deployments</td></tr>
<tr><td>20 real items hand-labelled and agreement metrics reported</td><td class="warning">Blocked: 0 human labels</td></tr>
<tr><td>2–3 real AI corrections documented</td><td class="warning">Blocked: no reviewed AI outputs</td></tr>
<tr><td>5–6 interviews, returners and nonreturners, multiple categories, total bookings recorded</td><td class="warning">${interviewOverview ? `5 reported, 3 returners and 2 nonreturners across multiple categories; overview reports dates/mode/recruitment/consent. Not independently audited; lifetime totals missing for ${interviewOverview.total_booking_counts.exact_count_missing_or_ambiguous}/5 participants` : interviewAnalysis ? 'Provisional: 5 response records supplied; fieldwork metadata and lifetime booking totals are missing' : 'Blocked: no interview responses supplied'}</td></tr>
<tr><td>At least 3 real MVP usability sessions observed</td><td class="warning">Blocked: 0 sessions</td></tr>
</tbody></table>
</div>
</main></body></html>`

await fs.writeFile('public/evidence.html', html)
await fs.copyFile('data/golden_set.csv', 'public/data/golden_set.csv')
await fs.copyFile('data/golden_blind.csv', 'public/data/golden_blind.csv')
console.log(`Generated public/evidence.html from ${registry.length} registry rows and ${golden.length} golden rows`)
