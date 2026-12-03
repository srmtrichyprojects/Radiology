-- =============================================
-- Password Reset Tokens Migration
-- Description: Adds PasswordResetTokens table for secure password reset workflow
-- Author: System
-- Date: 2026-12-02
-- =============================================

-- Create PasswordResetTokens table
CREATE TABLE IF NOT EXISTS "PasswordResetTokens" (
    "Id" SERIAL PRIMARY KEY,
    "UserId" INTEGER NOT NULL,
    "TokenHash" VARCHAR(256) NOT NULL,
    "ExpiresAt" TIMESTAMP NOT NULL,
    "IsUsed" BOOLEAN NOT NULL DEFAULT FALSE,
    "CreatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UsedAt" TIMESTAMP NULL,
    
    -- Foreign key constraint
    CONSTRAINT "FK_PasswordResetTokens_Users_UserId" 
        FOREIGN KEY ("UserId") 
        REFERENCES "users"("Id") 
        ON DELETE CASCADE
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS "IX_PasswordResetTokens_TokenHash" 
    ON "PasswordResetTokens"("TokenHash");

CREATE INDEX IF NOT EXISTS "IX_PasswordResetTokens_UserId_ExpiresAt" 
    ON "PasswordResetTokens"("UserId", "ExpiresAt");

-- Add comment for documentation
COMMENT ON TABLE "PasswordResetTokens" IS 'Stores secure password reset tokens with SHA256 hashing. Tokens expire in 30 minutes and are single-use only.';
COMMENT ON COLUMN "PasswordResetTokens"."TokenHash" IS 'SHA256 hash of the actual reset token (never store plaintext tokens)';
COMMENT ON COLUMN "PasswordResetTokens"."ExpiresAt" IS 'Token expiration timestamp (typically 30 minutes from creation)';
COMMENT ON COLUMN "PasswordResetTokens"."IsUsed" IS 'Whether this token has been used for a password reset (single-use enforcement)';

-- Display migration completion message
DO $$
BEGIN
    RAISE NOTICE 'PasswordResetTokens table created successfully';
    RAISE NOTICE 'Migration completed: AddPasswordResetTokens.sql';
END $$;
