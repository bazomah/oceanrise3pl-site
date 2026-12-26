/* Ocean Rise courier app (v2) · settings
   The anon key and the VAPID key below are PUBLIC by design: every table is protected by row level security.
   Never put the service_role key, the VAPID private key or any other secret in this folder. */
export const CONFIG = Object.freeze({
  url: 'https://cvldaddhjgaaqkacdfpe.supabase.co',
  anonKey: 'sb_publishable_0zb_UzC0JYKDWDP0fPgLWQ_4h4PHctW',
  vapidPublicKey: 'BM9N50e4-J7UnClGkuSBDTvQT2qTNBymTlm3KKLEAtqeQWlbCWzdSYh-nauV-xHf5atvw7b2CPyNAJBWSsU7r6w',
  base: '/app/courier-v2/',
  dashboard: '/app/dashboard/',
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
