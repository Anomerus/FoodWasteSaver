<script setup>
import { ref, onMounted } from 'vue'

const pendingStores = ref([])
const loading = ref(true)

const fetchPendingStores = async () => {
  try {
    const response = await fetch('http://localhost:3000/api/admin/stores/pending', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    pendingStores.value = await response.json()
  } catch (error) {
    console.error("Error fetching stores:", error)
  } finally {
    loading.value = false
  }
}

const approveStore = async (storeId) => {
  const isConfirmed = window.confirm("Are you sure you want to APPROVE this store and make it public?");
  if (!isConfirmed) return;

  try {
    const response = await fetch(`http://localhost:3000/api/admin/stores/${storeId}/approve`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    
    if (response.ok) {
      alert("Store approved successfully!")
      pendingStores.value = pendingStores.value.filter(s => s.id !== storeId)
    }
  } catch (error) {
    alert("Error approving store: " + error.message)
  }
}

const rejectStore = async (storeId) => {
  const isConfirmed = window.confirm("WARNING: Are you sure you want to REJECT this store? This action cannot be undone.");
  if (!isConfirmed) return;

  try {
    const response = await fetch(`http://localhost:3000/api/admin/stores/${storeId}/reject`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    
    if (response.ok) {
      alert("Store application rejected.")
      pendingStores.value = pendingStores.value.filter(s => s.id !== storeId)
    } else {
      alert("Failed to reject the store.")
    }
  } catch (error) {
    alert("Error rejecting store: " + error.message)
  }
}

onMounted(() => {
  const user = JSON.parse(localStorage.getItem('user'))
  if (!user || user.role !== 'admin') {
    alert("Access Denied!")
    window.location.href = '/'
    return
  }
  fetchPendingStores()
})
</script>

<template>
  <div class="admin-wrapper">
    <h1>Admin Panel - Store Approvals</h1>
    <p>Review and approve new stores before they appear on the map.</p>

    <div v-if="loading">Loading...</div>
    
    <div v-else-if="pendingStores.length === 0" class="empty-state">
      <p>All caught up! No pending stores.</p>
    </div>

    <div v-else class="store-grid">
      <div v-for="store in pendingStores" :key="store.id" class="store-card">
        <h3>{{ store.name }}</h3>
        <p><strong>Address:</strong> {{ store.address }}</p>
        <p><strong>Schedule:</strong> {{ store.schedule }}</p>
        <div style="display: flex; gap: 10px; margin-top: 15px;">
          <button @click="approveStore(store.id)" style="background-color: #2ecc71; color: white; flex: 1; padding: 10px; border-radius: 5px; cursor: pointer; border: none; font-weight: bold;">
            Approve
          </button>
          <button @click="rejectStore(store.id)" style="background-color: #e74c3c; color: white; flex: 1; padding: 10px; border-radius: 5px; cursor: pointer; border: none; font-weight: bold;">
            Reject
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-wrapper { max-width: 900px; margin: 40px auto; color: white; padding: 20px; }
.empty-state { background: #2a2a2a; padding: 30px; text-align: center; border-radius: 12px; margin-top: 20px; }
.store-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; margin-top: 20px; }
.store-card { background: #1e1e1e; padding: 20px; border-radius: 12px; border: 1px solid #444; }
.store-card h3 { color: #42b883; margin-top: 0; }
.approve-btn { background: #42b883; color: #1a1a1a; border: none; padding: 10px 20px; width: 100%; border-radius: 8px; font-weight: bold; cursor: pointer; margin-top: 15px; }
.approve-btn:hover { background: #35986a; }
</style>