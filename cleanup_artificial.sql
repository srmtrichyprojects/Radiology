DELETE FROM tokens WHERE "Id" LIKE 'tok-0%';
SELECT count(*) AS remaining_tokens FROM tokens;
