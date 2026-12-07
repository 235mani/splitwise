import { useState } from 'react';
import {
  RefreshCw,
  Check,
  Plus,
  Info,
  Share2,
  UserRound,
  UsersRound,
} from 'lucide-react';

export default function SessionBar({
  session,
  sessions = [],
  busy,
  onRefresh,
  onSwitchSession,
  onCreateShared,
}) {
  const [inviteStatus, setInviteStatus] = useState('');
  const [inviteFailed, setInviteFailed] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const isPersonal = session?.session_type === 'personal';
  const WorkspaceIcon = isPersonal ? UserRound : UsersRound;
  const workspaceInfo = isPersonal
    ? 'Only your personal expenses are shown here.'
    : 'Changes are shared with everyone in this group.';
  const inviteUrl = session?.invite_token
    ? `${window.location.origin}${window.location.pathname}?invite=${session.invite_token}`
    : '';

  const shareInvite = async () => {
    setInviteStatus('');
    setInviteFailed(false);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Join ${session.title} on Splitwise`,
          text: `Join my shared expense group "${session.title}" on Splitwise.`,
          url: inviteUrl,
        });
        setInviteFailed(false);
        setInviteStatus('Invite shared');
      } else {
        await navigator.clipboard.writeText(inviteUrl);
        setInviteFailed(false);
        setInviteStatus('Invite link copied');
      }
      window.setTimeout(() => setInviteStatus(''), 1800);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Could not share invite link:', error);
      setInviteFailed(true);
      setInviteStatus('Could not share invite link');
      window.setTimeout(() => setInviteStatus(''), 2500);
    }
  };

  const personalSessions = sessions.filter((item) => item.session_type === 'personal');
  const sharedSessions = sessions.filter((item) => item.session_type !== 'personal');

  return (
    <div className={`workspace-session-bar ${isPersonal ? 'workspace-session-personal' : 'workspace-session-shared'} my-4 flex items-center justify-between rounded-2xl border bg-white/90 shadow-sm`}>
      <div className="workspace-session-left">
        <div className={`workspace-mode-chip ${isPersonal ? 'workspace-personal' : 'workspace-shared'}`}>
          <WorkspaceIcon className="h-4 w-4" />
          <span className="workspace-label-long">
            {isPersonal ? 'Personal workspace' : 'Shared workspace'}
          </span>
          <span className="workspace-label-short">{isPersonal ? 'Personal' : 'Shared'}</span>
        </div>
        <select
          aria-label="Switch workspace"
          value={session.id}
          onChange={(event) => onSwitchSession?.(event.target.value)}
          disabled={busy}
          className="workspace-switcher"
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
        <div className={`workspace-info-container ${infoOpen ? 'is-open' : ''}`}>
          <button
            type="button"
            className="workspace-info-button"
            onClick={() => setInfoOpen((open) => !open)}
            aria-label={workspaceInfo}
            aria-expanded={infoOpen}
            aria-controls="workspace-info-tooltip"
            aria-describedby={infoOpen ? 'workspace-info-tooltip' : undefined}
            title={workspaceInfo}
            onBlur={() => setInfoOpen(false)}
          >
            <Info className="h-4 w-4" />
          </button>
          <div
            id="workspace-info-tooltip"
            className="workspace-info-popover"
            role="tooltip"
          >
            {workspaceInfo}
          </div>
        </div>
      </div>

      <div className="workspace-session-actions">
        <button
          type="button"
          onClick={onCreateShared}
          disabled={busy}
          className="icon-tooltip workspace-icon-button"
          title="Create a shared group"
          aria-label="Create a shared group"
          data-tooltip="Create a shared group"
        >
          <Plus className="h-4 w-4" />
        </button>
        {!isPersonal && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
            className="icon-tooltip workspace-icon-button"
            title="Refresh shared workspace data"
            aria-label="Refresh shared workspace data"
            data-tooltip="Refresh shared workspace data"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          </button>
        )}
        {!isPersonal && inviteUrl && (
          <button
            type="button"
            onClick={shareInvite}
            className="icon-tooltip workspace-icon-button"
            title={inviteStatus || 'Share invite link'}
            aria-label={inviteStatus || 'Share invite link'}
            data-tooltip={inviteStatus || 'Share invite link'}
          >
            {inviteStatus && !inviteFailed
              ? <Check className="h-4 w-4" />
              : <Share2 className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
