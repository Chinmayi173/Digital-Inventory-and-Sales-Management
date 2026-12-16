import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wfwkxepcorkvoqkinpov.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indmd2t4ZXBjb3Jrdm9xa2lucG92Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNTIyMTQsImV4cCI6MjExMjcyODIxNH0.M3jaFsEsOWIBIcDq_9UXk148g9E1FZPt1QTO6AbtxbM';

export const supabase = createClient(supabaseUrl, supabaseKey);
