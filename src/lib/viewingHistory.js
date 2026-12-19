export function historyFromRow(row) {
  return {
    startedOn: row.started_on ?? null,
    finishedOn: row.finished_on ?? null,
    rewatches: row.rewatches ?? 0,
  };
}

export function historyToRow(history = {}) {
  return {
    ...(history.startedOn !== undefined && { started_on: history.startedOn }),
    ...(history.finishedOn !== undefined && { finished_on: history.finishedOn }),
    ...(history.rewatches !== undefined && { rewatches: history.rewatches }),
  };
}

function parseDate(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw new Error('Viewing dates must use YYYY-MM-DD.');
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('Invalid viewing date.');
  }
  return value;
}

export function parseViewingHistory(entry) {
  const history = {};
  if (Object.hasOwn(entry, 'startedOn') || Object.hasOwn(entry, 'finishedOn')) {
    history.startedOn = parseDate(entry.startedOn);
    history.finishedOn = parseDate(entry.finishedOn);
    if (history.finishedOn && (!history.startedOn || history.finishedOn < history.startedOn)) {
      throw new Error('A finish date requires a start date on or before it.');
    }
  }
  if (Object.hasOwn(entry, 'rewatches')) {
    const count = entry.rewatches ?? 0;
    if (!Number.isInteger(count) || count < 0 || count > 2147483647) {
      throw new Error('Rewatches must be a nonnegative whole number.');
    }
    history.rewatches = count;
  }
  return history;
}
