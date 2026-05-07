-- Migration number: 0015 	 2026-05-07T12:17:49.907Z

ALTER TABLE `project_form_submission_attachments` ADD COLUMN `pipeline_status` text NOT NULL DEFAULT 'pending';
