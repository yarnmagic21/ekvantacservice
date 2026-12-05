import { supabase } from './supabase';

export async function invokeFunction<T = unknown>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke(functionName, { body });

  if (!error) {
    if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
      return { data: null, error: String((data as { error: string }).error) };
    }
    return { data: data as T, error: null };
  }

  // Extract actual JSON/text error message from FunctionsHttpError.context
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.clone === 'function') {
    try {
      const cloned = ctx.clone();
      const text = await cloned.text();
      try {
        const parsed = JSON.parse(text) as { error?: string; message?: string };
        if (parsed.error) return { data: null, error: parsed.error };
        if (parsed.message) return { data: null, error: parsed.message };
      } catch {
        if (text) return { data: null, error: text };
      }
    } catch {
      // fall through to generic message
    }
  }

  return { data: null, error: error.message || 'Request failed.' };
}
