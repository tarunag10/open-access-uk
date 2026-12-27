// S.I. 2026/1231, schedules 2 (database opens) and 3 (section 82(3) duty).
export const PRS_DATABASE_REGIONS = Object.freeze(
  [
    ['West Midlands', '2026-12-15', '2027-03-15'],
    ['East of England', '2027-01-15', '2027-04-15'],
    ['East Midlands', '2027-02-15', '2027-05-15'],
    ['South East', '2027-03-15', '2027-06-15'],
    ['Yorkshire and Humber', '2027-04-15', '2027-07-15'],
    ['North West', '2027-05-15', '2027-08-15'],
    ['North East', '2027-06-15', '2027-09-15'],
    ['London', '2027-07-15', '2027-10-15'],
    ['South West', '2027-08-15', '2027-11-15']
  ].map(Object.freeze)
);

export function checkPrsDatabaseDuty({ region, date, entries }) {
  const phase = PRS_DATABASE_REGIONS.find(([name]) => name === region);
  if (!phase || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { status: 'unknown' };
  const day = new Date(date);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    return { status: 'unknown' };
  }

  const [, opens, dutyStarts] = phase;
  let status = 'entries-unknown';
  if (date < opens) status = 'before-rollout';
  else if (date < dutyStarts) status = 'registration-open';
  else if (entries === 'active') status = 'reported-active';
  else if (entries === 'missing') status = 'check-compliance';
  return { status, opens, dutyStarts };
}
