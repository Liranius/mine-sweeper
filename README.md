# Mine Sweeper

一个 Angular 扫雷游戏，支持预设难度和自定义棋盘。应用位于 `clients/ng/projects/mine-sweeper`，棋盘模型和管道位于 `clients/ng/shared`。两者共用 `clients/ng` 的 npm 包和锁文件。

## 启动

在仓库根目录执行以下命令。这里使用已初始化的 fnm，也可以直接安装相同版本的 Node.js。

```sh
fnm install 12.22.12
fnm use
cd clients/ng
npm ci
npm start
```

打开 <http://localhost:4200>。Node 12.22.12 自带 npm 6.14.16。这个组合用于复现现有 Angular 9.1 工程，后续升级应一起复验 Angular CLI、TypeScript 和锁文件。[Angular 版本兼容表](https://angular.dev/reference/versions)

## 开发与验证

以下命令均在 `clients/ng` 执行。**交付前运行 `npm run check`**。它依次校验工具版本、格式、Lint、类型、单元测试和生产构建，任一步失败都会停止。单元测试需要本机安装 Chrome。浏览器装在自定义位置时，将 `CHROME_BIN` 设为可执行文件的绝对路径。

| 命令 | 用途 |
| --- | --- |
| `npm run format:check` / `npm run format` | 检查 / 写入应用和共享代码的 TS、HTML、SCSS 格式 |
| `npm run lint` | 用 TSLint、Codelyzer 检查 TypeScript 与 Angular 代码，再用 Stylelint 检查 SCSS |
| `npm run typecheck` | 分别检查应用、单元测试（含共享目录）和 E2E 的 TypeScript 配置 |
| `npm test` / `npm run test:ci` | 用 Karma 监听测试 / 在无头 Chrome 中单次运行 |
| `npm run build:prod` / `npm run preview` | 生成 `dist/mine-sweeper` / 在 <http://127.0.0.1:4173> 预览已有产物 |
| `npm run e2e` | 构建生产版本，再从首页选择 Easy 并检查棋盘是否渲染 81 个格子 |
| `npm run check:ci` | 运行完整检查，再用 `e2e:dist` 测试刚生成的生产文件 |

E2E 还需要与 Chrome 版本匹配的 ChromeDriver。把 `CHROMEDRIVER` 设为驱动可执行文件的绝对路径，例如在 PowerShell 中运行 `$env:CHROMEDRIVER = (Get-Command chromedriver).Source`，或在 Bash 中运行 `export CHROMEDRIVER="$(command -v chromedriver)"`。测试在本机回环地址上分配临时端口并自行关闭服务。[ChromeDriver 版本匹配说明](https://developer.chrome.com/docs/chromedriver/downloads/version-selection)

## 提交与 CI

`npm ci` 会通过 Husky 安装提交钩子。提交时 lint-staged 只处理匹配的暂存文件，依次格式化、运行适用的 Lint 并重新暂存修复。GitHub Actions 在 PR 和推送到 `master` 时使用固定 Node 版本执行 `npm ci` 和 `npm run check:ci`。CI 检查源码，仅生成本地构建和测试产物。[工作流配置](.github/workflows/quality.yml)

当前单应用沿用 npm 锁文件、Angular CLI、Prettier 和既有浏览器测试工具，统一使用 UTF-8、LF 和两空格缩进。
