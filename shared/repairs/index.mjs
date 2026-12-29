import { loadBankHolidays, parseLocalDate, toLocalDateString } from '../deadlines/index.mjs';
import { REPAIR_DEADLINE_RULES, repairDeadline } from './deadline.mjs';

// Deadline fields come from the shared rule table so these categories and the
// browser bundle cannot drift apart.
function deadlineFields(id) {
  const rule = REPAIR_DEADLINE_RULES[id];
  if (rule.hours) return { deadlineHours: rule.hours };
  if (rule.workingDays) return { deadlineWorkingDays: rule.workingDays };
  return { deadlineCalendarDays: rule.calendarDays };
}

const REPAIR_CATEGORIES = [
  {
    id: 'emergency',
    name: 'Emergency Repair',
    ...deadlineFields('emergency'),
    description:
      'Serious risk to health or safety (gas leak, exposed wiring, flooding, insecure property)',
    source: 'housing-ombudsman-guidance'
  },
  {
    id: 'urgent',
    name: 'Urgent Repair',
    ...deadlineFields('urgent'),
    description:
      'Significant impact on daily living (broken heating, toilet not working, minor leaks)',
    source: 'decents-homes-standard'
  },
  {
    id: 'routine',
    name: 'Routine Repair',
    ...deadlineFields('routine'),
    description: 'Planned maintenance and non-urgent fixes',
    source: 'housing-ombudsman-guidance'
  }
];

const OMBUDSMAN_STAGES = [
  {
    id: 'stage-1',
    name: 'Stage 1: Investigation',
    deadlineWorkingDays: 56,
    description: 'Landlord investigates and responds'
  },
  {
    id: 'stage-2',
    name: 'Stage 2: Review',
    deadlineWorkingDays: 56,
    description: 'Independent review of Stage 1 response'
  },
  {
    id: 'ombudsman',
    name: 'Housing Ombudsman',
    description: 'Escalation after completing landlord process'
  }
];

const EVIDENCE_CHECKLIST = [
  { id: 'photos', name: 'Photographs', description: 'Clear photos of the disrepair issue' },
  { id: 'dates', name: 'Dates of Issues', description: 'When each issue started and occurred' },
  {
    id: 'correspondence',
    name: 'Correspondence',
    description: 'Letters, emails, and records of communication with landlord'
  },
  {
    id: 'medical',
    name: 'Medical Evidence',
    description: 'GP letters or medical reports linking health issues to disrepair'
  },
  {
    id: 'impact',
    name: 'Impact Statement',
    description: 'How the disrepair affects daily life and wellbeing'
  }
];

export function getRepairCategories() {
  return REPAIR_CATEGORIES;
}

export function getRepairDeadlines(category) {
  const cat = REPAIR_CATEGORIES.find((c) => c.id === category);
  return cat || null;
}

export function getRepairDeadline(category, reportedDate, bankHolidays) {
  if (!getRepairDeadlines(category) || !reportedDate) return '';
  const holidays = bankHolidays || loadBankHolidays()['england-and-wales'];
  return repairDeadline(reportedDate, category, holidays);
}

export function createRepairRecord(data) {
  if (
    !data.propertyAddress ||
    !data.landlordName ||
    !data.category ||
    !data.description ||
    !data.reportedDate
  ) {
    throw new Error(
      'Missing required fields: propertyAddress, landlordName, category, description, reportedDate'
    );
  }

  const category = REPAIR_CATEGORIES.find((c) => c.id === data.category);
  if (!category) {
    throw new Error(`Invalid category: ${data.category}`);
  }

  const referenceNumber = `RPR-${Date.now().toString(36).toUpperCase()}`;

  return {
    referenceNumber,
    propertyAddress: data.propertyAddress,
    landlordName: data.landlordName,
    category: data.category,
    description: data.description,
    reportedDate: data.reportedDate,
    status: 'reported',
    createdAt: new Date().toISOString()
  };
}

export function getDeadlineStatus(repair, currentDate) {
  const category = REPAIR_CATEGORIES.find((c) => c.id === repair.category);
  if (!category) return 'unknown';

  const deadline = getRepairDeadline(repair.category, repair.reportedDate);
  if (!deadline) return 'unknown';

  const now = currentDate ? String(currentDate).slice(0, 10) : toLocalDateString(new Date());
  if (now > deadline) return 'overdue';

  const start = parseLocalDate(repair.reportedDate);
  const end = parseLocalDate(deadline);
  const windowDays = Math.max(1, Math.round((end - start) / 86400000));
  const remainingDays = Math.round((end - parseLocalDate(now)) / 86400000);
  return remainingDays <= windowDays * 0.25 ? 'due-soon' : 'on-track';
}

export function generateRepairReport(repair) {
  return `Repair Report: ${repair.referenceNumber}
Property: ${repair.propertyAddress}
Landlord: ${repair.landlordName}
Category: ${repair.category}
Description: ${repair.description}
Reported: ${repair.reportedDate}
Status: ${repair.status}`;
}

export function getDisrepairEvidence() {
  return EVIDENCE_CHECKLIST;
}

export function getHousingOmbudsmanRoute() {
  return OMBUDSMAN_STAGES;
}

export function serializeRepairs(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return '[]';
  }
}

export function parseRepairs(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
