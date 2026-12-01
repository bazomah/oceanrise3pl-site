/* Ocean Rise courier app (v2) · settings
   The anon key and the VAPID key below are PUBLIC by design: every table is protected by row level security.
   Never put the service_role key, the VAPID private key or any other secret in this folder. */
export const CONFIG = Object.freeze({
  url: 'https://cvldaddhjgaaqkacdfpe.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN2bGRhZGRoamdhYXFrYWNkZnBlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NTAwNzMsImV4cCI6MjExMTEyNjA3M30.fVPbGFXh0dMEAbhqP_OC3VHj_oJPVP8y35ZBCFKge3w',
  vapidPublicKey: 'BM9N50e4-J7UnClGkuSBDTvQT2qTNBymTlm3KKLEAtqeQWlbCWzdSYh-nauV-xHf5atvw7b2CPyNAJBWSsU7r6w',
  base: '/app/courier-v2/',
  dashboard: '/app/dashbord/',
  authKey: 'or-courier-v2-auth',
  supabaseJs: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js',
  supabaseSri: 'sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o',
  /* buckets */
  filesBucket: 'attachments',
  shiftBucket: 'shift-photos',
  /* timing */
  stampEveryMs: 30000,
  inboxEveryMs: 60000,
  locationEveryMs: 60000,
  /* shift photos: kept sharp enough to show scratches and dents.
     Long side 2048 px at high JPEG quality; steps down only if a photo would pass 1.5 MB (storage refuses over 2 MB). */
  photoMaxSide: 2048,
  photoQuality: 0.9,
  photoMaxBytes: 1536 * 1024
});
