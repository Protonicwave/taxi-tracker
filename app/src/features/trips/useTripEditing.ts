import { useEffect, useRef, useState } from 'react';
import { deleteFare, editFare } from '@/data/transactions';
import { playSound } from '@/lib/sfx';
import { useShowToast } from '@/ui/toast-context';
import type { FareChanges } from './TripEditSheet';

/** Edits and deletes a saved fare, with the feedback every screen shares. */
export function useTripEditing() {
  const [editingId, setEditingId] = useState<string | null>(null);
  // The card whose amount is playing the just-saved flash.
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useShowToast();

  useEffect(
    () => () => {
      clearTimeout(flashTimer.current);
    },
    [],
  );

  /**
   * Fire a mutation and act only on rejection. Offline the promise never
   * settles, so success must not depend on awaiting it.
   */
  const persist = (op: Promise<void>, failMessage: string) => {
    op.catch((cause: unknown) => {
      if (import.meta.env.DEV) console.error(failMessage, cause);
      show(failMessage);
      // The user may not see the toast, and would then believe an unsaved fare
      // was recorded. Covers rejected adds, edits and deletes.
      playSound('failed');
    });
  };

  const saveEdit = (id: string, changes: FareChanges) => {
    setEditingId(null);
    persist(editFare(id, changes), 'Could not save changes');
    show('Trip updated');
    // Silent: the user is looking at the correction. The timer matches the
    // 0.7s `amt-flash` animation; dropping the class lets the card flash again.
    setJustSavedId(id);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setJustSavedId(null), 700);
  };

  const removeTrip = (id: string) => {
    setEditingId((current) => (current === id ? null : current));
    persist(deleteFare(id), 'Could not delete trip');
    show('Deleted');
    // Every delete route meets here, so an accidental delete is always heard.
    playSound('deleted');
  };

  return { editingId, setEditingId, justSavedId, persist, saveEdit, removeTrip };
}
