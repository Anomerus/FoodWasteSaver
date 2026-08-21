<script setup>
import { ref, onMounted } from 'vue'

const reservations = ref([])
const loading = ref(true)

const getToken = () => localStorage.getItem('token')

onMounted(async () => {
  const storedUser = localStorage.getItem('user')
  const token = getToken()
  
  if (!storedUser || !token) {
    window.location.href = '/auth'
    return
  }

  console.log("1. Requesting reservations using secure token...")

  try {
    const response = await fetch(`http://localhost:3000/api/my-reservations`, {
      method: 'GET',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json' 
      }
    })
    
    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`)
    }

    const data = await response.json()
    console.log("2. Data received from backend:", data)
    
    reservations.value = data
  } catch (err) {
    console.error("Error fetching reservations:", err)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="reservations-wrapper">
    <header class="page-header">
      <h1>My Reservations </h1>
      <p>Show your PIN code at the store to pick up your rescued food.</p>
    </header>

    <div v-if="loading" class="text-center">Loading history...</div>

    <div v-else-if="reservations.length === 0" class="empty-state">
      <div class="empty-icon">🛒</div>
      <h3>You have no active reservations</h3>
      <p>Go to the map and save your first meal!</p>
      <router-link to="/map" class="btn-primary" style="display:inline-block; text-decoration:none; margin-top:15px;">View Map</router-link>
    </div>

    <div v-else class="tickets-grid">
      <div 
        v-for="res in reservations" 
        :key="res.id" 
        class="ticket-card" 
        :class="{'inactive-card': res.status === 'completed' || res.status === 'expired'}"
      >
        
        <div class="ticket-image-container">
          <img 
            v-if="res.image_url" 
            :src="`http://localhost:3000${res.image_url}`" 
            class="ticket-image" 
            :class="{'grayscale-img': res.status === 'completed' || res.status === 'expired'}"
          />
          <div v-else class="fallback-image" :class="{'grayscale-img': res.status === 'completed' || res.status === 'expired'}">🍽️</div>
        </div>

        <div class="ticket-details">
          <span class="status-badge" :class="res.status">
            <span v-if="res.status === 'pending'">Pending</span>
            <span v-else-if="res.status === 'completed'">Picked Up</span>
            <span v-else-if="res.status === 'expired'">Expired</span>
          </span>

          <h3 class="prod-name">{{ res.product_name }}</h3>
          <p class="store-info"> {{ res.store_name }} <br> <span style="font-size:0.8rem; color:#aaa">{{ res.address }}</span></p>
          
          <div class="price-paid" :class="{'dimmed-text': res.status === 'completed' || res.status === 'expired'}">
            Total to pay: <strong>{{ res.discount_price }} RON</strong>
          </div>
        </div>
        
        <div class="ticket-pin" v-if="res.status === 'pending'">
          <span class="pin-label">YOUR PIN CODE</span>
          <span class="pin-value">{{ res.pin_code }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reservations-wrapper { max-width: 900px; margin: 0 auto; padding: 40px 20px; color: #fff; }
.page-header { text-align: center; margin-bottom: 40px; }
.page-header h1 { color: #42b883; margin-bottom: 10px; font-size: 2.5rem; }

.empty-state { text-align: center; background: #2a2a2a; padding: 50px; border-radius: 16px; border: 1px dashed #555; }
.empty-icon { font-size: 4rem; margin-bottom: 15px; }

.tickets-grid { display: grid; gap: 20px; }

.ticket-card { display: flex; background: #1e1e1e; border-radius: 16px; border: 1px solid #3c3c3c; overflow: hidden; position: relative; transition: transform 0.2s; }
.ticket-card:hover { transform: translateY(-3px); border-color: #42b883; }
.ticket-card.completed { opacity: 0.6; filter: grayscale(100%); }

.ticket-image-container { width: 150px; background: #2a2a2a; flex-shrink: 0; }
.ticket-image { width: 100%; height: 100%; object-fit: cover; }
.fallback-image { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 3rem; }

.ticket-details { padding: 20px; flex-grow: 1; display: flex; flex-direction: column; justify-content: center; }
.prod-name { margin: 10px 0 5px 0; font-size: 1.4rem; }
.store-info { margin: 0 0 10px 0; color: #bbb; line-height: 1.4; }
.price-paid { font-size: 1.1rem; color: #42b883; }

.status-badge { display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 0.8rem; font-weight: bold; width: fit-content; }
.status-badge.pending { background: rgba(255, 165, 0, 0.2); color: orange; border: 1px solid orange; }
.status-badge.completed { background: rgba(66, 184, 131, 0.2); color: #42b883; border: 1px solid #42b883; }

.ticket-pin { background: linear-gradient(135deg, #42b883 0%, #35986a 100%); width: 180px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #1a1a1a; border-left: 2px dashed rgba(0,0,0,0.2); }
.pin-label { font-size: 0.8rem; font-weight: bold; letter-spacing: 1px; opacity: 0.8; }
.pin-value { font-size: 2.5rem; font-weight: 900; letter-spacing: 4px; margin-top: 5px; }

.btn-primary { background: #42b883; color: #1a1a1a; padding: 10px 20px; border-radius: 8px; font-weight: bold; transition: background 0.2s; }
.btn-primary:hover { background: #35986a; }

@media (max-width: 600px) {
  .ticket-card { flex-direction: column; }
  .ticket-image-container { width: 100%; height: 150px; }
  .ticket-pin { width: 100%; padding: 20px; border-left: none; border-top: 2px dashed rgba(0,0,0,0.2); }
}
.grayscale-img {
  filter: grayscale(100%) !important;
  opacity: 0.5 !important;
}

.inactive-card {
  opacity: 0.6 !important;
  border: 1px solid #333 !important;
  box-shadow: none !important;
}

.dimmed-text strong,
.dimmed-text {
  color: #777 !important; 
}
</style>