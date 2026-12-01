#!/usr/bin/env dotnet-script
#r "nuget: Npgsql, 8.0.3"

using Npgsql;
using System;
using System.Collections.Generic;

var connectionString = "Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;";

Console.WriteLine("=== DATABASE SCHEMA VERIFICATION ===\n");

try
{
    using var conn = new NpgsqlConnection(connectionString);
    await conn.OpenAsync();
    Console.WriteLine("✅ Connected to radiology_db\n");

    // 1. Check __EFMigrationsHistory
    Console.WriteLine("1. Checking __EFMigrationsHistory...");
    var checkHistoryCmd = new NpgsqlCommand(
        @"SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = '__EFMigrationsHistory'
        )", conn);
    var historyExists = (bool)(await checkHistoryCmd.ExecuteScalarAsync() ?? false);
    Console.WriteLine($"   Status: {(historyExists ? "EXISTS" : "DOES NOT EXIST")}");
    
    if (historyExists)
    {
        var getMigrationsCmd = new NpgsqlCommand(
            @"SELECT ""MigrationId"", ""ProductVersion"" FROM ""__EFMigrationsHistory"" ORDER BY ""MigrationId""", conn);
        using var reader = await getMigrationsCmd.ExecuteReaderAsync();
        if (reader.HasRows)
        {
            Console.WriteLine("   Applied migrations:");
            while (await reader.ReadAsync())
            {
                Console.WriteLine($"     - {reader.GetString(0)} (v{reader.GetString(1)})");
            }
        }
        else
        {
            Console.WriteLine("   ⚠️ Table exists but is EMPTY");
        }
    }
    Console.WriteLine();

    // 2. List all tables
    Console.WriteLine("2. Existing tables:");
    var getTablesCmd = new NpgsqlCommand(
        @"SELECT table_name 
          FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_type = 'BASE TABLE'
          AND table_name != '__EFMigrationsHistory'
          ORDER BY table_name", conn);
    
    var tables = new List<string>();
    using (var reader = await getTablesCmd.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            var tableName = reader.GetString(0);
            tables.Add(tableName);
            Console.WriteLine($"   - {tableName}");
        }
    }
    Console.WriteLine($"   Total: {tables.Count} tables\n");

    // 3. Expected tables from InitialSchema
    var expectedTables = new HashSet<string>
    {
        "AuditLogs", "BreakLogs", "consultation_requests", "LoginLogs",
        "machine_lock_requests", "machines", "modalities", "notifications",
        "patients", "PriorityChanges", "QueueHistories", "RefreshTokens",
        "rooms", "scan_protocols", "tokens", "users", "WorkLogs"
    };

    Console.WriteLine("3. Schema comparison:");
    Console.WriteLine($"   Expected tables: {expectedTables.Count}");
    Console.WriteLine($"   Found tables: {tables.Count}");
    
    var missing = new List<string>();
    var extra = new List<string>();
    
    foreach (var expected in expectedTables)
    {
        if (!tables.Contains(expected))
            missing.Add(expected);
    }
    
    foreach (var found in tables)
    {
        if (!expectedTables.Contains(found))
            extra.Add(found);
    }
    
    if (missing.Count == 0 && extra.Count == 0)
    {
        Console.WriteLine("   ✅ MATCH: All expected tables present, no extra tables");
    }
    else
    {
        if (missing.Count > 0)
        {
            Console.WriteLine($"   ❌ Missing {missing.Count} table(s):");
            foreach (var t in missing) Console.WriteLine($"      - {t}");
        }
        if (extra.Count > 0)
        {
            Console.WriteLine($"   ⚠️ Extra {extra.Count} table(s):");
            foreach (var t in extra) Console.WriteLine($"      - {t}");
        }
    }
    Console.WriteLine();

    // 4. Check token_break_adjustments
    Console.WriteLine("4. Checking token_break_adjustments...");
    var checkTbaCmd = new NpgsqlCommand(
        @"SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        )", conn);
    var tbaExists = (bool)(await checkTbaCmd.ExecuteScalarAsync() ?? false);
    if (tbaExists)
    {
        Console.WriteLine("   ❌ ERROR: token_break_adjustments ALREADY EXISTS!");
    }
    else
    {
        Console.WriteLine("   ✅ OK: token_break_adjustments does not exist");
    }
    Console.WriteLine();

    // Summary
    Console.WriteLine("=== VERIFICATION SUMMARY ===");
    Console.WriteLine($"✅ Database connection: OK");
    Console.WriteLine($"{(historyExists ? "⚠️" : "✅")} __EFMigrationsHistory: {(historyExists ? "EXISTS (needs check)" : "Does not exist (expected)")}");
    Console.WriteLine($"{(missing.Count == 0 && extra.Count == 0 ? "✅" : "❌")} Schema match: {(missing.Count == 0 && extra.Count == 0 ? "PASS" : "FAIL")}");
    Console.WriteLine($"{(tbaExists ? "❌" : "✅")} token_break_adjustments: {(tbaExists ? "Already exists (ERROR)" : "Does not exist (expected)")}");
    Console.WriteLine();
    
    var canProceed = !tbaExists && missing.Count == 0;
    if (canProceed)
    {
        Console.WriteLine("✅ SAFE TO PROCEED with marking baseline migration");
    }
    else
    {
        Console.WriteLine("❌ CANNOT PROCEED - Fix issues above first");
    }
}
catch (Exception ex)
{
    Console.WriteLine($"❌ ERROR: {ex.Message}");
    Console.WriteLine("\nNote: If Npgsql package is missing, install it:");
    Console.WriteLine("  dotnet tool install -g dotnet-script");
    Console.WriteLine("  Then run: dotnet script VerifyDatabaseSchema.csx");
}
