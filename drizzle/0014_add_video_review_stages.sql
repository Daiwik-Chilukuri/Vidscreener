-- Migration number: 0014 	 2026-05-07T11:07:02.786Z

CREATE TABLE IF NOT EXISTS `project_video_review_stages` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `video_attachment_id` integer NOT NULL REFERENCES `project_form_submission_attachments`(`id`),
  `stage1_status` text NOT NULL DEFAULT 'pending',
  `stage1_output` text,
  `stage1_error` text,
  `stage1_retries` integer NOT NULL DEFAULT 0,
  `stage2_status` text NOT NULL DEFAULT 'pending',
  `stage2_output` text,
  `stage2_error` text,
  `stage2_retries` integer NOT NULL DEFAULT 0,
  `stage1_completed_at` text,
  `stage2_completed_at` text,
  `created_at` text NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
