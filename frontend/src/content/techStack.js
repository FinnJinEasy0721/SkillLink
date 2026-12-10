/**
 * “查看详细技术栈”弹窗的正文。
 *
 * 写作口径：统一用“使用某技术实现某功能，优势是某某”的句式，把选型与收益讲清楚。
 * 代码块取自交付包里的真实文件（省略处用 `// …` 标注），改实现时记得同步本文件。
 */

export const TECH_META = {
  eyebrow: "ENGINEERING STACK",
  title: "技术栈与工程实现",
  meta: "React 18 · Vite 6 · Node.js · Express 4 · JWT(HS256) · bcrypt · 阿里云 ECS",
};

/** 顶部四个数字，都是仓库里能数出来的，别随手改大 */
export const TECH_METRICS = [
  { value: "27", label: "数据集合" },
  { value: "92", label: "接口" },
  { value: "17", label: "业务服务" },
  { value: "7", label: "中间件" },
];

export const TECH_TABS = [
  /* ---------------------------------------------------------------- 架构 */
  {
    id: "architecture",
    label: "架构设计",
    icon: "layers",
    lead:
      "后端使用 Express 4 的 Router 实现路由登记，使用分层目录实现控制器、服务、仓储的职责隔离，使用启动期构造注入实现依赖管理；优势是任意一层都能替换实现，调用方不需要改动。",
    blocks: [
      {
        kind: "diagram",
        title: "MVC 分层示意图",
        caption:
          "一次请求依次经过视图、控制器与模型层，响应按统一信封沿原链路回填视图。",
      },
      {
        kind: "layers",
        title: "五层职责与技术选型",
        items: [
          {
            name: "routes",
            desc:
              "使用 Express Router 实现“路径、中间件、控制器”的集中绑定；优势是新增接口只改一处，权限要求与路由写在同一行。",
            file: "src/routes/*.routes.js",
          },
          {
            name: "controllers",
            desc:
              "使用薄控制器实现入参解析与响应输出，业务判断一律下沉到服务层；优势是控制器保持可读，评审时不必逐行追踪业务分支。",
            file: "src/controllers/*.controller.js",
          },
          {
            name: "services",
            desc:
              "使用不依赖 req/res 的服务对象实现业务规则与状态机；优势是草稿、审核、移除成员等规则只有一份，可脱离 HTTP 单独测试。",
            file: "src/services/*.service.js · 15 个",
          },
          {
            name: "models (repository)",
            desc:
              "使用仓储模式实现集合级原子操作与领域查询，查询条件以 predicate 函数表达；优势是存储细节不外泄，换数据库只改这一层。",
            file: "src/models/*.repository.js",
          },
          {
            name: "db",
            desc:
              "使用内存缓存与写队列实现 JSON 集合读写，使用临时文件与 rename 实现原子落盘；优势是读操作不触盘，并发写不会互相覆盖。",
            file: "src/db/jsonStore.js",
          },
        ],
      },
      {
        kind: "cards",
        title: "关键技术与收益",
        items: [
          {
            icon: "plug",
            title: "构造注入",
            desc:
              "使用 container.js 在启动期装配仓储、读模型与服务，实现“构造参数即依赖”；优势是没有全局单例，测试时替换一个仓储即可验证业务。",
          },
          {
            icon: "zap",
            title: "读模型批量装配",
            desc:
              "使用 Promise.all 并行装载，再用 Map 建立索引，实现关联数据的批量组装；优势是查询次数与列表长度无关，避免逐条查询造成的 N+1。",
          },
          {
            icon: "shield",
            title: "统一响应与错误码",
            desc:
              "使用 success、created、failure 三个出口实现统一信封，错误码集中定义后映射 HTTP 状态；优势是前端只认一套结构，新增错误码不需要改页面。",
          },
          {
            icon: "monitor",
            title: "请求封装与离线降级",
            desc:
              "使用 http.js 统一解包信封，并按 NETWORK_ERROR 与 TIMEOUT 分类，实现网络故障与业务异常的区分；优势是后端不可用时页面降级到本地数据，而不是白屏。",
          },
        ],
      },
      {
        kind: "code",
        file: "backend/src/app.js",
        note:
          "使用中间件链实现请求上下文、安全响应头、CORS、解析与限流的顺序编排；优势是顺序即安全边界，漏挂一个中间件在代码里能直接看出来。使用 requireCapability 中间件实现按“发言、合作、发布”三个维度拦截受限账号的写操作；优势是限制规则收敛在路由层，业务服务不需要感知封禁状态。",
        code: `app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy);

app.use(requestContext);            // requestId + 单行访问日志
app.use(securityHeaders);           // nosniff / SAMEORIGIN / Permissions-Policy
app.use(buildCorsMiddleware());     // 同源放行，白名单外只摘掉 CORS 头
app.use(express.json({ limit: "1mb" }));
app.use(createGlobalRateLimiter()); // 300 req / min / IP

app.use(
  config.apiPrefix,
  createApiRouter({
    controllers,
    middlewares: { authenticate, optionalAuth, authenticateAdmin },
  })
);

app.use(config.apiPrefix, notFoundHandler); // API 404 不落到 SPA 兜底
app.use(errorHandler);                      // 统一错误出口`,
      },
      {
        kind: "code",
        file: "backend/src/container.js",
        note:
          "使用构造注入实现服务装配；优势是服务之间没有 import 关系，替换实现不需要改调用方。",
        code: `export function buildServices(repositories) {
  const tokenService = createTokenService();
  const readModel = createReadModel(repositories);
  const notificationService = createNotificationService(repositories);
  const conversationService = createConversationService({ repositories });

  const demandService = createDemandService({
    repositories,
    readModel,
    categoryService,
    notificationService,
    conversationService,
  });

  // …15 个服务同理，全部由参数注入
  return { tokenService, authService, demandService, /* … */ };
}`,
      },
      {
        kind: "code",
        file: "backend/src/services/readModel.service.js",
        note:
          "使用一次批量装载加 Map 索引实现关联数据组装；优势是响应耗时与列表长度基本无关。",
        code: `function indexBy(rows, key) {
  const map = new Map();
  for (const row of rows) map.set(row[key], row);
  return map;
}

const [users, profiles, verifications] = await Promise.all([
  userRepository.all(),
  profileRepository.all(),
  verificationRepository.all(),
]);

const userMap = indexBy(users, "id");          // 后续逐条组装时 O(1) 命中
const profileMap = indexBy(profiles, "userId");`,
      },
    ],
  },

  /* ---------------------------------------------------------------- 安全 */
  {
    id: "security",
    label: "安全设计",
    icon: "shield",
    lead:
      "鉴权使用 jsonwebtoken 的 HS256 签名实现无状态凭证，使用 bcryptjs 实现口令哈希，使用 jti 与吊销集合实现单令牌失效，使用进程内滑动窗口实现限流；优势是各机制互相独立，任何一环出问题都不会连带其他防护失效。",
    blocks: [
      {
        kind: "kv",
        title: "关键参数与取值",
        items: [
          { k: "签名算法", v: "HS256，密钥来自 .env，不进入代码仓库" },
          { k: "学生端有效期", v: "24h，可通过 JWT_EXPIRES_IN 调整" },
          { k: "管理端有效期", v: "Math.min(配置值, 8h)，高危入口过期更快" },
          { k: "口令存储", v: "bcryptjs，cost 取 10，随机盐，只存 $2b$10$ 开头的哈希" },
          { k: "全局限流", v: "300 次 / 60 秒 / IP" },
          { k: "登录限流", v: "20 次 / 5 分钟，按 IP 与账号组合计" },
          { k: "注册限流", v: "10 次 / 5 分钟 / IP" },
        ],
      },
      {
        kind: "p",
        title: "使用签名而非加密实现凭证防篡改",
        text:
          "使用 HS256 对 header 与 payload 签名实现防篡改校验，优势是服务端不必保存会话即可确认身份。需要说明的是签名不等于加密：payload 只是 Base64URL 编码，任何人拿到都能解开，因此只放 sub、account、role、jti 四个字段，敏感信息一律按请求现查数据库。",
      },
      {
        kind: "code",
        file: "backend/src/utils/token.js",
        note:
          "使用 randomUUID 生成 jti 实现单个令牌的唯一定位；优势是退出登录只失效当前设备，不影响其他终端。",
        code: `function issue(payload, ttl) {
  const jti = randomUUID();
  const accessToken = jwt.sign({ ...payload, jti }, config.jwt.secret, {
    expiresIn: ttl,
  });
  return { accessToken, tokenType: "Bearer", expiresIn: ttl, jti };
}

sign(user) {
  return issue({ sub: user.id, account: user.account }, expiresIn);
},

// 管理员 token 带 role=ADMIN，学生 token 没有这个字段 —— 两边天然隔离
signAdmin(admin) {
  return issue(
    { sub: admin.id, account: admin.account, role: "ADMIN" },
    adminExpiresIn
  );
}`,
      },
      {
        kind: "code",
        file: "backend/src/middlewares/auth.js",
        note:
          "使用“验签、查吊销、查账号状态”三步实现鉴权；优势是令牌被盗用后能立即失效，管理端还会额外强校验 role。",
        code: `payload = jwt.verify(token, config.jwt.secret);   // 校验签名与 exp

if (payload.jti && (await revocationRepository.isRevoked(payload.jti))) {
  throw ApiError.unauthorized("登录已失效，请重新登录");
}

const user = await userRepository.findActiveById(payload.sub);
if (!user) throw ApiError.unauthorized("账号不存在或已被禁用");

// 管理端：学生 token 没有 role 字段，即使猜到 /api/admin 地址也只会拿到 403
if (payload.role !== "ADMIN") {
  throw ApiError.forbidden("当前账号没有管理权限");
}`,
      },
      {
        kind: "code",
        file: "backend/src/utils/password.js",
        note:
          "使用随机盐与可调代价实现口令哈希；优势是明文口令不落盘、不进日志，提高 cost 即可对抗更强的算力。",
        code: `const SALT_ROUNDS = 10;

export async function hashPassword(plain) {
  return bcrypt.hash(String(plain), SALT_ROUNDS);   // 每次随机盐
}

export async function verifyPassword(plain, hash) {
  if (!hash) return false;
  return await bcrypt.compare(String(plain), hash);
}`,
      },
      {
        kind: "code",
        file: "backend/src/services/auth.service.js",
        note:
          "使用统一提示实现登录失败处理；优势是不暴露账号是否存在，压缩账号枚举的空间。",
        code: `const user = await userRepository.findByAccount(accountText);
// 账号不存在与密码错误统一提示，避免暴露账号是否存在
const passwordMatched = user
  ? await verifyPassword(password, user.passwordHash)
  : false;

if (!user || !passwordMatched) {
  throw ApiError.invalidCredentials("账号或密码不正确，请检查后重试。");
}`,
      },
      {
        kind: "code",
        file: "backend/src/middlewares/rateLimit.js",
        note:
          "使用进程内滑动窗口实现按 IP 与账号的限流；优势是不依赖外部组件即可挡住暴力尝试，超限时通过 Retry-After 告知重试时间。",
        code: `const key = keyGenerator ? keyGenerator(req) : req.ip;
const bucket = buckets.get(key);

if (!bucket || bucket.resetAt <= now) {
  buckets.set(key, { count: 1, resetAt: now + windowMs });
  next();
  return;
}

if (++bucket.count > maxRequests) {
  const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
  res.setHeader("Retry-After", String(retryAfter));
  next(new ApiError(42900, \`操作过于频繁，请 \${retryAfter} 秒后再试\`, { status: 429 }));
}`,
      },
      {
        kind: "checks",
        title: "安全基线与实现方式",
        items: [
          "使用启动前硬校验实现密钥保护：生产环境仍用默认 JWT_SECRET 或长度不足 32 位时直接拒绝启动，优势是配置错误不会变成线上事故。",
          "使用 securityHeaders 中间件实现基础防护头：nosniff、SAMEORIGIN、strict-origin-when-cross-origin、Permissions-Policy 关闭定位与摄像头、COOP 同源。",
          "使用同源判断加白名单实现 CORS 控制：同源请求必须放行，白名单外只摘掉 CORS 头交由浏览器拦截，优势是不把安全策略变成页面 500。",
          "使用统一错误出口实现信息收敛：未知异常固定返回 50000，生产环境只回“服务开小差了，请稍后再试”，堆栈只进服务端日志。",
          "使用 multer 实现上传约束：限制体积与类型后落到 uploads 目录，静态访问单独挂载并设置 7 天缓存。",
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 数据接口 */
  {
    id: "data",
    label: "数据与接口",
    icon: "database",
    lead:
      "持久化使用临时文件加 rename 实现原子落盘，使用 Promise 队列实现写入串行化，使用 structuredClone 实现读写隔离；优势是并发写与进程中断都不会留下半个 JSON 文件。",
    blocks: [
      {
        kind: "code",
        file: "backend/src/db/jsonStore.js",
        note:
          "使用临时文件加 rename 实现原子替换；优势是进程被强制结束时，磁盘上要么是旧文件，要么是新文件，不会出现写了一半的 JSON。",
        code: `async persist(rows) {
  const tempPath = \`\${this.filePath}.\${process.pid}.\${Date.now()}.tmp\`;
  const payload = \`\${JSON.stringify(rows, null, 2)}\\n\`;
  await fs.writeFile(tempPath, payload, "utf8");
  await fs.rename(tempPath, this.filePath);   // 原子替换
}`,
      },
      {
        kind: "code",
        file: "backend/src/db/jsonStore.js",
        note:
          "使用 Promise 队列实现写入串行化；优势是并发请求排队执行，不会互相覆盖，单次失败也不会中断后续写入。",
        code: `async mutate(mutator) {
  const run = async () => {
    const rows = await this.load();
    const result = await mutator(rows);
    await this.persist(rows);
    return result;
  };

  const task = this.writeQueue.then(run, run);
  // 队列不能因为某次失败就中断后续写入
  this.writeQueue = task.catch(() => undefined);
  return task;
}`,
      },
      {
        kind: "p",
        title: "使用深拷贝实现读写隔离",
        text:
          "使用 structuredClone 返回深拷贝实现读写隔离，调用方修改返回值不会污染内存缓存；优势是缓存只能由写队列更新，所谓“谁把数据改脏了”这类问题在结构上不会发生。",
      },
      {
        kind: "code",
        file: "backend/src/utils/pagination.js",
        note:
          "使用游标分页实现消息列表；优势是新消息插入时不会像页码分页那样整页错位，深翻页也不必重复扫描。",
        code: `export function paginateByCursor(items, { limit, before }) {
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 20, 1), 100);

  let pool = items;
  if (before) {
    const index = items.findIndex((item) => item.id === before);
    if (index >= 0) pool = items.slice(index + 1);
  }

  const slice = pool.slice(0, size);
  return {
    items: slice,
    nextCursor: slice.length === size ? slice[slice.length - 1].id : null,
    hasMore: pool.length > slice.length,
  };
}`,
      },
      {
        kind: "code",
        file: "frontend/src/api/http.js",
        note:
          "使用统一封装实现信封解包与错误分类；优势是错误提示直接来自后端，页面不必自行拼装文案，requestId 还能用于对齐日志。",
        code: `if (!response.ok || (envelope && envelope.code !== 0)) {
  throw new ApiRequestError(envelope?.message || \`请求失败（HTTP \${response.status}）\`, {
    status: response.status,
    code: envelope?.code ?? response.status,
    requestId: envelope?.requestId ?? null,
    details: envelope?.data?.details ?? null,
  });
}

return envelope?.data ?? null;   // 上层只拿 data，不关心信封`,
      },
      {
        kind: "checks",
        title: "可观测性与可追溯",
        items: [
          "使用 requestId 贯穿请求实现链路追踪：写回 X-Request-Id，前端报错能直接对上后端某一行日志。",
          "使用单行访问日志实现性能观测：方法、路径、状态码、耗时（process.hrtime.bigint 计时）、requestId 一次输出。",
          "使用集中定义的错误码实现接口契约稳定：HTTP 状态由业务码映射，不在各处手写 status。",
          "使用先备份再删除实现可回滚：后台删除前把涉及的集合按文件写到 backend/backups/admin-<动作>-<时间戳>/，备份失败即中止。",
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- 部署 */
  {
    id: "deploy",
    label: "云端部署",
    icon: "cloud",
    lead:
      "线上使用阿里云 ECS（Windows Server）承载服务，使用 NSSM 把 node 进程注册为 Windows 服务实现开机自启与进程守护，使用 Express 同源托管前端 dist 实现单端口部署；优势是省掉一层反向代理，发版只替换代码目录。",
    blocks: [
      {
        kind: "kv",
        title: "线上事实",
        items: [
          { k: "云服务器", v: "阿里云 ECS · Windows Server · 公网 121.43.236.106" },
          { k: "监听端口", v: "8080，80 端口由 IIS 个人站点占用，不抢占、不改 IIS 配置" },
          { k: "访问地址", v: "http://121.43.236.106:8080，当前为 HTTP，尚未启用 HTTPS" },
          { k: "进程托管", v: "NSSM 注册为 Windows 服务 SkillLink，随系统启动" },
          { k: "部署目录", v: "C:\\SkillLink，数据与上传独立于代码目录" },
          { k: "部署通道", v: "本机一键脚本经 WinRM(5985) 调用远端 deploy-all.ps1" },
        ],
      },
      {
        kind: "p",
        title: "使用 NSSM 实现 Windows 服务托管",
        text:
          "目标环境是 Windows Server，使用 NSSM 把 node 进程包装成原生 Windows 服务实现随系统启动与退出重启，优势是不依赖登录会话；stdout 与 stderr 直接重定向到文件并按 10MB 轮转，省掉额外的日志组件。代价是跨平台性差，迁移到 Linux 时应改用 systemd。",
      },
      {
        kind: "code",
        file: "deploy/windows/deploy-all.ps1",
        note:
          "使用服务注册命令实现进程托管；脚本实际用 Invoke-NativeQuiet 包了一层，屏蔽 nssm 往 stderr 写状态造成的误判。",
        code: `nssm install SkillLink $nodeExe "src\\server.js"
nssm set SkillLink AppDirectory $backendDir
nssm set SkillLink AppParameters "src\\server.js"
nssm set SkillLink Start SERVICE_AUTO_START
nssm set SkillLink AppStdout  "$backendDir\\logs\\service-out.log"
nssm set SkillLink AppStderr  "$backendDir\\logs\\service-error.log"
nssm set SkillLink AppRotateBytes 10485760    # 10MB 轮转
nssm start SkillLink`,
      },
      {
        kind: "p",
        title: "使用脚本化流水线实现一键发布",
        text:
          "本机双击“deploy.cmd”后依次执行：打包并排除 node_modules、dist、data、uploads、logs、backups、.env 与凭据文件，经 WinRM 推送到服务器，远端依次完成复制文件、npm install --omit=dev、npm install 与 npm run build、写入 .env（保留已有 JWT_SECRET）、NSSM 重启、放行防火墙端口、轮询 /api/health 直到 code 为 0。优势是任一步失败即中止，不会带着半套文件对外服务。",
      },
      {
        kind: "code",
        file: "backend/src/app.js",
        note:
          "使用内容 hash 加长缓存实现静态资源策略；优势是新版本换文件名即可生效，不需要清理浏览器缓存。",
        code: `if (normalized.endsWith("/index.html")) {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  return;
}
if (normalized.includes("/assets/")) {
  // 文件名带内容 hash，内容一变文件名就变，可以放心长缓存
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  return;
}`,
      },
      {
        kind: "code",
        file: "backend/src/server.js",
        note:
          "使用启动前校验实现配置兜底；优势是宁可起不来，也不带着默认密钥对外提供服务。",
        code: `if (config.isProduction) {
  if (config.jwt.secret === DEFAULT_DEV_JWT_SECRET) {
    problems.push("JWT_SECRET 仍是默认开发密钥，生产环境必须替换为随机长字符串");
  } else if (config.jwt.secret.length < 32) {
    problems.push("JWT_SECRET 长度建议不少于 32 个字符");
  }
}
if (problems.length > 0) {
  console.error("启动前检查未通过：", problems);
  process.exit(1);          // 拒绝启动
}`,
      },
      {
        kind: "checks",
        title: "部署侧的数据保护",
        items: [
          "使用受保护目录黑名单实现写入约束：部署脚本拒绝写入 C:\\inetpub 等目录，只允许独立目录（如 C:\\SkillLink）。",
          "使用保留策略实现平滑发版：不覆盖已有 backend\\.env 的 JWT_SECRET，不删除 data 与 uploads，历史数据与已签发令牌不因发版失效。",
          "使用代码与数据分离实现可回滚：数据、上传、日志都在固定路径，发版只替换代码目录。",
          "使用 /api/health 轮询实现部署验收，失败时给出 80 端口是否被 IIS 占用这类针对性提示。",
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- 边界 */
  {
    id: "limits",
    label: "工程边界",
    icon: "alert",
    lead:
      "下面这些是当前版本的明确取舍。按“现状”与“演进”两栏写，优势是能直接看出哪一步会不够用、届时该换什么。",
    blocks: [
      {
        kind: "limits",
        title: "已知限制与演进路径",
        items: [
          {
            title: "JSON 文件库只适合单实例",
            now:
              "使用内存缓存与写队列实现单实例读写，写队列在进程内，多副本部署会互相覆盖；集合全量加载进内存，数据量受内存限制。",
            next:
              "数据量到十万级或需要多实例时，把 db 层换成 PostgreSQL，仓储接口已经隔离，服务层基本不用动。",
          },
          {
            title: "限流使用进程内计数",
            now: "使用进程内 Map 实现计数，服务重启后清零，多实例之间不共享配额。",
            next: "多实例时改用 Redis 加令牌桶，key 生成逻辑可以原样复用。",
          },
          {
            title: "传输层仍为 HTTP",
            now:
              "使用明文 HTTP 承载口令与 Bearer token，网络层可被嗅探；这是当前最需要补的一环。",
            next:
              "deploy 目录已备好 Caddy 与 Nginx 示例配置，套上证书后启用 HSTS，并把 80 端口只做 301 跳转。",
          },
          {
            title: "令牌保存在 localStorage",
            now:
              "使用 localStorage 保存令牌，同源 XSS 可以直接读走；已通过转义与白名单渲染降低风险，但没有根治。",
            next:
              "更严格的方案是 httpOnly Cookie 加 SameSite=Lax 与 CSRF token，代价是前后端都要改造取令牌的方式。",
          },
          {
            title: "没有自动化测试",
            now: "使用 scripts/smoke-test.mjs 做接口冒烟，逻辑回归仍靠手工点击。",
            next:
              "补 Vitest 覆盖服务层的分页、状态机与权限判断，再用 Supertest 跑接口级集成测试。",
          },
          {
            title: "上传使用本机磁盘",
            now:
              "使用本机磁盘保存上传文件，没有 CDN 与对象存储，单机磁盘容量与带宽即是上限。",
            next:
              "改用 OSS 加服务端签名直传，前端上传不经过应用服务器，静态访问走 CDN。",
          },
        ],
      },
    ],
  },
];

export function getTechTab(id) {
  return TECH_TABS.find((tab) => tab.id === id) ?? TECH_TABS[0];
}

export default TECH_TABS;
