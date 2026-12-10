import { useState } from "react";
import { Compass, Plus, Search, Sparkles } from "lucide-react";
import CampusScene from "./CampusScene";

export default function Hero({ onSearch, onExplore, onPublish }) {
  const [query, setQuery] = useState("");

  const submit = (event) => {
    event.preventDefault();
    onSearch?.(query);
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__content">
        <span className="hero-badge">
          <Sparkles size={14} />
          校园技能互助平台
        </span>
        <h1 id="hero-title" className="hero-title">
          让你的技能，
          <br />
          遇见<span className="hero-highlight">更多可能</span>。
        </h1>
        <p className="hero-subtitle">
          找到志同道合的伙伴，让每一份技能都发挥价值。
        </p>

        <form className="hero-search" role="search" onSubmit={submit}>
          <Search size={20} className="hero-search__icon" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索你感兴趣的技能或合作需求"
            aria-label="搜索技能或合作需求"
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary hero-search__button">
            搜索
          </button>
        </form>

        <div className="hero-actions">
          <button type="button" className="btn btn--primary" onClick={onExplore}>
            <Compass size={17} />
            寻找技能
          </button>
          <button type="button" className="btn btn--soft" onClick={onPublish}>
            <Plus size={17} />
            发布我的技能
          </button>
        </div>
      </div>

      <div className="hero__visual">
        <CampusScene />
      </div>

      <span className="hero-orb hero-orb--one" aria-hidden="true" />
      <span className="hero-orb hero-orb--two" aria-hidden="true" />
    </section>
  );
}
