# Password Reset Implementation Guide
## SRM Radiology Management System

---

## 📋 Overview

This document provides complete instructions for implementing and configuring the production-quality password reset functionality in the Radiology Management System.

### Key Features

✅ **Secure Token Generation** - Cryptographically secure 256-bit random tokens  
✅ **SHA256 Hashing** - Tokens stored as hashes, never plaintext  
✅ **30-Minute Expiry** - Time-limited tokens for security  
✅ **Single-Use Enforcement** - Tokens cannot be reused  
✅ **Email Verification** - Prevents enumeration attacks  
✅ **All Roles Supported** - Admin, HOD, Radiologist, Receptionist, Nurse, Technician, PG Student, Intern  
✅ **Professional Email Templates** - SRM-branded HTML emails  
✅ **Rate Limiting Ready** - Architecture supports rate limiting  

---

## 🗄️ Database Migration

### Step 1: Review the Migration SQL

**File**: `backend/Radiology.Infrastructure/Scripts/AddPasswordResetTokens.sql`

This migration creates the `PasswordResetTokens` table with:
- Primary key `Id`
- Foreign key to `users` table
- SHA256 token hash storage (256 characters)
- Expiration tracking
- Single-use enforcement
- Performance indexes

### Step 2: Execute Migration (REQUIRES APPROVAL)

**⚠️ DO NOT EXECUTE WITHOUT APPROVAL**

```bash
# Navigate to backend directory
cd backend/Radiology.Api

# Option 1: Using psql command line
psql -h localhost -p 5432 -U postgres -d radiology_db -f ../Radiology.Infrastructure/Scripts/AddPasswordResetTokens.sql

# Option 2: Using pgAdmin
# - Open pgAdmin
# - Connect to radiology_db
# - Open Query Tool
# - Load and execute AddPasswordResetTokens.sql

# Option 3: Using Entity Framework (if you have migrations enabled)
dotnet ef migrations add AddPasswordResetTokens
dotnet ef database update
```

### Step 3: Verify Migration

```sql
-- Check if table exists
SELECT table_name 
FROM information_schema.tables 
WHERE table_name = 'PasswordResetTokens';

-- Check table structure
\d "PasswordResetTokens"

-- Verify indexes
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'PasswordResetTokens';
```

---

## 📧 Email Configuration

### Gmail App Password Setup

**Important**: Never use your regular Gmail password. Use an App Password instead.

#### Step 1: Enable 2-Factor Authentication

1. Go to [Google Account Security](https://myaccount.google.com/security)
2. Click "2-Step Verification"
3. Follow the prompts to enable 2FA

#### Step 2: Generate App Password

1. Go to [App Passwords](https://myaccount.google.com/apppasswords)
2. Select app: "Mail"
3. Select device: "Other (Custom name)"
4. Enter name: "SRM Radiology System"
5. Click "Generate"
6. **Copy the 16-character password** (shown once only)

#### Step 3: Configure appsettings.json

**File**: `backend/Radiology.Api/appsettings.json`

```json
{
  "FrontendUrl": "http://localhost:4200",
  "EmailSettings": {
    "SmtpHost": "smtp.gmail.com",
    "SmtpPort": 587,
    "EnableSsl": true,
    "SenderEmail": "your-email@gmail.com",
    "SenderName": "SRM Radiology System",
    "Username": "your-email@gmail.com",
    "Password": "xxxx xxxx xxxx xxxx"
  }
}
```

**Replace**:
- `your-email@gmail.com` → Your actual Gmail address
- `xxxx xxxx xxxx xxxx` → The 16-character App Password (remove spaces)

### Production Configuration

For production, use environment variables instead of appsettings.json:

```bash
# Linux/Mac
export EmailSettings__SmtpHost="smtp.gmail.com"
export EmailSettings__SmtpPort="587"
export EmailSettings__EnableSsl="true"
export EmailSettings__SenderEmail="your-email@gmail.com"
export EmailSettings__SenderName="SRM Radiology System"
export EmailSettings__Username="your-email@gmail.com"
export EmailSettings__Password="your-app-password"
export FrontendUrl="https://your-production-domain.com"

# Windows PowerShell
$env:EmailSettings__SmtpHost="smtp.gmail.com"
$env:EmailSettings__SmtpPort="587"
$env:EmailSettings__EnableSsl="true"
$env:EmailSettings__SenderEmail="your-email@gmail.com"
$env:EmailSettings__SenderName="SRM Radiology System"
$env:EmailSettings__Username="your-email@gmail.com"
$env:EmailSettings__Password="your-app-password"
$env:FrontendUrl="https://your-production-domain.com"
```

### Alternative Email Providers

#### SendGrid
```json
{
  "EmailSettings": {
    "SmtpHost": "smtp.sendgrid.net",
    "SmtpPort": 587,
    "EnableSsl": true,
    "Username": "apikey",
    "Password": "YOUR_SENDGRID_API_KEY",
    "SenderEmail": "noreply@yourdomain.com",
    "SenderName": "SRM Radiology System"
  }
}
```

#### AWS SES
```json
{
  "EmailSettings": {
    "SmtpHost": "email-smtp.us-east-1.amazonaws.com",
    "SmtpPort": 587,
    "EnableSsl": true,
    "Username": "YOUR_SES_SMTP_USERNAME",
    "Password": "YOUR_SES_SMTP_PASSWORD",
    "SenderEmail": "noreply@yourdomain.com",
    "SenderName": "SRM Radiology System"
  }
}
```

---

## 🚀 Testing the Implementation

### Test Account Setup

First, ensure you have a test user account with a valid email:

```sql
-- Check existing users
SELECT "Id", "Name", "Email", "Role", "IsActive" 
FROM users 
WHERE "IsActive" = true;

-- Update a test user's email (replace with your test email)
UPDATE users 
SET "Email" = 'your-test-email@gmail.com'
WHERE "EmployeeId" = 'EMP001';
```

### Complete Test Flow

#### 1. Test Forgot Password

1. Navigate to: `http://localhost:4200/forgot-password`
2. Enter registered email address
3. Click "Send Reset Link"
4. **Expected Result**: Success message displayed
5. **Check Email**: Verify email received in inbox (check spam folder)

#### 2. Test Reset Link

1. Open the email
2. Click "Reset Password" button
3. **Expected Result**: Opens `http://localhost:4200/reset-password?token=...`
4. **Verify**: Token parameter is present in URL

#### 3. Test Password Reset

1. Enter new password (minimum 6 characters)
2. Confirm new password
3. Click "Reset Password"
4. **Expected Result**: Success message, redirect to login

#### 4. Test Login with New Password

1. Navigate to: `http://localhost:4200/login`
2. Enter email and new password
3. Click "Login"
4. **Expected Result**: Successful login

#### 5. Test Old Password Rejected

1. Logout
2. Try logging in with old password
3. **Expected Result**: "Invalid Email or Password" error

#### 6. Test Token Expiry

1. Request password reset
2. **Wait 31 minutes**
3. Try to use the reset link
4. **Expected Result**: "Invalid or expired reset token" error

#### 7. Test Token Reuse Prevention

1. Request password reset
2. Use token to reset password
3. Try to use same token again
4. **Expected Result**: "Invalid or expired reset token" error

#### 8. Test Multiple Roles

Repeat test flow for different user roles:
- ✅ Admin
- ✅ HOD  
- ✅ Radiologist
- ✅ Receptionist
- ✅ Nurse
- ✅ Technician
- ✅ PG Student
- ✅ Intern

---

## 🔧 Troubleshooting

### Email Not Received

**Problem**: Password reset email not arriving

**Solutions**:

1. **Check Spam/Junk Folder**
2. **Verify Gmail App Password**:
   ```bash
   # Test SMTP connection with curl
   curl -v --url 'smtps://smtp.gmail.com:465' --ssl-reqd \
     --mail-from 'your-email@gmail.com' \
     --mail-rcpt 'test@example.com' \
     --user 'your-email@gmail.com:your-app-password' \
     -T email.txt
   ```

3. **Check Backend Logs**:
   ```bash
   # Look for email sending errors
   cd backend/Radiology.Api
   dotnet run | grep -i "email"
   ```

4. **Verify Email Configuration**:
   - SenderEmail must be valid Gmail address
   - Username must match SenderEmail
   - Password must be 16-character App Password (not regular password)

5. **Gmail Security Check**:
   - Check [Recent Security Events](https://myaccount.google.com/notifications)
   - Ensure "Less secure app access" is OFF (use App Password instead)

### Database Connection Errors

**Problem**: "PasswordResetTokens table does not exist"

**Solution**:
```bash
# Execute migration script
psql -h localhost -U postgres -d radiology_db -f backend/Radiology.Infrastructure/Scripts/AddPasswordResetTokens.sql
```

### Token Validation Fails

**Problem**: "Invalid or expired reset token"

**Possible Causes**:
1. Token expired (>30 minutes old)
2. Token already used
3. Token modified/corrupted
4. User account disabled

**Debug**:
```sql
-- Check token status
SELECT "Id", "UserId", "ExpiresAt", "IsUsed", "CreatedAt"
FROM "PasswordResetTokens"
WHERE "UserId" = (SELECT "Id" FROM users WHERE "Email" = 'test@example.com')
ORDER BY "CreatedAt" DESC
LIMIT 5;
```

### CORS Errors

**Problem**: CORS policy blocking requests

**Solution**:
Ensure frontend URL is in CORS allowed origins (`backend/Radiology.Api/Program.cs`):
```csharp
policy.WithOrigins(
    "http://localhost:4200",
    "http://192.168.0.9:4200",
    // Add your frontend URL here
)
```

---

## 🔒 Security Best Practices

### Implemented Security Features

1. **Token Hashing**: Only SHA256 hashes stored, never plaintext tokens
2. **Cryptographic Randomness**: Uses System.Security.Cryptography.RandomNumberGenerator
3. **Email Enumeration Prevention**: Always returns success, never reveals if email exists
4. **Token Expiry**: 30-minute time limit
5. **Single-Use Enforcement**: Tokens marked as used after first successful reset
6. **Session Invalidation**: All refresh tokens revoked after password reset
7. **Input Validation**: Email format, password length, password confirmation
8. **Inactive Account Protection**: Password reset disabled for inactive users

### Additional Recommendations

1. **Rate Limiting**: Add rate limiting middleware to prevent abuse:
   ```csharp
   // Install: AspNetCoreRateLimit package
   services.Configure<IpRateLimitOptions>(options =>
   {
       options.GeneralRules = new List<RateLimitRule>
       {
           new RateLimitRule
           {
               Endpoint = "POST:/api/auth/forgot-password",
               Period = "1h",
               Limit = 3
           }
       };
   });
   ```

2. **Logging & Monitoring**: Monitor for suspicious patterns
3. **HTTPS Only**: Enforce HTTPS in production
4. **Regular Token Cleanup**: Periodically delete expired tokens:
   ```sql
   DELETE FROM "PasswordResetTokens"
   WHERE "ExpiresAt" < NOW() - INTERVAL '7 days';
   ```

---

## 📊 Monitoring & Maintenance

### Useful Queries

```sql
-- Count active reset tokens
SELECT COUNT(*) 
FROM "PasswordResetTokens"
WHERE "IsUsed" = false 
AND "ExpiresAt" > NOW();

-- Recent password reset activity
SELECT u."Email", u."Role", p."CreatedAt", p."IsUsed"
FROM "PasswordResetTokens" p
JOIN users u ON p."UserId" = u."Id"
WHERE p."CreatedAt" > NOW() - INTERVAL '24 hours'
ORDER BY p."CreatedAt" DESC;

-- Expired unused tokens (cleanup candidates)
SELECT COUNT(*) 
FROM "PasswordResetTokens"
WHERE "IsUsed" = false 
AND "ExpiresAt" < NOW();
```

### Maintenance Tasks

1. **Weekly**: Review password reset logs for anomalies
2. **Monthly**: Cleanup expired tokens (>7 days old)
3. **Quarterly**: Review and update email templates
4. **As Needed**: Rotate SMTP credentials

---

## 📝 Configuration Summary

### Files Modified

**Backend:**
1. `backend/Radiology.Domain/Entities/PasswordResetToken.cs` - New entity
2. `backend/Radiology.Application/DTOs/EmailDtos.cs` - New DTOs
3. `backend/Radiology.Application/DTOs/AuthDtos.cs` - Updated ResetPasswordDto
4. `backend/Radiology.Application/Interfaces/IEmailService.cs` - New interface
5. `backend/Radiology.Infrastructure/Services/EmailService.cs` - New service
6. `backend/Radiology.Infrastructure/Services/AuthService.cs` - Updated with secure reset logic
7. `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` - Added PasswordResetTokens DbSet
8. `backend/Radiology.Infrastructure/DependencyInjection.cs` - Registered EmailService
9. `backend/Radiology.Api/appsettings.json` - Added email configuration

**Frontend:**
1. `frontend-angular/src/app/features/auth/forgot-password/forgot-password.component.ts` - Updated
2. `frontend-angular/src/app/features/auth/forgot-password/forgot-password.component.html` - Updated
3. `frontend-angular/src/app/features/auth/forgot-password/forgot-password.component.css` - Updated
4. `frontend-angular/src/app/features/auth/reset-password/reset-password.component.ts` - Updated

**Database:**
1. `backend/Radiology.Infrastructure/Scripts/AddPasswordResetTokens.sql` - Migration script

### Configuration Checklist

- [ ] Database migration executed
- [ ] Gmail App Password generated
- [ ] appsettings.json updated with email credentials
- [ ] FrontendUrl configured
- [ ] Test user email updated
- [ ] Email delivery tested
- [ ] Password reset flow tested for all roles
- [ ] Token expiry tested
- [ ] Token reuse prevention tested

---

## 🎯 Next Steps

1. **Execute database migration** (after approval)
2. **Configure email settings** with your Gmail App Password
3. **Test complete flow** with a test user account
4. **Verify email delivery** in production
5. **Monitor for 48 hours** after deployment
6. **Implement rate limiting** (recommended)
7. **Set up monitoring alerts** for failed email delivery

---

## 📞 Support

For questions or issues:
1. Check the Troubleshooting section
2. Review backend logs: `cd backend/Radiology.Api && dotnet run`
3. Check database: Review PasswordResetTokens table
4. Verify email configuration: Test SMTP connection

---

**Last Updated**: 2026-12-02  
**Version**: 1.0  
**Status**: Ready for Testing (Pending Migration Approval)
