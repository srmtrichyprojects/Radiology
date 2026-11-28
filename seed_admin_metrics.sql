-- Update room and machine statuses to ensure exactly 4 active rooms and 4 active machines
UPDATE rooms SET "Status" = 'locked' WHERE "Id" = 'room-mam501';
UPDATE rooms SET "Status" = 'maintenance' WHERE "Id" = 'room-dop601';
UPDATE rooms SET "Status" = 'available' WHERE "Id" IN ('room-ct301', 'room-mri401', 'room-usg101', 'room-xray201');

UPDATE machines SET "Status" = 'locked' WHERE "Id" = 'mach-mam01';
UPDATE machines SET "Status" = 'maintenance' WHERE "Id" = 'mach-dop01';
UPDATE machines SET "Status" = 'active' WHERE "Id" IN ('mach-ct01', 'mach-mri01', 'mach-usg01', 'mach-xray01');

-- Clear existing tokens to ensure clean state
DELETE FROM tokens;

-- Insert 16 tokens: 6 distinct patients (1 to 6), exactly 3 Emergency (P1), all 16 Waiting
INSERT INTO tokens ("Id", "TokenNumber", "PatientId", "RoomId", "MachineId", "ModalityId", "ProtocolId", "DoctorId", "Priority", "Status", "TimeStarted", "EstimatedWait", "ScheduledDate", "SequenceDate", "CreatedAt", "UpdatedAt")
VALUES
('tok-001', 'CT-001', 1, 'room-ct301', 'mach-ct01', 'ct', 'ct-brain', '10', 'P1', 'waiting', '10:00 AM', '~10 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-002', 'CT-002', 2, 'room-ct301', 'mach-ct01', 'ct', 'ct-abdomen', '10', 'P2', 'waiting', '10:15 AM', '~20 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-003', 'CT-003', 3, 'room-ct301', 'mach-ct01', 'ct', 'ct-chest', '10', 'P3', 'waiting', '10:30 AM', '~30 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-004', 'CT-004', 4, 'room-ct301', 'mach-ct01', 'ct', 'ct-angio', '10', 'P1', 'waiting', '10:45 AM', '~15 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-005', 'MRI-001', 5, 'room-mri401', 'mach-mri01', 'mri', 'mri-brain', '1', 'P3', 'waiting', '11:00 AM', '~45 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-006', 'MRI-002', 6, 'room-mri401', 'mach-mri01', 'mri', 'mri-spine', '1', 'P2', 'waiting', '11:30 AM', '~60 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-007', 'MRI-003', 1, 'room-mri401', 'mach-mri01', 'mri', 'mri-knee', '1', 'P3', 'waiting', '12:00 PM', '~75 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-008', 'USG-001', 2, 'room-usg101', 'mach-usg01', 'ultrasound', 'usg-abdomen', '3', 'P1', 'waiting', '10:10 AM', '~15 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-009', 'USG-002', 3, 'room-usg101', 'mach-usg01', 'ultrasound', 'usg-abdomen', '3', 'P2', 'waiting', '10:25 AM', '~25 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-010', 'USG-003', 4, 'room-usg101', 'mach-usg01', 'ultrasound', 'usg-abdomen', '3', 'P3', 'waiting', '10:40 AM', '~35 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-011', 'USG-004', 5, 'room-usg101', 'mach-usg01', 'ultrasound', 'usg-abdomen', '3', 'P4', 'waiting', '10:55 AM', '~45 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-012', 'XR-001', 6, 'room-xray201', 'mach-xray01', 'xray', 'xr-chest', '4', 'P2', 'waiting', '10:05 AM', '~10 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-013', 'XR-002', 1, 'room-xray201', 'mach-xray01', 'xray', 'xr-chest', '4', 'P3', 'waiting', '10:15 AM', '~15 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-014', 'XR-003', 2, 'room-xray201', 'mach-xray01', 'xray', 'xr-chest', '4', 'P3', 'waiting', '10:25 AM', '~20 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-015', 'XR-004', 3, 'room-xray201', 'mach-xray01', 'xray', 'xr-chest', '4', 'P2', 'waiting', '10:35 AM', '~25 mins', NOW(), '2026-11-27', NOW(), NOW()),
('tok-016', 'XR-005', 4, 'room-xray201', 'mach-xray01', 'xray', 'xr-chest', '4', 'P4', 'waiting', '10:45 AM', '~30 mins', NOW(), '2026-11-27', NOW(), NOW());
