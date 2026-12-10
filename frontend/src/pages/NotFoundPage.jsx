import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "../components/Logo";

export default function NotFoundPage() {
  return (
    <div className="not-found">
      <Logo size={34} />
      <span className="not-found__code">404</span>
      <h1>这个页面暂时还没连上</h1>
      <p>可能是链接走丢了，也可能我们正在准备新的内容。</p>
      <Link to="/" className="btn btn--primary btn--lg">
        <ArrowLeft size={18} />
        回到首页
      </Link>
    </div>
  );
}
