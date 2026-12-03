# Technical Debt: Hardcoded UserId in Room-Level Bio Break Records

## Issue Summary

**Component:** Bio Break Workflow  
**File:** `backend/Radiology.Infrastructure/Services/ResourceService.cs`  
**Line:** 326  
**Severity:** Medium  
**Status:** Workaround Applied (2024-11-30)

## Problem Description

Room-level Bio Break records are created with hardcoded `UserId = 1`:

```csharp
var breakLog = new BreakLog
{
    RoomId = dto.RoomId,
    UserId = 1,  // ⚠️ HARDCODED - Technical Debt
    DurationMinutes = dto.BreakMinutes,
    Reason = $"BioBreak|PrevStatus:{previousStatus}",
    BreakStart = DateTime.UtcNow
};
```

### Why This Is Wrong

1. **Semantic Mismatch:** Bio Break is a room-level event, not associated with a specific user
2. **Data Integrity:** Multiple rooms on break create multiple records with the same `UserId = 1`
3. **Logic Conflicts:** User-centric availability checks incorrectly interpret room events as user events
4. **Scalability:** Cannot distinguish between personal user breaks and room-level breaks without string pattern matching

### Impact Before Fix (2024-11-30)

- ✅ **FIXED:** Doctor with userId = 1 blocked from Expert Discussions when any room on Bio Break
- ✅ **FIXED:** Availability validation incorrectly treated room breaks as user breaks

### Current Workaround (Applied 2024-11-30)

**File:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs:592`

```csharp
// Filter out room-level Bio Break records by Reason prefix
var onBreak = await _db.BreakLogs
    .Where(b => b.UserId == userId && 
                b.BreakEnd == null &&
                (b.Reason == null || !b.Reason.StartsWith("BioBreak")))
    .AnyAsync();
```

**Workaround Quality:**
- ✅ Resolves immediate blocker
- ✅ No database changes required
- ⚠️ Relies on string pattern matching in `Reason` field
- ⚠️ Does not fix underlying schema design issue

## Recommended Long-Term Solutions

### Option A: Nullable UserId (Recommended)

**Change Schema:**
```csharp
public class BreakLog
{
    public int Id { get; set; }
    public int? UserId { get; set; }  // Changed from int to int? (nullable)
    public string? RoomId { get; set; }
    // ... rest unchanged
}
```

**Update Bio Break Creation:**
```csharp
var breakLog = new BreakLog
{
    RoomId = dto.RoomId,
    UserId = null,  // Room-level break, no user association
    DurationMinutes = dto.BreakMinutes,
    Reason = $"BioBreak|PrevStatus:{previousStatus}",
    BreakStart = DateTime.UtcNow
};
```

**Update Availability Check:**
```csharp
// Check for personal user breaks only
var onBreak = await _db.BreakLogs
    .Where(b => b.UserId == userId && 
                b.UserId != null &&  // Exclude room-level breaks
                b.BreakEnd == null)
    .AnyAsync();
```

**Migration Required:**
```sql
-- Make UserId nullable
ALTER TABLE "BreakLogs" ALTER COLUMN "UserId" DROP NOT NULL;

-- Update existing room-level Bio Break records
UPDATE "BreakLogs" 
SET "UserId" = NULL 
WHERE "Reason" LIKE 'BioBreak%';
```

**Pros:**
- ✅ Minimal code changes
- ✅ Clear semantic distinction (null = room-level, non-null = user-level)
- ✅ No string pattern matching required
- ✅ Maintains single table

**Cons:**
- ⚠️ Requires migration
- ⚠️ Foreign key constraint needs adjustment (allow null)

---

### Option B: Separate RoomBreakLog Table

**Create New Entity:**
```csharp
public class RoomBreakLog
{
    public int Id { get; set; }
    public string RoomId { get; set; } = string.Empty;
    public DateTime? BreakStart { get; set; }
    public DateTime? BreakEnd { get; set; }
    public int? DurationMinutes { get; set; }
    public string? PreviousStatus { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    
    public Room Room { get; set; } = null!;
}
```

**Keep BreakLog for User-Level Breaks Only:**
```csharp
public class BreakLog  // Personal user breaks only
{
    public int Id { get; set; }
    public int UserId { get; set; }  // Required, always a user
    public DateTime? BreakStart { get; set; }
    public DateTime? BreakEnd { get; set; }
    public string? Reason { get; set; }
    public int? DurationMinutes { get; set; }
    // ... rest unchanged
}
```

**Pros:**
- ✅ Complete semantic separation
- ✅ No nullable UserId
- ✅ Room-specific fields (no generic Reason parsing)
- ✅ Cleaner queries

**Cons:**
- ⚠️ Larger refactoring effort
- ⚠️ Two tables to maintain
- ⚠️ More migration complexity
- ⚠️ TokenBreakAdjustment FK needs restructuring

---

### Option C: Discriminator Column (Type Field)

**Add Type Field:**
```csharp
public class BreakLog
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? RoomId { get; set; }
    public string Type { get; set; } = "Personal";  // "Personal" or "RoomBioBreak"
    // ... rest unchanged
}
```

**Update Queries:**
```csharp
var onBreak = await _db.BreakLogs
    .Where(b => b.UserId == userId && 
                b.Type == "Personal" &&
                b.BreakEnd == null)
    .AnyAsync();
```

**Pros:**
- ✅ Explicit type identification
- ✅ Single table maintained
- ✅ No nullable changes

**Cons:**
- ⚠️ UserId still required (would use 1 for room breaks)
- ⚠️ Less semantic than Option A
- ⚠️ Requires migration to add Type column

## Effort Estimation

| Option | Effort | Migration | Testing | Risk |
|--------|--------|-----------|---------|------|
| A: Nullable UserId | 2-3 hours | Simple | Medium | Low |
| B: Separate Table | 6-8 hours | Complex | High | Medium |
| C: Discriminator | 3-4 hours | Simple | Medium | Low |

**Recommendation:** **Option A** (Nullable UserId) - Best balance of clarity, effort, and maintainability

## Action Items

1. **Schedule Migration Planning** (Priority: Medium, Est: 1 sprint)
   - Review existing BreakLog data patterns
   - Confirm no other code depends on UserId = 1 assumption
   - Plan backwards compatibility if needed

2. **Create Migration Script**
   - Make UserId nullable in BreakLog entity
   - Update EF Core foreign key constraint
   - Convert existing "BioBreak" records to UserId = null

3. **Update Code**
   - Change `StartBioBreakAsync` to use `UserId = null`
   - Simplify `CheckUserAvailabilityAsync` (remove string pattern check)
   - Update any reports/queries that filter BreakLogs

4. **Testing**
   - Unit tests for nullable UserId scenarios
   - Integration tests for Bio Break workflow
   - Verify Expert Discussion availability checks
   - Regression test token adjustments

5. **Documentation**
   - Update API documentation
   - Add code comments explaining room vs user breaks
   - Update database schema documentation

## Related Issues

- ✅ **RESOLVED (2024-11-30):** Expert Discussion blocked by room Bio Break
- 📋 **OPEN:** Schema refactoring for room-level events
- 📋 **FUTURE:** Consider personal user breaks feature (if needed)

## References

- **Workaround Implementation:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs:592`
- **Root Cause Location:** `backend/Radiology.Infrastructure/Services/ResourceService.cs:326`
- **Entity Definition:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs:29`
- **Fix Documentation:** `PHASE2_FINAL_CORRECTIONS_SUMMARY.md`

## Review History

| Date | Reviewer | Status | Notes |
|------|----------|--------|-------|
| 2024-11-30 | System | Identified | Workaround applied, long-term fix deferred |

---

**Next Review Date:** 2025-Q1  
**Owner:** Backend Team  
**Priority:** Medium (not blocking, workaround in place)
