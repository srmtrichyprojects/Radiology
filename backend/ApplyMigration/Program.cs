using Npgsql;
using System.Text;

var connectionString = "Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;";

Console.WriteLine("=== BIO BREAK DATABASE MIGRATION ===\n");

try
{
    using var conn = new NpgsqlConnection(connectionString);
    await conn.OpenAsync();
    Console.WriteLine("✅ Connected to radiology_db\n");

    // Step 1: Verify 17 tables exist
    Console.WriteLine("STEP 1: Verifying 17 EF-managed tables exist...");
    var expectedTables = new[] {
        "AuditLogs", "BreakLogs", "consultation_requests", "LoginLogs",
        "machine_lock_requests", "machines", "modalities", "notifications",
        "patients", "PriorityChanges", "QueueHistories", "RefreshTokens",
        "rooms", "scan_protocols", "tokens", "users", "WorkLogs"
    };
    
    foreach (var table in expectedTables)
    {
        var checkCmd = new NpgsqlCommand(
            @"SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = @tableName
            )", conn);
        checkCmd.Parameters.AddWithValue("tableName", table);
        var exists = (bool)(await checkCmd.ExecuteScalarAsync() ?? false);
        
        if (!exists)
        {
            Console.WriteLine($"❌ ERROR: Table '{table}' does not exist!");
            Environment.Exit(1);
        }
        Console.WriteLine($"   ✅ {table}");
    }
    Console.WriteLine($"   ALL 17 tables verified\n");

    // Step 2: Verify token_break_adjustments does NOT exist
    Console.WriteLine("STEP 2: Verifying token_break_adjustments does not exist...");
    var checkTbaCmd = new NpgsqlCommand(
        @"SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        )", conn);
    var tbaExists = (bool)(await checkTbaCmd.ExecuteScalarAsync() ?? false);
    
    if (tbaExists)
    {
        Console.WriteLine("   ❌ ERROR: token_break_adjustments already exists!");
        Environment.Exit(1);
    }
    Console.WriteLine("   ✅ Token_break_adjustments does not exist (expected)\n");

    // Step 3: Verify critical columns exist (sample verification)
    Console.WriteLine("STEP 3: Verifying critical schema elements...");
    
    // Check tokens table has required columns
    var checkTokensCmd = new NpgsqlCommand(
        @"SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_name = 'tokens' 
          AND column_name IN ('Id', 'PatientId', 'RoomId', 'Status')
          ORDER BY column_name", conn);
    
    var tokenColumns = new List<string>();
    using (var reader = await checkTokensCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            tokenColumns.Add(reader.GetString(0));
        }
    }
    
    if (tokenColumns.Count < 4)
    {
        Console.WriteLine($"   ❌ ERROR: tokens table missing required columns");
        Environment.Exit(1);
    }
    Console.WriteLine("   ✅ tokens table structure verified");
    
    // Check BreakLogs table
    var checkBreakLogsCmd = new NpgsqlCommand(
        @"SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'BreakLogs' 
          AND column_name IN ('Id', 'UserId', 'RoomId')
          ORDER BY column_name", conn);
    
    var breakLogColumns = new List<string>();
    using (var reader = await checkBreakLogsCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            breakLogColumns.Add(reader.GetString(0));
        }
    }
    
    if (breakLogColumns.Count < 3)
    {
        Console.WriteLine($"   ❌ ERROR: BreakLogs table missing required columns");
        Environment.Exit(1);
    }
    Console.WriteLine("   ✅ BreakLogs table structure verified\n");

    // Step 4: Create __EFMigrationsHistory and mark baseline
    Console.WriteLine("STEP 4: Marking InitialSchema as applied...");
    
    var createHistoryCmd = new NpgsqlCommand(
        @"CREATE TABLE IF NOT EXISTS ""__EFMigrationsHistory"" (
            ""MigrationId"" character varying(150) NOT NULL,
            ""ProductVersion"" character varying(32) NOT NULL,
            CONSTRAINT ""PK___EFMigrationsHistory"" PRIMARY KEY (""MigrationId"")
        )", conn);
    await createHistoryCmd.ExecuteNonQueryAsync();
    Console.WriteLine("   ✅ __EFMigrationsHistory table ready");
    
    var insertBaselineCmd = new NpgsqlCommand(
        @"INSERT INTO ""__EFMigrationsHistory"" (""MigrationId"", ""ProductVersion"")
          VALUES (@migrationId, @productVersion)
          ON CONFLICT (""MigrationId"") DO NOTHING", conn);
    insertBaselineCmd.Parameters.AddWithValue("migrationId", "20261130161228_InitialSchema");
    insertBaselineCmd.Parameters.AddWithValue("productVersion", "10.0.15");
    
    var rowsInserted = await insertBaselineCmd.ExecuteNonQueryAsync();
    if (rowsInserted > 0)
    {
        Console.WriteLine("   ✅ InitialSchema marked as applied");
    }
    else
    {
        Console.WriteLine("   ⚠️ InitialSchema already marked (no insert needed)");
    }
    Console.WriteLine();

    // Step 5: Verify baseline is recorded
    Console.WriteLine("STEP 5: Verifying migration history...");
    var verifyCmd = new NpgsqlCommand(
        @"SELECT ""MigrationId"", ""ProductVersion"" 
          FROM ""__EFMigrationsHistory"" 
          ORDER BY ""MigrationId""", conn);
    
    using (var reader = await verifyCmd.ExecuteReaderAsync())
    {
        var foundBaseline = false;
        while (await reader.ReadAsync())
        {
            var migId = reader.GetString(0);
            var prodVer = reader.GetString(1);
            Console.WriteLine($"   - {migId} (v{prodVer})");
            if (migId == "20261130161228_InitialSchema")
                foundBaseline = true;
        }
        
        if (!foundBaseline)
        {
            Console.WriteLine("   ❌ ERROR: InitialSchema not found in migration history!");
            Environment.Exit(1);
        }
    }
    Console.WriteLine("   ✅ Baseline verified\n");

    Console.WriteLine("=== MIGRATION HISTORY PREPARED ===");
    Console.WriteLine("✅ All 17 existing tables verified");
    Console.WriteLine("✅ InitialSchema baseline recorded");
    Console.WriteLine("✅ Ready to apply AddTokenBreakAdjustments\n");
    Console.WriteLine("Next: Run 'dotnet ef database update' to apply token_break_adjustments table");
    
    Environment.Exit(0);
}
catch (Exception ex)
{
    Console.WriteLine($"\n❌ ERROR: {ex.Message}");
    Console.WriteLine($"\nStack trace:\n{ex.StackTrace}");
    Environment.Exit(1);
}
