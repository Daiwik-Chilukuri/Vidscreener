// Queue Consumer - Handles async pipeline messages from Cloudflare Queues

import { getDB } from "../../db/drizzle";
import type { Env } from "../index";
import type { PipelineMessage } from "../ai/types";
import { handlePipelineQueueMessage } from "./handler";

export default {
  async queue(
    batch: MessageBatch<PipelineMessage>,
    env: Env
  ): Promise<void> {
    const db = getDB(env);

    for (const message of batch.messages) {
      try {
        await handlePipelineQueueMessage(message.body, env, db);
        message.ack();
      } catch (error) {
        console.error(
          `Error processing queue message:`,
          error
        );
        // Retry based on retry count
        if (message.attempts < 3) {
          message.retry();
        } else {
          // Dead letter after 3 attempts
          console.error(
            `Message failed after ${message.attempts} attempts, dead lettering`
          );
          message.ack();
        }
      }
    }
  },
};
