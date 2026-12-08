# 第三方材料与许可

以下材料保留各自的许可，仓库根许可证不替代这些条款。

- [Basic Memory](https://github.com/basicmachines-co/basic-memory/tree/1d0e09b6f4876c3f339c30e8dbfcf66e59e2c356/plugins/codex) 的官方 `bm-checkpoint`、`bm-decide`、`bm-orient`、`bm-remember`、`bm-writing` 五个技能位于 `.agents/skills/bm-*/`，包含说明、界面配置、图标及各自的 LICENSE。2026-12-08 从 engineering-standards 1.0.0 随附模板还原，保留原文，适用 AGPL-3.0-or-later。
- [知识模板](docs/knowledge/schemas/)中的 `coding-session.md`、`decision.md` 和 `task.md` 派生自同一上游提交，适用 [AGPL-3.0-or-later](docs/knowledge/schemas/LICENSE)。保留既有来源和修改记录，2026-12-08 更换为本项目的 permalink 前缀。
- `scripts/knowledge*.mjs`、`tests/knowledge*.test.ts`、`.codex/` 和 `.agents/skills/project-knowledge/` 基于 [Liranius/vue-baseline](https://github.com/Liranius/vue-baseline/tree/2f7f126fff06416afec23e4d064a3d6269055ffd)，沿用 [MIT 许可](docs/licenses/vue-baseline-MIT.txt)。采用 basic-memory-setup 随附的 2026-12-07 版本，包含全库复核、状态检索与替代关系检查。2026-12-08 适配本仓库的身份、缓存、测试和维护入口。

Basic Memory 0.24.1 由开发者显式安装到本机，应用发布包不包含该运行时。
