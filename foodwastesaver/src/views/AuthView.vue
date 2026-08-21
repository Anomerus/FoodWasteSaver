<script setup>
import { ref } from 'vue'

const email = ref('')
const password = ref('')
const role = ref('buyer')
const isLogin = ref(true) 
const loading = ref(false)

const toggleMode = () => {
  isLogin.value = !isLogin.value
  email.value = ''
  password.value = ''
}

const handleAuth = async () => {
  if (!email.value || !password.value) {
    alert("Please fill in both email and password.")
    return
  }

  loading.value = true
  
  const endpoint = isLogin.value 
    ? 'http://localhost:3000/api/login' 
    : 'http://localhost:3000/api/register'

  const payload = {
    email: email.value,
    password: password.value
  }
  
  if (!isLogin.value) {
    payload.role = role.value 
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || data.message || 'An error occurred on the server.')
    }

    localStorage.setItem('token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))

    alert(isLogin.value ? 'Welcome back! ' : 'Account created successfully! 🎉')

    window.location.href = '/'

  } catch (err) {
    console.error('Error:', err)
    alert('Error: ' + err.message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page-wrapper">
    <div class="auth-card">
      
      <div class="auth-header">
        <div class="icon-circle">
          {{ isLogin ? '🔐' : '✨' }}
        </div>
        <h2 class="title">{{ isLogin ? 'Welcome back' : 'Create an account' }}</h2>
        <p class="subtitle">
          {{ isLogin ? 'Enter your details to access your account.' : 'Join the community and fight food waste!' }}
        </p>
      </div>
      
      <form @submit.prevent="handleAuth" class="auth-form">
        
        <div class="input-wrapper">
          <label>Email</label>
          <input 
            v-model="email" 
            type="email" 
            placeholder="nume@exemplu.com" 
            required 
            class="modern-input"
          />
        </div>

        <div class="input-wrapper">
          <label>Password</label>
          <input 
            v-model="password" 
            type="password" 
            placeholder="Minim 6 caractere" 
            required 
            class="modern-input"
          />
        </div>
        
        <div v-if="!isLogin" class="input-wrapper slide-down">
          <label>Role:</label>
          <div class="role-selector">
            <label class="radio-label" :class="{ active: role === 'buyer' }">
              <input type="radio" v-model="role" value="buyer" />
              <span>Buyer </span>
            </label>
            <label class="radio-label" :class="{ active: role === 'seller' }">
              <input type="radio" v-model="role" value="seller" />
              <span>Seller </span>
            </label>
          </div>
        </div>

        <button type="submit" :disabled="loading" class="submit-btn">
          <span v-if="loading" class="loader"></span>
          <span v-else>{{ isLogin ? 'Log in' : 'Register' }}</span>
        </button>
      </form>

      <div class="auth-footer">
        <p>
          {{ isLogin ? 'You don\'t have an account yet?' : 'Already have an account?' }}
          <button type="button" @click="toggleMode" class="switch-mode-btn">
            {{ isLogin ? 'Create one now' : 'Log in' }}
          </button>
        </p>
      </div>

    </div>
  </div>
</template>

<style scoped>
.auth-page-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: calc(100vh - 100px);
  padding: 20px;
}


.auth-card {
  background: rgba(42, 42, 42, 0.8);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(66, 184, 131, 0.2);
  padding: 2.5rem;
  border-radius: 20px;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
  color: white;
  transition: all 0.3s ease;
}

/* Antet */
.auth-header {
  text-align: center;
  margin-bottom: 2rem;
}

.icon-circle {
  font-size: 2.5rem;
  background: rgba(66, 184, 131, 0.1);
  width: 70px;
  height: 70px;
  line-height: 70px;
  border-radius: 50%;
  margin: 0 auto 15px auto;
  border: 1px solid rgba(66, 184, 131, 0.3);
}

.title {
  margin: 0 0 5px 0;
  font-size: 1.8rem;
  color: #fff;
}

.subtitle {
  margin: 0;
  color: #aaa;
  font-size: 0.95rem;
}
.input-wrapper {
  margin-bottom: 1.5rem;
  text-align: left;
}

.input-wrapper label {
  display: block;
  margin-bottom: 8px;
  font-size: 0.9rem;
  color: #ccc;
  font-weight: 500;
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

.role-selector {
  display: flex;
  gap: 10px;
}

.radio-label {
  flex: 1;
  text-align: center;
  padding: 12px;
  background: #1e1e1e;
  border: 1px solid #444;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.radio-label input {
  display: none;
}

.radio-label.active {
  background: rgba(66, 184, 131, 0.15);
  border-color: #42b883;
  color: #42b883;
  font-weight: bold;
}


.submit-btn {
  width: 100%;
  padding: 15px;
  background: linear-gradient(135deg, #42b883 0%, #35986a 100%);
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 1.1rem;
  font-weight: bold;
  cursor: pointer;
  margin-top: 10px;
  transition: transform 0.2s, box-shadow 0.2s;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(66, 184, 131, 0.4);
}

.submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
  background: #555;
}

.auth-footer {
  margin-top: 25px;
  text-align: center;
  font-size: 0.9rem;
  color: #aaa;
}

.switch-mode-btn {
  background: none;
  border: none;
  color: #42b883;
  font-weight: bold;
  cursor: pointer;
  padding: 0;
  margin-left: 5px;
  text-decoration: underline;
  text-decoration-color: transparent;
  transition: text-decoration-color 0.3s;
}

.switch-mode-btn:hover {
  text-decoration-color: #42b883;
}

.slide-down {
  animation: slideDown 0.3s ease-out;
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>