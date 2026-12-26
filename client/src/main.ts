import { createApp } from 'vue';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import './assets/globals.css';
import RootApp from './RootApp.vue';
import { setActiveAuthUser } from './composables/useAuth';
import { createAppRouter } from './router';
import { readBootstrapPayload } from './utils/bootstrap';

const bootstrap = readBootstrapPayload();
setActiveAuthUser(bootstrap.user);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});

const router = createAppRouter();

const app = createApp(RootApp, {
  initialTheme: bootstrap.theme,
  initialUser: bootstrap.user,
});

app.use(VueQueryPlugin, { queryClient });
app.use(router);
app.mount('#app');
