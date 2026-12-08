import { useRef, useState } from 'react';
import {
  RefreshCw,
  Check,
  Download,
  Plus,
  Info,
  Share2,
  UserRound,
  UsersRound,
  Upload,
  Trash2,
} from 'lucide-react';

export default function SessionBar({
  session,
  sessions = [],
  busy,
  onRefresh,
  onSwitchSession,
  onCreateShared,
  onExport,
  onImport,
  onDelete,
  isOwner,
}) {
  const [inviteStatus, setInviteStatus] = useState('');
  const [inviteFailed, setInviteFailed] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const fileInputRef = useRef(null);
  const groupTitleInputRef = useRef(null);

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

  const submitCreateGroup = async (event) => {
    event.preventDefault();
    const title = groupTitle.trim();
    if (!title || busy) return;

    groupTitleInputRef.current?.blur();
    await onCreateShared?.(title);
    setCreateGroupOpen(false);
    setGroupTitle('');
  };

  const closeCreateGroup = () => {
    groupTitleInputRef.current?.blur();
    setCreateGroupOpen(false);
    setGroupTitle('');
  };

  return (
    <div className={`workspace-session-bar ${createGroupOpen ? 'workspace-session-modal-open' : ''} ${isPersonal ? 'workspace-session-personal' : 'workspace-session-shared'} my-4 flex items-center justify-between rounded-2xl border bg-white/90 shadow-sm`}>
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
          onClick={() => {
            setGroupTitle('');
            setCreateGroupOpen(true);
          }}
          disabled={busy}
          className="icon-tooltip workspace-icon-button workspace-action-button"
          title={createGroupOpen ? undefined : 'Create a shared group'}
          aria-label="Create a shared group"
          data-tooltip="Create a shared group"
        >
          <Plus className="h-4 w-4" />
          <span className="workspace-action-label">New group</span>
        </button>
        {!isPersonal && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
            className="icon-tooltip workspace-icon-button workspace-action-button"
            title="Refresh workspace and group list"
            aria-label="Refresh workspace and group list"
            data-tooltip="Refresh workspace and group list"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            <span className="workspace-action-label">Refresh</span>
          </button>
        )}
        {!isPersonal && inviteUrl && (
          <button
            type="button"
            onClick={shareInvite}
            className="icon-tooltip workspace-icon-button workspace-action-button"
            title={inviteStatus || 'Share invite link'}
            aria-label={inviteStatus || 'Share invite link'}
            data-tooltip={inviteStatus || 'Share invite link'}
          >
            {inviteStatus && !inviteFailed
              ? <Check className="h-4 w-4" />
              : <Share2 className="h-4 w-4" />}
            <span className="workspace-action-label">Invite</span>
          </button>
        )}
        <button
          type="button"
          onClick={onExport}
          disabled={busy}
          className="icon-tooltip workspace-icon-button workspace-action-button"
          title="Export people and expenses"
          aria-label="Export people and expenses"
          data-tooltip="Export people and expenses"
        >
          <Upload className="h-4 w-4" />
          <span className="workspace-action-label">Export</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          className="icon-tooltip workspace-icon-button workspace-action-button"
          title="Import people and expenses"
          aria-label="Import people and expenses"
          data-tooltip="Import people and expenses"
        >
          <Download className="h-4 w-4" />
          <span className="workspace-action-label">Import</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label="Choose a Splitwise export file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onImport?.(file);
          }}
        />
        {!isPersonal && isOwner && (
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="icon-tooltip workspace-icon-button workspace-action-button text-red-600"
            title="Delete shared group"
            aria-label="Delete shared group"
            data-tooltip="Delete shared group"
          >
            <Trash2 className="h-4 w-4" />
            <span className="workspace-action-label">Delete</span>
          </button>
        )}
      </div>
      {createGroupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-group-title"
            onSubmit={submitCreateGroup}
            className="w-full max-w-md rounded-[26px] border border-white/70 bg-white p-6 shadow-2xl"
          >
            <h2 id="create-group-title" className="text-xl font-semibold text-ink">
              Create a shared group
            </h2>
            <label htmlFor="shared-group-name" className="mt-4 mb-2 block text-sm font-semibold text-slate-700">
              Group name
            </label>
            <input
              ref={groupTitleInputRef}
              id="shared-group-name"
              value={groupTitle}
              onChange={(event) => setGroupTitle(event.target.value)}
              className="input-premium"
              placeholder="e.g. Goa trip"
              autoComplete="off"
              disabled={busy}
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeCreateGroup}
                className="btn-secondary"
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={busy || !groupTitle.trim()}
              >
                Create group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
