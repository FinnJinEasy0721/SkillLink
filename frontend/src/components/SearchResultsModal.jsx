import { useMemo } from "react";
import { ArrowUpRight, Search, SearchX } from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";

const SUGGESTIONS = ["Unity", "UI设计", "PPT", "Blender"];

function matches(text, query) {
  return String(text ?? "").toLowerCase().includes(query);
}

/**
 * 搜索结果弹窗。
 *
 * results 存在时直接展示 /api/search 的结果；
 * results 为 null（离线降级）时沿用原来的本地过滤逻辑。
 */
export default function SearchResultsModal({
  open,
  query,
  skills,
  demands,
  results = null,
  loading = false,
  offline = false,
  onClose,
  onSelectSkill,
  onSelectDemand,
  onSuggestion,
}) {
  const normalized = query.trim().toLowerCase();

  const localSkills = useMemo(
    () =>
      normalized
        ? skills.filter((skill) =>
            matches(
              [skill.name, skill.major, skill.title, skill.category, skill.description, ...skill.tags].join(" "),
              normalized
            )
          )
        : [],
    [skills, normalized]
  );

  const localDemands = useMemo(
    () =>
      normalized
        ? demands.filter((demand) =>
            matches(
              [demand.title, demand.description, demand.type, demand.author, ...demand.requirements].join(" "),
              normalized
            )
          )
        : [],
    [demands, normalized]
  );

  const skillResults = results ? results.skills ?? [] : localSkills;
  const demandResults = results ? results.demands ?? [] : localDemands;
  const total = results ? results.total ?? skillResults.length + demandResults.length : skillResults.length + demandResults.length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel={`搜索${query}的结果`}
      size="md"
      className="search-modal"
    >
      <div className="search-modal__head">
        <span className="search-modal__icon">
          <Search size={20} />
        </span>
        <div>
          <span className="search-modal__eyebrow">搜索结果</span>
          <h2>“{query}”</h2>
        </div>
        <span className="search-modal__count">{loading ? "搜索中" : `${total} 条`}</span>
      </div>

      {loading ? (
        <div className="search-empty">
          <span className="search-empty__icon">
            <Search size={28} />
          </span>
          <h3>正在搜索“{query}”</h3>
          <p>正在从技能、需求中查找相关内容。</p>
        </div>
      ) : total === 0 ? (
        <div className="search-empty">
          <span className="search-empty__icon">
            <SearchX size={28} />
          </span>
          <h3>暂时没有找到相关内容</h3>
          <p>换一个更短的关键词，或者试试下面这些方向。</p>
          <div className="search-suggestions">
            {SUGGESTIONS.map((term) => (
              <button key={term} type="button" onClick={() => onSuggestion?.(term)}>
                {term}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="search-results">
          {skillResults.length > 0 && (
            <div className="search-group">
              <div className="search-group__head">
                <span>技能</span>
                <span>{skillResults.length}</span>
              </div>
              {skillResults.map((skill) => (
                <button
                  type="button"
                  className="search-result"
                  key={skill.id}
                  onClick={() => onSelectSkill?.(skill)}
                >
                  <Avatar variant={skill.avatar} name={skill.name} size={40} decorative />
                  <span className="search-result__main">
                    <strong>{skill.title}</strong>
                    <span>{skill.name} · {skill.major}</span>
                  </span>
                  <span className="search-result__meta">{skill.category}</span>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </div>
          )}

          {demandResults.length > 0 && (
            <div className="search-group">
              <div className="search-group__head">
                <span>需求</span>
                <span>{demandResults.length}</span>
              </div>
              {demandResults.map((demand) => (
                <button
                  type="button"
                  className="search-result"
                  key={demand.id}
                  onClick={() => onSelectDemand?.(demand)}
                >
                  <span className={`search-result__type type-pill type-pill--${demand.tone}`}>
                    {demand.type}
                  </span>
                  <span className="search-result__main">
                    <strong>{demand.title}</strong>
                    <span>{demand.author} · {demand.time}</span>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="search-modal__foot">
        <span>按 Esc 关闭</span>
        <span>
          {offline
            ? "后端未连接，当前为本地演示数据"
            : `共找到 ${total} 条与“${query}”相关的内容`}
        </span>
      </div>
    </Modal>
  );
}
