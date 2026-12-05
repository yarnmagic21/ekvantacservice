import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Subscribes to Supabase Realtime postgres_changes on the specified public tables
 * and invokes `onChange` (debounced) whenever another phone/laptop/tab updates data.
 */
export function useRealtimeSync(tables: string[], onChange: () => void, enabled = true) {
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;

  const tablesKey = tables.join(',');

  useEffect(() => {
    if (!enabled || tables.length === 0) return;

    let timer: number | undefined;
    const trigger = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        callbackRef.current();
      }, 250);
    };

    const channel = supabase.channel(`ekvant-live-${tablesKey}-${Math.random().toString(36).slice(2, 8)}`);
    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        trigger,
      );
    }

    channel.subscribe();

    return () => {
      if (timer) window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [tablesKey, enabled]);
}
