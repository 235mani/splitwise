import { useState } from 'react';
import {
  createSharedSession,
  getMySessions,
  getSharedSession
} from '../services/sessionService';

function DatabaseTest() {
  const [session, setSession] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [status, setStatus] = useState('');

  const handleCreate = async () => {
    try {
      setStatus('Creating session...');

      const result = await createSharedSession('My Test Session');

      setSession(result);
      setStatus('Session created successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleFetch = async () => {
    try {
      if (!session) {
        setStatus('Create a session first');
        return;
      }

      const result = await getSharedSession(session.id);

      setSession(result);
      setStatus('Session fetched successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleFetchAll = async () => {
    try {
      const result = await getMySessions();

      setSessions(result);
      setStatus(`Fetched ${result.length} session(s)`);
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  return (
    <div className="m-4 space-y-4 rounded-lg border p-4">
      <h2 className="text-lg font-bold">
        Supabase Database Test
      </h2>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleCreate}
          className="rounded bg-green-600 px-4 py-2 text-white"
        >
          Create Session
        </button>

        <button
          onClick={handleFetch}
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          Fetch Session
        </button>

        <button
          onClick={handleFetchAll}
          className="rounded bg-purple-600 px-4 py-2 text-white"
        >
          Fetch My Sessions
        </button>
      </div>

      <p>{status}</p>

      {session && (
        <div className="rounded bg-gray-100 p-3 text-sm">
          <p><strong>Session ID:</strong> {session.id}</p>
          <p><strong>Title:</strong> {session.title}</p>
          <p><strong>Created By:</strong> {session.created_by}</p>
          <p><strong>Version:</strong> {session.version}</p>
        </div>
      )}

      {sessions.length > 0 && (
        <div>
          <h3 className="font-semibold">My Sessions</h3>

          {sessions.map((item) => (
            <div key={item.id} className="border-b py-2 text-sm">
              {item.title} — {item.id}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default DatabaseTest;