import { useNavigate } from "react-router-dom";
import Avatar from "./Avatar";

/**
 * 可点头像：点击进入对方个人主页（/users/:id）。
 *
 * 卡片整体也能点击打开详情，所以这里必须阻止冒泡，
 * 否则点一次头像会连带把详情弹窗一起打开。
 * 没有 userId（例如离线演示数据）时退化成纯装饰头像，不可点。
 */
export default function UserAvatarLink({
  userId,
  name = "同学",
  variant = "lin",
  size = 28,
}) {
  const navigate = useNavigate();
  const label = `查看 ${name} 的个人主页`;

  if (!userId) {
    return <Avatar variant={variant} name={name} size={size} decorative />;
  }

  const go = (event) => {
    event.preventDefault();
    event.stopPropagation();
    navigate(`/users/${userId}`);
  };

  const onKeyDown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    go(event);
  };

  return (
    <span
      className="avatar-link"
      role="link"
      tabIndex={0}
      title={label}
      aria-label={label}
      onClick={go}
      onKeyDown={onKeyDown}
    >
      <Avatar variant={variant} name={name} size={size} decorative />
    </span>
  );
}
