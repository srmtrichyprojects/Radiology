using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Radiology.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddExpertDiscussionPhase2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DutyCoverCategory",
                table: "consultation_requests",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DutyCoverPersonId",
                table: "consultation_requests",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "EndedAt",
                table: "consultation_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RequestedDurationMinutes",
                table: "consultation_requests",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "StartedAt",
                table: "consultation_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "active_discussion_assignments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ConsultationRequestId = table.Column<string>(type: "text", nullable: false),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Role = table.Column<string>(type: "text", nullable: false),
                    AssignedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_active_discussion_assignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_active_discussion_assignments_consultation_requests_Consult~",
                        column: x => x.ConsultationRequestId,
                        principalTable: "consultation_requests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_active_discussion_assignments_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ActiveDiscussionAssignments_ConsultationRequestId",
                table: "active_discussion_assignments",
                column: "ConsultationRequestId");

            migrationBuilder.CreateIndex(
                name: "UQ_ActiveDiscussionAssignments_UserId",
                table: "active_discussion_assignments",
                column: "UserId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "active_discussion_assignments");

            migrationBuilder.DropColumn(
                name: "DutyCoverCategory",
                table: "consultation_requests");

            migrationBuilder.DropColumn(
                name: "DutyCoverPersonId",
                table: "consultation_requests");

            migrationBuilder.DropColumn(
                name: "EndedAt",
                table: "consultation_requests");

            migrationBuilder.DropColumn(
                name: "RequestedDurationMinutes",
                table: "consultation_requests");

            migrationBuilder.DropColumn(
                name: "StartedAt",
                table: "consultation_requests");
        }
    }
}
