import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import Header from './components/Header';
import Tabs from './components/Tabs';
import RoommatePanel from './components/RoommatePanel';
import ExpensePanel from './components/ExpensePanel';
import DetailedPanel from './components/DetailedPanel';
import ConfirmDialog from './components/ConfirmDialog';
import SessionBar from './components/SessionBar';
import { buildSummary } from './utils/expenseLogic';
import { useSwipeable } from 'react-swipeable';
import Payment from './components/Payment';
import Footer from './components/Footer';
import { getAnonymousUser } from './lib/auth';
import {
  createSharedSession,
  deleteSharedSession,
  getMySessions,
  getSharedSession,
  joinSharedSession,
  getOrCreatePersonalSession,
} from './services/sessionService';
import { createSessionExport, parseSessionImport, replaceSessionData } from './utils/sessionTransfer';
import {
  getRoommates,
  addRoommate as saveRoommate,
  updateRoommate as saveRoommateUpdate,
  deleteRoommate as removeRoommateFromDb,
} from './services/roommateService';
import {
  getExpenses,
  addExpense as saveExpense,
  updateExpense as saveExpenseUpdate,
  deleteExpense as removeExpenseFromDb,
} from './services/expenseService';
import { supabase } from './lib/supabase';

const createRoommate = (name, mobile = '', upiId = '') => ({
  id: crypto.randomUUID(),
  name,
  mobile,
  upiId,
});

const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

let initialSessionPromise = null;

// URL controls the initial workspace:
// /                         => personal workspace
// /?invite=<token>          => join invited shared workspace
// /?session=<session-id>    => reopen a previously selected shared workspace
async function resolveInitialSessionId() {
  if (!initialSessionPromise) {
    initialSessionPromise = (async () => {
      await getAnonymousUser();

      const url = new URL(window.location.href);
      const inviteToken = url.searchParams.get('invite');
      const requestedSessionId = url.searchParams.get('session');

      // Always ensure this browser's personal workspace exists.
      const personalSessionId = await getOrCreatePersonalSession();
      localStorage.setItem('personalSessionId', personalSessionId);

      if (inviteToken) {
        const joinedSessionId = await joinSharedSession(inviteToken);
        const joinedSession = await getSharedSession(joinedSessionId);
        if (joinedSession.session_type !== 'shared') {
          throw new Error('The invitation does not point to a shared workspace.');
        }
        // Keep a visible, non-secret workspace reference in the URL.
        url.searchParams.delete('invite');
        url.searchParams.set('session', joinedSessionId);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        localStorage.setItem('activeSessionId', joinedSessionId);
        return joinedSessionId;
      }

      if (requestedSessionId) {
        const requestedSession = await getSharedSession(requestedSessionId);
        if (requestedSession.session_type !== 'shared') {
          throw new Error('That URL is not a shared workspace.');
        }
        localStorage.setItem('activeSessionId', requestedSessionId);
        return requestedSessionId;
      }

      // No invite/session query means Personal, regardless of the last active workspace.
      localStorage.setItem('activeSessionId', personalSessionId);
      return personalSessionId;
    })().catch((error) => {
      initialSessionPromise = null;
      throw error;
    });
  }

  return initialSessionPromise;
}

function FullScreenLoader({ label }) {
  return (
    <div className="fullscreen-loader" role="status" aria-live="polite">
      <div className="fullscreen-loader-content">
        <div className="fullscreen-loader-spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [currentUserId, setCurrentUserId] = useState('');
  const [availableSessions, setAvailableSessions] = useState([]);
  const [roommates, setRoommates] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [appError, setAppError] = useState('');
  const apiLoadCount = useRef(0);

  const runWithApiLoader = useCallback(async (operation) => {
    apiLoadCount.current += 1;
    setApiLoading(true);
    try {
      return await operation();
    } finally {
      apiLoadCount.current -= 1;
      setApiLoading(apiLoadCount.current > 0);
    }
  }, []);

  const [roommateInput, setRoommateInput] = useState({ name: '', mobile: '', upiId: '' });
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayDate);
  const [paidBy, setPaidBy] = useState('');
  const [activeTab, setActiveTab] = useState('names');
  const [showTransactions, setShowTransactions] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [darkTheme, setDarkTheme] = useState(
    () => {
      const savedTheme = window.localStorage.getItem('darkTheme');
      return savedTheme === null || savedTheme === 'true';
    }
  );
  const tabOrder = ['names', 'split', 'detailed', 'payment'];

  const loadSessionData = useCallback(async (sessionId) => {
    const [roommateRows, expenseRows] = await runWithApiLoader(() => Promise.all([
      getRoommates(sessionId),
      getExpenses(sessionId),
    ]));
    setRoommates(roommateRows);
    setExpenses(expenseRows);
    setPaidBy((current) =>
      roommateRows.some((r) => r.id === current) ? current : (roommateRows[0]?.id || '')
    );
    return roommateRows;
  }, [runWithApiLoader]);

  const activateSession = useCallback(async (sessionId, { setDefaultTab = false } = {}) => {
    const selectedSession = await runWithApiLoader(() => getSharedSession(sessionId));
    localStorage.setItem('activeSessionId', selectedSession.id);
    if (selectedSession.session_type === 'personal') {
      localStorage.setItem('personalSessionId', selectedSession.id);
    }
    setSession(selectedSession);
    const loadedRoommates = await loadSessionData(selectedSession.id);
    if (setDefaultTab) setActiveTab(loadedRoommates.length > 0 ? 'split' : 'names');
    return selectedSession;
  }, [loadSessionData, runWithApiLoader]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
    window.localStorage.setItem('darkTheme', String(darkTheme));
  }, [darkTheme]);

  const isRealtimeEnabled =
    import.meta.env.VITE_ENABLE_REALTIME_DB_SYNC === 'true';

  useEffect(() => {
    if (!roommates.length) {
      setPaidBy('');
      return;
    }

    // Ensure the selected payer belongs to the active session.
    const selectedPayerExists = roommates.some(
      (roommate) => roommate.id === paidBy
    );

    if (!selectedPayerExists) {
      setPaidBy(roommates[0].id);
    }
  }, [roommates, paidBy]);

  useEffect(() => {
    // Realtime disabled: rely on manual Refresh.
    if (!isRealtimeEnabled || !session?.id) return;

    let refreshTimer = null;
    let active = true;

    const scheduleRefresh = () => {
      if (refreshTimer) {
        window.clearTimeout(refreshTimer);
      }

      refreshTimer = window.setTimeout(() => {
        if (!active) return;

        loadSessionData(session.id).catch((error) => {
          console.error('Realtime refresh failed:', error);
        });
      }, 250);
    };

    const channel = supabase
      .channel(`shared-session-${session.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses',
          filter: `session_id=eq.${session.id}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'roommates',
          filter: `session_id=eq.${session.id}`,
        },
        scheduleRefresh
      )
      .subscribe((status) => {
        console.log('Realtime status:', status);
      });

    return () => {
      active = false;

      if (refreshTimer) {
        window.clearTimeout(refreshTimer);
      }

      supabase.removeChannel(channel);
    };
  }, [session?.id, loadSessionData, isRealtimeEnabled]);


  const loadAvailableSessions = useCallback(async () => {
    const rows = await runWithApiLoader(() => getMySessions());
    setAvailableSessions(rows);
    return rows;
  }, [runWithApiLoader]);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setLoading(true);
      setAppError('');
      try {
        await runWithApiLoader(async () => {
          const user = await getAnonymousUser();
          if (!cancelled) setCurrentUserId(user.id);
          const sessionId = await resolveInitialSessionId();
          if (!cancelled) {
            await activateSession(sessionId, { setDefaultTab: true });
            await loadAvailableSessions();
          }
        });
      } catch (error) {
        console.error('App initialization failed:', error);
        if (!cancelled) setAppError(error.message || 'Unable to load your shared expenses.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();
    return () => { cancelled = true; };
  }, [activateSession, loadAvailableSessions, runWithApiLoader]);

  const refreshData = async () => {
    if (!session) return;
    setBusy(true);
    setAppError('');
    try {
      const [sessions] = await Promise.all([
        loadAvailableSessions(),
        loadSessionData(session.id),
      ]);
      if (
        session.session_type === 'shared' &&
        !sessions.some((item) => item.id === session.id)
      ) {
        const personalSessionId =
          sessions.find((item) => item.session_type === 'personal')?.id ||
          await runWithApiLoader(() => getOrCreatePersonalSession());
        await activateSession(personalSessionId, { setDefaultTab: true });
        const url = new URL(window.location.href);
        url.searchParams.delete('invite');
        url.searchParams.delete('session');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        await loadAvailableSessions();
      }
    } catch (error) {
      console.error(error);
      setAppError(error.message || 'Refresh failed.');
    } finally {
      setBusy(false);
    }
  };

  const switchSession = async (sessionId) => {
    if (!sessionId || sessionId === session?.id) return;
    setBusy(true);
    setAppError('');
    try {
      const selected = await activateSession(sessionId);
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      if (selected.session_type === 'personal') {
        url.searchParams.delete('session');
      } else {
        url.searchParams.set('session', selected.id);
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch (error) {
      if (
        error?.code === 'PGRST116' ||
        error?.message?.includes('Cannot coerce the result to a single JSON object')
      ) {
        setAvailableSessions((current) =>
          current.filter((item) => item.id !== sessionId)
        );
        setAppError('That workspace is no longer available and was removed from your list.');
      } else {
        setAppError(error.message || 'Could not switch workspace.');
      }
    } finally {
      setBusy(false);
    }
  };

  const createNewSharedSession = async (title) => {
    setBusy(true);
    setAppError('');
    try {
      const created = await runWithApiLoader(() => createSharedSession(title.trim()));
      const newSessionId = created?.session_id || created?.id;
      if (!newSessionId) {
        throw new Error('The group was created, but no session ID was returned. Refresh your sessions and try again.');
      }
      const selected = await activateSession(newSessionId);
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      url.searchParams.set('session', selected.id);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      await loadAvailableSessions();
      return true;
    } catch (error) {
      setAppError(error.message || 'Could not create shared group.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const exportSessionData = () => {
    const contents = JSON.stringify(createSessionExport(roommates, expenses), null, 2);
    const blob = new Blob([contents], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeTitle = (session?.title || 'splitwise')
      .trim()
      .replace(/[^\w-]+/g, '-')
      .replace(/^-|-$/g, '') || 'splitwise';
    link.href = url;
    link.download = `${safeTitle}-export.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const importSessionFile = async (file) => {
    let imported;
    try {
      imported = parseSessionImport(await file.text());
    } catch (error) {
      setAppError(error.message || 'Could not read the import file.');
      return;
    }

    setConfirm({
      title: 'Replace people and expenses?',
      message: `This will replace the people and expenses in "${session.title}" with ${imported.people.length} people and ${imported.expenses.length} expenses from the file. Existing data will be kept until the file is fully imported. If importing fails, existing data will remain.`,
      onYes: async () => {
        setBusy(true);
        let addedPeople = 0;
        let addedExpenses = 0;
        let oldDataRemovalStarted = false;
        let oldDataRemovalCompleted = false;
        let oldDataRestored = false;
        try {
          const result = await replaceSessionData({
            imported,
            fetchExisting: () => runWithApiLoader(() => Promise.all([
              getRoommates(session.id),
              getExpenses(session.id),
            ])),
            createRoommate: (person) =>
              createRoommate(person.name, person.mobile, person.upiId),
            addRoommate: (roommate) =>
              runWithApiLoader(() => saveRoommate(session.id, roommate)),
            addExpense: (expense) =>
              runWithApiLoader(() => saveExpense(session.id, expense)),
            removeExpense: (expense) =>
              runWithApiLoader(() => removeExpenseFromDb(session.id, expense)),
            removeRoommate: (roommate) =>
              runWithApiLoader(() => removeRoommateFromDb(session.id, roommate.id)),
            onProgress: (progress) => {
              addedPeople = progress.addedPeople;
              addedExpenses = progress.addedExpenses;
            },
            onRemovalStarted: () => {
              oldDataRemovalStarted = true;
              setEditingExpenseId(null);
              setDesc('');
              setAmount('');
              setExpenseDate(getTodayDate());
              setPaidBy('');
              setSplitAmong([]);
            },
            onRestored: () => {
              oldDataRestored = true;
            },
            onRestoreFailed: (restoreError) => {
              console.error('Restoring previous workspace data failed:', restoreError);
            },
          });
          oldDataRemovalCompleted = true;

          await loadSessionData(session.id);
          setConfirm({
            title: 'Import complete',
            message: `Replaced existing data with ${imported.people.length} people and ${result.addedExpenses} expenses.`,
            singleButton: true,
          });
        } catch (error) {
          console.error('Import failed:', error);
          setAppError(
            !oldDataRemovalStarted
              ? `Import failed before existing data was cleared. Existing data was preserved. ${addedPeople} people and ${addedExpenses} expenses from the file may already have been added. ${error.message || ''}`
              : !oldDataRemovalCompleted
                ? oldDataRestored
                  ? `The replacement did not finish. Previous data was restored; imported records may also remain, so review the workspace before retrying. ${error.message || ''}`
                  : `The replacement did not finish, and previous data could not be fully restored. Please refresh and review the workspace. ${error.message || ''}`
                : `The replacement completed, but refreshing the workspace failed. The imported data is intact. ${error.message || ''}`
          );
          try {
            await loadSessionData(session.id);
          } catch (refreshError) {
            console.error('Could not refresh after import failure:', refreshError);
          }
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const requestDeleteSharedSession = () => {
    if (session?.session_type !== 'shared' || session.created_by !== currentUserId) {
      setAppError('Only the owner can delete this shared group.');
      return;
    }
    setConfirm({
      title: 'Delete shared group?',
      message: `Permanently delete "${session.title}" and all its people and expenses? This cannot be undone.`,
      onYes: async () => {
        setBusy(true);
        try {
          const personalSessionId = await runWithApiLoader(() => getOrCreatePersonalSession());
          await runWithApiLoader(() => deleteSharedSession(session.id));
          await activateSession(personalSessionId, { setDefaultTab: true });
          const url = new URL(window.location.href);
          url.searchParams.delete('invite');
          url.searchParams.delete('session');
          window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
          await loadAvailableSessions();
        } catch (error) {
          console.error('Could not delete shared group:', error);
          setAppError(error.message || 'Could not delete shared group.');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleExpenseConflict = () => {
    setConfirm({
      title: 'Expense modified by someone else',
      message:
        'Another member has updated or deleted this expense. Click OK to refresh the latest data. You can then review the changes and try again.',
      singleButton: true,
      onYes: async () => {
        await refreshData();
        setEditingExpenseId(null);
        resetExpenseForm();
      },
    });
  };

  const [splitAmong, setSplitAmong] = useState([]);
  useEffect(() => {
    setSplitAmong(roommates.map((roommate) => ({
      id: roommate.id,
      name: roommate.name,
      checked: true,
    })));
  }, [roommates]);

  const summary = useMemo(() => buildSummary(roommates, expenses), [roommates, expenses]);

  const addRoommate = async () => {
    const name = roommateInput.name.trim();
    if (!name) {
      setConfirm({ title: 'Name is required', message: 'Please enter a name for the roommate.', singleButton: true });
      return;
    }
    if (roommates.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      setConfirm({ title: 'Roommate already exists', message: 'That name is already on the list.', singleButton: true });
      return;
    }

    setBusy(true);
    try {
      const roommate = createRoommate(name, roommateInput.mobile.trim(), roommateInput.upiId.trim());
      await runWithApiLoader(() => saveRoommate(session.id, roommate));
      setRoommates((current) => [...current, roommate]);
      setRoommateInput({ name: '', mobile: '', upiId: '' });
    } catch (error) {
      setAppError(error.message || 'Could not add roommate.');
    } finally {
      setBusy(false);
    }
  };

  const removeRoommate = (roommateId) => {
    const roommate = roommates.find((r) => r.id === roommateId);
    if (!roommate) return;
    const hasExpenses = expenses.some((expense) =>
      expense.paidBy === roommate.id || expense.splitAmong.includes(roommate.id)
    );
    if (hasExpenses) {
      setConfirm({
        title: `Cannot delete roommate '${roommate.name}'`,
        message: `'${roommate.name}' has associated expenses. Delete those expenses before removing the roommate.`,
        singleButton: true,
      });
      return;
    }
    setConfirm({
      title: 'Remove roommate?',
      message: `Remove ${roommate.name}?`,
      onYes: async () => {
        try {
          await runWithApiLoader(() => removeRoommateFromDb(session.id, roommateId));
          setRoommates((current) => current.filter((r) => r.id !== roommateId));
        } catch (error) {
          setAppError(error.message || 'Could not remove roommate.');
        }
      },
    });
  };

  const clearAllNames = () => {
    setConfirm({
      title: 'Clear all people and expenses?',
      message: 'This will delete all expenses first, then remove all people from this shared session.',
      onYes: async () => {
        setBusy(true);
        try {
          await runWithApiLoader(async () => {
            for (const expense of expenses) {
              await removeExpenseFromDb(session.id, expense);
            }
            for (const roommate of roommates) {
              await removeRoommateFromDb(session.id, roommate.id);
            }
          });
          setExpenses([]);
          setRoommates([]);
          setEditingExpenseId(null);
          resetExpenseForm();
        } catch (error) {
          setAppError(error.message || 'Could not clear the group.');
          await refreshData();
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const resetExpenseForm = () => {
    setDesc('');
    setAmount('');
    setExpenseDate(getTodayDate());
    setPaidBy(roommates[0]?.id || '');
    setSplitAmong(roommates.map((roommate) => ({
      id: roommate.id, name: roommate.name, checked: true,
    })));
  };

  const addExpense = async () => {
    const descValue = desc.trim();
    const amountValue = amount.trim();

    if (!descValue) {
      setAppError('Please enter an expense description.');
      return;
    }

    if (!amountValue) {
      setAppError('Please enter an expense amount.');
      return;
    }

    if (!roommates.length) {
      setAppError('Please add at least one roommate before creating an expense.');
      setActiveTab('names');
      return;
    }

    if (!paidBy) {
      setAppError('Please select who paid for this expense.');
      return;
    }

    const parts = amountValue.split(/[,+]/).map((part) => part.trim()).filter(Boolean);
    if (!parts.every((part) => /^\d+(\.\d+)?$/.test(part))) {
      setConfirm({ title: 'Invalid amount', message: 'Use only numbers separated by commas or plus signs.', singleButton: true });
      return;
    }
    const parsedAmount = parts.reduce((sum, part) => sum + parseFloat(part), 0);
    const selected = splitAmong.filter((item) => item.checked).map((item) => item.id);
    if (!selected.length) {
      setConfirm({ title: 'Select someone to split with', message: 'Choose at least one roommate.', singleButton: true });
      return;
    }

    const expenseData = {
      desc: descValue,
      amount: parsedAmount,
      paidBy,
      splitAmong: selected,
      date: expenseDate || null,
    };

    setBusy(true);
    try {
      if (editingExpenseId) {
        const currentExpense = expenses.find((expense) => expense.id === editingExpenseId);
        if (!currentExpense) return;
        await runWithApiLoader(() => saveExpenseUpdate(session.id, { ...currentExpense, ...expenseData }));
      } else {
        await runWithApiLoader(() => saveExpense(session.id, expenseData));
      }
      await loadSessionData(session.id);
      setEditingExpenseId(null);
      resetExpenseForm();
    } catch (error) {
      console.error(error);

      if (error.message?.includes('EXPENSE_CONFLICT')) {
        handleExpenseConflict();
      } else {
        setAppError(error.message || 'Could not save expense.');
      }
    } finally {
      setBusy(false);
    }
  };

  const editExpense = (expenseId) => {
    const item = expenses.find((expense) => expense.id === expenseId);
    if (!item) return;
    setEditingExpenseId(expenseId);
    setDesc(item.desc);
    setAmount(String(item.amount));
    setExpenseDate(item.date || '');
    setPaidBy(item.paidBy);
    setSplitAmong(roommates.map((roommate) => ({
      id: roommate.id,
      name: roommate.name,
      checked: item.splitAmong.includes(roommate.id),
    })));
    setActiveTab('split');
  };

  const cancelExpenseEdit = () => {
    setEditingExpenseId(null);
    resetExpenseForm();
  };

  const deleteExpense = (expenseId) => {
    const expense = expenses.find((item) => item.id === expenseId);
    if (!expense) return;
    setConfirm({
      title: 'Delete expense?',
      message: `Delete "${expense.desc}"? This action cannot be undone.`,
      onYes: async () => {
        setBusy(true);
        try {
          await runWithApiLoader(() => removeExpenseFromDb(session.id, expense));
          setExpenses((current) => current.filter((item) => item.id !== expenseId));
          if (editingExpenseId === expenseId) cancelExpenseEdit();
        } catch (error) {
          if (error.message?.includes('EXPENSE_CONFLICT')) {
            handleExpenseConflict();
          } else {
            setAppError(error.message || 'Could not delete expense.');
            await refreshData();
          }
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const updateRoommate = async (roommateId, updatedRoommate) => {
    try {
      const saved = await runWithApiLoader(() =>
        saveRoommateUpdate(session.id, roommateId, updatedRoommate)
      );
      setRoommates((current) => current.map((roommate) =>
        roommate.id === roommateId ? {
          ...roommate,
          name: saved.name,
          mobile: saved.mobile || '',
          upiId: saved.upi_id || '',
        } : roommate
      ));
    } catch (error) {
      setAppError(error.message || 'Could not update roommate.');
    }
  };

  const deleteAllExpenses = () => {
    setConfirm({
      title: 'Delete all expenses?',
      message: 'This action cannot be undone.',
      onYes: async () => {
        setBusy(true);
        try {
          await runWithApiLoader(async () => {
            for (const expense of expenses) {
              await removeExpenseFromDb(session.id, expense);
            }
          });
          setExpenses([]);
          if (editingExpenseId) cancelExpenseEdit();
        } catch (error) {
          setAppError(error.message || 'Could not delete all expenses.');
          await refreshData();
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handlers = useSwipeable({
    onSwiped: ({ dir, deltaX, deltaY, event }) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, button, [contenteditable="true"]')) return;

      const horizontal = Math.abs(deltaX);
      const vertical = Math.abs(deltaY);
      if (horizontal < 50 || horizontal < vertical * 3) return;
      const currentIndex = tabOrder.indexOf(activeTab);
      if (dir === 'Left' && currentIndex < tabOrder.length - 1) setActiveTab(tabOrder[currentIndex + 1]);
      if (dir === 'Right' && currentIndex > 0) setActiveTab(tabOrder[currentIndex - 1]);
    },
    preventScrollOnSwipe: false,
    trackTouch: true,
  });

  if (loading) {
    return <FullScreenLoader label="Loading your workspace..." />;
  }

  if (appError && !session) {
    return (
      <div className="min-h-screen grid place-items-center p-6">
        <div className="max-w-lg rounded-2xl border bg-white p-6 shadow">
          <h2 className="text-xl font-semibold">Shared Session is expired</h2>
          <p className="mt-2 text-sm text-red-600">{ 'Please contact the shared expense owner to get latest.' || appError}</p>
          <div className="mt-4 flex gap-3">
            <button className="btn-primary" onClick={() => window.location.reload()}>Try again</button>
            <a href="/" className="btn-secondary border-primary">Home</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-800" {...handlers}>
      <Header darkTheme={darkTheme} onToggleTheme={() => setDarkTheme((value) => !value)} />
      <div className="mx-auto max-w-6xl px-4 pb-10 md:px-6 xl:px-0">
        {session && (
          <SessionBar
            session={session}
            sessions={availableSessions}
            busy={busy || apiLoading}
            onRefresh={refreshData}
            onSwitchSession={switchSession}
            onCreateShared={createNewSharedSession}
            onExport={exportSessionData}
            onImport={importSessionFile}
            onDelete={requestDeleteSharedSession}
            isOwner={session.created_by === currentUserId}
          />
        )}
        {appError && (
          <div className="my-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {appError}
            <button className="ml-3 font-semibold underline" onClick={() => setAppError('')}>Dismiss</button>
          </div>
        )}
        <main>
          <Tabs activeTab={activeTab} onChange={setActiveTab} />
          <section>
            {activeTab === 'names' && (
              <RoommatePanel
                roommates={roommates}
                roommateInput={roommateInput}
                setRoommateInput={setRoommateInput}
                addRoommate={addRoommate}
                removeRoommate={removeRoommate}
                clearAllNames={clearAllNames}
                updateRoommate={updateRoommate}
                busy={busy || apiLoading}
              />
            )}
            {activeTab === 'split' && (
              <ExpensePanel
                desc={desc}
                setDesc={setDesc}
                amount={amount}
                setAmount={setAmount}
                expenseDate={expenseDate}
                setExpenseDate={setExpenseDate}
                paidBy={paidBy}
                setPaidBy={setPaidBy}
                roommates={roommates}
                splitAmong={splitAmong}
                setSplitAmong={setSplitAmong}
                addExpense={addExpense}
                editingExpenseId={editingExpenseId}
                cancelEdit={cancelExpenseEdit}
                expenses={expenses}
                editExpense={editExpense}
                deleteExpense={deleteExpense}
                deleteAllExpenses={deleteAllExpenses}
                busy={busy || apiLoading}
                session={session}
              />
            )}
            {activeTab === 'detailed' && (
              <DetailedPanel
                roommates={roommates}
                expenses={expenses}
                showTransactions={showTransactions}
                setShowTransactions={setShowTransactions}
              />
            )}
            {activeTab === 'payment' && <Payment summary={summary} roommates={roommates} setActiveTab={setActiveTab} />}
          </section>
        </main>
      </div>
      <Footer />
      <ConfirmDialog
        confirm={confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          const action = confirm?.onYes;
          setConfirm(null);
          if (action) await action();
        }}
        showOnlyOkay={confirm?.singleButton}
      />
      {apiLoading && <FullScreenLoader label="Loading your data..." />}
    </div>
  );
}

export default App;
