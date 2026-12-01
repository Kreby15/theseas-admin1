import { useEffect, useRef } from 'react';
import { supabase } from './supabase';

// Calls onChange whenever any of the given tables changes
export function useLive(tables: string[], onChange: () => void) {
  const callback = useRef(onChange);
  callback.current = onChange;
  const key = tables.join(',');

  useEffect(() => {
    const channel = supabase.channel(`admin-${key}-${Math.random().toString(36).slice(2, 8)}`);
    key.split(',').forEach((table) => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => callback.current());
    });
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [key]);
}