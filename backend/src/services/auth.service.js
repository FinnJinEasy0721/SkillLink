import ApiError from "../utils/ApiError.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { asText } from "../utils/text.js";
import { nowIso } from "../utils/time.js";
import { toCurrentUser } from "../mappers/user.mapper.js";

/** 账号：学号或用户名，限定 4-20 位字母数字下划线，避免昵称式特殊字符。 */
const ACCOUNT_PATTERN = /^[a-zA-Z0-9_]{4,20}$/;
const AVATAR_KEYS = ["lin", "mia", "ajie", "zhou", "chen", "suda", "man"];

/** 按账号稳定地分配一个默认头像，避免新用户全是同一张脸。 */
function pickAvatarKey(account) {
  let hash = 0;
  for (const char of account) {
    hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  }
  return AVATAR_KEYS[hash % AVATAR_KEYS.length];
}

/**
 * 注册 / 登录 / 当前用户 / 退出。
 * 只依赖仓储与令牌服务，不接触 req/res。
 */
export function createAuthService({
  userRepository,
  profileRepository,
  verificationRepository,
  revocationRepository,
  tokenService,
}) {
  async function buildCurrentUser(user) {
    const [profile, verificationStatus] = await Promise.all([
      profileRepository.findByUserId(user.id),
      verificationRepository.statusOf(user.id),
    ]);
    return toCurrentUser(user, profile, verificationStatus);
  }

  /**
   * 注册即登录：校验 -> 查重 -> bcrypt 哈希 -> 建用户与资料 -> 签发 token。
   * 注册接口必须连上后端，因此不做任何离线降级。
   */
  async function register(payload = {}) {
    const account = asText(payload.account);
    // 密码原样使用（允许特殊字符），只拒绝空字符串与纯空白
    const password = typeof payload.password === "string" ? payload.password : "";
    const name = asText(payload.name);
    const school = asText(payload.school);
    const major = asText(payload.major);
    // 用户勾选同意的协议版本号（前端传 LEGAL_VERSION_TAG，如 2026-12-08/v1.0）。
    // 老版本客户端不传时留 null，但 acceptedAt 仍会记录，表示注册即已同意。
    const agreementVersion = asText(payload.agreementVersion).slice(0, 40) || null;

    const details = {};
    if (!account) details.account = "请输入学号或用户名";
    else if (!ACCOUNT_PATTERN.test(account)) details.account = "账号需为 4-20 位字母、数字或下划线";

    if (!name) details.name = "请输入昵称";
    else if (name.length < 2 || name.length > 20) details.name = "昵称需 2-20 个字符";

    if (!password) details.password = "请输入密码";
    else if (password.length < 6 || password.length > 32) details.password = "密码需 6-32 个字符";
    else if (!password.trim()) details.password = "密码不能全部是空格";

    if (school.length > 40) details.school = "学校名称不能超过 40 个字符";
    if (major.length > 40) details.major = "专业名称不能超过 40 个字符";

    if (Object.keys(details).length > 0) {
      throw ApiError.validation("请检查注册信息后重试", details);
    }

    if (await userRepository.findByAccount(account)) {
      throw ApiError.duplicate("该账号已被注册，请直接登录或更换账号", {
        account: "该账号已被占用",
      });
    }

    const user = await userRepository.insert({
      account,
      passwordHash: await hashPassword(password),
      status: "ACTIVE",
      lastLoginAt: nowIso(),
      // 同意留痕：注册成功即表示已勾选同意，留下时间与协议版本备查
      agreementAcceptedAt: nowIso(),
      agreementVersion,
    });

    await profileRepository.upsert(user.id, {
      name,
      avatarKey: pickAvatarKey(account),
      avatarUrl: null,
      school: school || null,
      major: major || null,
      grade: null,
      bio: null,
      profileVisibility: "PUBLIC",
    });

    const token = tokenService.sign(user);

    return {
      accessToken: token.accessToken,
      tokenType: token.tokenType,
      expiresIn: token.expiresIn,
      user: await buildCurrentUser(user),
    };
  }

  async function login({ account, password }) {
    const accountText = asText(account);
    if (!accountText || !password) {
      throw ApiError.validation("请输入账号和密码", {
        account: accountText ? undefined : "账号不能为空",
        password: password ? undefined : "密码不能为空",
      });
    }

    const user = await userRepository.findByAccount(accountText);
    // 账号不存在与密码错误统一提示，避免暴露账号是否存在
    const passwordMatched = user ? await verifyPassword(password, user.passwordHash) : false;

    if (!user || !passwordMatched) {
      throw ApiError.invalidCredentials("账号或密码不正确，请检查后重试。");
    }
    if (user.status !== "ACTIVE") {
      throw ApiError.forbidden("该账号已被禁用，请联系管理员");
    }

    await userRepository.touchLogin(user.id);
    const token = tokenService.sign(user);

    return {
      accessToken: token.accessToken,
      tokenType: token.tokenType,
      expiresIn: token.expiresIn,
      user: await buildCurrentUser(user),
    };
  }

  async function me(auth) {
    return buildCurrentUser(auth.user);
  }

  async function logout(auth) {
    const expiresAt = auth.payload?.exp
      ? new Date(auth.payload.exp * 1000).toISOString()
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await revocationRepository.revoke({
      jti: auth.payload?.jti,
      userId: auth.user.id,
      expiresAt,
    });

    return { loggedOut: true };
  }

  return { register, login, me, logout };
}

export default createAuthService;
