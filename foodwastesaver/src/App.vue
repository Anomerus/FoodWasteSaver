<script setup>
import { ref, onMounted } from 'vue'

const user = ref(null)

onMounted(() => {
  const storedUser = localStorage.getItem('user')
  if (storedUser) {
    user.value = JSON.parse(storedUser)
  }
})

const handleLogout = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  user.value = null
  
  window.location.href = '/auth'
}
</script>

<template>
  <div id="app-container">
    <nav>
      <div class="logo">FoodWasteSaver</div>
      <div class="menu">
        <router-link to="/">Home</router-link>
        <router-link to="/map">Offer Map</router-link>
        
        <router-link v-if="user && user.role === 'buyer'" to="/my-reservations" class="nav-reservations">
          My Reservations
        </router-link>
        
        <router-link v-if="user && user.role === 'seller' || user && user.role === 'admin'" to="/dashboard" class="nav-dashboard">
          Seller Dashboard 
        </router-link>
        
        <router-link v-if="user && user.role === 'admin'" to="/admin" class="nav-admin">
          Admin Panel
        </router-link>
        
        <span v-if="user" class="user-info">
          | {{ user.email }} 
          <button @click="handleLogout" class="btn-logout">Logout</button>
        </span>
        <router-link v-else to="/auth" class="nav-login">Login / Register</router-link>
      </div>
    </nav>
    
    <main>
      <router-view></router-view>
    </main>
  </div>
</template>

<style>
body { margin: 0; font-family: Arial, sans-serif; background-color: #1a1a1a; color: white; }
nav { display: flex; justify-content: space-between; padding: 20px; background-color: #2a2a2a; border-bottom: 2px solid #42b883;}
.logo { font-size: 1.5rem; font-weight: bold; color: #42b883; }
.menu a { color: white; text-decoration: none; margin-left: 15px; }
.menu a:hover { text-decoration: underline; }
button { background: #333; color: white; border: 1px solid #555; padding: 5px 10px; border-radius: 4px; }
button:hover { background: #555; }
main { padding: 20px; }


@media (max-width: 768px) {
  nav {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px; 
    padding-top: 15px;
  }
  header {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
}
</style>

