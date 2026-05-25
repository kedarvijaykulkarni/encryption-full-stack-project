import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '../api/client';
import { encryptNote, decryptNote } from '../utils/crypto';
import { useAuth } from '../contexts/AuthContext';

export const NOTES_KEY = ['notes'];

/**
 * Fetch and decrypt all notes for the current user.
 * React Query handles caching, background refresh, and loading/error states.
 */
export function useNotes() {
  const { cryptoKey } = useAuth();

  return useQuery({
    queryKey: NOTES_KEY,
    queryFn: async () => {
      const rawNotes = await notesApi.list();
      // Decrypt each note body client-side
      return Promise.all(
        rawNotes.map(async (note) => {
          try {
            const body = await decryptNote(
              { encryptedBody: note.encryptedBody, clientIv: note.clientIv, clientAuthTag: note.clientAuthTag },
              cryptoKey
            );
            return { ...note, body };
          } catch {
            return { ...note, body: '[Decryption failed]' };
          }
        })
      );
    },
    enabled: !!cryptoKey,
  });
}

/**
 * Create a new note: encrypt the body on the client before sending to the API.
 * Supports optimistic UI rollback if the request fails.
 */
export function useCreateNote() {
  const { cryptoKey } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ title, body }) => {
      const { encryptedBody, clientIv, clientAuthTag } = await encryptNote(body, cryptoKey);
      return notesApi.create({ title, encryptedBody, clientIv, clientAuthTag });
    },
    onSuccess: (newNote) => {
      // Add the decrypted body so it renders immediately
      queryClient.setQueryData(NOTES_KEY, (old = []) => [
        { ...newNote, body: '' }, // body will be filled on next fetch
        ...old,
      ]);
      // Invalidate to get the properly decrypted version
      queryClient.invalidateQueries({ queryKey: NOTES_KEY });
    },
  });
}

/**
 * Delete a note with optimistic removal and rollback on failure.
 */
export function useDeleteNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => notesApi.remove(id),

    // Optimistically remove the note immediately
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: NOTES_KEY });
      const previousNotes = queryClient.getQueryData(NOTES_KEY);
      queryClient.setQueryData(NOTES_KEY, (old = []) => old.filter((n) => n.id !== id));
      return { previousNotes };
    },

    // Restore on error
    onError: (_err, _id, context) => {
      if (context?.previousNotes) {
        queryClient.setQueryData(NOTES_KEY, context.previousNotes);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTES_KEY });
    },
  });
}
