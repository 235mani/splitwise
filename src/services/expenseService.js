import { supabase } from '../lib/supabase';

// Convert database expense format into the existing React format.
const mapExpense = (expense) => ({
  id: expense.id,
  desc: expense.description,
  amount: Number(expense.amount),
  paidBy: expense.paid_by,
  splitAmong: (expense.expense_splits || []).map(
    (split) => split.roommate_id
  ),
  date: expense.expense_date || null,
  createdAt: expense.created_at || null,
  version: expense.version,
});

// Fetch all expenses for a session.
export const getExpenses = async (sessionId) => {
  const { data, error } = await supabase
    .from('expenses')
    .select(`
      *,
      expense_splits ( roommate_id )
    `)
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data.map(mapExpense);
};

// Create an expense.
// The database generates the UUID and initial version.
export const addExpense = async (sessionId, expense) => {
  const { data, error } = await supabase.rpc('create_expense', {
    p_session_id: sessionId,
    p_description: expense.desc,
    p_amount: expense.amount,
    p_paid_by: expense.paidBy,
    p_expense_date: expense.date || null,
    p_split_among: expense.splitAmong,
  });

  if (error) throw error;

  return data;
};

// Update an expense using optimistic version checking.
export const updateExpense = async (sessionId, expense) => {
  const { data, error } = await supabase.rpc('update_expense', {
    p_expense_id: expense.id,
    p_session_id: sessionId,
    p_expected_version: expense.version,
    p_description: expense.desc,
    p_amount: expense.amount,
    p_paid_by: expense.paidBy,
    p_expense_date: expense.date || null,
    p_split_among: expense.splitAmong,
  });

  if (error) throw error;

  return data;
};

// Delete an expense only if its version is still current.
export const deleteExpense = async (sessionId, expense) => {
  const { data, error } = await supabase.rpc('delete_expense', {
    p_expense_id: expense.id,
    p_session_id: sessionId,
    p_expected_version: expense.version,
  });

  if (error) throw error;

  return data;
};