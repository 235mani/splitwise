import assert from 'node:assert/strict';
import test from 'node:test';
import { replaceSessionData } from './sessionTransfer.js';

test('preserves existing records when an imported expense fails to save', async () => {
  const oldRoommate = {
    id: 'existing-person',
    name: 'Existing Person',
    mobile: '',
    upiId: '',
  };
  const oldExpense = {
    id: 'existing-expense',
    desc: 'Existing expense',
    amount: 25,
    paidBy: oldRoommate.id,
    splitAmong: [oldRoommate.id],
    date: '2026-01-01',
    version: 1,
  };
  const roommates = [oldRoommate];
  const expenses = [oldExpense];
  const removedRecords = [];
  let addExpenseCalls = 0;
  let removalStarted = false;

  await assert.rejects(
    replaceSessionData({
      imported: {
        people: [{ name: 'New Person', mobile: '', upiId: '' }],
        expenses: [
          { desc: 'First import', amount: 10, date: null, paidBy: 'New Person', splitAmong: ['New Person'] },
          { desc: 'Failing import', amount: 20, date: null, paidBy: 'New Person', splitAmong: ['New Person'] },
        ],
      },
      fetchExisting: async () => [roommates, expenses],
      createRoommate: (person) => ({ id: 'new-person', ...person }),
      addRoommate: async (roommate) => {
        roommates.push(roommate);
        return roommate;
      },
      addExpense: async (expense) => {
        addExpenseCalls += 1;
        if (addExpenseCalls === 2) throw new Error('simulated expense write failure');
        expenses.push({ ...expense, id: 'partial-import' });
      },
      removeExpense: async (expense) => {
        removedRecords.push(expense.id);
      },
      removeRoommate: async (roommate) => {
        removedRecords.push(roommate.id);
      },
      onRemovalStarted: () => {
        removalStarted = true;
      },
    }),
    /simulated expense write failure/
  );

  assert.equal(expenses.some((expense) => expense.id === oldExpense.id), true);
  assert.equal(roommates.some((roommate) => roommate.id === oldRoommate.id), true);
  assert.deepEqual(removedRecords, []);
  assert.equal(removalStarted, false);
});
