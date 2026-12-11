// Deno resolves `npm:` specifiers itself; this lets `tsc` (Node) type-check the same imports.
declare module 'npm:@supabase/supabase-js@2' {
  export * from '@supabase/supabase-js';
}
