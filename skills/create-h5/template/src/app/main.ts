import App from './App.vue'
import router from './router'
import { enableMocking } from '../mocks/start'
import '../shared/styles/index.css'

async function bootstrap() {
  const app = createApp(App)
  const pinia = createPinia()

  app.use(pinia)
  app.use(router)

  const themeStore = useThemeStore(pinia)
  themeStore.initTheme()

  await enableMocking()
  await router.isReady()
  app.mount('#app')
}

void bootstrap()
