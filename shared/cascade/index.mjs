import {
  addWorkingDays,
  parseLocalDate,
  toLocalDateString,
  formatDateForDisplay,
  buildICS,
  loadBankHolidays,
  coversHolidayYears
} from '../deadlines/index.mjs';
import { getDeadlineForStage } from '../complaints/index.mjs';

// A later stage cannot be dated from an earlier stage that may never happen.
// Only the recorded start is represented until the relevant event is known.
const CASCADE_TEMPLATES = [
  {
    id: 'foi-complaint',
    name: 'FOI Complaint',
    description: 'Record a request; review and ICO dates depend on later events.',
    source: 'foia-2000',
    steps: [
      {
        name: 'FOI request submitted',
        offsetDays: 0,
        workingDays: false,
        description:
          'Record the actual request date. Check receipt and applicable FOI exceptions separately.'
      }
    ]
  },
  {
    id: 'nhs-complaint',
    name: 'NHS Complaint',
    description:
      'Record an informal or formal NHS complaint; enter confirmed dates in NHS Complaints Tracker.',
    source: 'nhs-england-complaints',
    steps: [
      {
        name: 'Contact recorded',
        offsetDays: 0,
        workingDays: false,
        description:
          'This date is not necessarily formal complaint receipt. PALS is optional; no general 25-working-day response period applies.'
      }
    ]
  },
  {
    id: 'housing-repair',
    name: 'Housing Repair',
    description:
      'Record a repair report; complaint stages depend on actual events and the applicable code.',
    source: 'housing-ombudsman-guidance',
    steps: [
      {
        name: 'Repair reported',
        offsetDays: 0,
        workingDays: false,
        description: 'Check the landlord policy, repair urgency and applicable law.'
      }
    ]
  },
  {
    id: 'benefits-appeal',
    name: 'Benefits Appeal',
    description: 'Record a decision; appeal stages depend on actual notices.',
    source: 'dwp-appeals-guidance',
    steps: [
      {
        name: 'Decision date recorded',
        offsetDays: 0,
        workingDays: false,
        description:
          'Check the decision letter and the applicable reconsideration and appeal rules.'
      }
    ]
  },
  {
    id: 'parking-appeal',
    name: 'Parking Appeal',
    description: 'Record a notice; applicable deadlines depend on notice and jurisdiction.',
    source: 'traffic-management-act-2004',
    steps: [
      {
        name: 'Notice recorded',
        offsetDays: 0,
        workingDays: false,
        description: 'Check the actual notice, legislation and service date.'
      }
    ]
  }
];

// Old generated steps remain in the record for review, but are not active dates.
export function migrateCascadeRecord(record) {
  if (
    !record ||
    !CASCADE_TEMPLATES.some((t) => t.id === record.templateId) ||
    record.schemaVersion === 2
  )
    return record;
  return {
    ...record,
    schemaVersion: 2,
    legacyCascade: record.cascade,
    migrationNotice:
      'Earlier calculated dates were withdrawn. Original steps are preserved in the JSON export for review.',
    cascade: parseLocalDate(record.startDate)
      ? buildCascade(record.templateId, record.startDate)
      : []
  };
}

export function getCascadeTemplates() {
  return CASCADE_TEMPLATES;
}

function getTemplate(templateId) {
  const template = CASCADE_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error(`Unknown template: ${templateId}`);
  return template;
}

// Only dates explicitly entered by the user can activate a later calculation.
const EVENT_FIELDS = {
  'foi-complaint': [
    ['received', 'Authority received FOI request'],
    ['response', 'FOI response received'],
    ['reviewReceived', 'Authority received internal review request'],
    ['reviewResponse', 'Internal review response received']
  ],
  'nhs-complaint': [
    ['formalReceived', 'Formal complaint received by organisation'],
    ['acknowledged', 'Formal acknowledgement received'],
    ['responseTarget', 'Agreed or notified response date'],
    ['extensionDate', 'Longer relevant period end'],
    ['extensionAgreedOn', 'Date longer period agreed'],
    ['finalResponse', 'Final response received'],
    ['reminder', 'Personal follow-up reminder']
  ],
  'housing-repair': [
    ['stage1Received', 'Stage 1 complaint received'],
    ['stage1Acknowledged', 'Stage 1 acknowledged'],
    ['stage1Response', 'Stage 1 response received'],
    ['stage2Received', 'Stage 2 request received'],
    ['stage2Acknowledged', 'Stage 2 acknowledged'],
    ['stage2Response', 'Stage 2 response received']
  ],
  'benefits-appeal': [
    ['decisionDate', 'Date on benefit decision'],
    ['reconsiderationRequested', 'Mandatory reconsideration requested'],
    ['noticeDate', 'Date on mandatory reconsideration notice'],
    ['appealSubmitted', 'Tribunal appeal submitted']
  ],
  'parking-appeal': [
    ['noticeDate', 'Date of notice or service, as applicable'],
    ['appealDate', 'Appeal submitted'],
    ['reminder', 'Personal reminder (check the notice)']
  ]
};

export function getEventFields(templateId) {
  getTemplate(templateId);
  return EVENT_FIELDS[templateId].map(([id, label]) => ({ id, label }));
}

function monthLater(value) {
  const d = parseLocalDate(value);
  if (!d) return null;
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return toLocalDateString(target);
}

export function buildCascade(templateId, startDate, events = {}) {
  const date = parseLocalDate(startDate);
  if (!date) throw new Error('Invalid start date');
  const template = getTemplate(templateId);
  const allowed = getEventFields(templateId);
  for (const { id } of allowed)
    if (events[id] && !parseLocalDate(events[id])) throw new Error(`Invalid date: ${id}`);
  const out = [
    {
      name: template.steps[0].name,
      deadline: toLocalDateString(date),
      description: template.steps[0].description,
      index: 0,
      workingDays: false,
      kind: 'recorded-event'
    }
  ];
  const add = (name, deadline, description, done, workingDays = false, kind = 'deadline') => {
    if (!deadline) return;
    out.push({
      name,
      deadline,
      description,
      done: Boolean(done),
      index: out.length,
      workingDays,
      kind
    });
  };
  const wd = (dateValue, count) => {
    if (!dateValue) return null;
    const holidays = loadBankHolidays()['england-and-wales'];
    const end = addWorkingDays(dateValue, count, holidays);
    if (!coversHolidayYears(holidays, dateValue, end))
      throw new Error('Bank holiday coverage unavailable for this date; calculate manually.');
    return end;
  };
  const ordered = (first, second) => {
    if (events[first] && events[second] && events[second] < events[first])
      throw new Error(`${second} cannot precede ${first}`);
  };
  if (templateId === 'foi-complaint') {
    ordered('received', 'response');
    ordered('reviewReceived', 'reviewResponse');
    add(
      'FOI response: usual statutory period',
      wd(events.received, 20),
      'Usually 20 working days after receipt; exemptions, clarification, fees and permitted extensions may change the period.',
      events.response,
      true
    );
    add(
      'Internal review: usual guidance',
      wd(events.reviewReceived, 20),
      'ICO guidance: normally 20 working days from receipt; longer may be justified. This is guidance, not a universal statutory deadline.',
      events.reviewResponse,
      true
    );
  } else if (templateId === 'nhs-complaint') {
    ordered('formalReceived', 'acknowledged');
    ordered('formalReceived', 'finalResponse');
    const nhs = getDeadlineForStage('formal', events.formalReceived, {
      responseTarget: events.responseTarget,
      extensionDate: events.extensionDate,
      extensionAgreedOn: events.extensionAgreedOn
    });
    if (nhs?.acknowledgementUnavailable) throw new Error(nhs.acknowledgementUnavailable);
    if (nhs?.extensionNeedsReview)
      throw new Error('Check the date the longer NHS period was agreed and its end date.');
    add(
      'Formal complaint acknowledgement',
      nhs?.acknowledgementDate,
      'Generally three working days after receipt.',
      events.acknowledged,
      true
    );
    add(
      'Agreed or notified response date',
      events.responseTarget,
      'Individual response target, not a general statutory deadline.',
      events.finalResponse,
      false,
      'target'
    );
    add(
      'Six-month or agreed longer period review',
      nhs?.relevantPeriodEnd,
      'If no final response by the relevant period, the body must notify and explain the delay and respond as soon as reasonably practicable.',
      events.finalResponse,
      false,
      'review'
    );
    add(
      'Personal follow-up reminder',
      events.reminder,
      'Optional reminder selected by you, not a legal deadline.',
      events.finalResponse,
      false,
      'reminder'
    );
  } else if (templateId === 'housing-repair') {
    for (const [a, b] of [
      ['stage1Received', 'stage1Acknowledged'],
      ['stage1Acknowledged', 'stage1Response'],
      ['stage2Received', 'stage2Acknowledged'],
      ['stage2Acknowledged', 'stage2Response']
    ])
      ordered(a, b);
    add(
      'Stage 1 acknowledgement',
      wd(events.stage1Received, 5),
      'Housing Ombudsman Complaint Handling Code: generally within five working days of receipt; check whether the code applies.',
      events.stage1Acknowledged,
      true
    );
    add(
      'Stage 1 response',
      wd(events.stage1Acknowledged, 10),
      'Code: generally within ten working days of acknowledgement; permitted extensions may apply.',
      events.stage1Response,
      true
    );
    add(
      'Stage 2 acknowledgement',
      wd(events.stage2Received, 5),
      'Code: generally within five working days of escalation request receipt.',
      events.stage2Acknowledged,
      true
    );
    add(
      'Stage 2 response',
      wd(events.stage2Acknowledged, 20),
      'Code: generally within twenty working days of acknowledgement; permitted extensions may apply.',
      events.stage2Response,
      true
    );
  } else if (templateId === 'benefits-appeal') {
    ordered('decisionDate', 'reconsiderationRequested');
    ordered('noticeDate', 'appealSubmitted');
    add(
      'Request mandatory reconsideration',
      monthLater(events.decisionDate),
      'Usually one calendar month from the decision date; exceptions and late requests may apply.',
      events.reconsiderationRequested
    );
    add(
      'Appeal to tribunal',
      monthLater(events.noticeDate),
      'Usually one calendar month from the mandatory reconsideration notice date; check the actual notice and exceptions.',
      events.appealSubmitted
    );
  } else {
    add(
      'Personal reminder',
      events.reminder,
      'User-selected reminder only. Parking deadlines depend on notice, jurisdiction, and service.',
      events.appealDate,
      false,
      'reminder'
    );
  }
  return out;
}

export function getNextPendingDate(steps) {
  if (!Array.isArray(steps)) return null;
  const dates = steps
    .filter(
      (step) =>
        step && step.kind !== 'recorded-event' && !step.done && parseLocalDate(step.deadline)
    )
    .map((step) => step.deadline)
    .sort();
  return dates[0] || null;
}

export function getStepStatus(step, currentDate) {
  if (step.kind === 'recorded-event') return 'recorded';
  if (step.done) return 'completed';
  const current = parseLocalDate(currentDate);
  const deadline = parseLocalDate(step.deadline);
  if (!current || !deadline) return 'unknown';

  if (current > deadline) return 'overdue';
  if (current.getTime() === deadline.getTime()) return 'due';
  return 'current';
}

export function calculateCascadeProgress(cascade, currentDate) {
  if (!cascade || cascade.length === 0) return 0;
  const current = parseLocalDate(currentDate);
  if (!current) return 0;

  const actionable = cascade.filter((step) => step.kind !== 'recorded-event');
  if (!actionable.length) return 0;
  return Math.round((actionable.filter((step) => step.done).length / actionable.length) * 100);
}

export function exportCascadeICS(cascade) {
  if (!cascade || cascade.length === 0) return '';

  const events = [];
  for (const step of cascade) {
    if (step.kind === 'recorded-event' || step.done) continue;
    const event = buildICS(step.name, step.deadline, step.description);
    if (event) {
      const lines = event.split('\r\n');
      for (const line of lines) {
        if (
          !line.startsWith('BEGIN:VCALENDAR') &&
          !line.startsWith('VERSION:2.0') &&
          !line.startsWith('PRODID:') &&
          !line.startsWith('END:VCALENDAR')
        ) {
          events.push(line);
        }
      }
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Access UK//Cascade//EN',
    ...events,
    'END:VCALENDAR'
  ].join('\r\n');
}

export function formatCascadeTimeline(cascade, currentDate) {
  if (!cascade || cascade.length === 0) return '';

  const lines = [];
  for (const step of cascade) {
    const status = getStepStatus(step, currentDate);
    const indicator = status === 'completed' ? '[x]' : status === 'overdue' ? '[!]' : '[ ]';
    lines.push(`${indicator} ${step.name} - ${step.deadline}`);
  }

  return lines.join('\n');
}

export function serializeCascade(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export function parseCascade(value) {
  if (value === null || value === undefined) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
