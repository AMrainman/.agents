<template>
  <section class="grid min-h-[60vh] place-items-center text-center">
    <div>
      <p class="text-6xl font-bold text-primary">404</p>
      <h1 class="mt-4 text-xl font-semibold">页面不存在</h1>
      <p class="mt-2 text-sm text-muted-foreground">请检查地址，或返回首页继续浏览。</p>
      <div class="mt-6">
        <RouterLink to="/">
          <VanButton type="primary">返回首页</VanButton>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
