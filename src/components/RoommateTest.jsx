import { useEffect, useState } from 'react';

import {
  getRoommates,
  addRoommate,
  updateRoommate,
  deleteRoommate,
} from '../services/roommateService';

function RoommateTest() {
  const [sessionId, setSessionId] = useState('');
  const [roommates, setRoommates] = useState([]);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [upiId, setUpiId] = useState('');

  const [status, setStatus] = useState('');

  useEffect(() => {
    const activeSession = localStorage.getItem('activeSessionId');

    if (activeSession) {
      setSessionId(activeSession);
    } else {
      setStatus('No active session found. Join or create a session first.');
    }
  }, []);

  const handleFetch = async () => {
    try {
      setStatus('Fetching roommates...');

      const result = await getRoommates(sessionId);

      setRoommates(result);
      setStatus(`Fetched ${result.length} roommate(s).`);
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleAdd = async () => {
    try {
      if (!name.trim()) {
        setStatus('Please enter a roommate name.');
        return;
      }

      setStatus('Adding roommate...');

      const roommate = {
        id: crypto.randomUUID(),
        name: name.trim(),
        mobile: mobile.trim(),
        upiId: upiId.trim(),
      };

      await addRoommate(sessionId, roommate);

      setName('');
      setMobile('');
      setUpiId('');

      await handleFetch();

      setStatus('Roommate added successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleUpdate = async (roommate) => {
    try {
      const updatedName = `${roommate.name} Updated`;

      await updateRoommate(sessionId, roommate.id, {
        ...roommate,
        name: updatedName,
      });

      await handleFetch();

      setStatus('Roommate updated successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  const handleDelete = async (roommateId) => {
    try {
      if (!window.confirm('Delete this roommate?')) return;

      await deleteRoommate(sessionId, roommateId);

      await handleFetch();

      setStatus('Roommate deleted successfully!');
    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.message}`);
    }
  };

  if (!sessionId) {
    return <p className="m-4">{status}</p>;
  }

  return (
    <div className="m-4 space-y-4 rounded-lg border p-4">

      <h2 className="text-xl font-bold">
        Roommate Database Test
      </h2>

      <p className="break-all text-xs text-gray-500">
        Active Session: {sessionId}
      </p>

      <hr />

      <h3 className="font-semibold">Add Roommate</h3>

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name"
        className="w-full rounded border p-2"
      />

      <input
        value={mobile}
        onChange={(e) => setMobile(e.target.value)}
        placeholder="Mobile"
        className="w-full rounded border p-2"
      />

      <input
        value={upiId}
        onChange={(e) => setUpiId(e.target.value)}
        placeholder="UPI ID"
        className="w-full rounded border p-2"
      />

      <button
        onClick={handleAdd}
        className="rounded bg-green-600 px-4 py-2 text-white"
      >
        Add Roommate
      </button>

      <hr />

      <button
        onClick={handleFetch}
        className="rounded bg-blue-600 px-4 py-2 text-white"
      >
        Fetch Roommates
      </button>

      <p className="font-medium">{status}</p>

      <div className="space-y-3">
        {roommates.map((roommate) => (
          <div
            key={roommate.id}
            className="rounded border p-3"
          >
            <p><strong>{roommate.name}</strong></p>
            <p>Mobile: {roommate.mobile || '-'}</p>
            <p>UPI: {roommate.upiId || '-'}</p>
            <p className="break-all text-xs text-gray-500">
              ID: {roommate.id}
            </p>

            <div className="mt-2 flex gap-2">
              <button
                onClick={() => handleUpdate(roommate)}
                className="rounded bg-orange-500 px-3 py-1 text-white"
              >
                Update
              </button>

              <button
                onClick={() => handleDelete(roommate.id)}
                className="rounded bg-red-600 px-3 py-1 text-white"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

export default RoommateTest;