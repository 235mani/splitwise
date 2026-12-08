const FORMAT = 'splitwise-session-data';
const VERSION = 1;

const normalizeName = (name) => name.trim().toLocaleLowerCase();

export function createSessionExport(roommates, expenses) {
  const roommateMap = new Map(
    roommates.map((roommate) => [roommate.id, roommate.name])
  );

  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    people: roommates.map(({ name, mobile, upiId }) => ({
      name,
      mobile: mobile || '',
      upiId: upiId || '',
    })),
    expenses: expenses.map((expense) => ({
      desc: expense.desc,
      amount: expense.amount,
      date: expense.date || null,
      paidBy: roommateMap.get(expense.paidBy),
      splitAmong: expense.splitAmong.map((id) => roommateMap.get(id)),
    })),
  };
}

export function parseSessionImport(contents) {
  const data = JSON.parse(contents);
  if (
    !data ||
    data.format !== FORMAT ||
    data.version !== VERSION ||
    !Array.isArray(data.people) ||
    !Array.isArray(data.expenses)
  ) {
    throw new Error('This is not a supported Splitwise export file.');
  }

  const peopleByName = new Set();
  const people = data.people.map((person) => {
    const name = typeof person?.name === 'string' ? person.name.trim() : '';
    if (!name) throw new Error('Every person in the file must have a name.');
    const normalizedName = normalizeName(name);
    if (peopleByName.has(normalizedName)) {
      throw new Error(`The file contains duplicate person "${name}".`);
    }
    peopleByName.add(normalizedName);
    return {
      name,
      mobile: typeof person.mobile === 'string' ? person.mobile : '',
      upiId: typeof person.upiId === 'string' ? person.upiId : '',
    };
  });

  const expenses = data.expenses.map((expense) => {
    const desc = typeof expense?.desc === 'string' ? expense.desc.trim() : '';
    const amount = expense?.amount;
    const paidBy = typeof expense?.paidBy === 'string' ? expense.paidBy.trim() : '';
    const splitAmong = expense?.splitAmong;

    if (!desc || typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      throw new Error('Each expense must have a description and a valid amount.');
    }
    if (!peopleByName.has(normalizeName(paidBy))) {
      throw new Error(`Expense "${desc}" refers to a payer not listed in the file.`);
    }
    if (
      !Array.isArray(splitAmong) ||
      splitAmong.length === 0 ||
      splitAmong.some((name) => typeof name !== 'string' || !peopleByName.has(normalizeName(name)))
    ) {
      throw new Error(`Expense "${desc}" has an invalid split list.`);
    }
    const normalizedSplit = splitAmong.map(normalizeName);
    if (new Set(normalizedSplit).size !== normalizedSplit.length) {
      throw new Error(`Expense "${desc}" lists someone more than once in its split.`);
    }

    const date = expense.date || null;
    if (date !== null && (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) ||
      new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date
    )) {
      throw new Error(`Expense "${desc}" has an invalid date.`);
    }

    return { desc, amount, paidBy, splitAmong, date };
  });

  return { people, expenses };
}
