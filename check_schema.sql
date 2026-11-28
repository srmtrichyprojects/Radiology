SELECT table_name FROM information_schema.tables WHERE table_schema='public';
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='tokens';
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='rooms';
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='machines';
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='patients';
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='users';
