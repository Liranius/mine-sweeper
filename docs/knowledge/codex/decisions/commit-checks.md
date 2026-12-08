---
title: 提交隐私与格式检查
type: decision
status: accepted
decided: '2026-12-08'
project: mine-sweeper
permalink: mine-sweeper/codex/decisions/commit-checks
sources:
  - .githooks/commit-msg
  - lefthook.yml
  - scripts/check-commits.mjs
  - .github/workflows/quality.yml
---

# 提交隐私与格式检查

维护者在 2026-12-08 确认保留既有隐私检查并接入 Conventional Commits。提交消息先做隐私扫描，再执行 commitlint，避免格式诊断回显敏感内容。PR 逐条检查新增的非合并提交，防止最后一次合法提交掩盖之前的违规。

## Observations

- [decision] 本地提交与 PR 均执行格式检查。
- [rationale] 隐私扫描和格式校验分别处理内容泄露和提交历史可读性。
