using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Radiology.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddTokenBreakAdjustments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "token_break_adjustments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TokenId = table.Column<string>(type: "text", nullable: false),
                    BreakLogId = table.Column<int>(type: "integer", nullable: false),
                    AdjustmentMinutes = table.Column<int>(type: "integer", nullable: false),
                    AppliedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_token_break_adjustments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_token_break_adjustments_BreakLogs_BreakLogId",
                        column: x => x.BreakLogId,
                        principalTable: "BreakLogs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_token_break_adjustments_tokens_TokenId",
                        column: x => x.TokenId,
                        principalTable: "tokens",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_token_break_adjustments_BreakLogId",
                table: "token_break_adjustments",
                column: "BreakLogId");

            migrationBuilder.CreateIndex(
                name: "IX_token_break_adjustments_token_break",
                table: "token_break_adjustments",
                columns: new[] { "TokenId", "BreakLogId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "token_break_adjustments");
        }
    }
}
