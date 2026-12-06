import { supabase } from '../lib/supabase';

// Fetch all roommates belonging to a session
export const getRoommates = async (sessionId) => {
  const { data, error } = await supabase
    .from('roommates')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) throw error;

  return data.map((roommate) => ({
    id: roommate.id,
    name: roommate.name,
    mobile: roommate.mobile || '',
    upiId: roommate.upi_id || '',
  }));
};

// Add roommate
export const addRoommate = async (sessionId, roommate) => {
  const { data, error } = await supabase
    .from('roommates')
    .insert({
      session_id: sessionId,
      id: roommate.id,
      name: roommate.name,
      mobile: roommate.mobile || '',
      upi_id: roommate.upiId || '',
    })
    .select()
    .single();

  if (error) throw error;

  return data;
};

// Update roommate
export const updateRoommate = async (
  sessionId,
  roommateId,
  updates
) => {
  const { data, error } = await supabase
    .from('roommates')
    .update({
      name: updates.name,
      mobile: updates.mobile || '',
      upi_id: updates.upiId || '',
      updated_at: new Date().toISOString(),
    })
    .eq('session_id', sessionId)
    .eq('id', roommateId)
    .select()
    .single();

  if (error) throw error;

  return data;
};

// Delete roommate
export const deleteRoommate = async (
  sessionId,
  roommateId
) => {
  const { error } = await supabase
    .from('roommates')
    .delete()
    .eq('session_id', sessionId)
    .eq('id', roommateId);

  if (error) throw error;
};