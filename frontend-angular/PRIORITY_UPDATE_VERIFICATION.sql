-- ============================================================
-- PRIORITY UPDATE VERIFICATION QUERIES
-- Use these queries to verify priority updates are persisted
-- ============================================================

-- 1. Check all tokens with their current priority
SELECT 
    id,
    token_number,
    patient_name,
    priority,
    status,
    room_id,
    updated_at,
    created_at
FROM tokens
ORDER BY updated_at DESC
LIMIT 20;

-- 2. Check a specific token's priority
-- Replace 'TOKEN_ID_HERE' with actual token ID from the UI
SELECT 
    id,
    token_number,
    patient_name,
    priority,
    status,
    doctor_id,
    room_id,
    updated_at
FROM tokens
WHERE id = 'TOKEN_ID_HERE';

-- 3. Check priority change audit log for a specific token
-- Replace 'TOKEN_ID_HERE' with actual token ID
SELECT 
    "Id",
    "TokenId",
    "FromPriority",
    "ToPriority",
    "Reason",
    "ChangedBy",
    "ChangedAt"
FROM "PriorityChanges"
WHERE "TokenId" = 'TOKEN_ID_HERE'
ORDER BY "ChangedAt" DESC;

-- 4. Check all recent priority changes (last 24 hours)
SELECT 
    pc."Id",
    pc."TokenId",
    t.token_number,
    t.patient_name,
    pc."FromPriority",
    pc."ToPriority",
    pc."Reason",
    pc."ChangedBy",
    pc."ChangedAt"
FROM "PriorityChanges" pc
LEFT JOIN tokens t ON t.id = pc."TokenId"
WHERE pc."ChangedAt" > NOW() - INTERVAL '24 hours'
ORDER BY pc."ChangedAt" DESC;

-- 5. Check all P1 (Emergency) priority tokens
SELECT 
    id,
    token_number,
    patient_name,
    priority,
    status,
    room_id,
    created_at,
    updated_at
FROM tokens
WHERE priority = 'P1'
ORDER BY created_at DESC;

-- 6. Count tokens by priority level
SELECT 
    priority,
    COUNT(*) as count
FROM tokens
WHERE status IN ('waiting', 'called', 'active', 'pending')
GROUP BY priority
ORDER BY priority;

-- 7. Check if priority updates are reflected correctly
-- (Compare tokens table with PriorityChanges audit)
SELECT 
    t.id,
    t.token_number,
    t.patient_name,
    t.priority AS current_priority,
    pc."ToPriority" AS last_changed_to,
    pc."ChangedAt" AS last_change_time,
    pc."Reason" AS last_change_reason
FROM tokens t
LEFT JOIN LATERAL (
    SELECT "ToPriority", "ChangedAt", "Reason"
    FROM "PriorityChanges"
    WHERE "TokenId" = t.id
    ORDER BY "ChangedAt" DESC
    LIMIT 1
) pc ON true
WHERE t.id IN (
    SELECT DISTINCT "TokenId" 
    FROM "PriorityChanges"
    WHERE "ChangedAt" > NOW() - INTERVAL '1 hour'
)
ORDER BY pc."ChangedAt" DESC;

-- 8. Verify data consistency between tokens and audit log
-- (This should return no rows if everything is consistent)
SELECT 
    pc."TokenId",
    t.token_number,
    t.priority AS current_in_tokens,
    pc."ToPriority" AS should_be_per_audit,
    pc."ChangedAt"
FROM "PriorityChanges" pc
LEFT JOIN tokens t ON t.id = pc."TokenId"
WHERE pc."ChangedAt" = (
    SELECT MAX("ChangedAt") 
    FROM "PriorityChanges" 
    WHERE "TokenId" = pc."TokenId"
)
AND t.priority::text != pc."ToPriority"
ORDER BY pc."ChangedAt" DESC;
