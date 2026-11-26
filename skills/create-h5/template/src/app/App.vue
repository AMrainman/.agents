<template>
  <div class="min-h-screen bg-background text-foreground transition-colors">
    <AppHeader />
    <main class="mx-auto w-full px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-6 md:max-w-3xl md:px-8 lg:max-w-5xl">
      <RouterView />
    </main>
  </div>
</template>
