# User Profile Popup Implementation Plan
**Date:** December 3, 2026  
**Feature:** Common User Profile Popup for All Roles

---

## Current Infrastructure Analysis

### Existing Components
1. ✅ **Sidebar Component:** `frontend-angular/src/app/shared/components/layout/sidebar`
   - Shows user avatar, name, role at bottom
   - Has logout button
   - Needs to trigger profile popup

2. ✅ **Auth Service:** `frontend-angular/src/app/core/services/auth.service.ts`
   - Provides `currentUser$` observable
   - Stores user in localStorage as `loggedInUser`
   - Has `logout()` method

3. ✅ **User Model:** `frontend-angular/src/app/core/models/index.ts`
   - Interface includes: id, employee_id, name, email, role, department, phone

### Existing Backend APIs
1. ✅ **GET /api/auth/me** - Get current authenticated user
   - Returns full user profile from PostgreSQL
   - Requires JWT Bearer token
   - Maps to UserDto with all fields

2. ✅ **POST /api/auth/logout** - Logout endpoint
   - Already working

3. ❌ **Change Password Endpoint** - MISSING
   - Need to add: POST /api/auth/change-password
   - Should validate current password
   - Update password hash using existing BCrypt mechanism

---

## Implementation Plan

### Phase 1: Backend - Add Change Password Endpoint

#### File: `backend/Radiology.Application/DTOs/AuthDtos.cs`
**Add new DTO:**
```csharp
public class ChangePasswordDto
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
    public string ConfirmPassword { get; set; } = string.Empty;
}
```

#### File: `backend/Radiology.Application/Interfaces/IAuthService.cs`
**Add method signature:**
```csharp
Task<ApiResponse<bool>> ChangePasswordAsync(int userId, ChangePasswordDto dto);
```

#### File: `backend/Radiology.Infrastructure/Services/AuthService.cs`
**Implement method:**
- Validate current password matches stored hash (BCrypt.Verify)
- Validate new password != current password
- Validate new password == confirm password
- Hash new password with BCrypt
- Update user.PasswordHash
- Optionally invalidate refresh tokens for security

#### File: `backend/Radiology.Api/Controllers/AuthController.cs`
**Add endpoint:**
```csharp
[HttpPost("change-password")]
[Authorize]
public async Task<ActionResult<ApiResponse<bool>>> ChangePassword([FromBody] ChangePasswordDto dto)
{
    var userId = GetCurrentUserId();
    var result = await _authService.ChangePasswordAsync(userId, dto);
    if (!result.Success) return BadRequest(result);
    return Ok(result);
}
```

### Phase 2: Frontend - Profile Popup Component

#### File: `frontend-angular/src/app/shared/components/user-profile-popup`
**Create new shared component:**
- `user-profile-popup.component.ts`
- `user-profile-popup.component.html`
- `user-profile-popup.component.css`

**Component Features:**
- Receives user data as Input or fetches from auth service
- Displays: Name, Role, Department, Phone, Email
- "Change Password" button opens change password modal
- Close button and click-outside-to-close
- ESC key to close
- Responsive design

**UI Structure:**
```
┌─────────────────────────────┐
│  [X] Profile                │
├─────────────────────────────┤
│  Avatar (Initials)          │
│  John Doe                   │
│  HOD                        │
├─────────────────────────────┤
│  Department: Radiology      │
│  Phone: 9876543210          │
│  Email: hod@example.com     │
├─────────────────────────────┤
│  [Change Password]          │
└─────────────────────────────┘
```

### Phase 3: Frontend - Change Password Modal

#### File: `frontend-angular/src/app/shared/components/change-password-modal`
**Create new shared component:**
- `change-password-modal.component.ts`
- `change-password-modal.component.html`
- `change-password-modal.component.css`

**Component Features:**
- Form with 3 fields: current password, new password, confirm password
- Password visibility toggles
- Client-side validation:
  - All fields required
  - New password != current password
  - New password == confirm password
  - Min length 6 characters
- API call to POST /api/auth/change-password
- Success message
- Error message display
- Close modal on success or cancel

**UI Structure:**
```
┌─────────────────────────────┐
│  [X] Change Password        │
├─────────────────────────────┤
│  Current Password:          │
│  [••••••••] 👁              │
│                             │
│  New Password:              │
│  [••••••••] 👁              │
│                             │
│  Confirm New Password:      │
│  [••••••••] 👁              │
├─────────────────────────────┤
│  [Cancel] [Save Password]   │
└─────────────────────────────┘
```

### Phase 4: Integration with Sidebar

#### File: `frontend-angular/src/app/shared/components/layout/sidebar/sidebar.component.html`
**Modify user profile section:**
```html
<div class="sidebar-user" (click)="openProfilePopup()">
  <div class="sidebar-user-avatar">...</div>
  <div class="sidebar-user-info">...</div>
  <button (click)="onLogout($event)" ...>...</button>
</div>

@if (showProfilePopup) {
  <app-user-profile-popup
    [user]="currentUser"
    (close)="closeProfilePopup()"
  />
}
```

#### File: `frontend-angular/src/app/shared/components/layout/sidebar/sidebar.component.ts`
**Add methods:**
```typescript
showProfilePopup = false;

openProfilePopup(): void {
  this.showProfilePopup = true;
}

closeProfilePopup(): void {
  this.showProfilePopup = false;
}
```

### Phase 5: Styling

**Theme Colors (from existing sidebar):**
- Primary Green: `#176B5B`
- White: `#ffffff`
- Background overlay: `rgba(0, 0, 0, 0.5)`
- Border radius: `8px`
- Shadows: `0 4px 12px rgba(0, 0, 0, 0.15)`

**Responsive Design:**
- Desktop: Modal centered, max-width 420px
- Mobile: Full-width with padding, bottom sheet style

---

## Files to Create

### Backend (3 files modified)
1. `backend/Radiology.Application/DTOs/AuthDtos.cs` - Add ChangePasswordDto
2. `backend/Radiology.Application/Interfaces/IAuthService.cs` - Add method signature
3. `backend/Radiology.Infrastructure/Services/AuthService.cs` - Implement change password
4. `backend/Radiology.Api/Controllers/AuthController.cs` - Add endpoint

### Frontend (6 new files)
1. `frontend-angular/src/app/shared/components/user-profile-popup/user-profile-popup.component.ts`
2. `frontend-angular/src/app/shared/components/user-profile-popup/user-profile-popup.component.html`
3. `frontend-angular/src/app/shared/components/user-profile-popup/user-profile-popup.component.css`
4. `frontend-angular/src/app/shared/components/change-password-modal/change-password-modal.component.ts`
5. `frontend-angular/src/app/shared/components/change-password-modal/change-password-modal.component.html`
6. `frontend-angular/src/app/shared/components/change-password-modal/change-password-modal.component.css`

### Frontend (2 files modified)
7. `frontend-angular/src/app/shared/components/layout/sidebar/sidebar.component.html` - Add popup trigger
8. `frontend-angular/src/app/shared/components/layout/sidebar/sidebar.component.ts` - Add popup state

---

## Data Flow

### View Profile
```
User clicks avatar/profile section
  ↓
Sidebar opens profile popup
  ↓
Popup displays currentUser data from AuthService
  ↓
Shows: Name, Role, Department, Phone, Email (from PostgreSQL via /api/auth/me)
```

### Change Password
```
User clicks "Change Password" in profile popup
  ↓
Opens change password modal
  ↓
User fills current, new, confirm passwords
  ↓
Validates client-side (required, match, length)
  ↓
POST /api/auth/change-password with JWT Bearer token
  ↓
Backend verifies current password with BCrypt
  ↓
Backend hashes new password with BCrypt
  ↓
Backend updates users.password_hash in PostgreSQL
  ↓
Backend returns success
  ↓
Frontend shows success message
  ↓
Modal closes, user remains logged in
```

---

## Security Considerations

1. ✅ **Authentication Required:** All endpoints use `[Authorize]` attribute
2. ✅ **Current Password Verification:** Backend validates before allowing change
3. ✅ **Password Hashing:** Use existing BCrypt.HashPassword / BCrypt.Verify
4. ✅ **Never Display Passwords:** Only show password fields as type="password"
5. ✅ **Never Send Password Hash to Frontend:** Backend returns UserDto without PasswordHash
6. ✅ **JWT Token Validation:** Existing HTTP interceptor adds Authorization header
7. ✅ **No Hardcoded Data:** Fetch actual user from PostgreSQL via authenticated API
8. ⚠️ **Optional Session Invalidation:** Consider invalidating refresh tokens after password change

---

## Testing Checklist

### Backend Testing
- [ ] POST /api/auth/change-password with valid current password → Success
- [ ] POST /api/auth/change-password with wrong current password → Error
- [ ] POST /api/auth/change-password with mismatched new/confirm → Error
- [ ] POST /api/auth/change-password with same current/new password → Error
- [ ] Verify new password hash is stored in database
- [ ] Verify user can login with new password
- [ ] Verify old password no longer works

### Frontend Testing
- [ ] Click avatar section → Profile popup opens
- [ ] Profile shows correct user data for logged-in account
- [ ] Test with Admin account → Shows Admin data
- [ ] Test with Receptionist account → Shows Receptionist data
- [ ] Test with HOD account → Shows HOD data
- [ ] Test with Radiologist account → Shows Radiologist data
- [ ] Click outside popup → Popup closes
- [ ] Press ESC key → Popup closes
- [ ] Click "Change Password" → Modal opens
- [ ] Submit with empty fields → Validation errors
- [ ] Submit with wrong current password → API error shown
- [ ] Submit with mismatched new passwords → Validation error
- [ ] Submit valid passwords → Success message, modal closes
- [ ] After password change → Logout and login with new password works
- [ ] Verify logout button still works independently

### Mobile Testing
- [ ] Profile popup displays correctly on mobile
- [ ] Change password modal displays correctly on mobile
- [ ] All fields accessible and typeable
- [ ] Close buttons work on mobile

---

## Preservation

**Do NOT Modify:**
- Existing dashboard layouts
- Existing sidebar navigation structure
- Existing role permissions
- Existing login/authentication flow (except adding change password)
- Existing database schema (users table already has all required fields)
- Existing QR scanning functionality
- Existing consultation requests
- Existing token management

**Preserve:**
- Logout button functionality (independent of profile popup)
- All existing API endpoints
- All existing services
- All existing components
- Green and white theme colors

---

## Implementation Order

1. Backend: Add ChangePasswordDto
2. Backend: Add IAuthService.ChangePasswordAsync signature
3. Backend: Implement AuthService.ChangePasswordAsync
4. Backend: Add AuthController.ChangePassword endpoint
5. Backend: Build and test endpoint with Swagger/Postman
6. Frontend: Create user-profile-popup component (HTML, CSS, TS)
7. Frontend: Create change-password-modal component (HTML, CSS, TS)
8. Frontend: Integrate profile popup into sidebar
9. Frontend: Test with all roles (Admin, HOD, Receptionist, Radiologist, etc.)
10. Frontend: Verify logout still works
11. Full integration test: Change password → Logout → Login with new password

---

**Status:** Ready for Implementation  
**Estimated Files:** 10 (4 backend, 6 frontend)  
**Complexity:** Medium  
**Breaking Changes:** None
