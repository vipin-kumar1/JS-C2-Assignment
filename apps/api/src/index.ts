import { getApiConfig, loadRepoRootEnv } from "@ska/config";
import { createApp } from "./app/createApp.js";

loadRepoRootEnv();

const config = getApiConfig();
const app = createApp();

app.listen(config.port, config.host, () => {
  console.log(
    JSON.stringify({
      level: "info",
      msg: "api_listening",
      host: config.host,
      port: config.port,
      nodeEnv: config.nodeEnv,
    }),
  );
});