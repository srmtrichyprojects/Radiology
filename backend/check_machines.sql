-- Check actual machine IDs in database
SELECT 
    "Id" as machine_id,
    "Name" as machine_name,
    "Modality" as modality,
    "Status" as status,
    "Room" as room
FROM machines
WHERE "Modality" != 'Doppler'
ORDER BY "Id";
