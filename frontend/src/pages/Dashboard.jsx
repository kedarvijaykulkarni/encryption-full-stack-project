import { useAuth } from '../contexts/AuthContext';
import { useNotes, useCreateNote, useDeleteNote } from '../hooks/useNotes';
import NoteCard from '../components/NoteCard';
import NoteForm from '../components/NoteForm';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { data: notes = [], isLoading, isError } = useNotes();
  const createNote = useCreateNote();
  const deleteNote = useDeleteNote();

  async function handleCreate(payload) {
    await createNote.mutateAsync(payload);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top navigation bar */}
      <nav className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔒</span>
          <span className="font-bold text-gray-900">SecureVault</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500 hidden sm:block">{user?.email}</span>
          <button onClick={logout} className="btn-secondary text-xs py-1.5 px-3">
            Sign out
          </button>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* New note form */}
        <NoteForm onSubmit={handleCreate} isLoading={createNote.isPending} />

        {/* Notes list section */}
        <section>
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
            Your Notes
          </h2>

          {/* Loading state */}
          {isLoading && (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
                  <div className="h-3 bg-gray-100 rounded w-3/4" />
                </div>
              ))}
            </div>
          )}

          {/* Error state */}
          {isError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              Failed to load notes. Please refresh and try again.
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !isError && notes.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <div className="text-4xl mb-3">📝</div>
              <p className="text-sm font-medium">No notes yet</p>
              <p className="text-xs mt-1">Create your first encrypted note above.</p>
            </div>
          )}

          {/* Notes grid */}
          {!isLoading && notes.length > 0 && (
            <div className="space-y-3">
              {notes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onDelete={(id) => deleteNote.mutate(id)}
                  isDeleting={deleteNote.isPending && deleteNote.variables === note.id}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
