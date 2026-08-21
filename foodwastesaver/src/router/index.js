import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import MapView from '../views/MapView.vue'
import DashboardView from '../views/DashboardView.vue'
import AuthView from '../views/AuthView.vue'
import MyReservationsView from '../views/MyReservationsView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView
    },
    {
      path: '/map',
      name: 'map',
      component: MapView
    },
    {
      path: '/auth',
      name: 'auth',
      component: AuthView
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: DashboardView,
      meta: {requiresAuth: true}
    },
    {
      path: '/my-reservations',
      name: 'my-reservations',
      component: MyReservationsView,
      meta: {requiresAuth: true}
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('../views/AdminView.vue'),
      meta: {requiresAuth: true}
    }
  ]
})

router.beforeEach((to, from, next) => {
  const user = JSON.parse(localStorage.getItem('user'))
  const token = localStorage.getItem('token')

  if (to.meta.requiresAuth && (!user || !token)) {
    return next('/auth');
  }
  if (to.path === '/dashboard' && user && user.role !== 'seller' && user.role !== 'admin') {
    alert('Access Denied: Sellers only.');
    return next('/map');
  }
  if (to.path === '/admin' && user && user.role !== 'admin') {
    alert('Access Denied: Administrators only.');
    return next('/map');
  }
  next();
});

export default router