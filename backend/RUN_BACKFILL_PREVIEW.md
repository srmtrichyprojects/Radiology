# How to Run Backfill Preview Queries

## Prerequisites

You need access to your PostgreSQL database where the Radiology application stores data.

---

## Connection Information

**You will need:**
- Database host (usually `localhost` or your server IP)
- Database name (usually `radiology_db` or similar)
- Database user (the PostgreSQL user with read access)
- Database password

---

## Method 1: Using psql Command Line

### Step 1: Connect to Database

```bash
# Replace with your actual connection details
psql -h localhost -U your_username -d radiology_db
# You'll be prompted for password
```

### Step 2: Run the Backfill Preview Script

Once connected to psql:

```sql
-- Run the preview queries from the file
\i backend/BACKFILL_PREVIEW_QUERY.sql
```

**OR** copy-paste the queries manually:

```sql
-- Query 1: Machines that WILL be backfilled
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    u."Id" AS user_id,
    u."Name" AS matched_user_name,
    u."Role" AS user_role,
    u."IsActive" AS user_active,
    'WILL BACKFILL' AS status
FROM machines m
INNER JOIN (
    SELECT "Id", "Name", "Role", "IsActive", LOWER(TRIM("Name")) AS normalized_name
    FROM users
    WHERE "IsActive" = true
      AND "Role" IN ('Radiologist', 'HOD')
    GROUP BY "Id", "Name", "Role", "IsActive", LOWER(TRIM("Name"))
    HAVING COUNT(*) = 1
) u ON LOWER(TRIM(m."Doctor")) = u.normalized_name
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
ORDER BY m."Id";

-- Query 2: Machines that will be SKIPPED (no match)
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    'NO MATCHING USER' AS skip_reason
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND NOT EXISTS (
      SELECT 1 
      FROM users u 
      WHERE LOWER(TRIM(u."Name")) = LOWER(TRIM(m."Doctor"))
        AND u."IsActive" = true
        AND u."Role" IN ('Radiologist', 'HOD')
  )
ORDER BY m."Id";

-- Query 3: Machines with ambiguous matches
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    COUNT(u."Id") AS matching_user_count,
    'AMBIGUOUS (MULTIPLE USERS)' AS skip_reason
FROM machines m
INNER JOIN users u ON LOWER(TRIM(u."Name")) = LOWER(TRIM(m."Doctor"))
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND u."IsActive" = true
  AND u."Role" IN ('Radiologist', 'HOD')
GROUP BY m."Id", m."Name", m."Doctor"
HAVING COUNT(u."Id") > 1
ORDER BY m."Id";

-- Query 4: Machines with NULL or empty Doctor
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    'NULL OR EMPTY' AS skip_reason
FROM machines m
WHERE m."Doctor" IS NULL OR TRIM(m."Doctor") = ''
ORDER BY m."Id";

-- Query 5: Summary counts
SELECT 
    'Total Machines' AS category,
    COUNT(*) AS count
FROM machines
UNION ALL
SELECT 
    'Machines with Doctor assigned',
    COUNT(*)
FROM machines
WHERE "Doctor" IS NOT NULL AND TRIM("Doctor") != ''
UNION ALL
SELECT 
    'Will be backfilled (unambiguous match)',
    COUNT(*)
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND EXISTS (
      SELECT 1 
      FROM (
          SELECT "Id", LOWER(TRIM("Name")) AS normalized_name
          FROM users
          WHERE "IsActive" = true
            AND "Role" IN ('Radiologist', 'HOD')
          GROUP BY "Id", LOWER(TRIM("Name"))
          HAVING COUNT(*) = 1
      ) u WHERE u.normalized_name = LOWER(TRIM(m."Doctor"))
  )
UNION ALL
SELECT 
    'Will be skipped (no match or ambiguous)',
    COUNT(*)
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND NOT EXISTS (
      SELECT 1 
      FROM (
          SELECT "Id", LOWER(TRIM("Name")) AS normalized_name
          FROM users
          WHERE "IsActive" = true
            AND "Role" IN ('Radiologist', 'HOD')
          GROUP BY "Id", LOWER(TRIM("Name"))
          HAVING COUNT(*) = 1
      ) u WHERE u.normalized_name = LOWER(TRIM(m."Doctor"))
  );
```

---

## Method 2: Using pgAdmin or Database GUI

### Step 1: Open pgAdmin
1. Launch pgAdmin
2. Connect to your server
3. Navigate to your database (e.g., `radiology_db`)

### Step 2: Open Query Tool
- Right-click on the database
- Select "Query Tool"

### Step 3: Run Queries
- Copy the SQL from `backend/BACKFILL_PREVIEW_QUERY.sql`
- Paste into Query Tool
- Click "Execute" (F5)

---

## Method 3: Using DBeaver or Other Database Tools

### Step 1: Create New Connection
- Database: PostgreSQL
- Host, Port, Database name, User, Password

### Step 2: Open SQL Editor
- Right-click database → SQL Editor → New SQL Editor

### Step 3: Run Queries
- Load file `backend/BACKFILL_PREVIEW_QUERY.sql`
- Execute queries

---

## Interpreting Results

### Query 1: WILL BACKFILL (Most Important)

**Example Output:**
```
machine_id | machine_name | legacy_doctor_name | user_id | matched_user_name | user_role | user_active | status
-----------|--------------|-------------------|---------|-------------------|-----------|-------------|--------
MAC-CT-1   | CT Scanner 1 | Dr. Priya Sharma  | 1       | Dr. Priya Sharma  | Radiologist | true     | WILL BACKFILL
MAC-MRI-1  | MRI Scanner  | Dr. Amit Patel    | 3       | Dr. Amit Patel    | HOD         | true     | WILL BACKFILL
```

**What This Means:**
- ✅ These machines have unambiguous doctor assignments
- ✅ Migration will automatically create junction table entries
- ✅ No action needed - will backfill successfully

**What to Check:**
- Verify the matched user_id is correct for each machine
- Confirm user_role is Radiologist or HOD
- Ensure user_active is true

---

### Query 2: SKIPPED (No Match)

**Example Output:**
```
machine_id | machine_name  | legacy_doctor_name | skip_reason
-----------|---------------|-------------------|-------------
MAC-USG-1  | Ultrasound 1  | Dr. John Smith    | NO MATCHING USER
```

**What This Means:**
- ⚠️ No active Radiologist/HOD user found with this exact name
- ⚠️ Migration will skip this machine
- ⚠️ Manual assignment required after migration

**Possible Reasons:**
1. Doctor name in `Machine.Doctor` has typo or formatting difference
2. User exists but is inactive (`IsActive = false`)
3. User exists but has different role (not Radiologist or HOD)
4. User doesn't exist in users table

**Action Required:**
- After migration, manually assign using new API: `POST /api/machines/{machineId}/assign-staff`
- Or investigate why user not found and fix data before migration

---

### Query 3: SKIPPED (Ambiguous)

**Example Output:**
```
machine_id | machine_name | legacy_doctor_name | matching_user_count | skip_reason
-----------|--------------|-------------------|---------------------|-------------
MAC-XR-1   | X-Ray 1      | Dr. Sarah Lee     | 2                   | AMBIGUOUS (MULTIPLE USERS)
```

**What This Means:**
- ⚠️ Multiple active Radiologist/HOD users have same name
- ⚠️ Cannot determine which user to assign
- ⚠️ Migration will skip to avoid incorrect assignment

**Action Required:**
- After migration, manually determine correct user
- Assign using API with specific user ID
- Consider adding middle name or ID to disambiguate users

---

### Query 4: NULL or Empty

**Example Output:**
```
machine_id | machine_name  | legacy_doctor_name | skip_reason
-----------|---------------|-------------------|-------------
MAC-MAM-1  | Mammogram 1   | NULL              | NULL OR EMPTY
```

**What This Means:**
- ℹ️ Machine has no doctor assigned in legacy system
- ℹ️ Expected behavior - no assignment needed
- ℹ️ Can assign doctor after migration if needed

**Action Required:**
- None - this is expected for unassigned machines

---

### Query 5: Summary Statistics

**Example Output:**
```
category                                  | count
------------------------------------------|------
Total Machines                            | 10
Machines with Doctor assigned             | 7
Will be backfilled (unambiguous match)    | 5
Will be skipped (no match or ambiguous)   | 2
```

**What This Means:**
- Total machines in database
- How many have doctors assigned
- **How many will automatically backfill** (should be majority)
- **How many require manual review** (should be minority)

**Red Flags:**
- 🔴 If "Will be skipped" > 50% of "Machines with Doctor assigned" → Investigate data quality
- 🟡 If "Will be skipped" = 1-3 machines → Expected, manual assignment acceptable
- 🟢 If "Will be skipped" = 0 → Perfect! All assignments will backfill

---

## Decision Checklist

After reviewing results, check:

- [ ] **Query 1:** All matched users are correct
- [ ] **Query 2:** Understand why each machine has no match
- [ ] **Query 3:** Identified correct user for ambiguous cases
- [ ] **Query 5:** "Will be backfilled" count is acceptable
- [ ] **Plan:** Have list of machines requiring manual assignment after migration

---

## If You Don't Have Database Access

If you cannot run these queries yourself, provide me with:

1. **Connection details** (I can generate a PowerShell script to run them)
2. **OR ask your DBA** to run the queries and send you the results
3. **OR take a database backup** and I can help you query a local copy

---

## Expected Timeline

**Running queries:** 5-10 seconds  
**Reviewing results:** 5-10 minutes  
**Manual assignment after migration:** 1-2 minutes per skipped machine

---

## Example Command for Quick Test

If you just want to see machine and user data:

```sql
-- Quick check: See all machines with doctors
SELECT "Id", "Name", "Doctor" FROM machines WHERE "Doctor" IS NOT NULL;

-- Quick check: See all radiologists
SELECT "Id", "Name", "Role", "IsActive" FROM users WHERE "Role" IN ('Radiologist', 'HOD');
```

This gives you a quick overview before running full backfill preview.

---

## Need Help?

If you encounter any issues:
1. Share the error message
2. Share sample output from Query 1 (1-2 rows)
3. Share summary from Query 5
4. I can help interpret the results and decide next steps

**Once you've reviewed the backfill preview and confirmed the results are acceptable, we can proceed with migration execution.**
