-- v14c: sharper shift photos (scratches and dents must be visible): the app now saves 2048 px at high
-- JPEG quality (usually 0.5-1.5 MB), so the per-photo limit goes from 1 MB to 2 MB. Deletion after 7 days is unchanged.
update storage.buckets set file_size_limit = 2097152 where id = 'shift-photos';
