import { useState } from 'react';

/**
 * Form for creating a new note.
 * Calls onSubmit({ title, body }) – encryption happens in useCreateNote.
 */
export default function NoteForm({ onSubmit, isLoading }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState({});

  function validate() {
    const errs = {};
    if (!title.trim()) errs.title = 'Title is required';
    if (!body.trim()) errs.body = 'Note body is required';
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    await onSubmit({ title: title.trim(), body: body.trim() });
    setTitle('');
    setBody('');
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-3">
      <h3 className="font-semibold text-gray-800 text-sm">New Note</h3>

      <div>
        <input
          type="text"
          className={`input text-sm ${errors.title ? 'border-red-400' : ''}`}
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={255}
        />
        {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
      </div>

      <div>
        <textarea
          className={`input text-sm resize-none h-28 ${errors.body ? 'border-red-400' : ''}`}
          placeholder="Write your note here… it will be encrypted before leaving your browser."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {errors.body && <p className="mt-1 text-xs text-red-600">{errors.body}</p>}
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={isLoading}>
          {isLoading ? 'Saving…' : 'Save note'}
        </button>
      </div>
    </form>
  );
}
