import { supabase } from '../lib/supabase';
import { getAnonymousUser } from '../lib/auth';

// Create a new shared session
export const createSharedSession = async (title) => {
  await getAnonymousUser();

  const { data, error } = await supabase.rpc(
    'create_shared_session',
    { p_title: title }
  );

  if (error) throw error;

  const created = Array.isArray(data) ? data[0] : data;
  if (!created?.session_id && !created?.id) {
    throw new Error('The create_shared_session function did not return a session ID.');
  }

  return created;
};

// Join an existing session
export const joinSharedSession = async (inviteToken) => {
  await getAnonymousUser();

  const { data, error } = await supabase.rpc(
    'join_shared_session',
    { p_invite_token: inviteToken }
  );

  if (error) throw error;

  return data;
};

// Fetch all sessions belonging to current user
export const getMySessions = async () => {
  const user = await getAnonymousUser();

  // First resolve the sessions this anonymous user has actually joined.
  const { data: memberships, error: membershipError } = await supabase
    .from('session_members')
    .select('session_id')
    .eq('user_id', user.id);

  if (membershipError) throw membershipError;

  const sessionIds = [...new Set((memberships || []).map((row) => row.session_id))];
  if (!sessionIds.length) return [];

  const { data, error } = await supabase
    .from('shared_sessions')
    .select('*')
    .in('id', sessionIds)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
};

// Fetch one session
export const getSharedSession = async (sessionId) => {
  const { data, error } = await supabase
    .from('shared_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) throw error;

  return data;
};

// Get or create the current user's personal session.
export const getOrCreatePersonalSession = async () => {
  await getAnonymousUser();

  const { data, error } = await supabase.rpc(
    'get_or_create_personal_session'
  );

  if (error) throw error;

  return data;
};

export const deleteSharedSession = async (sessionId) => {
  const user = await getAnonymousUser();
  const { data, error } = await supabase
    .from('shared_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('created_by', user.id)
    .eq('session_type', 'shared')
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('Only the owner can delete this shared group, or it no longer exists.');
  }
};
