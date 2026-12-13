import React, { useEffect, useState } from 'react';
import { BudgetLevel, GeneratedTrip, TravelType } from '../../types/trip';

interface EditTripModalProps {
  trip: GeneratedTrip | null;
  onClose: () => void;
  onSave: (tripId: string, updates: Partial<GeneratedTrip>) => Promise<void>;
}

const BUDGETS: BudgetLevel[] = ['Low', 'Medium', 'High'];
const TRAVEL_TYPES: TravelType[] = ['Solo', 'Family', 'Friends', 'Couple'];

export const EditTripModal: React.FC<EditTripModalProps> = ({ trip, onClose, onSave }) => {
  const [destination, setDestination] = useState('');
  const [budget, setBudget] = useState<BudgetLevel>('Medium');
  const [travelType, setTravelType] = useState<TravelType>('Solo');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (trip) {
      setDestination(trip.destination || '');
      setBudget(trip.budget || 'Medium');
      setTravelType(trip.travelType || 'Solo');
      setNotes(trip.notes || '');
      setError(null);
    }
  }, [trip]);

  useEffect(() => {
    if (!trip) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [trip, saving, onClose]);

  if (!trip) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip.id) return;
    if (!destination.trim()) {
      setError('Destination name is required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(trip.id, {
        destination: destination.trim(),
        budget,
        travelType,
        notes: notes.trim(),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update trip.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-margin-mobile"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant p-6 md:p-8 rounded-card tonal-elevation-2 relative animate-in fade-in zoom-in duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          disabled={saving}
          className="absolute top-4 right-4 text-outline hover:text-on-surface transition-colors p-1 cursor-pointer"
          aria-label="Close Edit Trip Modal"
        >
          <span className="material-symbols-outlined text-2xl" data-icon="close">
            close
          </span>
        </button>

        <div className="flex items-center gap-3 mb-6 border-b border-outline-variant/20 pb-4">
          <div className="w-10 h-10 bg-primary-fixed rounded-xl flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-2xl" data-icon="edit_note">
              edit_note
            </span>
          </div>
          <div>
            <h2 className="font-headline-md text-xl font-bold text-on-surface">Edit Saved Trip</h2>
            <p className="text-xs text-on-surface-variant">Update trip details or add personal notes</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-error-container text-on-error-container text-body-sm rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-lg" data-icon="error">
              error
            </span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="edit-trip-dest" className="block font-label-lg text-label-lg text-on-surface font-semibold">
              Destination *
            </label>
            <input
              id="edit-trip-dest"
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full px-4 py-3 bg-transparent border border-outline-variant rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-body-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-trip-budget" className="block font-label-lg text-label-lg text-on-surface font-semibold">
                Budget Tier
              </label>
              <select
                id="edit-trip-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value as BudgetLevel)}
                className="w-full px-4 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-body-md"
              >
                {BUDGETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-trip-type" className="block font-label-lg text-label-lg text-on-surface font-semibold">
                Travel Style
              </label>
              <select
                id="edit-trip-type"
                value={travelType}
                onChange={(e) => setTravelType(e.target.value as TravelType)}
                className="w-full px-4 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-body-md"
              >
                {TRAVEL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-trip-notes" className="block font-label-lg text-label-lg text-on-surface font-semibold">
              Personal Travel Notes
            </label>
            <textarea
              id="edit-trip-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add booking references, flight times, or packing reminders..."
              className="w-full px-4 py-3 bg-transparent border border-outline-variant rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-body-md resize-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-outline-variant/20">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-3 border border-outline-variant rounded-xl font-label-lg font-bold text-on-surface hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 bg-primary text-white rounded-xl font-label-lg font-bold hover:bg-primary-container transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 shadow-md"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

