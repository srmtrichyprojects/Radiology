# Machine Staff Assignment API Examples

## Base URL
```
http://localhost:5000/api/machines
```

---

## 1. Assign Staff to Machine

**Endpoint:** `POST /api/machines/{machineId}/assign-staff`

**Purpose:** Assign staff to a machine across all 5 roles. Any role set to `null` removes that assignment.

### Request Example

```bash
curl -X POST http://localhost:5000/api/machines/MAC-CT-1/assign-staff \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "radiologistId": 1,
    "nurseId": 2,
    "technicianId": 3,
    "pgStudentId": 4,
    "internId": 5,
    "assignedBy": "Admin"
  }'
```

### Request Body Schema

```json
{
  "radiologistId": 1,        // int? - User ID or null to remove
  "nurseId": 2,              // int? - User ID or null to remove
  "technicianId": 3,         // int? - User ID or null to remove
  "pgStudentId": 4,          // int? - User ID or null to remove
  "internId": 5,             // int? - User ID or null to remove
  "assignedBy": "Admin"      // string? - Who made the assignment
}
```

### Success Response (200 OK)

```json
{
  "success": true,
  "message": "Staff assigned successfully.",
  "data": true
}
```

### Error Response (400 Bad Request)

```json
{
  "success": false,
  "message": "User with ID 999 not found.",
  "data": false
}
```

```json
{
  "success": false,
  "message": "User John Doe has role Technician, cannot be assigned as Radiologist.",
  "data": false
}
```

```json
{
  "success": false,
  "message": "User Jane Smith (ID 42) is not active.",
  "data": false
}
```

### Validation Rules

1. ✅ User must exist in users table
2. ✅ User must have `IsActive = true`
3. ✅ User.Role must match assignment role (except Radiologist accepts HOD)
4. ✅ Reassignment updates existing record (no duplicates)
5. ✅ Setting role to `null` removes assignment
6. ✅ Machine.Doctor is dual-written when Radiologist assigned

---

## 2. Get Staff Assignments for Machine

**Endpoint:** `GET /api/machines/{machineId}/staff-assignments`

**Purpose:** Retrieve current staff assignments for a machine

### Request Example

```bash
curl -X GET http://localhost:5000/api/machines/MAC-CT-1/staff-assignments \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Success Response (200 OK)

```json
{
  "success": true,
  "message": null,
  "data": {
    "radiologistId": 1,
    "radiologistName": "Dr. Priya Sharma",
    "nurseId": 2,
    "nurseName": "Sarah Johnson",
    "technicianId": 3,
    "technicianName": "Ravi Kumar",
    "pgStudentId": 4,
    "pgStudentName": "Emily Chen",
    "internId": 5,
    "internName": "Michael Brown"
  }
}
```

### Response When No Assignments

```json
{
  "success": true,
  "message": null,
  "data": {
    "radiologistId": null,
    "radiologistName": null,
    "nurseId": null,
    "nurseName": null,
    "technicianId": null,
    "technicianName": null,
    "pgStudentId": null,
    "pgStudentName": null,
    "internId": null,
    "internName": null
  }
}
```

### Error Response (404 Not Found)

```json
{
  "success": false,
  "message": "Machine INVALID-ID not found.",
  "data": null
}
```

---

## 3. Remove Staff Assignment by Role

**Endpoint:** `DELETE /api/machines/{machineId}/staff-assignments/{role}`

**Purpose:** Remove a specific role assignment from a machine

**Valid Roles:** `Radiologist`, `Nurse`, `Technician`, `PGStudent`, `Intern`

### Request Example

```bash
curl -X DELETE http://localhost:5000/api/machines/MAC-CT-1/staff-assignments/Nurse \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Success Response (200 OK)

```json
{
  "success": true,
  "message": "Nurse assignment removed successfully.",
  "data": true
}
```

### Error Response (400 Bad Request - Invalid Role)

```json
{
  "success": false,
  "message": "Invalid role: InvalidRole. Must be one of: Radiologist, Nurse, Technician, PGStudent, Intern",
  "data": false
}
```

### Error Response (404 Not Found - No Assignment)

```json
{
  "success": false,
  "message": "No Nurse assignment found for machine MAC-CT-1.",
  "data": false
}
```

---

## 4. Partial Assignment Examples

### Example: Assign only Radiologist and Nurse

```bash
curl -X POST http://localhost:5000/api/machines/MAC-CT-1/assign-staff \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "radiologistId": 1,
    "nurseId": 2,
    "technicianId": null,
    "pgStudentId": null,
    "internId": null,
    "assignedBy": "Admin"
  }'
```

**Result:** Radiologist and Nurse assigned, all others remain unassigned (or removed if previously assigned).

---

### Example: Remove Radiologist only

```bash
curl -X POST http://localhost:5000/api/machines/MAC-CT-1/assign-staff \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "radiologistId": null,
    "nurseId": 2,
    "technicianId": 3,
    "pgStudentId": 4,
    "internId": 5,
    "assignedBy": "Admin"
  }'
```

**Result:** Radiologist assignment removed, others remain unchanged.

---

## 5. Frontend Integration Example (TypeScript)

### Load Assignments on Modal Open

```typescript
async openAssignModal(machine: any): Promise<void> {
  this.assignData = machine;
  
  const apiUrl = resolveApiUrl();
  const token = localStorage.getItem('authToken');
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  try {
    const res = await fetch(`${apiUrl}/machines/${machine.id}/staff-assignments`, { headers });
    const json = await res.json();
    
    if (json.success && json.data) {
      this.assignForm = {
        radiologistId: json.data.radiologistId ? String(json.data.radiologistId) : '',
        nurseId: json.data.nurseId ? String(json.data.nurseId) : '',
        technicianId: json.data.technicianId ? String(json.data.technicianId) : '',
        pgStudentId: json.data.pgStudentId ? String(json.data.pgStudentId) : '',
        internId: json.data.internId ? String(json.data.internId) : '',
        notes: ''
      };
    }
  } catch (err) {
    console.error('Failed to load staff assignments:', err);
    // Initialize empty form
    this.assignForm = {
      radiologistId: '',
      nurseId: '',
      technicianId: '',
      pgStudentId: '',
      internId: '',
      notes: ''
    };
  }
}
```

### Save Assignments

```typescript
async saveAssignment(): Promise<void> {
  if (!this.assignData) return;
  this.isSavingAssign = true;
  this.assignError = null;
  
  try {
    const apiUrl = resolveApiUrl();
    const token = localStorage.getItem('authToken');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    
    const body = {
      radiologistId: this.assignForm.radiologistId ? Number(this.assignForm.radiologistId) : null,
      nurseId: this.assignForm.nurseId ? Number(this.assignForm.nurseId) : null,
      technicianId: this.assignForm.technicianId ? Number(this.assignForm.technicianId) : null,
      pgStudentId: this.assignForm.pgStudentId ? Number(this.assignForm.pgStudentId) : null,
      internId: this.assignForm.internId ? Number(this.assignForm.internId) : null,
      assignedBy: this.loggedInUser?.name || 'Admin'
    };
    
    const res = await fetch(`${apiUrl}/machines/${this.assignData.id}/assign-staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    
    const json = await res.json();
    
    if (!json.success) {
      this.assignError = json.message || 'Failed to save assignments.';
      return;
    }
    
    // Success - close modal and refresh data
    this.assignData = null;
    await this.fetchData();
  } catch (err: any) {
    this.assignError = err.message || 'Failed to save assignments.';
  } finally {
    this.isSavingAssign = false;
  }
}
```

---

## 6. Testing Scenarios

### Test 1: Valid Assignment
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": 1, "nurseId": 2, "technicianId": 3 }
Expected: 200 OK, assignments created
```

### Test 2: Reassignment (Update Existing)
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": 10, "nurseId": 2, "technicianId": 3 }
Expected: 200 OK, Radiologist assignment updated from user 1 to user 10
```

### Test 3: Invalid User ID
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": 99999 }
Expected: 400 Bad Request, "User with ID 99999 not found."
```

### Test 4: Inactive User
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": 42 } # User 42 has IsActive = false
Expected: 400 Bad Request, "User Jane Doe (ID 42) is not active."
```

### Test 5: Role Mismatch
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": 5 } # User 5 has Role = 'Nurse'
Expected: 400 Bad Request, "User Sarah Johnson has role Nurse, cannot be assigned as Radiologist."
```

### Test 6: Remove Assignment
```bash
POST /machines/MAC-CT-1/assign-staff
Body: { "radiologistId": null, "nurseId": 2 }
Expected: 200 OK, Radiologist assignment removed, Nurse remains
```

### Test 7: Machine Not Found
```bash
GET /machines/INVALID-ID/staff-assignments
Expected: 404 Not Found, "Machine INVALID-ID not found."
```

### Test 8: Delete Specific Role
```bash
DELETE /machines/MAC-CT-1/staff-assignments/Technician
Expected: 200 OK, "Technician assignment removed successfully."
```

---

## 7. Database Verification Queries

### Check assignments for a machine
```sql
SELECT 
    msa."Id",
    msa."MachineId",
    msa."Role",
    u."Name" AS user_name,
    u."Role" AS user_role,
    msa."AssignedAt",
    msa."AssignedBy"
FROM machine_staff_assignments msa
INNER JOIN users u ON msa."UserId" = u."Id"
WHERE msa."MachineId" = 'MAC-CT-1'
ORDER BY msa."Role";
```

### Verify dual-write (Machine.Doctor synced with junction table)
```sql
SELECT 
    m."Id",
    m."Name",
    m."Doctor" AS legacy_doctor,
    u."Name" AS junction_doctor
FROM machines m
LEFT JOIN machine_staff_assignments msa ON m."Id" = msa."MachineId" AND msa."Role" = 'Radiologist'
LEFT JOIN users u ON msa."UserId" = u."Id"
WHERE m."Id" = 'MAC-CT-1';
```

---

## Notes

- All endpoints use `[AllowAnonymous]` for testing (remove in production)
- Role validation is case-sensitive: `Radiologist` ✅, `radiologist` ❌
- Radiologist role accepts both `Radiologist` and `HOD` user roles
- CASCADE delete removes assignments when machine or user deleted
- UNIQUE constraint prevents duplicate assignments per role
- Machine.Doctor is automatically synced when Radiologist assigned/removed
