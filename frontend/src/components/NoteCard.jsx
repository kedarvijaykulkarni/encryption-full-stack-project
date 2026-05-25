import { useState } from 'react';

/**
 * Displays a single note with title, body preview, date, and a delete button.
 * Deletion requires a confirmation step before firing onDelete.
 */
export default function NoteCard({ note, onDelete, isDeleting }) {
  const [confirming, setConfirming] = useState(false);

  const preview = note.body
    ? note.body.slice(0, 120) + (note.body.length > 120 ? '…' : '')
    : '';

  const dateStr = new Date(note.createdAt).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });

  return (
    <div className="card flex flex-col gap-2 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-gray-800 text-sm leading-snug flex-1 truncate">
          {note.title}
        </h3>
        <span className="shrink-0 text-xs text-gray-400">{dateStr}</span>
      </div>

      {preview && (
        <p className="text-sm text-gray-500 leading-relaxed">{preview}</p>
      )}

      <div className="mt-2 flex justify-end">
        {confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Delete this note?</span>
            <button
              onClick={() => onDelete(note.id)}
              disabled={isDeleting}
              className="btn-danger text-xs py-1 px-3"
            >
              {isDeleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="btn-secondary text-xs py-1 px-3"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="text-xs text-red-500 hover:text-red-700 hover:underline transition-colors"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
