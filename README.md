# Mine Sweeper

一个 Angular 扫雷游戏，支持预设难度和自定义棋盘。应用位于 `clients/ng/projects/mine-sweeper`，棋盘模型和管道位于 `clients/ng/shared`。两者属于同一应用包，整个仓库使用根目录的 pnpm 锁文件。

## 启动

在仓库根目录执行以下命令。这里使用已初始化的 fnm，也可以直接安装相同版本的 Node.js。

```sh
fnm install 24.22.2
fnm use
npm install --global pnpm@12.4.2
pnpm install --frozen-lockfile
pnpm run hooks:install
pnpm --filter ng start
```

打开 <http://localhost:4200>。本项目使用 Angular 22.3.2、Angular CLI 22.3.0、TypeScript 6.0.3 和 Node 24.22.2、pnpm 12.4.2。升级工具链时一起复验应用、共享代码和浏览器测试。[Angular 版本兼容表](https://angular.dev/reference/versions)

## 开发与验证

下表中的应用命令在 `clients/ng` 执行。根目录也提供 `pnpm check` 和 `pnpm check:ci`。首次测试或升级 Playwright 后，运行 `pnpm exec playwright install chromium` 安装与锁文件匹配的浏览器。Linux CI 使用 `pnpm exec playwright install --with-deps chromium` 同时准备系统库。

**交付前运行 `pnpm run check`**。它依次校验工具版本、格式、Lint、类型、单元测试和生产构建，任一步失败都会停止。

| 命令                                        | 用途                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm run format:check` / `pnpm run format` | 用 Oxfmt 检查 / 写入仓库代码、模板、样式、文档和配置的 100 列格式                   |
| `pnpm run lint`                             | 用 ESLint、angular-eslint 检查 TS、Angular 模板及 JS 配置，再用 Stylelint 检查 SCSS |
| `pnpm run typecheck`                        | 用 Angular 编译器检查应用和模板，再检查单元测试、共享目录和 E2E 的 TypeScript       |
| `pnpm test` / `pnpm run test:ci`            | 用 Vitest 在 Chromium 中运行单元测试，本地交互模式监听变更，CI 使用无头模式单次运行 |
| `pnpm run build:prod` / `pnpm run preview`  | 生成 `dist/mine-sweeper` / 在 <http://127.0.0.1:4173> 预览已有产物                  |
| `pnpm run e2e`                              | 构建生产版本，再用 Playwright 检查简单难度、格子标记和自定义棋盘                    |
| `pnpm run check:ci`                         | 运行完整检查，再用 `e2e:dist` 测试刚生成的生产文件                                  |

Playwright 在 `127.0.0.1:44173` 启动独立的生产预览服务。端口被占用时测试失败，运行结束后关闭服务。浏览器交互失败的跟踪文件位于 `clients/ng/test-results`，可以用 `pnpm exec playwright show-trace <trace.zip>` 查看。

## 提交与 CI

在仓库根目录执行 `pnpm run hooks:install` 启用 Lefthook。提交时依次对匹配的暂存文件执行 Oxfmt、ESLint 或 Stylelint，并重新暂存修复。GitHub Actions 在 PR 和推送到 `master` 时使用固定 Node 版本执行 `pnpm install --frozen-lockfile` 和 `pnpm run check:ci`。CI 检查源码，仅生成本地构建和测试产物。[工作流配置](.github/workflows/quality.yml)

安装依赖和 Chromium 后，可在根目录执行 `pnpm run verify:failures`。该命令在临时 Git 仓库中离线安装依赖，验证工具版本、锁文件、模板、类型、样式、测试、构建预算及暂存区的错误会触发预期结果。CI 会在正常检查通过后执行同一组验收。

依赖安装策略、样式升级的回归范围和合并检查见[工程维护说明](docs/engineering-baseline.md)。
