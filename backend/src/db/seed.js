import config from "../config/index.js";
import { createDatabase } from "./database.js";

/**
 * 种子数据导入入口。
 *   node src/db/seed.js          仅补齐空集合
 *   node src/db/seed.js --force  覆盖全部业务数据（谨慎）
 */
const force = process.argv.includes("--force");

const db = await createDatabase();
const imported = await db.seed({ force });

if (imported.length === 0) {
  console.log("所有集合均已有数据，未做改动。如需重置请加 --force");
} else {
  console.log(`${force ? "已重置并导入" : "已补齐"}种子数据：`);
  for (const item of imported) {
    console.log(`  - ${item}`);
  }
}

console.log(`数据目录：${config.dataDir}`);
