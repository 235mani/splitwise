import { useState } from 'react';
import { getAnonymousUser } from '../lib/auth';

function SupabaseTest() {
  const [status, setStatus] = useState('Not tested');
  const [userId, setUserId] = useState('');

  const testConnection = async () => {
    try {
      setStatus('Connecting...');

      const user = await getAnonymousUser();

      setUserId(user.id);
      setStatus('Anonymous authentication successful!');
    } catch (error) {
      console.error(error);
      setStatus(`Failed: ${error.message}`);
    }
  };

  return (
    <div className="m-4 rounded-lg border p-4">
      <h3 className="font-bold">Supabase Connection Test</h3>

      <button
        onClick={testConnection}
        className="mt-3 rounded bg-blue-600 px-4 py-2 text-white"
      >
        Test Supabase Connection
      </button>

      <p className="mt-3">{status}</p>

      {userId && (
        <p className="mt-2 break-all text-sm">
          Anonymous User ID: {userId}
        </p>
      )}
    </div>
  );
}

export default SupabaseTest;