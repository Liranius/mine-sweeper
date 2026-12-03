# Mine Sweeper

一个 Angular 扫雷游戏，支持预设难度和自定义棋盘。应用位于 `clients/ng/projects/mine-sweeper`，棋盘模型和管道位于 `clients/ng/shared`。两者属于同一应用包，整个仓库使用根目录的 pnpm 锁文件。

首次翻格一定安全，翻开所有安全格即获胜。点击笑脸或按 F2 可按原难度重开。三档预设难度的最佳用时保存在当前浏览器中。

- 触屏默认使用 **Reveal** 翻格。切到 **Flag** 后可连续点按标记，也可长按半秒标记一次。单指拖动浏览大棋盘，双指捏合或点按 − / + 缩放。
- 鼠标左键翻格，右键标记。标记依次循环为红旗、问号和清除。
- 在已翻开的数字上，触屏单点、鼠标双击或同时按下左右键再松开可快速翻开邻格。周围旗数须等于数字，插错旗仍可能触雷。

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

打开 <http://localhost:4200/minesweeper/>。本项目使用 Angular 22.3.2、Angular CLI 22.3.0、TypeScript 6.0.3 和 Node 24.22.2、pnpm 12.4.2。升级工具链时一起复验应用、共享代码和浏览器测试。[Angular 版本兼容表](https://angular.dev/reference/versions)

## 部署为 PWA

在仓库根目录运行 `pnpm --filter ng run build:prod`。将 `clients/ng/dist/mine-sweeper/` **里面的所有文件**一起上传到 HTTPS 站点的 `minesweeper/` 目录，访问地址为 `https://你的域名/minesweeper/`。构建已固定此路径，安装入口、图标和 Service Worker 都在该目录下。

首次部署建议由现有服务器直接提供静态文件，开启 Brotli 或 gzip 压缩。首次加载后，Service Worker 会从本机缓存提供游戏资源。如果实际用户分布在多个地区且首次加载慢，或流量高峰接近源站带宽上限，可以让同一域名经 CDN 回源，沿用 `/minesweeper/` 的访问路径。[CDN 的工作原理](https://web.dev/articles/content-delivery-networks)

发布新版时一次切换整套产物。让入口 `/minesweeper/`、`index.html`、`manifest.webmanifest`、`ngsw.json` 和 `ngsw-worker.js` 每次使用前重新验证（`Cache-Control: no-cache`）。带内容哈希的 JS 和 CSS 可以设置 `Cache-Control: public, max-age=31536000, immutable`。接入 CDN 后，边缘缓存也应遵循这些响应头，并保持文件内容与构建产物一致，以便通过 Angular 的哈希校验。[Angular 发布说明](https://angular.dev/ecosystem/service-workers/devops) · [HTTP 缓存指令](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)

本地预览运行 `pnpm --filter ng run preview`，打开 <http://127.0.0.1:4173/minesweeper/>。首次在线访问并完成缓存后，可断网关闭并重新打开游戏。支持安装的浏览器可通过地址栏或菜单安装，iOS Safari 可在分享菜单选择“添加到主屏幕”。

### 通过 GitHub Actions 发布

打开 **Actions → Release → Run workflow**，选择 `master`。Release 会等待所选提交的 **Frontend quality** 通过，下载该次构建的静态文件，打包并通过临时 SSH 服务演练发布。质量检查失败会终止发布。构建产物保留 7 天，过期后可在 `master` 对当前提交重新运行 Frontend quality。[发布工作流](.github/workflows/release.yml)

勾选 **dry_run** 可以演练并从 **Artifacts** 下载包含 `minesweeper.tar.gz` 的发布包。正式上线时保持未勾选。Release 会把同一个包传到生产服务器，然后从公网检查入口跳转，并逐文件比对页面、脚本、安装清单和 Service Worker。公网验收通过后，生产发布才会成功。[线上扫雷](https://www.example.com/minesweeper/)

首次使用时，在仓库 **Settings → Environments** 创建 `production`，将允许部署的分支设为 `master`，填写以下配置。

| 类型     | 名称                         | 值                                                                             |
| -------- | ---------------------------- | ------------------------------------------------------------------------------ |
| Variable | `DEPLOY_HOST`、`DEPLOY_USER` | GitHub 托管 runner 可访问的 SSH 主机名及发布账号                               |
| Variable | `DEPLOY_PORT`                | SSH 端口，默认 `22`                                                            |
| Secret   | `DEPLOY_SSH_KEY`             | 支持非交互登录的专用 SSH 私钥。将对应公钥加入发布账号的 `authorized_keys`      |
| Secret   | `DEPLOY_KNOWN_HOSTS`         | 经服务器管理员核实的 OpenSSH 主机公钥记录。非默认端口使用 `[主机名]:端口` 格式 |

首次接入现有服务器时，在本机 PowerShell 7 运行下列命令。三个参数分别取自 example-site 的生产 SSH 管理入口、已验证的 known_hosts 文件和 HTTPS 虚拟主机已包含的 example-site 配置路径。管理员在 SSH 终端内完成登录。脚本会创建 `game-publisher` 专用账号，公钥只允许执行扫雷发布命令，并在同一个 HTTPS 虚拟主机接入 `/minesweeper/`。[初始化脚本](deploy/initialize.ps1) · [Nginx 路由](deploy/minesweeper.nginx.conf)

```powershell
./deploy/initialize.ps1 -AdminTarget $adminTarget -KnownHosts $knownHosts -NginxAnchor $nginxSnippet
```

将 `DEPLOY_USER` 设为 `game-publisher`。Windows 上的专用密钥位于当前用户的 `%LOCALAPPDATA%\game-publisher\id_ed25519`，仅用于此仓库的 `production` 环境。

默认手动发布。在 **Settings → Secrets and variables → Actions → Variables** 将**仓库变量** `DEPLOY_ON_PUSH` 设为 `true` 后，每次推送到 `master` 的 Frontend quality 成功完成时，Release 会自动发布该次运行的产物。

每次发布先在临时目录解压，再原子切换 `/srv/example-game/current`。传输或解包失败会保留上一个版本。已发布的版本位于 `/srv/example-game/releases/`。

## 开发与验证

下表中的应用命令在 `clients/ng` 执行。根目录也提供 `pnpm check` 和 `pnpm check:ci`。首次测试或升级 Playwright 后，运行 `pnpm exec playwright install chromium` 安装与锁文件匹配的浏览器。Linux CI 使用 `pnpm exec playwright install --with-deps chromium` 同时准备系统库。

**交付前运行 `pnpm run check`**。它依次校验工具版本、格式、Lint、类型、单元测试和生产构建，任一步失败都会停止。

| 命令                                        | 用途                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm run format:check` / `pnpm run format` | 用 Oxfmt 检查 / 写入仓库代码、模板、样式、文档和配置的 100 列格式                   |
| `pnpm run lint`                             | 用 ESLint、angular-eslint 检查 TS、Angular 模板及 JS 配置，再用 Stylelint 检查 SCSS |
| `pnpm run typecheck`                        | 用 Angular 编译器检查应用和模板，再检查单元测试、共享目录和 E2E 的 TypeScript       |
| `pnpm test` / `pnpm run test:ci`            | 用 Vitest 在 Chromium 中运行单元测试，本地交互模式监听变更，CI 使用无头模式单次运行 |
| `pnpm run build:prod` / `pnpm run preview`  | 生成 `dist/mine-sweeper` 并在 `/minesweeper/` 预览已有产物                          |
| `pnpm run e2e`                              | 构建生产版本，用 Playwright 检查标记、双键与触屏操作、胜负结算、重开和自定义棋盘    |
| `pnpm run check:ci`                         | 运行完整检查，再用 `e2e:dist` 测试刚生成的生产文件                                  |

Playwright 在 `127.0.0.1:44173` 启动独立的生产预览服务。端口被占用时测试失败，运行结束后关闭服务。浏览器交互失败的跟踪文件位于 `clients/ng/test-results`，可以用 `pnpm exec playwright show-trace <trace.zip>` 查看。

## 提交与 CI

在仓库根目录执行 `pnpm run hooks:install` 启用 Lefthook。提交时依次对匹配的暂存文件执行 Oxfmt、ESLint 或 Stylelint，并重新暂存修复。Frontend quality 在 PR 和推送到 `master` 时使用固定 Node 版本执行 `pnpm install --frozen-lockfile` 和 `pnpm run check:ci`，通过 `quality-gate` 报告检查结果。成功的 `master` 构建会归档已测试的站点文件，供独立的 Release 工作流按需发布。[质量门禁](.github/workflows/quality.yml) · [发布工作流](.github/workflows/release.yml)

安装依赖和 Chromium 后，可在根目录执行 `pnpm run verify:failures`。该命令在临时 Git 仓库中离线安装依赖，验证工具版本、锁文件、模板、类型、样式、测试、构建预算及暂存区的错误会触发预期结果。CI 会在正常检查通过后执行同一组验收。

依赖安装策略、样式升级的回归范围和合并检查见[工程维护说明](docs/engineering-baseline.md)。
