# 项目知识

代码、配置、README 与已批准的决定是现行依据。知识笔记保留决定的原因与来源，随代码一起审查。操作细则见[项目知识维护技能](../.agents/skills/project-knowledge/SKILL.md)。

## 安装与绑定

在仓库根目录使用项目指定的 Node 和 pnpm。安装 uv 后运行 `pnpm knowledge:setup`，再执行 `pnpm knowledge:doctor`。首次安装需要网络，安装 Python 3.12、Basic Memory 0.24.1 及本地检索模型。Python 的传递依赖在安装时解析。日常启动不会隐式安装或升级。

项目 `Liranius/mine-sweeper` 的本地标识为 `mine-sweeper`。MCP、SessionStart、PreCompact 和 `pnpm knowledge:cli` 经同一启动器定位当前 Git 工作树的 `docs/knowledge/`。本机默认缓存为 `~/.cache/mine-sweeper-memory`，运行时和模型可复用，每个工作树的绑定、配置和数据库按真实路径隔离。若使用 `MINE_SWEEPER_MEMORY_CACHE`，为所有入口设置同一绝对路径。切换工作树后显式初始化索引，不复制数据库。

项目配置见 [MCP](../.codex/config.toml)、[钩子](../.codex/hooks.json)和[项目身份](../.codex/basic-memory.json)。新会话需识别工作树与项目配置。诊断检查真实 MCP 握手、项目列表及启动上下文。重新索引后检查 Markdown 差异，确认来源和正文保留。

## 检索与维护

- 按主题用 MCP 检索少量候选再读原文。无结果或运行时不可用时，运行 `pnpm knowledge:find 提交 --scope current --limit 5`。字面检索按任一词匹配，不扩展近义词。待核项用 `pending`，历史用 `history`。核对批准依据和后继，不能凭命中顺序判断是否生效。
- 开发结束用 `pnpm knowledge:check --since <开始提交>` 查看来源与笔记变化，包含工作区。起始提交必须是 HEAD 或其祖先。基点失效时改用已复核的祖先，无法确认时执行 `pnpm knowledge:check --all` 并记录历史覆盖限制。省略基点只看工作区。净差异不含已回退的中间改动。
- 维护者每季度或在外部依据变化时运行 `pnpm knowledge:check --all`，按返回的偏移量用 `--offset` 补读所有分页，核对无关联笔记、外部链接、状态和替代链。重复笔记先迁移入链，历史快照保持原文。只读检查不更新基点。
- 根目录的 `pnpm test:repo` 使用隔离夹具验证绑定、来源变化、分页、检索回退及替代关系，不依赖已安装的 Basic Memory。

## 复核记录

按日期记录范围、起止提交、依据、结论、遗留问题和复验条件。只推进完成语义复核的范围。

2026-12-08 首次接入，基于 `aec136a3f098` 的未提交变更。核对「提交隐私与格式检查」与本地钩子、Lefthook、PR 检查脚本及工作流。首次盘点 1 条现行决定，未发现断链。合并后以实际合并提交复核，当前未设已提交基点。新会话自动加载和持续开发中的知识修订仍需另验。

同日使用 uv 0.13.6、Python 3.12.16 和 Basic Memory 0.24.1 完成安装与诊断。Codex CLI 已识别项目配置。从 `clients/ng` 用 MCP 客户端读回决定，按标题检索 `commitlint` 和 `Conventional Commits` 均无结果，随后用 `pnpm knowledge:find commitlint` 在正文中找到同一条决定。另在临时 Git 仓库的两个工作树分别使用 MCP 写入独有样本，重启客户端后只读到本工作树的样本。两个目录和缓存绑定独立，测试样本已清理。
