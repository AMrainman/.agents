---
description: 视图就近目录化与弹窗等独立区块的拆分规则：目录结构、自治弹窗职责边界、命名与测试位置。
globs: ["src/features/**/views/**/*.{vue,ts}", "src/features/**/components/**/*.{vue,ts}"]
---

# 视图就近目录化（Colocation）

## 核心原则

组件尽量靠近使用处：feature 级 `components/` 只放**跨视图复用**的组件；仅被单个视图使用的弹窗、抽屉等独立区块，拆分后就近放在视图自己的目录下，让「结构离得近 = 关系直观」。

## 目录结构

- 简单视图保持平铺单文件（`views/UserManagementView.vue`），这是默认形态，存量平铺视图不强制迁移。
- 视图需要拆出弹窗、抽屉等独立区块时（多个弹窗、单文件行数明显膨胀是典型信号），就地目录化：

```
views/
  user-management/
    UserManagementView.vue   # 视图：列表 + 行操作编排 + 弹窗打开/刷新
    constants.ts             # 视图私有常量（多区块共用时才提取）
    components/              # 页面私有组件（自治弹窗等）
      EditUserDialog.vue
      __tests__/
    __tests__/               # 视图级测试
```

- 视图目录内的文件互相引用用相对路径（`./components/xxx`、`../../api`）。
- `features/<feature>/components/` 保留给跨视图共享组件，勿混入页面私有组件。

## 自治弹窗职责边界

拆出的弹窗做成**自治组件**：

- 弹窗自持表单状态、校验规则，直调 feature `api/` 原始接口；成功/失败的提示（toast）均在弹窗内完成。
- 成功后 `emit('update:modelValue', false)` 关闭自己，并 `emit('saved')` 通知视图。
- 视图只负责：行操作打开弹窗（传目标数据）、监听 `saved` 后刷新列表（如 `applyFilters()`）。
- ⚠️ feature 组合式函数若为每次调用独立实例（非 Pinia store），弹窗**不得**自行实例化它来调 mutation——列表刷新会打在弹窗自己的实例上，视图列表不会更新。弹窗直调 `api/` 原始函数即可。

## 命名

- 弹窗组件动词前置：`EditUserDialog.vue`、`AddUserDialog.vue`、`DisableUserDialog.vue`。

## 测试

- 视图级 spec：`views/<view-name>/__tests__/`——列表渲染、行操作打开弹窗（stub 弹窗断言 props/事件）、视图自有流程（如启用二次确认）。
- 弹窗 spec：`components/__tests__/`——各自打开回显、保存流、校验拦截、错误分支（MSW 直打接口）。
