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

export async function replaceSessionData({
  imported,
  fetchExisting,
  createRoommate,
  addRoommate,
  addExpense,
  removeExpense,
  removeRoommate,
  onProgress,
  onRemovalStarted,
  onRestored,
  onRestoreFailed,
}) {
  const [existingRoommates, existingExpenses] = await fetchExisting();
  const idsByName = new Map(
    existingRoommates.map((roommate) => [
      normalizeName(roommate.name),
      roommate.id,
    ])
  );
  const retainedRoommateIds = new Set();
  let addedPeople = 0;
  let addedExpenses = 0;

  for (const person of imported.people) {
    const key = normalizeName(person.name);
    if (idsByName.has(key)) {
      retainedRoommateIds.add(idsByName.get(key));
      continue;
    }

    const saved = await addRoommate(createRoommate(person));
    idsByName.set(key, saved.id);
    addedPeople += 1;
    onProgress?.({ addedPeople, addedExpenses });
  }

  for (const expense of imported.expenses) {
    await addExpense({
      desc: expense.desc,
      amount: expense.amount,
      date: expense.date,
      paidBy: idsByName.get(normalizeName(expense.paidBy)),
      splitAmong: expense.splitAmong.map((name) =>
        idsByName.get(normalizeName(name))
      ),
    });
    addedExpenses += 1;
    onProgress?.({ addedPeople, addedExpenses });
  }

  onRemovalStarted?.();
  try {
    for (const expense of existingExpenses) {
      await removeExpense(expense);
    }
    for (const roommate of existingRoommates) {
      if (!retainedRoommateIds.has(roommate.id)) {
        await removeRoommate(roommate);
      }
    }
  } catch (error) {
    try {
      const [currentRoommates, currentExpenses] = await fetchExisting();
      const currentRoommateIds = new Set(currentRoommates.map((roommate) => roommate.id));
      for (const roommate of existingRoommates) {
        if (!currentRoommateIds.has(roommate.id)) {
          await addRoommate(roommate);
        }
      }

      const currentExpenseIds = new Set(currentExpenses.map((expense) => expense.id));
      for (const expense of existingExpenses) {
        if (!currentExpenseIds.has(expense.id)) {
          await addExpense({
            desc: expense.desc,
            amount: expense.amount,
            date: expense.date,
            paidBy: expense.paidBy,
            splitAmong: expense.splitAmong,
          });
        }
      }
      onRestored?.();
    } catch (restoreError) {
      onRestoreFailed?.(restoreError);
    }
    throw error;
  }

  return { addedPeople, addedExpenses };
}
