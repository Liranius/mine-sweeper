# Angular 工作区

从仓库根目录执行 `pnpm install --frozen-lockfile`，再从此目录运行 `pnpm start` 和 `pnpm run check`。工具版本、浏览器准备、生产预览和 CI 命令见[仓库开发指南](../../README.md)。

应用入口位于 `projects/mine-sweeper`。使用包内 Angular CLI 生成组件，例如 `pnpm exec ng generate component game/example --project mine-sweeper`。

主屏幕和标签页图标共用 `scripts/app-icon.svg`。修改后在本目录运行 `pnpm run icons`，用已安装的 Playwright Chromium 重新生成 iOS、通用、Android 自适应图标和多尺寸 favicon。将生成的 PNG 和 ICO 一起提交，生产构建直接使用这些文件。
