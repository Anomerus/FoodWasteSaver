<script setup>
import { ref, onMounted , computed , watch}  from 'vue'
import "leaflet/dist/leaflet.css"
import { LMap, LTileLayer, LMarker, LPopup } from "@vue-leaflet/vue-leaflet"

const zoom = ref(13) 
const center = ref([44.4268, 26.1025]) 
const stores = ref([]) 
const selectedStore = ref(null)

const selectedQuantities = ref({})
const user = ref(null)

const searchQuery = ref('')
const maxPrice = ref(100) 

const showConfirmModal = ref(false)
const productToReserve = ref(null)
const reserveQuantity = ref(1)

const filteredStores = computed(() => {
  const query = searchQuery.value.toLowerCase().trim();

  return stores.value.map(store => {
    const matchingProducts = store.products.filter(prod => {
      const withinPrice = Number(prod.discount_price) <= maxPrice.value;
      const matchesProdName = prod.name.toLowerCase().includes(query);
      const matchesStoreName = store.name.toLowerCase().includes(query);
      return withinPrice && (matchesProdName || matchesStoreName || query === '');
    });

    return { ...store, products: matchingProducts };
  }).filter(store => {
    return store.products.length > 0;
  });
});

watch(filteredStores, (newStores) => {
  if (selectedStore.value) {
    const updatedStore = newStores.find(s => s.id === selectedStore.value.id);
    selectedStore.value = updatedStore || null; 
  }
});

async function getStores() {
  try {
    const response = await fetch('http://localhost:3000/api/map-data')
    const data = await response.json()
    stores.value = data
    
    if (selectedStore.value) {
      const updatedStore = data.find(s => s.id === selectedStore.value.id)
      selectedStore.value = updatedStore || null
    }
  } catch (error) {
    console.error("Error fetching map data:", error)
  }
}

const selectStore = (store) => {
  selectedStore.value = store
}

const promptReservation = (prod) => {
  productToReserve.value = prod;
  reserveQuantity.value = selectedQuantities.value[prod.id] || 1;
  showConfirmModal.value = true;
}

const closeModal = () => {
  showConfirmModal.value = false;
  productToReserve.value = null;
}

const confirmReservation = async () => {
  const token = localStorage.getItem('token');
  if (!token) {
    alert("Please log in to make a reservation!");
    window.location.href = '/auth';
    return;
  }
  const requestedQty = Number(reserveQuantity.value);
  const availableQty = Number(productToReserve.value.quantity);

  if (!requestedQty || requestedQty <= 0) {
    alert("Please enter a valid quantity of at least 1.");
    return;
  }
  
  if (requestedQty > availableQty) {
    alert(`You cannot reserve more than what is available (${availableQty} left).`);
    return;
  }

  try {
    const response = await fetch('http://localhost:3000/api/reservations', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({
        product_id: productToReserve.value.id,
        quantity_requested: requestedQty 
      })
    });

    const data = await response.json();
    
    if (!response.ok) throw new Error(data.error || 'Reservation failed.');

    alert(`Success! PIN CODE: ${data.reservation.pin_code}`);

    productToReserve.value.quantity -= requestedQty;

    if (productToReserve.value.quantity <= 0) {
      productToReserve.value.status = 'reserved';
      
      selectedStore.value.products = selectedStore.value.products.filter(
        (p) => p.id !== productToReserve.value.id
      );
    }

    closeModal();
  } catch (err) {
    alert('Error: ' + err.message);
    closeModal();
  }
}

onMounted(() => {
  const storedUser = localStorage.getItem('user')
  if (storedUser) {
    user.value = JSON.parse(storedUser)
  }
  getStores()
})
</script>

<template>
  <div class="map-view-wrapper">
    <div class="filter-bar">
      <div class="search-input">
        <span class="icon">🔍</span>
        <input v-model="searchQuery" type="text" placeholder="Search for pizza, pasta, or store names..." />
      </div>
      <div class="price-slider">
        <label>Max Price: <strong>{{ maxPrice }} RON</strong></label>
        <input v-model="maxPrice" type="range" min="1" max="150" step="1" />
      </div>
    </div>

    <div class="map-container">
      <l-map 
        v-model:zoom="zoom" 
        :center="center" 
        :use-global-leaflet="false"
        style="height: 100%; width: 100%; border-radius: 16px;"
      >
        <l-tile-layer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          layer-type="base"
          name="OpenStreetMap"
        ></l-tile-layer>

        <l-marker 
          v-for="store in filteredStores" 
          :key="store.id" 
          :lat-lng="[store.lat, store.lng]"
          @click="selectStore(store)"
        >
          <l-popup class="custom-popup">
            <strong style="color: #333; font-size: 1.1rem;">{{ store.name }}</strong><br>
            <span style="font-size: 0.85rem; color: #666;">Click for offers 👇</span>
          </l-popup>
        </l-marker>
      </l-map>
    </div>

    <div v-if="selectedStore" class="store-details-panel slide-up">
      <div class="panel-header">
        <div class="store-avatar">{{ selectedStore.name.charAt(0).toUpperCase() }}</div>
        <div class="store-title-area">
          <h2>{{ selectedStore.name }}</h2>
          <p class="address"> {{ selectedStore.address }}</p>
        </div>
      </div>
      
      <hr class="elegant-divider">
      
      <div v-if="selectedStore.products && selectedStore.products.length > 0">
        <h3 class="section-title">Currently Available Offers</h3>
        <div class="products-grid">
          
          <div v-for="prod in selectedStore.products" :key="prod.id" class="product-card">
            
            <div class="card-image-container">
              <img v-if="prod.image_url" :src="`http://localhost:3000${prod.image_url}`" class="card-image" alt="Product Image" />
              <div v-else class="fallback-image">
                <span class="fallback-icon">🍽️</span>
                <span>No Image Available</span>
              </div>
            </div>

            <div class="prod-content">
              <h4 class="prod-name">{{ prod.name }}</h4>
              <p class="expiry">Expires on: {{ new Date(prod.expiry_date).toLocaleDateString('ro-RO') }}</p>
              
              <div class="price-section">
                <div class="price-tags">
                  <span class="old-price">{{ prod.original_price }} lei</span> 
                  <span class="new-price">{{ prod.discount_price }} lei</span>
                </div>
                <span class="discount-badge">
                  -{{ Math.round((1 - prod.discount_price / prod.original_price) * 100) }}%
                </span>
              </div>
                <div class="product-description-container" style="margin: 15px 0 10px 0; text-align: left; padding: 0 10px;">
                  <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.5px; color: #888; display: block; margin-bottom: 4px;">
                    Description
                  </span>
                  <p class="product-description" style="font-size: 0.85rem; color: #ddd; margin: 0; line-height: 1.4;">
                    {{ prod.description }}
                  </p>
                </div>
            </div>
            
            <div v-if="user && user.id === selectedStore.owner_id" class="reserve-actions" style="margin-top: 15px; text-align: center; color: #aaa; font-style: italic;">
              This is your own product.
            </div>
            
            <div v-else-if="user && user.role === 'buyer'" class="reserve-actions" style="display: flex; gap: 10px; margin-top: 15px;">
              <input 
                type="number" 
                v-model="selectedQuantities[prod.id]" 
                min="1" 
                :max="prod.quantity"
                class="modern-input" 
                style="width: 80px;"
                placeholder="Qty"
              />
              <button v-if="user.role === 'buyer'" @click="promptReservation(prod)" class="btn-reserve" style="flex-grow: 1;">
                Reserve ({{ prod.quantity }} left)
              </button>
            </div>
            <p v-if="!user" style="text-align: center; margin-top: 10px;">
                <em>Log in with a buyer account to reserve items.</em>
            </p>
          </div>

        </div>
      </div>
      
      <div v-else class="empty-state">
        <div class="empty-icon">🍽️</div>
        <h3>No offers available at the moment</h3>
        <p>This store has exhausted its surplus for today. Please check back later!</p>
      </div>
    </div>
    
    <div v-else class="instruction-panel">
      <div class="pulse-marker"></div>
      <h3>Explore the Map</h3>
      <p>Click on a store on the map to discover delicious food saved from waste.</p>
    </div>

    <div v-if="showConfirmModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        <h3>Confirm Reservation</h3>
        <p>Please confirm your order details before proceeding:</p>
        
        <div class="reservation-summary" v-if="productToReserve">
          <p><strong>Item:</strong> {{ productToReserve.name }}</p>
          <p><strong>Quantity:</strong> {{ reserveQuantity }}</p>
          <p><strong>Total Price:</strong> {{ (productToReserve.discount_price * reserveQuantity).toFixed(2) }} RON</p>
        </div>

        <div class="modal-actions">
          <button class="btn-cancel" @click="closeModal">Cancel</button>
          <button class="btn-confirm" @click="confirmReservation">Yes, Reserve</button>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
.filter-bar {
  display: flex;
  gap: 20px;
  background: #1e1e1e;
  padding: 15px 25px;
  border-radius: 16px;
  border: 1px solid #333;
  align-items: center;
  box-shadow: 0 4px 15px rgba(0,0,0,0.2);
}

.search-input {
  flex-grow: 1;
  display: flex;
  align-items: center;
  background: #2a2a2a;
  border-radius: 12px;
  padding: 10px 15px;
  border: 1px solid #444;
}

.search-input .icon { margin-right: 10px; font-size: 1.2rem; }
.search-input input { background: transparent; border: none; color: white; font-size: 1rem; width: 100%; outline: none; }

.price-slider { display: flex; flex-direction: column; min-width: 200px; }
.price-slider label { font-size: 0.9rem; color: #aaa; margin-bottom: 5px; }
.price-slider input[type="range"] { accent-color: #42b883; cursor: pointer; }

@media (max-width: 768px) {
  .filter-bar { flex-direction: column; align-items: stretch; gap: 15px; }
}
.map-view-wrapper {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.map-container {
  height: 450px;
  width: 100%;
  border-radius: 16px;
  border: 4px solid #2a2a2a;
  box-shadow: 0 10px 30px rgba(0,0,0,0.3);
  overflow: hidden; 
  z-index: 1; 
}

.store-details-panel {
  background: #1e1e1e;
  padding: 30px;
  border-radius: 16px;
  box-shadow: 0 10px 40px rgba(0,0,0,0.4);
  border: 1px solid #333;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 20px;
}

.store-avatar {
  width: 60px;
  height: 60px;
  background: linear-gradient(135deg, #42b883 0%, #35986a 100%);
  color: white;
  font-size: 1.8rem;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  box-shadow: 0 4px 15px rgba(66, 184, 131, 0.3);
}

.store-title-area h2 { margin: 0 0 5px 0; font-size: 1.8rem; color: #fff; }
.address { color: #aaa; margin: 0; font-size: 1rem; }

.elegant-divider { border: 0; height: 1px; background: linear-gradient(90deg, #333, #444, #333); margin: 25px 0; }
.section-title { color: #fff; margin-bottom: 20px; font-size: 1.2rem; }

.products-grid {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.product-card {
  background: #2a2a2a;
  border-radius: 16px;
  border: 1px solid #3c3c3c;
  display: flex;
  flex-direction: column; 
  overflow: hidden; 
  transition: transform 0.2s, border-color 0.2s;
}

.product-card:hover { transform: translateY(-5px); border-color: #42b883; }

.card-image-container { width: 100%; height: 160px; background: #1e1e1e; }
.card-image { width: 100%; height: 100%; object-fit: cover; } 

.fallback-image { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #666; font-size: 0.9rem; background: #222; }
.fallback-icon { font-size: 2rem; margin-bottom: 5px; }

.prod-content { padding: 15px; flex-grow: 1; }
.prod-name { margin: 0 0 8px 0; font-size: 1.2rem; color: #fff; }
.expiry { margin: 0 0 15px 0; color: #888; font-size: 0.85rem; }

.price-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(0,0,0,0.2);
  padding: 10px 15px;
  border-radius: 12px;
}

.price-tags { display: flex; flex-direction: column; }
.old-price { color: #ff4d4d; font-size: 0.9rem; text-decoration: line-through; }
.new-price { color: #42b883; font-weight: bold; font-size: 1.4rem; }

.discount-badge {
  background: rgba(255, 77, 77, 0.1);
  color: #ff4d4d;
  padding: 5px 10px;
  border-radius: 20px;
  font-weight: bold;
  font-size: 0.9rem;
  border: 1px solid rgba(255, 77, 77, 0.3);
}

.btn-reserve {
  background-color: #42b883;
  color: #1a1a1a;
  border: none;
  padding: 15px;
  font-size: 1.1rem;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.3s;
  width: 100%;
}

.btn-reserve:hover { background-color: #3aa876; }

.instruction-panel, .empty-state {
  text-align: center;
  padding: 50px 20px;
  background: #1e1e1e;
  border-radius: 16px;
  border: 1px dashed #444;
  color: #aaa;
}

.pulse-marker, .empty-icon {
  font-size: 3rem;
  margin-bottom: 15px;
}

.pulse-marker { animation: bounce 2s infinite; }

.slide-up { animation: slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
@keyframes bounce { 0%, 20%, 50%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-20px); } 60% { transform: translateY(-10px); } }


.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10000;
}

.modal-content {
  background: #2a2a2a;
  color: #fff;
  padding: 25px;
  border-radius: 12px;
  width: 90%;
  max-width: 400px;
  box-shadow: 0 4px 15px rgba(0,0,0,0.5);
  text-align: center;
}

.reservation-summary {
  background-color: #1e1e1e;
  padding: 15px;
  border-radius: 8px;
  margin: 20px 0;
  text-align: left;
  border: 1px solid #444;
}

.reservation-summary p {
  margin: 8px 0;
  font-size: 1rem;
  color: #eee;
}

.modal-actions {
  display: flex;
  justify-content: space-between;
  gap: 15px;
}

.btn-cancel {
  flex: 1;
  padding: 12px;
  background-color: #444;
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: bold;
  transition: 0.2s;
}

.btn-confirm {
  flex: 1;
  padding: 12px;
  background-color: #42b883; 
  color: #1a1a1a;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: bold;
  transition: 0.2s;
}

.btn-cancel:hover { background-color: #555; }
.btn-confirm:hover { background-color: #3aa876; }
</style>