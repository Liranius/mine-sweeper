# Mine Sweeper

一个 Angular 扫雷游戏，支持预设难度和自定义棋盘。应用位于 `clients/ng/projects/mine-sweeper`，棋盘模型和管道位于 `clients/ng/shared`。两者共用 `clients/ng` 的 npm 包和锁文件。

## 启动

在仓库根目录执行以下命令。这里使用已初始化的 fnm，也可以直接安装相同版本的 Node.js。

```sh
fnm install 24.22.2
fnm use
cd clients/ng
npm ci
npm start
```

打开 <http://localhost:4200>。本项目使用 Angular 22.3.2、Angular CLI 22.3.0、TypeScript 6.0.3 和 Node 24.22.2 自带的 npm 11.19.1。升级工具链时一起复验应用、共享代码和浏览器测试。[Angular 版本兼容表](https://angular.dev/reference/versions)

## 开发与验证

以下命令均在 `clients/ng` 执行。首次测试或升级 Playwright 后，运行 `npx playwright install chromium` 安装与锁文件匹配的浏览器。Linux CI 使用 `npx playwright install --with-deps chromium` 同时准备系统库。

**交付前运行 `npm run check`**。它依次校验工具版本、格式、Lint、类型、单元测试和生产构建，任一步失败都会停止。

| 命令 | 用途 |
| --- | --- |
| `npm run format:check` / `npm run format` | 检查 / 写入应用和共享代码的 TS、HTML、SCSS 格式 |
| `npm run lint` | 用 ESLint、angular-eslint 检查 TS、Angular 模板及 JS 配置，再用 Stylelint 检查 SCSS |
| `npm run typecheck` | 用 Angular 编译器检查应用和模板，再检查单元测试、共享目录和 E2E 的 TypeScript |
| `npm test` / `npm run test:ci` | 用 Vitest 在 Chromium 中运行单元测试，本地交互模式监听变更，CI 使用无头模式单次运行 |
| `npm run build:prod` / `npm run preview` | 生成 `dist/mine-sweeper` / 在 <http://127.0.0.1:4173> 预览已有产物 |
| `npm run e2e` | 构建生产版本，再用 Playwright 检查简单难度、格子标记和自定义棋盘 |
| `npm run check:ci` | 运行完整检查，再用 `e2e:dist` 测试刚生成的生产文件 |

Playwright 在 `127.0.0.1:44173` 启动独立的生产预览服务。端口被占用时测试失败，运行结束后关闭服务。浏览器交互失败的跟踪文件位于 `clients/ng/test-results`，可以用 `npx playwright show-trace <trace.zip>` 查看。

## 提交与 CI

`npm ci` 会通过 Husky 安装提交钩子。提交时 lint-staged 只处理匹配的暂存文件，依次格式化、运行适用的 Lint 并重新暂存修复。GitHub Actions 在 PR 和推送到 `master` 时使用固定 Node 版本执行 `npm ci` 和 `npm run check:ci`。CI 检查源码，仅生成本地构建和测试产物。[工作流配置](.github/workflows/quality.yml)

此次升级的验证范围、平台设置和遗留项见[工程基线](docs/engineering-baseline.md)。
