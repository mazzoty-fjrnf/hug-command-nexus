-- Remove permissive policies that bypassed tenant isolation in produtos bucket
DROP POLICY IF EXISTS "produtos_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "produtos_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "produtos_auth_delete" ON storage.objects;