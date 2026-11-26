<template>
  <header class="sticky top-0 z-10 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
    <div class="mx-auto flex w-full items-center justify-between gap-3 px-4 py-3 md:max-w-3xl md:px-8 lg:max-w-5xl">
      <RouterLink class="flex shrink-0 items-center gap-2 text-foreground no-underline" to="/" aria-label="返回首页">
        <span class="grid size-9 place-items-center rounded-xl bg-primary font-bold text-primary-foreground">H</span>
        <span class="text-lg font-semibold">H5</span>
      </RouterLink>
      <ThemeSwitch />
    </div>
  </header>
</template>
