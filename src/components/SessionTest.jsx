import { useState } from 'react';

import {
  createSharedSession,
  joinSharedSession,
  getMySessions,
} from '../services/sessionService';

function SessionTest() {
  const [title, setTitle] = useState('Goa Trip 2026');
  const [inviteToken, setInviteToken] = useState('');

  const [createdSession, setCreatedSession] = useState(null);
  const [sessions, setSessions] = useState([]);

  const [status, setStatus] = useState('');

  const handleCreate = async () => {
    try {
      setStatus('Creating session...');

      const result = await createSharedSession(title);

      setCreatedSession(result);
      setInviteToken(result.invite_token);

      localStorage.setItem(
        'activeSessionId',
        result.session_id
      );

      setStatus('Session created successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleJoin = async () => {
    try {
      setStatus('Joining session...');

      const sessionId = await joinSharedSession(
        inviteToken.trim()
      );

      localStorage.setItem(
        'activeSessionId',
        sessionId
      );

      setStatus(`Successfully joined session: ${sessionId}`);

      await handleFetch();
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleFetch = async () => {
    try {
      const result = await getMySessions();

      setSessions(result);
      setStatus(`Fetched ${result.length} session(s).`);
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const copyInviteToken = async () => {
    await navigator.clipboard.writeText(inviteToken);
    setStatus('Invitation token copied!');
  };

  return (
    <div className="m-4 space-y-4 rounded-lg border p-4">

      <h2 className="text-xl font-bold">
        Shared Session Test
      </h2>

      {/* Create session */}

      <div className="space-y-2">
        <h3 className="font-semibold">Create Session</h3>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Session name"
          className="w-full rounded border p-2"
        />

        <button
          onClick={handleCreate}
          className="rounded bg-green-600 px-4 py-2 text-white"
        >
          Create Shared Session
        </button>
      </div>

      {/* Created session */}

      {createdSession && (
        <div className="break-all rounded bg-gray-100 p-3 text-sm">
          <p>
            <strong>Session ID:</strong>
            {' '}{createdSession.session_id}
          </p>

          <p>
            <strong>Invite Token:</strong>
            {' '}{createdSession.invite_token}
          </p>

          <button
            onClick={copyInviteToken}
            className="mt-2 rounded bg-blue-600 px-3 py-1 text-white"
          >
            Copy Invitation Token
          </button>
        </div>
      )}

      <hr />

      {/* Join session */}

      <div className="space-y-2">
        <h3 className="font-semibold">Join Session</h3>

        <input
          value={inviteToken}
          onChange={(e) => setInviteToken(e.target.value)}
          placeholder="Paste invitation token"
          className="w-full rounded border p-2"
        />

        <button
          onClick={handleJoin}
          className="rounded bg-purple-600 px-4 py-2 text-white"
        >
          Join Shared Session
        </button>
      </div>

      <hr />

      {/* Fetch sessions */}

      <button
        onClick={handleFetch}
        className="rounded bg-blue-600 px-4 py-2 text-white"
      >
        Fetch My Sessions
      </button>

      <p className="text-sm font-medium">{status}</p>

      {sessions.map((session) => (
        <div
          key={session.id}
          className="break-all border-b py-2 text-sm"
        >
          <p><strong>{session.title}</strong></p>
          <p>Session ID: {session.id}</p>
        </div>
      ))}

    </div>
  );
}

export default SessionTest;