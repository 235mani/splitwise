import { useState } from 'react';
import { Copy, RefreshCw, Check, Plus } from 'lucide-react';

export default function SessionBar({
  session,
  sessions = [],
  busy,
  onRefresh,
  onSwitchSession,
  onCreateShared,
}) {
  const [copied, setCopied] = useState(false);

  const isPersonal = session?.session_type === 'personal';
  const inviteUrl = session?.invite_token
    ? `${window.location.origin}${window.location.pathname}?invite=${session.invite_token}`
    : '';

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error('Could not copy invite link:', error);
    }
  };

  const personalSessions = sessions.filter((item) => item.session_type === 'personal');
  const sharedSessions = sessions.filter((item) => item.session_type !== 'personal');

  return (
    <div className="my-4 flex flex-col gap-3 rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600">
          {isPersonal ? 'Personal workspace' : 'Shared group'}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h2 className="truncate text-lg font-semibold text-slate-800">{session.title}</h2>
          <select
            aria-label="Switch workspace"
            value={session.id}
            onChange={(event) => onSwitchSession?.(event.target.value)}
            disabled={busy}
            className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700"
          >
            {personalSessions.length > 0 && (
              <optgroup label="Personal">
                {personalSessions.map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </optgroup>
            )}
            {sharedSessions.length > 0 && (
              <optgroup label="Shared groups">
                {sharedSessions.map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
        <p className="text-xs text-slate-500">
          {isPersonal
            ? 'Only your personal expenses are shown here.'
            : 'Changes are shared with everyone in this group.'}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        <button
          type="button"
          onClick={onCreateShared}
          disabled={busy}
          className="btn-secondary inline-flex items-center gap-2"
          title="Create a shared group"
        >
          <Plus className="h-4 w-4" />
          New group
        </button>
        {!isPersonal && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
            className="btn-secondary inline-flex items-center gap-2"
            title="Refresh workspace data"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
        {!isPersonal && inviteUrl && (
          <button
            type="button"
            onClick={copyInvite}
            className="btn-primary inline-flex items-center gap-2"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Invite'}
          </button>
        )}
      </div>
    </div>
  );
}
