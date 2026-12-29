'use client';

import { useState } from 'react';
import { CATEGORIES, toLocalInput } from '@/lib/format';
import { Alert, Field } from './ui';

const empty = {
  title: '',
  description: '',
  category: 'Music',
  venue: '',
  city: '',
  startDate: '',
  endDate: '',
  capacity: 100,
  price: 0,
  imageUrl: '',
  status: 'published',
};

export default function EventForm({ initial, onSubmit, submitLabel = 'Save event' }) {
  const [form, setForm] = useState(() =>
    initial ? { ...empty, ...initial, startDate: toLocalInput(initial.startDate), endDate: toLocalInput(initial.endDate) } : empty
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (form.title.trim().length < 3) e.title = 'Title must be at least 3 characters';
    if (form.description.trim().length < 10) e.description = 'Description must be at least 10 characters';
    if (form.venue.trim().length < 2) e.venue = 'Venue is required';
    if (form.city.trim().length < 2) e.city = 'City is required';
    if (!form.startDate) e.startDate = 'Start date is required';
    if (!form.endDate) e.endDate = 'End date is required';
    if (form.startDate && form.endDate && new Date(form.endDate) < new Date(form.startDate)) e.endDate = 'End must be after start';
    if (!(Number(form.capacity) >= 1)) e.capacity = 'Capacity must be at least 1';
    if (!(Number(form.price) >= 0)) e.price = 'Price must be 0 or more';
    if (form.imageUrl && !/^https?:\/\/.+/.test(form.imageUrl)) e.imageUrl = 'Must be a valid http(s) URL';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        venue: form.venue.trim(),
        city: form.city.trim(),
        capacity: Number(form.capacity),
        price: Number(form.price),
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        imageUrl: form.imageUrl.trim(),
      });
    } catch (err) {
      setError(err.message);
      if (err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-5 p-6 md:p-8" noValidate>
      <Alert>{error}</Alert>
      <Field label="Event title" error={errors.title}>
        <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. Neon Nights Music Festival" />
      </Field>
      <Field label="Description" error={errors.description}>
        <textarea className="input min-h-[130px]" value={form.description} onChange={set('description')} placeholder="What should attendees expect?" />
      </Field>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label="Category" error={errors.category}>
          <select className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Venue" error={errors.venue}>
          <input className="input" value={form.venue} onChange={set('venue')} placeholder="Venue name" />
        </Field>
        <Field label="City" error={errors.city}>
          <input className="input" value={form.city} onChange={set('city')} placeholder="City" />
        </Field>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Starts" error={errors.startDate}>
          <input type="datetime-local" className="input" value={form.startDate} onChange={set('startDate')} />
        </Field>
        <Field label="Ends" error={errors.endDate}>
          <input type="datetime-local" className="input" value={form.endDate} onChange={set('endDate')} />
        </Field>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label="Capacity" error={errors.capacity}>
          <input type="number" min="1" className="input" value={form.capacity} onChange={set('capacity')} />
        </Field>
        <Field label="Ticket price (₹)" error={errors.price} hint="Use 0 for free events">
          <input type="number" min="0" step="0.01" className="input" value={form.price} onChange={set('price')} />
        </Field>
        <Field label="Status" error={errors.status}>
          <select className="input" value={form.status} onChange={set('status')}>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            {initial && <option value="cancelled">Cancelled (cancels &amp; refunds all bookings)</option>}
          </select>
        </Field>
      </div>
      <Field label="Cover image URL (optional)" error={errors.imageUrl}>
        <input className="input" value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://…" />
      </Field>
      <div className="flex justify-end">
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
