using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Radiology.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMachineStaffAssignments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Create machine_staff_assignments junction table
            migrationBuilder.CreateTable(
                name: "machine_staff_assignments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MachineId = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Role = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    AssignedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AssignedBy = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_machine_staff_assignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_machine_staff_assignments_machines_MachineId",
                        column: x => x.MachineId,
                        principalTable: "machines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_machine_staff_assignments_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Create unique constraint: one staff per role per machine
            migrationBuilder.CreateIndex(
                name: "UQ_MachineStaffAssignments_Machine_Role",
                table: "machine_staff_assignments",
                columns: new[] { "MachineId", "Role" },
                unique: true);

            // Create index on MachineId for query optimization
            migrationBuilder.CreateIndex(
                name: "IX_MachineStaffAssignments_MachineId",
                table: "machine_staff_assignments",
                column: "MachineId");

            // Create index on UserId for query optimization
            migrationBuilder.CreateIndex(
                name: "IX_MachineStaffAssignments_UserId",
                table: "machine_staff_assignments",
                column: "UserId");

            // Create index on Role for query optimization
            migrationBuilder.CreateIndex(
                name: "IX_MachineStaffAssignments_Role",
                table: "machine_staff_assignments",
                column: "Role");

            // Backfill existing Machine.Doctor assignments to junction table
            // Only backfills unambiguous Radiologist name matches
            // Uses case-insensitive name matching with TRIM
            // Skips if: Doctor is null, Doctor is empty, no matching active user, multiple matches
            migrationBuilder.Sql(@"
                INSERT INTO machine_staff_assignments (""MachineId"", ""UserId"", ""Role"", ""AssignedAt"", ""CreatedAt"")
                SELECT 
                    m.""Id"" AS ""MachineId"",
                    u.""Id"" AS ""UserId"",
                    'Radiologist' AS ""Role"",
                    NOW() AS ""AssignedAt"",
                    NOW() AS ""CreatedAt""
                FROM machines m
                INNER JOIN (
                    -- Subquery: Only select users with unambiguous names (count = 1)
                    SELECT ""Id"", LOWER(TRIM(""Name"")) AS normalized_name
                    FROM users
                    WHERE ""IsActive"" = true
                      AND ""Role"" IN ('Radiologist', 'HOD')
                    GROUP BY ""Id"", LOWER(TRIM(""Name""))
                    HAVING COUNT(*) = 1
                ) u ON LOWER(TRIM(m.""Doctor"")) = u.normalized_name
                WHERE m.""Doctor"" IS NOT NULL 
                  AND TRIM(m.""Doctor"") != ''
                ON CONFLICT (""MachineId"", ""Role"") DO NOTHING;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "machine_staff_assignments");
        }
    }
}
