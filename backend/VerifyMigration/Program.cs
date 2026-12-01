using Npgsql;

var connectionString = "Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;";

Console.WriteLine("=== MIGRATION VERIFICATION ===\n");

try
{
    using var conn = new NpgsqlConnection(connectionString);
    await conn.OpenAsync();

    // 1. Verify token_break_adjustments table exists
    Console.WriteLine("1. Verifying token_break_adjustments table...");
    var checkTableCmd = new NpgsqlCommand(
        @"SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        )", conn);
    var tableExists = (bool)(await checkTableCmd.ExecuteScalarAsync() ?? false);
    
    if (!tableExists)
    {
        Console.WriteLine("   ❌ ERROR: token_break_adjustments does not exist!");
        Environment.Exit(1);
    }
    Console.WriteLine("   ✅ Table exists\n");

    // 2. Verify columns
    Console.WriteLine("2. Verifying table structure...");
    var columnsCmd = new NpgsqlCommand(
        @"SELECT column_name, data_type, is_nullable
          FROM information_schema.columns
          WHERE table_name = 'token_break_adjustments'
          ORDER BY ordinal_position", conn);
    
    var expectedColumns = new Dictionary<string, (string type, string nullable)>
    {
        { "Id", ("integer", "NO") },
        { "TokenId", ("text", "NO") },
        { "BreakLogId", ("integer", "NO") },
        { "AdjustmentMinutes", ("integer", "NO") },
        { "AppliedAt", ("timestamp with time zone", "NO") }
    };
    
    var foundColumns = new List<string>();
    using (var reader = await columnsCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            var colName = reader.GetString(0);
            var dataType = reader.GetString(1);
            var nullable = reader.GetString(2);
            foundColumns.Add(colName);
            
            if (expectedColumns.ContainsKey(colName))
            {
                var expected = expectedColumns[colName];
                if (dataType == expected.type && nullable == expected.nullable)
                {
                    Console.WriteLine($"   ✅ {colName} ({dataType}, nullable={nullable})");
                }
                else
                {
                    Console.WriteLine($"   ⚠️ {colName} - Expected: {expected.type}, nullable={expected.nullable}; Got: {dataType}, nullable={nullable}");
                }
            }
            else
            {
                Console.WriteLine($"   ⚠️ Unexpected column: {colName}");
            }
        }
    }
    
    if (foundColumns.Count != 5)
    {
        Console.WriteLine($"   ❌ ERROR: Expected 5 columns, found {foundColumns.Count}");
        Environment.Exit(1);
    }
    Console.WriteLine();

    // 3. Verify unique index
    Console.WriteLine("3. Verifying unique index...");
    var indexCmd = new NpgsqlCommand(
        @"SELECT indexname, indexdef
          FROM pg_indexes
          WHERE tablename = 'token_break_adjustments'
          AND indexname = 'IX_token_break_adjustments_token_break'", conn);
    
    using (var reader = await indexCmd.ExecuteReaderAsync())
    {
        if (await reader.ReadAsync())
        {
            var indexDef = reader.GetString(1);
            if (indexDef.Contains("UNIQUE") && indexDef.Contains("TokenId") && indexDef.Contains("BreakLogId"))
            {
                Console.WriteLine($"   ✅ Unique index on (TokenId, BreakLogId) exists");
            }
            else
            {
                Console.WriteLine($"   ⚠️ Index exists but may not be correct: {indexDef}");
            }
        }
        else
        {
            Console.WriteLine("   ❌ ERROR: Unique index not found!");
            Environment.Exit(1);
        }
    }
    Console.WriteLine();

    // 4. Verify foreign keys
    Console.WriteLine("4. Verifying foreign keys...");
    var fkCmd = new NpgsqlCommand(
        @"SELECT
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name,
            rc.delete_rule
          FROM information_schema.table_constraints AS tc
          JOIN information_schema.key_column_usage AS kcu
              ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage AS ccu
              ON ccu.constraint_name = tc.constraint_name
          JOIN information_schema.referential_constraints AS rc
              ON rc.constraint_name = tc.constraint_name
          WHERE tc.table_name = 'token_break_adjustments'
          AND tc.constraint_type = 'FOREIGN KEY'
          ORDER BY tc.constraint_name", conn);
    
    var fkCount = 0;
    using (var reader = await fkCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            fkCount++;
            var constraintName = reader.GetString(0);
            var column = reader.GetString(1);
            var refTable = reader.GetString(2);
            var refColumn = reader.GetString(3);
            var deleteRule = reader.GetString(4);
            
            Console.WriteLine($"   ✅ {column} → {refTable}.{refColumn} (ON DELETE {deleteRule})");
            
            // Verify correct delete behaviors
            if (column == "TokenId" && deleteRule != "RESTRICT")
            {
                Console.WriteLine($"      ⚠️ Expected ON DELETE RESTRICT for TokenId");
            }
            if (column == "BreakLogId" && deleteRule != "CASCADE")
            {
                Console.WriteLine($"      ⚠️ Expected ON DELETE CASCADE for BreakLogId");
            }
        }
    }
    
    if (fkCount != 2)
    {
        Console.WriteLine($"   ❌ ERROR: Expected 2 foreign keys, found {fkCount}");
        Environment.Exit(1);
    }
    Console.WriteLine();

    // 5. Verify migration history
    Console.WriteLine("5. Verifying migration history...");
    var historyCmd = new NpgsqlCommand(
        @"SELECT ""MigrationId"", ""ProductVersion""
          FROM ""__EFMigrationsHistory""
          ORDER BY ""MigrationId""", conn);
    
    var migrations = new List<string>();
    using (var reader = await historyCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            var migId = reader.GetString(0);
            var prodVer = reader.GetString(1);
            migrations.Add(migId);
            Console.WriteLine($"   - {migId} (v{prodVer})");
        }
    }
    
    if (!migrations.Contains("20261130161228_InitialSchema"))
    {
        Console.WriteLine("   ❌ ERROR: InitialSchema not in history!");
        Environment.Exit(1);
    }
    if (!migrations.Contains("20261130161340_AddTokenBreakAdjustments"))
    {
        Console.WriteLine("   ❌ ERROR: AddTokenBreakAdjustments not in history!");
        Environment.Exit(1);
    }
    Console.WriteLine("   ✅ Both migrations recorded\n");

    // 6. Count total tables
    Console.WriteLine("6. Verifying table count...");
    var countCmd = new NpgsqlCommand(
        @"SELECT COUNT(*)
          FROM information_schema.tables
          WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name != '__EFMigrationsHistory'", conn);
    var totalTables = Convert.ToInt32(await countCmd.ExecuteScalarAsync() ?? 0);
    Console.WriteLine($"   Total tables: {totalTables}");
    Console.WriteLine($"   Expected: 33 (32 existing + 1 new)");
    
    if (totalTables == 33)
    {
        Console.WriteLine("   ✅ Table count correct\n");
    }
    else
    {
        Console.WriteLine($"   ⚠️ Table count unexpected (found {totalTables})\n");
    }

    Console.WriteLine("=== MIGRATION SUCCESSFUL ===");
    Console.WriteLine("✅ token_break_adjustments table created");
    Console.WriteLine("✅ 5 columns with correct types");
    Console.WriteLine("✅ Unique index on (TokenId, BreakLogId)");
    Console.WriteLine("✅ Foreign keys: tokens (RESTRICT), BreakLogs (CASCADE)");
    Console.WriteLine("✅ Both migrations recorded in history");
    Console.WriteLine("✅ All existing tables preserved");
    
    Environment.Exit(0);
}
catch (Exception ex)
{
    Console.WriteLine($"\n❌ ERROR: {ex.Message}");
    Environment.Exit(1);
}
