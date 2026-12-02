-- Run once in the Supabase SQL editor if your database was created with customer-only roles.
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'barista', 'admin'));
