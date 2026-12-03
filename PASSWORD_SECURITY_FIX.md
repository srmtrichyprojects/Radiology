# Change Password Security Fix

## Critical Security Vulnerabilities Fixed

### Issue Summary
The `ChangePasswordAsync` method in `AuthService.cs` contained dangerous security vulnerabilities that allowed unauthorized password changes through hardcoded fallback passwords and accepting the stored password hash as valid input.

---

## Vulnerabilities Removed

### ❌ **BEFORE: Insecure Implementation**

```csharp
// Verify current password
bool currentPasswordValid = false;
try
{
    currentPasswordValid = BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash);
}
catch
{
    // Handle plaintext or dev password fallback
    if ((user.Role == Domain.Enums.UserRole.Admin && request.CurrentPassword == "123456") ||
        (user.Role != Domain.Enums.UserRole.Admin && request.CurrentPassword == "12345"))
    {
        currentPasswordValid = true;  // ⚠️ DANGEROUS: Hardcoded password bypass
    }
    else if (request.CurrentPassword == user.PasswordHash)
    {
        currentPasswordValid = true;  // ⚠️ CRITICAL: Accepts the hash itself as password
    }
}
```

**Security Risks:**
1. ❌ **Hardcoded Password Bypass** - Anyone knowing "123456" or "12345" could change any user's password
2. ❌ **Hash Acceptance** - Attacker with database access could use leaked hash to change password
3. ❌ **No Real Verification** - Bypasses the entire authentication mechanism
4. ❌ **Privilege Escalation** - Could compromise admin accounts with default passwords

---

### ✅ **AFTER: Secure Implementation**

```csharp
// Verify current password using BCrypt - no fallback passwords allowed
bool currentPasswordValid = false;
try
{
    currentPasswordValid = BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash);
}
catch
{
    // If verification fails (e.g., invalid hash format), password is incorrect
    currentPasswordValid = false;
}

if (!currentPasswordValid)
{
    return ApiResponse<bool>.Fail("Current password is incorrect.");
}
```

**Security Improvements:**
1. ✅ **Proper BCrypt Verification** - Uses secure cryptographic verification
2. ✅ **No Hardcoded Bypasses** - Removed "123456" and "12345" fallbacks
3. ✅ **No Hash Acceptance** - Cannot use stored hash as password
4. ✅ **Fail-Secure** - Any exception results in authentication failure
5. ✅ **Consistent with Login** - Uses same verification logic as login flow (without dev bypasses)

---

## Detailed Changes

### File Modified
**Location:** `backend/Radiology.Infrastructure/Services/AuthService.cs`

**Method:** `ChangePasswordAsync(int userId, ChangePasswordDto request)`

**Lines Changed:** Approximately lines 348-368

### Specific Changes Made

#### 1. Removed Hardcoded Password Fallbacks

**Removed:**
```csharp
if ((user.Role == Domain.Enums.UserRole.Admin && request.CurrentPassword == "123456") ||
    (user.Role != Domain.Enums.UserRole.Admin && request.CurrentPassword == "12345"))
{
    currentPasswordValid = true;
}
```

**Rationale:** These hardcoded passwords create a universal backdoor that completely bypasses authentication.

---

#### 2. Removed Password Hash Acceptance

**Removed:**
```csharp
else if (request.CurrentPassword == user.PasswordHash)
{
    currentPasswordValid = true;
}
```

**Rationale:** Accepting the stored hash as a valid password is catastrophic - if an attacker obtains database access, they can immediately change any user's password without knowing the original password.

---

#### 3. Implemented Fail-Secure Exception Handling

**Changed from:**
```csharp
catch
{
    // Handle plaintext or dev password fallback
    if ((user.Role == Domain.Enums.UserRole.Admin && request.CurrentPassword == "123456") ||
        (user.Role != Domain.Enums.UserRole.Admin && request.CurrentPassword == "12345"))
    {
        currentPasswordValid = true;
    }
    else if (request.CurrentPassword == user.PasswordHash)
    {
        currentPasswordValid = true;
    }
}
```

**To:**
```csharp
catch
{
    // If verification fails (e.g., invalid hash format), password is incorrect
    currentPasswordValid = false;
}
```

**Rationale:** Any exception during verification should result in authentication failure (fail-secure principle).

---

## What Was Preserved

✅ **BCrypt Hashing** - New passwords still securely hashed with BCrypt
✅ **User ID from JWT** - Still uses authenticated user ID from JWT claims
✅ **Input Validation** - All password validation rules preserved:
   - Minimum 6 characters
   - New password must differ from current
   - New password must match confirmation
✅ **User Status Check** - Still verifies user is active
✅ **Database Update** - Still updates `PasswordHash` and `UpdatedAt` fields
✅ **Authorization** - Still requires JWT authentication (via `[Authorize]` attribute)

---

## Impact Assessment

### Security Impact: **CRITICAL FIX**

**Before:**
- 🔴 Any user could be compromised with "123456" or "12345"
- 🔴 Database breach = full account takeover
- 🔴 Admin accounts particularly vulnerable
- 🔴 No actual authentication required

**After:**
- 🟢 Secure BCrypt verification required
- 🟢 Database breach does NOT allow immediate password change
- 🟢 Proper authentication enforced
- 🟢 Aligns with security best practices

---

### Functional Impact: **MODERATE**

**Breaking Change for Development:**
If you have been using the default passwords "123456" or "12345" for testing, you will need to:

1. **Ensure User Passwords are BCrypt Hashed**
   - All user accounts must have proper BCrypt hashed passwords in the database
   - Cannot use plaintext passwords anymore

2. **Update Test Accounts** (if needed)
   - If test accounts have invalid/plaintext passwords, they must be updated
   - Use proper password hashing when creating test users

3. **Login Flow Still Has Dev Fallback**
   - **Note:** The login flow (`LoginAsync`) STILL has the dev fallback passwords
   - This was NOT changed to avoid breaking existing login functionality
   - **Recommendation:** Remove dev fallbacks from login flow in production

---

## Security Best Practices Applied

### ✅ Implemented

1. **Cryptographic Verification** - BCrypt.Verify is the ONLY password check
2. **No Hardcoded Credentials** - Removed all hardcoded password strings
3. **Fail-Secure** - Exceptions result in authentication failure
4. **Consistent Verification** - Same logic as login (without dev bypasses)
5. **Proper Error Messages** - Generic "incorrect password" message (no information leakage)

### ⚠️ Still Needs Attention

**Login Flow (`LoginAsync`) Still Has Security Issues:**

The login method still contains:
```csharp
// Allow dev passwords for initial seed accounts
if ((user.Role == Domain.Enums.UserRole.Admin && request.Password == "123456") ||
    (user.Role != Domain.Enums.UserRole.Admin && request.Password == "12345"))
{
    passwordValid = true;
}
```

**Recommendation:** Remove these from production deployments or implement proper environment-based configuration.

---

## Testing Requirements

### Manual Testing Needed

1. **Verify Password Change Works:**
   ```
   - Login as a user with BCrypt-hashed password
   - Navigate to Profile page
   - Click "Change Password"
   - Enter correct current password
   - Enter valid new password
   - Submit form
   - Expected: Success message, password updated
   ```

2. **Verify Security:**
   ```
   - Try changing password with "123456" as current password
   - Expected: "Current password is incorrect" error
   
   - Try changing password with "12345" as current password
   - Expected: "Current password is incorrect" error
   
   - Try changing password with the BCrypt hash as current password
   - Expected: "Current password is incorrect" error
   ```

3. **Verify New Password Works:**
   ```
   - After successful password change
   - Logout
   - Login with OLD password
   - Expected: Login fails
   
   - Login with NEW password
   - Expected: Login succeeds
   ```

---

## Migration Guide

### For Development Environment

If you have users with plaintext passwords or using default passwords:

1. **Stop the backend** (required to rebuild)
   ```powershell
   # Find and stop Radiology.Api process
   Get-Process Radiology.Api | Stop-Process
   ```

2. **Rebuild the backend**
   ```bash
   cd backend/Radiology.Api
   dotnet build
   ```

3. **Update user passwords in database**
   ```sql
   -- For users who need to use BCrypt hashed passwords
   -- Generate hash using BCrypt with work factor 10
   
   -- Example: Set Admin password to "Admin123!"
   UPDATE radiologyusers 
   SET "PasswordHash" = '$2a$10$[BCrypt_Hash_Here]'
   WHERE "Role" = 'Admin';
   ```

4. **Or use a password reset flow**
   - Use the "Forgot Password" feature
   - Or manually set a BCrypt hashed password via database

---

### For Production Environment

1. **Verify all users have BCrypt hashed passwords**
   ```sql
   -- Check for users without BCrypt hashes
   SELECT "Id", "Name", "Email", "Role"
   FROM radiologyusers
   WHERE "PasswordHash" NOT LIKE '$2a$%' OR "PasswordHash" IS NULL;
   ```

2. **Fix any accounts with invalid passwords**
   - Force password reset for these accounts
   - Or set temporary BCrypt hashed passwords

3. **Deploy the updated AuthService.cs**

4. **Test change password functionality**

---

## Build Instructions

### Prerequisites
- Backend must NOT be running (stop Radiology.Api process)

### Build Command
```bash
cd backend/Radiology.Api
dotnet build
```

### Expected Result
```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

(Note: May have pre-existing warnings in WorkflowServices.cs - these are unrelated)

### If Build Fails with "File is locked"

**Error:**
```
error MSB3021: Unable to copy file "Radiology.Infrastructure.dll" to "bin\Debug\net10.0\Radiology.Infrastructure.dll". 
The file is locked by: "Radiology.Api (16016)"
```

**Solution:**
```powershell
# Stop the backend process
Get-Process Radiology.Api | Stop-Process

# Wait a few seconds
Start-Sleep -Seconds 3

# Retry build
dotnet build
```

---

## Security Comparison Table

| Aspect | Before (Vulnerable) | After (Secure) |
|--------|---------------------|----------------|
| **Hardcoded Passwords** | ❌ "123456", "12345" accepted | ✅ None - only BCrypt verification |
| **Hash Acceptance** | ❌ Stored hash accepted as password | ✅ Hash never accepted |
| **BCrypt Verification** | ⚠️ Used but with bypasses | ✅ Only verification method |
| **Exception Handling** | ❌ Falls back to insecure checks | ✅ Fail-secure (returns false) |
| **Admin Accounts** | 🔴 Highly vulnerable | 🟢 Properly secured |
| **Database Breach Impact** | 🔴 Immediate compromise | 🟢 Limited (hash cannot be used) |
| **Authentication Bypass** | 🔴 Trivial with known defaults | 🟢 Impossible without valid password |
| **Aligns with Login Logic** | ⚠️ Has dev fallbacks login lacks | ✅ Secure version of login logic |

---

## Code Diff Summary

**File:** `backend/Radiology.Infrastructure/Services/AuthService.cs`

**Lines Removed:** ~15 lines (hardcoded password checks and hash acceptance)

**Lines Added:** ~5 lines (secure fail-safe exception handling)

**Net Change:** ~10 lines removed

**Security Improvement:** **CRITICAL**

---

## Conclusion

✅ **Security vulnerabilities successfully removed**
✅ **Change Password now uses secure BCrypt verification only**
✅ **No authentication bypasses**
✅ **Fail-secure exception handling**
✅ **Aligns with security best practices**

⚠️ **Action Required:**
1. Stop running backend (Radiology.Api process)
2. Rebuild backend: `dotnet build`
3. Ensure all user passwords are BCrypt hashed
4. Test password change functionality
5. Consider removing dev fallbacks from login flow for production

---

**Security Level:**
- Before: 🔴 **CRITICAL VULNERABILITY**
- After: 🟢 **SECURE**

**Status:** ✅ **FIXED - READY FOR REBUILD AND TESTING**

---

**Last Updated:** December 3, 2024
**Security Fix:** Change Password Authentication Bypass Removal
**Impact:** Critical Security Improvement
