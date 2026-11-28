import { createApp } from "./app";
import { Config } from "./core/config";
import { logger } from "./core/logger";
import { getDatabase } from "./models/database";

getDatabase();

const app = createApp();

app.listen(Config.port, () => {
  logger.info("PiDrop backend listening", {
    port: Config.port,
    nodeEnv: Config.nodeEnv,
    piApiKeyConfigured: Boolean(Config.piNetworkApiKey),
  });
});
