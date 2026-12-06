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

  return data[0];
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
  const { data, error } = await supabase
    .from('shared_sessions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data;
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