# 仓库约定

- 应用、共享模型和测试共用 `clients/ng` 的依赖。修改依赖时使用根目录 `.node-version` 指定的 Node 和根 package.json 固定的 pnpm，保留可复现的锁文件。
- 在 `clients/ng` 运行 `pnpm run check` 验证改动。涉及模板、交互或构建配置时运行 `pnpm run check:ci`，覆盖生产产物上的浏览器测试。环境准备和分项命令见 [README](README.md)。
- 若仓库根目录存在 `.codegraph/`，定位代码时先用 `codegraph_explore` 或 `codegraph explore`。没有索引时直接搜索源码。
