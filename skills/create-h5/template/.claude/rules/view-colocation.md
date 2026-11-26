---
description: feature 页面、私有组件与测试的就近放置规则
globs: src/features/**/*.{ts,tsx,vue}
---

# 页面代码就近放置

## 默认平铺

简单页面默认保持单文件，例如 `features/home/pages/HomePage.vue`。只有出现页面私有组件、私有常量或单文件职责明显增加时，才建立页面目录；存量页面不为了统一形式强制迁移。

页面目录采用以下结构，文件按实际需要创建：

```text
pages/<page-name>/
├── <PageName>Page.vue
├── <PageName>Page.spec.ts
├── constants.ts
└── components/
    ├── <PrivateComponent>.vue
    └── <PrivateComponent>.spec.ts
```

## 复用边界

- 页面私有组件、常量和组合式函数放在对应页面目录内。
- `features/<feature>/components/` 只放该 feature 内跨页面复用的组件。
- 只有被多个 feature 复用时，才将代码上提到 `src/shared/`。
- 不因“以后可能复用”提前上提或拆分。

## 引用与测试

- 同目录文件使用相对路径；跨目录、跨层引用使用 `@/` 别名。
- 测试文件使用 `*.spec.ts` 并与被测源码同目录，不新建 `__tests__/` 子目录。
- 弹窗等私有组件出现多个同类型组件时，名称以动作开头，例如 `AddUserDialog`、`EditUserDialog`。
