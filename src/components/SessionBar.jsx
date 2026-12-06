import { useState } from 'react';
import { Copy, RefreshCw, Check } from 'lucide-react';

export default function SessionBar({ session, busy, onRefresh }) {
  const [copied, setCopied] = useState(false);

  const inviteUrl = `${window.location.origin}${window.location.pathname}?invite=${session.invite_token}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error('Could not copy invite link:', error);
    }
  };

  return (
    <div className="my-4 flex flex-col gap-3 rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600">Shared group</p>
        <h2 className="truncate text-lg font-semibold text-slate-800">{session.title}</h2>
        <p className="text-xs text-slate-500">Anyone with the invitation link can join this group.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          className="btn-secondary inline-flex items-center gap-2"
          title="Refresh shared data"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          Refresh
        </button>
        <button
          type="button"
          onClick={copyInvite}
          className="btn-primary inline-flex items-center gap-2"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Invite'}
        </button>
      </div>
    </div>
  );
}
