import fs from "node:fs";
import path from "node:path";
import config, { DEFAULT_DEV_JWT_SECRET } from "./config/index.js";
import { createContainer } from "./container.js";
import { createApp } from "./app.js";

/** 启动前的硬性检查，避免带着默认密钥或缺失构建产物上线。 */
function validateRuntimeConfig() {
  const problems = [];

  if (config.isProduction) {
    if (config.jwt.secret === DEFAULT_DEV_JWT_SECRET) {
      problems.push("JWT_SECRET 仍是默认开发密钥，生产环境必须替换为随机长字符串");
    } else if (config.jwt.secret.length < 32) {
      problems.push("JWT_SECRET 长度建议不少于 32 个字符");
    }
  }

  if (config.serveFrontend) {
    const indexFile = path.join(config.frontendDist, "index.html");
    if (!fs.existsSync(indexFile)) {
      problems.push(
        `未找到前端构建产物：${indexFile}。请先在 frontend 目录执行 npm run build`
      );
    }
  }

  return problems;
}

async function main() {
  const problems = validateRuntimeConfig();
  if (problems.length > 0) {
    console.error("\n启动前检查未通过：");
    for (const item of problems) {
      console.error(`  - ${item}`);
    }
    console.error("");
    process.exit(1);
  }

  const container = await createContainer({ seed: config.seedOnStart });
  const app = createApp(container);

  // 监听 0.0.0.0，云服务器需要通过公网 IP 访问
  const server = app.listen(config.port, "0.0.0.0", () => {
    const origin = config.publicOrigin || `http://localhost:${config.port}`;
    const base = `${origin}${config.apiPrefix}`;

    console.log("");
    console.log("  SkillLink 服务已启动");
    console.log(`  运行环境   ${config.nodeEnv}`);
    console.log(`  访问地址   ${origin}`);
    console.log(`  接口地址   ${base}`);
    console.log(`  健康检查   ${base}/health`);
    console.log(
      config.serveFrontend
        ? `  前端托管   已开启（${config.frontendDist}）`
        : "  前端托管   未开启（仅提供 API，前端请用 npm run dev）"
    );
    console.log(`  静态上传   ${origin}/uploads`);
    console.log(`  数据目录   ${config.dataDir}`);
    console.log(`  上传目录   ${config.uploadDir}`);
    console.log(`  跨域来源   ${config.corsOrigins.join(", ") || "（同源部署，无需配置）"}`);

    if (container.adminInit?.created) {
      console.log("");
      console.log("  已创建默认管理员账号（请登录后立即修改密码）");
      console.log(`    账号   ${container.adminInit.account}`);
      console.log(`    密码   ${container.adminInit.password}`);
      console.log(`    入口   ${origin}/admin`);
    }

    if (config.isProduction) {
      console.log("  安全提醒   生产环境请尽快改用 HTTPS，并修改演示账号密码");
    } else {
      console.log("  演示账号   student001 / 123456");
    }
    console.log("");
  });

  server.on("error", (error) => {
    if (error.code === "EACCES") {
      console.error(
        `\n端口 ${config.port} 无权限监听。Windows 上监听 80 端口需要以管理员身份运行，或改用 NSSM 注册为服务。`
      );
    } else if (error.code === "EADDRINUSE") {
      console.error(`\n端口 ${config.port} 已被占用，请关闭占用进程或修改 .env 中的 PORT。`);
    } else {
      console.error("\n服务监听失败：", error);
    }
    process.exit(1);
  });

  const shutdown = (signal) => {
    console.log(`\n收到 ${signal}，正在关闭服务…`);
    server.close(() => {
      console.log("HTTP 服务已关闭");
      process.exit(0);
    });
    // 兜底：10 秒内没有正常关闭则强制退出
    setTimeout(() => process.exit(0), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("服务启动失败：", error);
  process.exit(1);
});
