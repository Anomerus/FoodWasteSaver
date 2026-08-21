<script setup>
import { ref, onMounted } from 'vue'
import MapComponent from '../components/MapComponent.vue'

const recentProducts = ref([])
const loading = ref(true)

onMounted(async () => {
  try {
    const response = await fetch('http://localhost:3000/api/map-data')
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const stores = await response.json()
    
    let allProducts = []
    stores.forEach(store => {
      if (store.products && store.products.length > 0) {
        const productsWithStore = store.products.map(p => ({
          ...p,
          storeName: store.name
        }))
        allProducts.push(...productsWithStore)
      }
    })
    allProducts.sort((a, b) => b.id - a.id)
    recentProducts.value = allProducts.slice(0, 5)

  } catch (error) {
    console.error("Error fetching recent products:", error)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="home-container">
    <h1 class="text-center" style="color: #42b883;">Offer Map</h1>
    <p class="text-center" style="color: #aaa; margin-bottom: 30px;">
      Save food, save money!
    </p>
    
    <div class="map-wrapper">
      <MapComponent />
    </div>

    <div class="recent-section">
      <h2 class="text-center">Recent Offers</h2>
      
      <div v-if="loading" class="text-center">Loading offers...</div>
      
      <ul v-else-if="recentProducts.length > 0" class="recent-list">
        <li v-for="product in recentProducts" :key="product.id" class="recent-item">
          <span class="product-name">{{ product.name }}</span>
          <span class="store-name">from {{ product.storeName }}</span>
          <span class="product-price">
            <s style="color: #ff4d4d; margin-right: 5px;">{{ product.original_price }}</s> 
            <strong>{{ product.discount_price }} RON</strong>
          </span>
        </li>
      </ul>
      
      <p v-else class="text-center" style="color: #aaa;">
        Right now, there are no offers available. Check back later or explore the map to find nearby deals!
      </p>
    </div>
  </div>
</template>

<style scoped>
.home-container { max-width: 900px; margin: 0 auto; padding-bottom: 40px; }
.text-center { text-align: center; }
.map-wrapper { margin-bottom: 40px; }

.recent-section { background: #2a2a2a; padding: 20px; border-radius: 8px; border: 1px solid #444; }
.recent-list { list-style: none; padding: 0; margin: 0; }
.recent-item { 
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
  padding: 15px; 
  border-bottom: 1px solid #444;
}
.recent-item:last-child { border-bottom: none; }
.product-name { font-weight: bold; font-size: 1.1rem; color: #fff; }
.store-name { color: #aaa; font-size: 0.9rem; flex-grow: 1; margin-left: 15px; }
.product-price { background: #333; padding: 5px 10px; border-radius: 5px; color: #42b883; }
</style>