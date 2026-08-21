<script setup>
import { ref, onMounted } from 'vue'
import "leaflet/dist/leaflet.css"
import { LMap, LTileLayer, LMarker } from "@vue-leaflet/vue-leaflet"

// ==========================================
// 1. STATE VARIABLES
// ==========================================
const user = ref(null)
const myStore = ref(null)
const loading = ref(true)

// Store Form
const storeName = ref('')
const storeAddress = ref('')
const storeSchedule = ref('08:00 - 20:00')
const storeLat = ref(44.4268)
const storeLng = ref(26.1025)

// Product Form
const productName = ref('')
const originalPrice = ref('')
const productDescription = ref('')
const discountPrice = ref('')
const productQuantity = ref(1)
const expiryDate = ref('')
const customerPin = ref('')

// Image Handling
const imageFile = ref(null)
const imagePreview = ref(null)
const recentImages = ref([])
const reusedImage = ref(null)

// Reservations Data
const sellerReservations = ref([])

const getToken = () => localStorage.getItem('token')

const locateAddress = async () => {
  if (!storeAddress.value) {
    alert("Please add a Address First.");
    return;
  }

  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(storeAddress.value)}`);
    const data = await response.json();

    if (data && data.length > 0) {
      storeLat.value = parseFloat(data[0].lat);
      storeLng.value = parseFloat(data[0].lon);
    } else {
      alert("The address could not be found automatically. Please place the pin manually on the map.");
    }
  } catch (err) {
    console.error("Geocoding Error:", err);
  }
}

// ==========================================
// 2. INITIALIZATION (LIFECYCLE)
// ==========================================
onMounted(async () => {
  const storedUser = localStorage.getItem('user')
  const token = getToken()
  
  if (!storedUser || !token) {
    window.location.href = '/auth'
    return
  }
  user.value = JSON.parse(storedUser)

  const fetchTasks = [fetchStoreInfo()]
  
  if (user.value.role === 'seller') {
    fetchTasks.push(fetchRecentImages(), fetchReservations())
  }
  await Promise.all(fetchTasks)

  loading.value = false
})

// ==========================================
// 3. DATA FETCHING HELPERS
// ==========================================
const fetchStoreInfo = async () => {
  try {
    const response = await fetch(`http://localhost:3000/api/my-store`, {
      method: 'GET',
      headers: { 
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json' 
      }
    })
    
    if (response.ok) {
      const data = await response.json()
      if (data && data.id) {
        myStore.value = data
      }
    } else {
      console.error("Store not found or unauthorized.")
    }
  } catch (err) {
    console.error("Error fetching my store:", err)
  }
}

const fetchRecentImages = async () => {
  try {
    const response = await fetch(`http://localhost:3000/api/seller/${user.value.id}/images`, {
      headers: { 'Authorization': `Bearer ${getToken()}` }
    })
    if(response.ok) {
       recentImages.value = await response.json()
    }
  } catch (error) {
    console.error("Error fetching recent images:", error)
  }
}

const fetchReservations = async () => {
  try {
    const response = await fetch(`http://localhost:3000/api/seller/reservations`, {
      headers: { 'Authorization': `Bearer ${getToken()}` }
    })
    if(response.ok) {
        sellerReservations.value = await response.json()
    }
  } catch (error) {
    console.error("Error fetching reservations:", error)
  }
}

// ==========================================
// 4. UI HANDLERS
// ==========================================
const handleMapClick = (event) => {
  storeLat.value = event.latlng.lat
  storeLng.value = event.latlng.lng
}

const handleImageUpload = (event) => {
  const file = event.target.files[0]
  if (file) {
    imageFile.value = file
    imagePreview.value = URL.createObjectURL(file)
    reusedImage.value = null 
  }
}

const selectPastImage = (imgUrl) => {
  reusedImage.value = imgUrl
  imageFile.value = null 
  imagePreview.value = `http://localhost:3000${imgUrl}` 
  
  const fileInput = document.getElementById('file-upload')
  if (fileInput) fileInput.value = ''
}

// ==========================================
// 5. API MUTATIONS (POST / PUT)
// ==========================================
const createStore = async () => {
  if (!storeName.value) return alert("Please enter a store name.")
  if (!storeAddress.value) return alert("Please enter a physical address.")

  const payload = {
    name: storeName.value,
    address: storeAddress.value,
    lat: storeLat.value, 
    lng: storeLng.value,
    schedule: storeSchedule.value
  }

  try {
    const response = await fetch('http://localhost:3000/api/stores', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}` 
      },
      body: JSON.stringify(payload)
    })
    
    if (!response.ok) {
       const errData = await response.json();
       throw new Error(errData.error || "Server error");
    }
    
    myStore.value = await response.json()
    alert('Store created successfully! You have to wait for admin approval, but you can start adding offers right away.')
  } catch (err) {
    alert('Error: ' + err.message)
  }
}

const addProduct = async () => {
  if (!myStore.value) return
  
  const origPrice = Number(originalPrice.value)
  const discPrice = Number(discountPrice.value)

  if (discPrice <= 0) return alert("The discount price must be greater than 0 RON.")
  if (discPrice >= origPrice) return alert("The discount price must be lower than the original price!")

  const formData = new FormData()
  formData.append('store_id', myStore.value.id)
  formData.append('name', productName.value)
  formData.append('description', productDescription.value)
  formData.append('original_price', originalPrice.value)
  formData.append('discount_price', discountPrice.value)
  formData.append('quantity', productQuantity.value)
  formData.append('expiry_date', expiryDate.value)
  
  if (imageFile.value) {
    formData.append('image', imageFile.value)
  } else if (reusedImage.value) {
    formData.append('reused_image', reusedImage.value)
  }

  try {
    const response = await fetch('http://localhost:3000/api/products', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${getToken()}` 
      },
      body: formData
    })

    if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Error adding the product");
    }

    alert('Offer published successfully and appears on the map!')
    
    // Reset form
    productName.value = ''
    productDescription.value = ''
    originalPrice.value = ''
    discountPrice.value = ''
    expiryDate.value = ''
    productQuantity.value = 1
    imageFile.value = null
    reusedImage.value = null
    imagePreview.value = null
    
    const fileInput = document.getElementById('file-upload')
    if(fileInput) fileInput.value = ''

  } catch (err) {
    alert('Error: ' + err.message)
  }
}

const validatePin = async () => {
  if (!myStore.value || !customerPin.value) {
    alert("Please make sure the PIN is entered.")
    return
  }

  try {
    const response = await fetch('http://localhost:3000/api/validate-pin', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}` 
      },
      body: JSON.stringify({
        store_id: myStore.value.id,
        pin_code: customerPin.value.trim() 
      })
    })

    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Validation failed.')

    alert(data.message)
    customerPin.value = ''
    
    await fetchReservations()
  } catch (err) {
    console.error("Validation Error:", err)
    alert('Error: ' + err.message)
  }
}
</script>

<template>
  <div class="dashboard-wrapper">
    
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Loading dashboard...</p>
    </div>

    <div v-else class="dashboard-content">
      <header class="dashboard-header">
        <div>
          <h1 class="page-title">Seller Dashboard </h1>
          <p class="user-greeting">Logged in as: <strong>{{ user?.email }}</strong></p>
        </div>
      </header>

      <div v-if="!myStore" class="setup-container">
        <div class="setup-card" style="max-width: 600px;"> 
          <div class="icon-circle">🏪</div>
          <h2>Set Up Your Store</h2>
          <p class="subtitle">To publish offers, please tell us the name and location of your store.</p>
          
          <div class="input-wrapper">
            <label>Store Name (e.g., Pizzeria X)</label>
            <input v-model="storeName" class="modern-input" placeholder="Enter name here..." />
          </div>
          
          <div class="input-wrapper">
            <label>Physical Address</label>
            <div style="display: flex; gap: 10px;">
              <input 
                v-model="storeAddress" 
                type="text" 
                placeholder="ex: Bulevardul Magheru 24, Bucuresti" 
                class="modern-input"
                style="flex: 1;"
              />
              <button @click.prevent="locateAddress" class="btn-locate">📍 Find on Map</button>
            </div>
          </div>
          
          <div class="input-wrapper">
            <label>Working Hours (Schedule)</label>
            <input v-model="storeSchedule" class="modern-input" placeholder="e.g., 08:00 - 22:00" />
          </div>
          
          <div class="input-wrapper" style="margin-bottom: 20px;">
            <label>Pinpoint your location on the map (Click to move pin)</label>
            <div style="height: 250px; width: 100%; border-radius: 12px; overflow: hidden; border: 1px solid #444;">
              <l-map 
                :zoom="12" 
                :center="[44.4268, 26.1025]" 
                :use-global-leaflet="false"
                @click="handleMapClick"
                style="height: 100%; width: 100%; z-index: 1;"
              >
                <l-tile-layer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"></l-tile-layer>
                <l-marker :lat-lng="[storeLat, storeLng]"></l-marker>
              </l-map>
            </div>
          </div>
          
          <button @click="createStore" class="btn-primary pulse-btn">
            Open Store
          </button>
        </div>
      </div>

      <div v-else class="dashboard-grid">
        
        <div class="side-panel">
          <div class="info-card store-info">
            <div class="store-avatar">
              {{ myStore.name.charAt(0).toUpperCase() }}
            </div>
            <h2 class="store-name">{{ myStore.name }}</h2>
            <p class="store-address">📍 {{ myStore.address || 'Address not specified' }}</p>
            <div class="status-badge">Active & Visible on map</div>
          </div>
          
          <div class="info-card tips-card">
            <h3>Sales Tip</h3>
            <p>Offers with a discount of over 50% are typically reserved within the first 30 minutes of publishing!</p>
          </div>
        </div>

        <div class="main-panel">
          
          <div class="action-card validation-card">
            <div class="card-header">
              <h2>Validate Pickup</h2>
            </div>
            <hr class="divider">
            
            <div class="pin-form">
              <div class="input-wrapper" style="margin-bottom: 10px;">
                <label>Enter Customer PIN Code</label>
                <div style="display: flex; gap: 10px;">
                  <input v-model="customerPin" type="text" maxlength="4" class="modern-input pin-input" placeholder="e.g. 8392" />
                  <button @click="validatePin" class="btn-primary" style="width: auto; padding: 0 20px;">
                    Verify & Complete
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="action-card">
            <div class="card-header">
              <h2>Add a New Offer</h2>
              <span class="badge">Daily Surplus</span>
            </div>
            <hr class="divider">
            
            <form @submit.prevent="addProduct" class="offer-form">
              <div class="input-wrapper">
                <label>What product do you want to rescue? </label>
                <input v-model="productName" class="modern-input" placeholder="e.g., Portions of Pasta Carbonara" required />
              </div>

              <div class="input-wrapper">
                <label>Product Description</label>
                <textarea 
                  v-model="productDescription" 
                  placeholder="e.g., Contains 4 butter croissants and 2 cinnamon rolls. Warning: Contains gluten!"
                  class="modern-input"
                  rows="3"
                ></textarea>
              </div>
              <div class="price-row">
                <div class="input-wrapper">
                  <label>Original Price (RON)</label>
                  <input v-model="originalPrice" type="number" step="0.01" class="modern-input error-text" placeholder="e.g., 45.00" required />
                </div>
                <div class="input-wrapper">
                  <label>Discount Price (RON) </label>
                  <input v-model="discountPrice" type="number" step="0.01" class="modern-input success-text" placeholder="e.g., 15.00" required />
                </div>
              </div>
              
              <div class="input-wrapper">
                <label>Quantity Available </label>
                <input v-model="productQuantity" type="number" min="1" class="modern-input" required />
              </div>
              
              <div class="input-wrapper">
                <label>Expires on: </label>
                <input v-model="expiryDate" type="date" class="modern-input" required />
              </div>

              <div class="image-upload-section input-wrapper">
                <label>Upload a New Photo:</label>
                <input 
                  type="file" 
                  id="file-upload"
                  @change="handleImageUpload" 
                  accept="image/*" 
                  class="modern-input file-input" 
                />

                <div v-if="recentImages.length > 0" class="recent-images-gallery" style="margin-top: 15px;">
                  <label>Or choose a recent photo:</label>
                  <div style="display: flex; gap: 10px; overflow-x: auto; padding: 5px 0;">
                    <img 
                      v-for="img in recentImages" 
                      :key="img" 
                      :src="`http://localhost:3000${img}`" 
                      @click="selectPastImage(img)"
                      :style="{ 
                        width: '70px', height: '70px', objectFit: 'cover', cursor: 'pointer', borderRadius: '8px',
                        border: reusedImage === img ? '3px solid #42b883' : '2px solid transparent' 
                      }"
                    />
                  </div>
                </div>
              </div>
              
              <div v-if="imagePreview" class="preview-container">
                <p class="preview-text">Preview:</p>
                <img :src="imagePreview" alt="Offer Preview" class="preview-image" />
              </div>
              
              <button type="submit" class="btn-submit">
                Publish Offer on Map
              </button>
            </form>
          </div>
          
          <div class="action-card">
            <div class="card-header">
              <h2>Recent Reservations</h2>
            </div>
            <hr class="divider">
            
            <div v-if="sellerReservations.length > 0" style="overflow-x: auto;">
              <table style="width: 100%; text-align: left; border-collapse: collapse;">
                <thead>
                  <tr style="border-bottom: 1px solid #444;">
                    <th style="padding: 10px;">Buyer</th>
                    <th style="padding: 10px;">Item</th>
                    <th style="padding: 10px;">Qty</th>
                    <th style="padding: 10px;">PIN</th>
                    <th style="padding: 10px;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="res in sellerReservations" :key="res.id" style="border-bottom: 1px solid #333;">
                    <td style="padding: 10px;">{{ res.buyer_name }}</td>
                    <td style="padding: 10px;">{{ res.product_name }}</td>
                    <td style="padding: 10px;">{{ res.quantity }}</td>
                    <td style="padding: 10px; font-weight: bold; color: #42b883;">{{ res.pin_code }}</td>
                    <td style="padding: 10px;">
                      <span :style="{ color: res.status === 'completed' ? '#4CAF50' : (res.status === 'pending' ? '#FFC107' : '#F44336') }">
                        {{ res.status.toUpperCase() }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else style="color: #aaa;">No reservations yet.</p>
          </div>

        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-wrapper { 
  max-width: 1100px; 
  margin: 0 auto; 
  padding: 30px 20px; 
  color: #fff; 
}

.dashboard-header { 
  margin-bottom: 40px; 
  border-bottom: 1px solid #333; 
  padding-bottom: 20px; 
}

.page-title { 
  margin: 0; 
  font-size: 2.2rem; 
  color: #fff; 
}

.user-greeting { 
  margin: 5px 0 0 0; 
  color: #aaa; 
  font-size: 1rem; 
}

/* Stare Încărcare */
.loading-state { 
  text-align: center; 
  padding: 100px 0; 
  color: #aaa; 
}

.spinner { 
  border: 4px solid rgba(255, 255, 255, 0.1); 
  border-left-color: #42b883; 
  border-radius: 50%; 
  width: 40px; 
  height: 40px; 
  animation: spin 1s linear infinite; 
  margin: 0 auto 15px auto; 
}

@keyframes spin { 
  0% { transform: rotate(0deg); } 
  100% { transform: rotate(360deg); } 
}

.input-wrapper { 
  margin-bottom: 20px; 
  text-align: left; 
}

.input-wrapper label { 
  display: block; 
  margin-bottom: 8px; 
  font-size: 0.9rem; 
  color: #ccc; 
  font-weight: bold; 
}

.modern-input { 
  width: 100%; 
  padding: 14px; 
  border-radius: 10px; 
  border: 1px solid #444; 
  background-color: #1e1e1e; 
  color: white; 
  font-size: 1rem; 
  box-sizing: border-box; 
  transition: all 0.3s ease; 
}

.modern-input:focus { 
  outline: none; 
  border-color: #42b883; 
  box-shadow: 0 0 0 3px rgba(66, 184, 131, 0.2); 
  background-color: #252525; 
}

.error-text { color: #ff4d4d; }
.success-text { color: #42b883; font-weight: bold; }

.setup-container { 
  display: flex; 
  justify-content: center; 
  margin-top: 50px; 
}

.setup-card { 
  background: #2a2a2a; 
  border: 1px dashed #555; 
  padding: 40px; 
  border-radius: 16px; 
  width: 100%; 
  max-width: 500px; 
  text-align: center; 
}

.icon-circle { 
  font-size: 3rem; 
  background: rgba(66, 184, 131, 0.1); 
  width: 80px; 
  height: 80px; 
  line-height: 80px; 
  border-radius: 50%; 
  margin: 0 auto 20px auto; 
}

.setup-card h2 { margin-top: 0; color: #42b883; }
.subtitle { color: #aaa; margin-bottom: 30px; line-height: 1.5; }

.dashboard-grid { 
  display: grid; 
  grid-template-columns: 1fr 2fr; 
  gap: 30px; 
  align-items: start; 
}

@media (max-width: 768px) { 
  .dashboard-grid { grid-template-columns: 1fr; } 
}

.preview-container { 
  text-align: center; 
  margin-bottom: 20px; 
  background: #1e1e1e; 
  padding: 10px; 
  border-radius: 12px; 
  border: 1px dashed #42b883; 
}

.preview-text { margin: 0 0 10px 0; font-size: 0.85rem; color: #aaa; }
.preview-image { max-width: 100%; height: 200px; object-fit: cover; border-radius: 8px; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }

.info-card, .action-card { 
  background: #2a2a2a; 
  border-radius: 16px; 
  padding: 25px; 
  border: 1px solid #333; 
  box-shadow: 0 10px 30px rgba(0,0,0,0.2); 
  margin-bottom: 20px; 
}

.store-info { text-align: center; }

.store-avatar { 
  width: 70px; 
  height: 70px; 
  background: linear-gradient(135deg, #42b883 0%, #35986a 100%); 
  color: white; 
  font-size: 2rem; 
  font-weight: bold; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  border-radius: 20px; 
  margin: 0 auto 15px auto; 
  box-shadow: 0 5px 15px rgba(66, 184, 131, 0.3); 
}

.store-name { margin: 0 0 5px 0; font-size: 1.5rem; }
.store-address { color: #aaa; font-size: 0.9rem; margin-bottom: 20px; }

.status-badge { 
  display: inline-block; 
  background: rgba(66, 184, 131, 0.2); 
  color: #42b883; 
  padding: 5px 12px; 
  border-radius: 20px; 
  font-size: 0.8rem; 
  font-weight: bold; 
  border: 1px solid rgba(66, 184, 131, 0.4); 
}
.tips-card { 
  background: linear-gradient(135deg, rgba(66, 184, 131, 0.1) 0%, rgba(42, 42, 42, 1) 100%); 
  border-left: 4px solid #42b883; 
}

.tips-card h3 { margin-top: 0; font-size: 1.1rem; color: #42b883; }
.tips-card p { color: #bbb; font-size: 0.9rem; line-height: 1.6; margin-bottom: 0; }

.card-header { 
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
}

.card-header h2 { margin: 0; font-size: 1.5rem; }

.badge { 
  background: #ff4d4d; 
  color: white; 
  padding: 4px 10px; 
  border-radius: 12px; 
  font-size: 0.8rem; 
  font-weight: bold; 
}

.divider { 
  border: 0; 
  height: 1px; 
  background: #444; 
  margin: 20px 0; 
}

.price-row { display: flex; gap: 20px; }
.price-row > div { flex: 1; }

/* Butoane */
.btn-primary, .btn-submit { 
  width: 100%; 
  padding: 16px; 
  border: none; 
  border-radius: 12px; 
  font-size: 1.1rem; 
  font-weight: bold; 
  cursor: pointer; 
  transition: all 0.2s; 
  color: white; 
}

.btn-primary { 
  background: #333; 
  border: 1px solid #555; 
}

.btn-primary:hover { 
  background: #444; 
  transform: translateY(-2px); 
}

.btn-submit { 
  background: linear-gradient(135deg, #42b883 0%, #35986a 100%); 
  margin-top: 10px; 
  box-shadow: 0 4px 15px rgba(66, 184, 131, 0.3); 
}

.btn-submit:hover { 
  transform: translateY(-2px); 
  box-shadow: 0 8px 25px rgba(66, 184, 131, 0.5); 
}
.btn-locate {
  background-color: #42b883;
  color: white;
  border: none;
  padding: 0 15px;
  border-radius: 4px;
  cursor: pointer;
  font-weight: bold;
}
.btn-locate:hover {
  background-color: #33a06f;
}

.pulse-btn { 
  background: #42b883; 
  border: none; 
  color: #1a1a1a; 
  box-shadow: 0 0 0 0 rgba(66, 184, 131, 0.7); 
  animation: pulse 2s infinite; 
}

.pulse-btn:hover { 
  background: #35986a; 
  animation: none; 
  transform: translateY(-2px); 
}

@keyframes pulse { 
  0% { box-shadow: 0 0 0 0 rgba(66, 184, 131, 0.7); } 
  70% { box-shadow: 0 0 0 10px rgba(66, 184, 131, 0); } 
  100% { box-shadow: 0 0 0 0 rgba(66, 184, 131, 0); } 
}
</style>